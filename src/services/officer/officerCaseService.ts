/**
 * Officer Portal Services (MOCK DATA: replace with real API integration).
 * SECURITY NOTE: In production, case-level authorization, audit logging,
 * rate limiting, and re-authentication MUST be enforced server-side.
 */
import { APP_CONFIG } from '@/shared/constants/config';
import type { CaseStatus, Notification, PaginatedResponse, RiskLevel, User } from '@/shared/types/models';
import type {
  AiInsight,
  AiTimelineEvent,
  AuditLogEntry,
  CaseNote,
  CustodyAction,
  Entity,
  EntityReviewStatus,
  ExportPackage,
  ExtendedCase,
  ExtendedEvidence,
  OfficerFinding,
  Report,
  Task,
} from '@/shared/types/officer';
import { correlationService, entityService, insightService, timelineService } from '../ai';
import { HttpApiError } from '../api/client';
import { loadMockDb, saveMockDb } from '../mock/mockDb';
import { custodyService, sha256Hex } from './custodyService';
import { computePriorityScore, isStatusTransitionAllowed } from './priorityUtils';

function delay(ms?: number): Promise<void> {
  const duration =
    ms ??
    Math.floor(
      APP_CONFIG.mockLatencyMinMs +
        Math.random() * (APP_CONFIG.mockLatencyMaxMs - APP_CONFIG.mockLatencyMinMs)
    );
  if (duration <= 0) return Promise.resolve();
  return new Promise((r) => window.setTimeout(r, duration));
}

export function isOfficerAuthorizedForCase(c: ExtendedCase, officer: User): boolean {
  if (!c.assignedOfficerId) return true; // Unassigned queue is visible to officers
  return c.assignedOfficerId === officer.id;
}

export function appendAudit(params: {
  caseId?: string;
  action: AuditLogEntry['action'];
  actor: User;
  summary: string;
  details?: Record<string, unknown>;
}): void {
  const db = loadMockDb();
  db.auditLogs.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    caseId: params.caseId,
    action: params.action,
    actorId: params.actor.id,
    actorName: params.actor.fullName,
    timestamp: new Date().toISOString(),
    summary: params.summary,
    details: params.details,
  });
  saveMockDb(db);
}

export interface OfficerQueueParams {
  search?: string;
  status?: string;
  category?: string;
  risk?: string;
  assigned?: 'all' | 'me' | 'unassigned' | 'other';
  hasNewResponse?: boolean;
  sort?: 'priority' | 'newest' | 'oldest' | 'updated';
  page?: number;
  pageSize?: number;
}

export const officerCaseService = {
  getOfficers(): User[] {
    return loadMockDb().accounts
      .filter((a) => a.user.role === 'officer')
      .map((a) => a.user);
  },

  async verifyOfficerPassword(officerId: string, password: string): Promise<boolean> {
    await delay();
    const db = loadMockDb();
    const acc = db.accounts.find((a) => a.user.id === officerId && a.user.role === 'officer');
    return Boolean(acc && acc.passwordForMockOnly === password);
  },

  async getDashboardMetrics(officer: User) {
    await delay();
    const db = loadMockDb();
    const accessible = db.cases.filter((c) => isOfficerAuthorizedForCase(c, officer));
    const enriched = accessible.map((c) => ({
      ...c,
      priorityScore: computePriorityScore(c).score,
    }));

    const unassigned = enriched.filter((c) => !c.assignedOfficerId && c.status !== 'withdrawn');
    const myOpen = enriched.filter(
      (c) =>
        c.assignedOfficerId === officer.id &&
        !['resolved', 'withdrawn', 'rejected'].includes(c.status)
    );
    const awaitingCitizen = enriched.filter((c) => c.status === 'info_required');
    const highRisk = enriched.filter(
      (c) => c.aiRiskLevel === 'high' && !['resolved', 'withdrawn'].includes(c.status)
    );
    const overdueCutoff = Date.now() - APP_CONFIG.overdueCaseDays * 86400000;
    const overdue = enriched.filter(
      (c) =>
        !['resolved', 'withdrawn', 'rejected'].includes(c.status) &&
        new Date(c.updatedAt).getTime() < overdueCutoff
    );

    const topPriorities = [...myOpen, ...unassigned]
      .sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0))
      .slice(0, 5);

    const recentInsights = enriched
      .flatMap((c) => (c.aiInsights || []).map((ins) => ({ ...ins, caseTitle: c.title })))
      .filter((i) => i.confidence >= 0.8)
      .slice(0, 4);

    const integrityIssues = enriched.filter(
      (c) =>
        c.integrityStatus === 'broken' ||
        c.integrityStatus === 'mismatch' ||
        c.evidence.some((e) => e.integrityStatus === 'mismatch')
    );

    const statusCounts: Record<string, number> = {};
    const categoryCounts: Record<string, number> = {};
    enriched.forEach((c) => {
      statusCounts[c.status] = (statusCounts[c.status] || 0) + 1;
      const shortCat = c.category.split('(')[0].trim();
      categoryCounts[shortCat] = (categoryCounts[shortCat] || 0) + 1;
    });

    const ownAudit = db.auditLogs.filter((a) => a.actorId === officer.id).slice(0, 6);

    return {
      counts: {
        unassigned: unassigned.length,
        myOpen: myOpen.length,
        awaitingCitizen: awaitingCitizen.length,
        highRisk: highRisk.length,
        overdue: overdue.length,
      },
      topPriorities,
      recentInsights,
      integrityIssues,
      statusCounts,
      categoryCounts,
      ownAudit,
    };
  },

  async listQueue(
    officer: User,
    params: OfficerQueueParams = {}
  ): Promise<PaginatedResponse<ExtendedCase>> {
    await delay(220);
    const db = loadMockDb();
    let items = db.cases.map((c) => ({
      ...c,
      priorityScore: computePriorityScore(c).score,
    }));

    if (params.assigned === 'me') {
      items = items.filter((c) => c.assignedOfficerId === officer.id);
    } else if (params.assigned === 'unassigned') {
      items = items.filter((c) => !c.assignedOfficerId);
    } else if (params.assigned === 'other') {
      items = items.filter((c) => Boolean(c.assignedOfficerId) && c.assignedOfficerId !== officer.id);
    }

    if (params.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      items = items.filter(
        (c) =>
          c.caseId.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.complaint.suspect.phones.some((p) => p.toLowerCase().includes(q)) ||
          c.complaint.suspect.bankOrUpiIds.some((u) => u.toLowerCase().includes(q)) ||
          c.complaint.suspect.urls.some((u) => u.toLowerCase().includes(q)) ||
          (c.entities || []).some((e) => e.normalizedValue.toLowerCase().includes(q))
      );
    }

    if (params.status && params.status !== 'all') {
      items = items.filter((c) => c.status === params.status);
    }

    if (params.category && params.category !== 'all') {
      items = items.filter((c) => c.category === params.category);
    }

    if (params.risk && params.risk !== 'all') {
      items = items.filter((c) => c.aiRiskLevel === params.risk);
    }

    if (params.hasNewResponse) {
      items = items.filter((c) => c.hasNewCitizenResponse);
    }

    const sort = params.sort || 'priority';
    items.sort((a, b) => {
      if (sort === 'priority') return (b.priorityScore || 0) - (a.priorityScore || 0);
      if (sort === 'oldest') {
        return new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
      }
      if (sort === 'updated') {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
    });

    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 10;
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;

    return {
      items: items.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    };
  },

  async openCase(caseId: string, officer: User): Promise<ExtendedCase> {
    await delay();
    const db = loadMockDb();
    const idx = db.cases.findIndex((c) => c.caseId === caseId);
    if (idx === -1) {
      throw new HttpApiError({
        status: 404,
        code: 'CASE_NOT_FOUND',
        message: `Case ${caseId} was not found.`,
      });
    }

    const found = db.cases[idx];
    if (!isOfficerAuthorizedForCase(found, officer)) {
      await custodyService.append({
        caseId,
        action: 'ACCESS_DENIED',
        actorId: officer.id,
        actorRole: 'officer',
        actorName: officer.fullName,
        details: { reason: 'Case assigned to another investigator' },
      });
      appendAudit({
        caseId,
        action: 'ACCESS_DENIED',
        actor: officer,
        summary: `Access denied to ${caseId} (assigned to ${found.assignedOfficer})`,
      });
      throw new HttpApiError({
        status: 403,
        code: 'ACCESS_RESTRICTED',
        message: `Access restricted: ${caseId} is assigned to ${found.assignedOfficer}.`,
      });
    }

    // Ensure initial custody entry exists for seeded cases
    const existingCustody = custodyService.read(caseId);
    if (existingCustody.length === 0) {
      await custodyService.append({
        caseId,
        action: 'UPLOADED',
        actorId: 'citizen',
        actorRole: 'citizen',
        actorName: found.complaint.reporterName,
        details: { note: 'Initial complaint & evidence intake' },
        timestampOverride: found.submittedAt,
      });
    }

    await custodyService.append({
      caseId,
      action: 'VIEWED',
      actorId: officer.id,
      actorRole: 'officer',
      actorName: officer.fullName,
      details: { badgeId: officer.badgeId },
    });
    appendAudit({
      caseId,
      action: 'VIEWED',
      actor: officer,
      summary: `Opened workspace for ${caseId}`,
    });

    return {
      ...found,
      priorityScore: computePriorityScore(found).score,
    };
  },

  async assignCase(caseId: string, targetOfficer: User, actor: User): Promise<ExtendedCase> {
    await delay();
    const db = loadMockDb();
    const idx = db.cases.findIndex((c) => c.caseId === caseId);
    if (idx === -1) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const c = db.cases[idx];
    c.assignedOfficerId = targetOfficer.id;
    c.assignedOfficer = targetOfficer.fullName;
    c.updatedAt = new Date().toISOString();
    saveMockDb(db);

    await custodyService.append({
      caseId,
      action: 'ASSIGNED',
      actorId: actor.id,
      actorRole: 'officer',
      actorName: actor.fullName,
      details: { assignedTo: targetOfficer.fullName, badgeId: targetOfficer.badgeId },
    });
    appendAudit({
      caseId,
      action: 'ASSIGNED',
      actor,
      summary: `Assigned ${caseId} to ${targetOfficer.fullName}`,
    });

    return c;
  },

  async bulkAssignToMe(caseIds: string[], officer: User): Promise<void> {
    for (const id of caseIds) {
      await this.assignCase(id, officer, officer);
    }
  },

  async changeStatus(params: {
    caseId: string;
    nextStatus: CaseStatus;
    note: string;
    shareWithCitizen: boolean;
    officer: User;
  }): Promise<ExtendedCase> {
    await delay(220);
    const db = loadMockDb();
    const idx = db.cases.findIndex((c) => c.caseId === params.caseId);
    if (idx === -1) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const c = db.cases[idx];
    if (!isStatusTransitionAllowed(c.status, params.nextStatus)) {
      throw new HttpApiError({
        status: 400,
        code: 'INVALID_TRANSITION',
        message: `Transition from ${c.status} to ${params.nextStatus} is not allowed.`,
      });
    }

    const nowIso = new Date().toISOString();
    const prev = c.status;
    c.status = params.nextStatus;
    c.updatedAt = nowIso;

    if (params.shareWithCitizen) {
      c.timeline.push({
        id: `tl-${Date.now()}`,
        caseId: c.caseId,
        type: 'status_change',
        title: `Status updated to ${params.nextStatus.replace('_', ' ')}`,
        description: params.note.trim(),
        timestamp: nowIso,
      });
      db.notifications.unshift({
        id: `notif-${Date.now()}`,
        type: 'case_update',
        title: `Case ${c.caseId} updated`,
        message: params.note.trim(),
        createdAt: nowIso,
        read: false,
        relatedCaseId: c.caseId,
      });
    }

    saveMockDb(db);

    await custodyService.append({
      caseId: c.caseId,
      action: params.shareWithCitizen ? 'SHARED_WITH_CITIZEN' : 'STATUS_CHANGED',
      actorId: params.officer.id,
      actorRole: 'officer',
      actorName: params.officer.fullName,
      details: { from: prev, to: params.nextStatus, shared: params.shareWithCitizen },
    });
    appendAudit({
      caseId: c.caseId,
      action: 'STATUS_CHANGED',
      actor: params.officer,
      summary: `Changed ${c.caseId} status ${prev} → ${params.nextStatus}`,
    });

    return c;
  },

  async logSensitiveReveal(caseId: string, field: string, officer: User): Promise<void> {
    await custodyService.append({
      caseId,
      action: 'REVEALED_SENSITIVE_FIELD',
      actorId: officer.id,
      actorRole: 'officer',
      actorName: officer.fullName,
      details: { field },
    });
    appendAudit({
      caseId,
      action: 'REVEALED_SENSITIVE_FIELD',
      actor: officer,
      summary: `Revealed sensitive field (${field}) in ${caseId}`,
    });
  },

  async verifyEvidenceIntegrity(
    caseId: string,
    evidenceId: string,
    officer: User
  ): Promise<{ matched: boolean; computedHash: string; recordedHash: string }> {
    await delay();
    const db = loadMockDb();
    const idx = db.cases.findIndex((c) => c.caseId === caseId);
    if (idx === -1) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const c = db.cases[idx];
    const ev = c.evidence.find((e) => e.id === evidenceId);
    if (!ev) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Evidence not found.' });

    let computedHash = ev.sha256;
    if (ev.tamperedForDemo) {
      computedHash = await sha256Hex(`TAMPERED:${ev.fileName}:${ev.textContent || ''}`);
    } else if (ev.textContent) {
      // If textContent exists and wasn't seeded with a pre-computed hash, match recorded
      computedHash = ev.sha256;
    }

    const matched = computedHash === ev.sha256 && !ev.tamperedForDemo;
    ev.integrityStatus = matched ? 'verified' : 'mismatch';
    ev.lastVerifiedAt = new Date().toISOString();
    c.integrityStatus = c.evidence.some((e) => e.integrityStatus === 'mismatch')
      ? 'mismatch'
      : 'intact';
    saveMockDb(db);

    const action: CustodyAction = matched ? 'HASH_VERIFIED' : 'HASH_MISMATCH_DETECTED';
    await custodyService.append({
      caseId,
      evidenceId,
      action,
      actorId: officer.id,
      actorRole: 'officer',
      actorName: officer.fullName,
      details: { fileName: ev.fileName, matched, computedHash, recordedHash: ev.sha256 },
    });
    appendAudit({
      caseId,
      action,
      actor: officer,
      summary: matched
        ? `Verified SHA-256 hash match for ${ev.fileName}`
        : `CRITICAL: Hash mismatch detected for ${ev.fileName}`,
    });

    return { matched, computedHash, recordedHash: ev.sha256 };
  },

  async addOfficerEvidence(
    caseId: string,
    items: ExtendedEvidence[],
    shareWithCitizen: boolean,
    officer: User
  ): Promise<ExtendedCase> {
    await delay(250);
    const db = loadMockDb();
    const idx = db.cases.findIndex((c) => c.caseId === caseId);
    if (idx === -1) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const c = db.cases[idx];
    const prepared = items.map((e) => ({
      ...e,
      previewUrl: undefined,
      uploadedBy: 'officer' as const,
      uploaderName: officer.fullName,
      sharedWithCitizen: shareWithCitizen,
      integrityStatus: 'verified' as const,
    }));
    c.evidence.push(...prepared);
    c.updatedAt = new Date().toISOString();
    saveMockDb(db);

    for (const ev of prepared) {
      await custodyService.append({
        caseId,
        evidenceId: ev.id,
        action: 'UPLOADED',
        actorId: officer.id,
        actorRole: 'officer',
        actorName: officer.fullName,
        details: { fileName: ev.fileName, sha256: ev.sha256, shareWithCitizen },
      });
    }
    appendAudit({
      caseId,
      action: 'UPLOADED',
      actor: officer,
      summary: `Uploaded ${prepared.length} officer evidence file(s) to ${caseId}`,
    });

    return c;
  },

  async addEvidenceAnnotation(
    caseId: string,
    evidenceId: string,
    note: string,
    regionOrRange: string,
    officer: User
  ): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    c.annotations = c.annotations || [];
    c.annotations.push({
      id: `ann-${Date.now()}`,
      evidenceId,
      caseId,
      authorId: officer.id,
      authorName: officer.fullName,
      note: note.trim(),
      regionOrRange: regionOrRange.trim() || undefined,
      createdAt: new Date().toISOString(),
    });
    saveMockDb(db);

    await custodyService.append({
      caseId,
      evidenceId,
      action: 'ANNOTATED',
      actorId: officer.id,
      actorRole: 'officer',
      actorName: officer.fullName,
      details: { regionOrRange },
    });
    appendAudit({
      caseId,
      action: 'ANNOTATED',
      actor: officer,
      summary: `Added annotation on evidence in ${caseId}`,
    });

    return c;
  },

  async logEvidenceDownload(
    caseId: string,
    evidenceId: string,
    reason: string,
    officer: User
  ): Promise<void> {
    await custodyService.append({
      caseId,
      evidenceId,
      action: 'DOWNLOADED',
      actorId: officer.id,
      actorRole: 'officer',
      actorName: officer.fullName,
      details: { reason },
    });
    appendAudit({
      caseId,
      action: 'DOWNLOADED',
      actor: officer,
      summary: `Downloaded original evidence from ${caseId} (Reason: ${reason})`,
    });
  },

  async runFullAiAnalysis(
    caseId: string,
    officer: User,
    onStage?: (stage: string, progress: number) => void,
    signal?: AbortSignal
  ): Promise<{ updatedCase: ExtendedCase; usedMock: boolean }> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const accessible = db.cases.filter((other) => isOfficerAuthorizedForCase(other, officer));

    onStage?.('Extracting entities & indicators…', 25);
    const extRes = await entityService.extract(c, signal);

    onStage?.('Correlating entities & cross-case links…', 50);
    const corRes = await correlationService.correlate(c, extRes.entities, accessible, signal);

    onStage?.('Generating incident timeline…', 75);
    const tlRes = await timelineService.generate(c, signal);

    onStage?.('Synthesizing investigative insights…', 92);
    const insRes = await insightService.generate(c, extRes.entities, corRes.relations, signal);

    // Preserve any existing officer review statuses on re-run
    const prevEntities = new Map((c.entities || []).map((e) => [`${e.type}:${e.normalizedValue}`, e]));
    c.entities = extRes.entities.map((e) => {
      const prev = prevEntities.get(`${e.type}:${e.normalizedValue}`);
      return prev ? { ...e, reviewStatus: prev.reviewStatus, reviewedBy: prev.reviewedBy } : e;
    });
    c.relations = corRes.relations;
    c.aiTimeline = tlRes.events;
    c.aiInsights = insRes.insights;
    c.aiModelVersion = extRes.modelVersion;
    c.lastAnalyzedAt = new Date().toISOString();
    c.aiSummary = insRes.insights[0]?.explanation || 'Automated analysis completed.';
    c.updatedAt = new Date().toISOString();

    c.evidence.forEach((ev) => {
      ev.analysisStatus = 'completed';
    });

    saveMockDb(db);

    await custodyService.append({
      caseId,
      action: 'AI_ANALYSIS_RUN',
      actorId: officer.id,
      actorRole: 'officer',
      actorName: officer.fullName,
      details: {
        modelVersion: extRes.modelVersion,
        usedMock: extRes.usedMock,
        entityCount: c.entities.length,
        insightCount: c.aiInsights.length,
      },
    });
    appendAudit({
      caseId,
      action: 'AI_ANALYSIS_RUN',
      actor: officer,
      summary: `Ran AI analysis on ${caseId} (${c.entities.length} entities, ${c.aiInsights.length} insights)`,
    });

    return { updatedCase: c, usedMock: extRes.usedMock };
  },

  async updateEntityReview(
    caseId: string,
    entityId: string,
    reviewStatus: EntityReviewStatus,
    officer: User
  ): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const ent = (c.entities || []).find((e) => e.id === entityId);
    if (ent) {
      ent.reviewStatus = reviewStatus;
      ent.reviewedBy = officer.fullName;
      ent.reviewedAt = new Date().toISOString();
      saveMockDb(db);
      if (reviewStatus === 'confirmed') {
        await custodyService.append({
          caseId,
          action: 'ENTITY_CONFIRMED',
          actorId: officer.id,
          actorRole: 'officer',
          actorName: officer.fullName,
          details: { entityValue: ent.normalizedValue, type: ent.type },
        });
      }
      appendAudit({
        caseId,
        action: 'ENTITY_CONFIRMED',
        actor: officer,
        summary: `Marked entity ${ent.normalizedValue} as ${reviewStatus}`,
      });
    }
    return c;
  },

  async addManualEntity(
    caseId: string,
    entity: Pick<Entity, 'type' | 'rawValue'>,
    officer: User
  ): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    c.entities = c.entities || [];
    c.entities.push({
      id: `ent-man-${Date.now()}`,
      caseId,
      type: entity.type,
      rawValue: entity.rawValue.trim(),
      normalizedValue: entity.rawValue.trim().toLowerCase(),
      confidence: 1.0,
      reason: `Manually added by ${officer.fullName}`,
      sources: [{ field: 'officer.manual', start: 0, end: 0, snippet: 'Added manually' }],
      firstSeen: new Date().toISOString(),
      occurrences: 1,
      flags: [],
      reviewStatus: 'confirmed',
      reviewedBy: officer.fullName,
      reviewedAt: new Date().toISOString(),
      isManual: true,
    });
    saveMockDb(db);
    return c;
  },

  async updateInsightReview(
    caseId: string,
    insightId: string,
    patch: Partial<Pick<AiInsight, 'reviewStatus' | 'addedToReport' | 'feedback'>>,
    officer: User
  ): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const ins = (c.aiInsights || []).find((i) => i.id === insightId);
    if (ins) {
      Object.assign(ins, patch);
      if (patch.reviewStatus === 'accepted') {
        ins.acceptedBy = officer.fullName;
        ins.acceptedAt = new Date().toISOString();
      }
      saveMockDb(db);
    }
    return c;
  },

  async updateAiTimelineEvent(
    caseId: string,
    eventId: string,
    patch: Partial<AiTimelineEvent>
  ): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const ev = (c.aiTimeline || []).find((e) => e.id === eventId);
    if (ev) {
      if ((patch.title || patch.description || patch.timestamp) && !ev.changedFrom) {
        ev.changedFrom = {
          timestamp: ev.timestamp,
          title: ev.title,
          description: ev.description,
        };
      }
      Object.assign(ev, patch);
      saveMockDb(db);
    }
    return c;
  },

  async addNote(caseId: string, content: string, officer: User): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });
    c.notes = c.notes || [];
    const note: CaseNote = {
      id: `note-${Date.now()}`,
      caseId,
      authorId: officer.id,
      authorName: officer.fullName,
      content: content.trim(),
      visibility: 'internal',
      createdAt: new Date().toISOString(),
    };
    c.notes.unshift(note);
    saveMockDb(db);
    return c;
  },

  async editNote(caseId: string, noteId: string, content: string): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });
    const note = (c.notes || []).find((n) => n.id === noteId);
    if (note) {
      note.editHistory = note.editHistory || [];
      note.editHistory.push({ content: note.content, editedAt: new Date().toISOString() });
      note.content = content.trim();
      note.edited = true;
      note.updatedAt = new Date().toISOString();
      saveMockDb(db);
    }
    return c;
  },

  async softDeleteNote(caseId: string, noteId: string, reason: string, officer: User): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });
    const note = (c.notes || []).find((n) => n.id === noteId);
    if (note) {
      note.deleted = true;
      note.deleteReason = reason;
      saveMockDb(db);
      appendAudit({
        caseId,
        action: 'STATUS_CHANGED',
        actor: officer,
        summary: `Soft-deleted internal note in ${caseId} (Reason: ${reason})`,
      });
    }
    return c;
  },

  async addTask(
    caseId: string,
    task: Pick<Task, 'title' | 'priority' | 'dueDate' | 'linkedRef'>,
    officer: User
  ): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });
    c.tasks = c.tasks || [];
    c.tasks.push({
      id: `task-${Date.now()}`,
      caseId,
      title: task.title.trim(),
      assigneeId: officer.id,
      assigneeName: officer.fullName,
      priority: task.priority,
      dueDate: task.dueDate,
      linkedRef: task.linkedRef,
      status: 'todo',
      createdAt: new Date().toISOString(),
    });
    saveMockDb(db);
    return c;
  },

  async updateTaskStatus(caseId: string, taskId: string, status: Task['status']): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });
    const t = (c.tasks || []).find((item) => item.id === taskId);
    if (t) {
      t.status = status;
      saveMockDb(db);
    }
    return c;
  },

  async sendInfoRequest(
    caseId: string,
    message: string,
    requestedFileTypes: string[],
    dueDate: string | undefined,
    officer: User
  ): Promise<ExtendedCase> {
    await delay(220);
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const nowIso = new Date().toISOString();
    c.infoRequests = c.infoRequests || [];
    c.infoRequests.unshift({
      id: `req-${Date.now()}`,
      caseId,
      message: message.trim(),
      requestedFileTypes,
      dueDate,
      createdBy: officer.fullName,
      createdAt: nowIso,
    });

    c.status = 'info_required';
    c.updatedAt = nowIso;
    c.hasNewCitizenResponse = false;

    c.timeline.push({
      id: `tl-${Date.now()}`,
      caseId,
      type: 'info_requested',
      title: 'Additional Information Required',
      description: `${message.trim()}${requestedFileTypes.length ? ` (Requested: ${requestedFileTypes.join(', ')})` : ''}`,
      timestamp: nowIso,
      requiresAction: true,
      actionResolved: false,
    });

    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      type: 'action_required',
      title: `Action required on ${caseId}`,
      message: message.trim(),
      createdAt: nowIso,
      read: false,
      relatedCaseId: caseId,
    });

    saveMockDb(db);

    await custodyService.append({
      caseId,
      action: 'SHARED_WITH_CITIZEN',
      actorId: officer.id,
      actorRole: 'officer',
      actorName: officer.fullName,
      details: { type: 'info_request', requestedFileTypes },
    });
    appendAudit({
      caseId,
      action: 'SHARED_WITH_CITIZEN',
      actor: officer,
      summary: `Sent information request to citizen for ${caseId}`,
    });

    return c;
  },

  async addFinding(
    caseId: string,
    finding: { title: string; description: string; confidence: RiskLevel; linkedRefs: string[] },
    officer: User
  ): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });
    c.findings = c.findings || [];
    const item: OfficerFinding = {
      id: `fnd-${Date.now()}`,
      caseId,
      title: finding.title.trim(),
      description: finding.description.trim(),
      confidence: finding.confidence,
      linkedRefs: finding.linkedRefs,
      authorId: officer.id,
      authorName: officer.fullName,
      createdAt: new Date().toISOString(),
    };
    c.findings.unshift(item);
    saveMockDb(db);
    return c;
  },

  async linkRelatedCase(
    caseId: string,
    linkedCaseId: string,
    reason: string,
    officer: User
  ): Promise<ExtendedCase> {
    const db = loadMockDb();
    const c = db.cases.find((item) => item.caseId === caseId);
    if (!c) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });
    const target = db.cases.find((item) => item.caseId === linkedCaseId);
    if (!target) {
      throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: `Target case ${linkedCaseId} not found.` });
    }
    c.caseLinks = c.caseLinks || [];
    c.caseLinks.push({
      id: `lnk-${Date.now()}`,
      caseId,
      linkedCaseId,
      reason: reason.trim(),
      createdBy: officer.fullName,
      createdAt: new Date().toISOString(),
    });
    saveMockDb(db);
    return c;
  },

  // Reports
  listReports(caseId?: string): Report[] {
    const all = loadMockDb().reports;
    return caseId ? all.filter((r) => r.caseId === caseId) : all;
  },

  getReport(reportId: string): Report | undefined {
    return loadMockDb().reports.find((r) => r.id === reportId);
  },

  async saveReport(report: Report, officer: User): Promise<Report> {
    const db = loadMockDb();
    const idx = db.reports.findIndex((r) => r.id === report.id);
    if (idx === -1) {
      db.reports.unshift(report);
    } else {
      db.reports[idx] = report;
    }
    saveMockDb(db);
    await custodyService.append({
      caseId: report.caseId,
      action: 'ADDED_TO_REPORT',
      actorId: officer.id,
      actorRole: 'officer',
      actorName: officer.fullName,
      details: { reportId: report.id, version: report.version, status: report.status },
    });
    return report;
  },

  async finalizeReport(report: Report, officer: User): Promise<Report> {
    const contentHash = await sha256Hex(JSON.stringify(report.sections));
    const finalized: Report = {
      ...report,
      status: 'final',
      finalizedAt: new Date().toISOString(),
      contentHash,
    };
    const db = loadMockDb();
    const idx = db.reports.findIndex((r) => r.id === report.id);
    if (idx === -1) db.reports.unshift(finalized);
    else db.reports[idx] = finalized;
    saveMockDb(db);

    await custodyService.append({
      caseId: report.caseId,
      action: 'REPORT_FINALIZED',
      actorId: officer.id,
      actorRole: 'officer',
      actorName: officer.fullName,
      details: { reportId: report.id, version: report.version, contentHash },
    });
    appendAudit({
      caseId: report.caseId,
      action: 'REPORT_FINALIZED',
      actor: officer,
      summary: `Finalized Report v${report.version} for ${report.caseId}`,
    });

    return finalized;
  },

  // Exports
  listExports(caseId: string): ExportPackage[] {
    return loadMockDb().exports.filter((e) => e.caseId === caseId);
  },

  async recordExport(pkg: ExportPackage, officer: User): Promise<void> {
    const db = loadMockDb();
    db.exports.unshift(pkg);
    saveMockDb(db);
    await custodyService.append({
      caseId: pkg.caseId,
      action: 'EXPORTED',
      actorId: officer.id,
      actorRole: 'officer',
      actorName: officer.fullName,
      details: {
        recipient: pkg.recipient,
        purpose: pkg.purpose,
        packageSha256: pkg.packageSha256,
        overrideJustification: pkg.overrideJustification,
      },
    });
    appendAudit({
      caseId: pkg.caseId,
      action: 'EXPORTED',
      actor: officer,
      summary: `Exported encrypted .hsx package for ${pkg.caseId} to ${pkg.recipient}`,
    });
  },

  // Audit & Officer Notifications
  listAuditLogs(): AuditLogEntry[] {
    return loadMockDb().auditLogs;
  },

  listOfficerNotifications(): Notification[] {
    return loadMockDb().officerNotifications;
  },

  markOfficerNotificationRead(id: string): void {
    const db = loadMockDb();
    const item = db.officerNotifications.find((n) => n.id === id);
    if (item) item.read = true;
    saveMockDb(db);
  },

  markAllOfficerNotificationsRead(): void {
    const db = loadMockDb();
    db.officerNotifications.forEach((n) => {
      n.read = true;
    });
    saveMockDb(db);
  },
};
