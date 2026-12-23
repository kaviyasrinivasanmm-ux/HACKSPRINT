/**
 * SIMULATED AI: demo mode.
 * Deterministic, rule-based implementations mirroring the FastAPI /ai-service schemas.
 */
import type {
  AiInsight,
  AiTimelineEvent,
  Entity,
  EntityRelation,
  EntityType,
  ExtendedCase,
} from '@/shared/types/officer';

export const DEMO_MODEL_VERSION = 'demo-heuristic-v1.0';

export function defangUrl(url: string): string {
  return url.replace(/^https?:\/\//i, (m) => (m.toLowerCase().startsWith('https') ? 'hxxps://' : 'hxxp://')).replace(/\./g, '[.]');
}

const KNOWN_BRANDS = ['sbi', 'hdfc', 'icici', 'paytm', 'phonepe', 'gpay', 'amazon', 'google'];
const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'rb.gy', 'cutt.ly'];
const DISPOSABLE_DOMAINS = ['tempmail.com', 'mailinator.com', 'guerrillamail.com', '10minutemail.com'];

function detectFlags(type: EntityType, normalized: string): string[] {
  const flags: string[] = [];
  if (type === 'url' || type === 'domain') {
    if (SHORTENERS.some((s) => normalized.includes(s))) flags.push('shortener');
    if (/\.(xyz|top|tk|ml|ga|cf|click|buzz)\b/i.test(normalized)) flags.push('suspicious_tld');
    if (KNOWN_BRANDS.some((b) => normalized.includes(b) && !normalized.endsWith(`.${b}.com`) && !normalized.endsWith(`.${b}.in`))) {
      flags.push('lookalike_brand');
    }
  }
  if (type === 'email') {
    const domain = normalized.split('@')[1] || '';
    if (DISPOSABLE_DOMAINS.includes(domain)) flags.push('disposable_email');
  }
  return flags;
}

export function mockExtractEntities(targetCase: ExtendedCase): Entity[] {
  const sources: { field: string; evidenceId?: string; text: string }[] = [
    { field: 'description', text: targetCase.complaint.description || '' },
  ];

  // Include suspect fields
  const s = targetCase.complaint.suspect;
  if (s.phones.length) sources.push({ field: 'suspect.phones', text: s.phones.join(' ') });
  if (s.emails.length) sources.push({ field: 'suspect.emails', text: s.emails.join(' ') });
  if (s.urls.length) sources.push({ field: 'suspect.urls', text: s.urls.join(' ') });
  if (s.bankOrUpiIds.length) sources.push({ field: 'suspect.bankOrUpiIds', text: s.bankOrUpiIds.join(' ') });
  if (s.socialHandles.length) sources.push({ field: 'suspect.socialHandles', text: s.socialHandles.join(' ') });

  // Include text evidence
  for (const ev of targetCase.evidence) {
    if (ev.textContent) {
      sources.push({ field: `evidence:${ev.fileName}`, evidenceId: ev.id, text: ev.textContent });
    }
  }

  const patterns: { type: EntityType; regex: RegExp; reason: string; conf: number }[] = [
    {
      type: 'url',
      regex: /\b(?:https?|hxxps?):\/\/[^\s<>"{}|\\^`[\]]+/gi,
      reason: 'Matched URL pattern in case text or suspect links.',
      conf: 0.95,
    },
    {
      type: 'email',
      regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
      reason: 'Matched standard email address format.',
      conf: 0.94,
    },
    {
      type: 'upi',
      regex: /\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okicici|oksbi|okhdfcbank|ybl|ibl|paytm|upi|axl)\b/gi,
      reason: 'Matched Indian UPI VPA handle pattern.',
      conf: 0.92,
    },
    {
      type: 'phone',
      regex: /(?:\+91[-\s]?|\+44[-\s]?|0)?[6-9]\d{9}\b|\+\d{10,14}\b/g,
      reason: 'Matched phone number pattern.',
      conf: 0.89,
    },
    {
      type: 'ip',
      regex: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
      reason: 'Matched valid IPv4 address.',
      conf: 0.96,
    },
    {
      type: 'crypto_wallet',
      regex: /\b(?:0x[a-fA-F0-9]{40}|(?:1|3|bc1)[a-zA-HJ-NP-Z0-9]{25,39})\b/g,
      reason: 'Matched cryptocurrency wallet address format (BTC/ETH).',
      conf: 0.91,
    },
    {
      type: 'social_handle',
      regex: /(?:^|\s)(@[a-zA-Z0-9._]{3,30})\b/g,
      reason: 'Matched social media @handle mention.',
      conf: 0.84,
    },
    {
      type: 'domain',
      regex: /\b(?:[a-z0-9-]+\.)+(?:xyz|top|tk|ml|ga|com|in|org|net|sbi)\b/gi,
      reason: 'Extracted domain name.',
      conf: 0.86,
    },
  ];

  const byKey = new Map<string, Entity>();

  for (const src of sources) {
    for (const pat of patterns) {
      pat.regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pat.regex.exec(src.text)) !== null) {
        const raw = (match[1] || match[0]).trim();
        let normalized = raw.toLowerCase();
        if (pat.type === 'phone') {
          const digits = raw.replace(/\D/g, '');
          normalized = digits.length === 10 ? `+91${digits}` : `+${digits}`;
        }
        if (pat.type === 'url') {
          normalized = defangUrl(raw);
        }

        const key = `${pat.type}:${normalized}`;
        const snippetStart = Math.max(0, match.index - 24);
        const snippetEnd = Math.min(src.text.length, match.index + raw.length + 24);
        const ref = {
          evidenceId: src.evidenceId,
          field: src.field,
          start: match.index,
          end: match.index + raw.length,
          snippet: src.text.slice(snippetStart, snippetEnd),
        };

        const existing = byKey.get(key);
        if (existing) {
          existing.occurrences += 1;
          existing.sources.push(ref);
        } else {
          byKey.set(key, {
            id: `ent-${targetCase.caseId}-${byKey.size + 1}`,
            caseId: targetCase.caseId,
            type: pat.type,
            rawValue: raw,
            normalizedValue: normalized,
            confidence: pat.conf,
            reason: pat.reason,
            sources: [ref],
            firstSeen: targetCase.submittedAt,
            occurrences: 1,
            flags: detectFlags(pat.type, normalized),
            reviewStatus: 'unreviewed',
          });
        }
      }
    }
  }

  return Array.from(byKey.values());
}

export function mockCorrelateEntities(
  targetCase: ExtendedCase,
  entities: Entity[],
  accessibleCases: ExtendedCase[]
): EntityRelation[] {
  const relations: EntityRelation[] = [];

  // Co-occurrence within the same evidence/field
  for (let i = 0; i < entities.length; i++) {
    for (let j = i + 1; j < entities.length; j++) {
      const a = entities[i];
      const b = entities[j];
      const sharedFields = a.sources
        .map((s) => s.field)
        .filter((f) => b.sources.some((s2) => s2.field === f));

      if (sharedFields.length > 0) {
        const isAccountLink =
          (a.type === 'upi' && b.type === 'phone') ||
          (a.type === 'phone' && b.type === 'upi');

        relations.push({
          id: `rel-${a.id}-${b.id}`,
          sourceId: a.id,
          targetId: b.id,
          type: isAccountLink ? 'entity-linked-to-account' : 'co-occurs-in-evidence',
          weight: isAccountLink ? 0.88 : 0.72,
          confidence: isAccountLink ? 0.85 : 0.75,
          evidenceRefs: Array.from(new Set(sharedFields)),
          reason: `Both ${a.normalizedValue} and ${b.normalizedValue} appear in ${sharedFields[0]}.`,
        });
      }
    }
  }

  // Cross-case matches across accessible cases
  for (const ent of entities) {
    for (const other of accessibleCases) {
      if (other.caseId === targetCase.caseId) continue;
      const otherEntities = other.entities || mockExtractEntities(other);
      const match = otherEntities.find(
        (oe) => oe.type === ent.type && oe.normalizedValue === ent.normalizedValue
      );
      if (match) {
        relations.push({
          id: `rel-xcase-${ent.id}-${other.caseId}`,
          sourceId: ent.id,
          targetId: `case:${other.caseId}`,
          type: 'same-entity-across-cases',
          weight: 0.92,
          confidence: 0.9,
          evidenceRefs: [other.caseId],
          linkedCaseId: other.caseId,
          reason: `Shared ${ent.type.toUpperCase()} (${ent.normalizedValue}) also appears in ${other.caseId}.`,
        });
      }
    }
  }

  return relations;
}

export function mockGenerateTimeline(targetCase: ExtendedCase): AiTimelineEvent[] {
  const events: AiTimelineEvent[] = [];
  const incDate = targetCase.complaint.incidentDate;
  const incTime = targetCase.complaint.incidentTime || '09:00';
  const discDate = targetCase.complaint.discoveryDate;

  if (incDate) {
    events.push({
      id: `aitl-${targetCase.caseId}-1`,
      caseId: targetCase.caseId,
      timestamp: `${incDate}T${incTime}:00.000Z`,
      precision: targetCase.complaint.incidentTimeUnknown ? 'date-only' : 'exact',
      title: 'Reported incident occurrence',
      description: targetCase.complaint.title,
      sourceRef: 'complaint.incidentDate',
      confidence: 0.92,
      type: 'contact',
      origin: 'generated',
      reviewStatus: 'unreviewed',
    });
  }

  if (targetCase.complaint.transactionId) {
    events.push({
      id: `aitl-${targetCase.caseId}-tx`,
      caseId: targetCase.caseId,
      timestamp: `${incDate || discDate}T${incTime}:15.000Z`,
      precision: 'approximate',
      title: 'Financial transaction referenced',
      description: `Transaction ${targetCase.complaint.transactionId} (${targetCase.complaint.financialLossCurrency || 'INR'} ${targetCase.complaint.financialLossAmount ?? 0}).`,
      sourceRef: 'complaint.transactionId',
      confidence: 0.88,
      type: 'payment',
      origin: 'generated',
      reviewStatus: 'unreviewed',
    });
  }

  if (discDate) {
    events.push({
      id: `aitl-${targetCase.caseId}-disc`,
      caseId: targetCase.caseId,
      timestamp: `${discDate}T18:00:00.000Z`,
      precision: 'date-only',
      title: 'Incident discovered by reporter',
      description: 'Citizen noticed the unauthorized activity or scam.',
      sourceRef: 'complaint.discoveryDate',
      confidence: 0.9,
      type: 'discovery',
      origin: 'generated',
      reviewStatus: 'unreviewed',
      inconsistencyWarning:
        incDate && discDate < incDate
          ? 'Discovery date appears earlier than incident date — please verify.'
          : undefined,
    });
  }

  events.push({
    id: `aitl-${targetCase.caseId}-rep`,
    caseId: targetCase.caseId,
    timestamp: targetCase.submittedAt,
    precision: 'exact',
    title: 'Complaint filed on HACKSPRINT',
    description: `Case ${targetCase.caseId} created with ${targetCase.evidence.length} evidence item(s).`,
    sourceRef: 'case.submittedAt',
    confidence: 1.0,
    type: 'report',
    origin: 'generated',
    reviewStatus: 'unreviewed',
  });

  return events.sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
}

export function mockGenerateInsights(
  targetCase: ExtendedCase,
  entities: Entity[],
  relations: EntityRelation[]
): AiInsight[] {
  const insights: AiInsight[] = [];
  const nowIso = new Date().toISOString();

  // Cross-case link insight
  const xcaseRels = relations.filter((r) => r.type === 'same-entity-across-cases');
  if (xcaseRels.length > 0) {
    const linkedIds = Array.from(
      new Set(xcaseRels.map((r) => r.linkedCaseId).filter(Boolean) as string[])
    );
    insights.push({
      id: `ins-${targetCase.caseId}-xcase`,
      caseId: targetCase.caseId,
      title: `Possible link to ${linkedIds.join(', ')}`,
      explanation: `${xcaseRels.length} extracted indicator(s) also appear in ${linkedIds.length} other accessible case(s). This is an investigative lead to verify, not proof.`,
      severity: 'important',
      confidence: 0.89,
      reason: xcaseRels[0].reason,
      evidenceRefs: linkedIds,
      linkedCaseIds: linkedIds,
      reviewStatus: 'unreviewed',
      modelVersion: DEMO_MODEL_VERSION,
      createdAt: nowIso,
    });
  }

  // Flagged lookalike / shortener / disposable email
  const flagged = entities.filter((e) => e.flags.length > 0);
  if (flagged.length > 0) {
    insights.push({
      id: `ins-${targetCase.caseId}-flags`,
      caseId: targetCase.caseId,
      title: 'Suspicious infrastructure indicators detected',
      explanation: `Found ${flagged.length} indicator(s) with high-risk traits (${flagged.map((f) => `${f.normalizedValue} [${f.flags.join(', ')}]`).join('; ')}).`,
      severity: 'notable',
      confidence: 0.86,
      reason: 'Rule-based domain/handle pattern match.',
      evidenceRefs: flagged.map((f) => f.sources[0]?.field || 'description'),
      reviewStatus: 'unreviewed',
      modelVersion: DEMO_MODEL_VERSION,
      createdAt: nowIso,
    });
  }

  // Payment destination
  const upis = entities.filter((e) => e.type === 'upi');
  if (upis.length > 0) {
    insights.push({
      id: `ins-${targetCase.caseId}-upi`,
      caseId: targetCase.caseId,
      title: 'Payment destination (UPI VPA) identified',
      explanation: `Extracted UPI ID(s): ${upis.map((u) => u.normalizedValue).join(', ')}. Consider requesting beneficiary bank KYC details.`,
      severity: 'notable',
      confidence: 0.92,
      reason: 'UPI VPA format matched in case text/suspect info.',
      evidenceRefs: upis.map((u) => u.sources[0]?.field || 'suspect'),
      reviewStatus: 'unreviewed',
      modelVersion: DEMO_MODEL_VERSION,
      createdAt: nowIso,
    });
  }

  // Tampered evidence warning
  const tampered = targetCase.evidence.filter((e) => e.integrityStatus === 'mismatch');
  if (tampered.length > 0) {
    insights.push({
      id: `ins-${targetCase.caseId}-tamper`,
      caseId: targetCase.caseId,
      title: 'Evidence integrity mismatch detected',
      explanation: `${tampered.map((t) => t.fileName).join(', ')} failed SHA-256 verification. Review custody log before relying on this file.`,
      severity: 'important',
      confidence: 1.0,
      reason: 'SHA-256 hash comparison mismatch.',
      evidenceRefs: tampered.map((t) => t.id),
      reviewStatus: 'unreviewed',
      modelVersion: DEMO_MODEL_VERSION,
      createdAt: nowIso,
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: `ins-${targetCase.caseId}-base`,
      caseId: targetCase.caseId,
      title: 'Initial intake narrative reviewed',
      explanation: 'No cross-case entity overlaps were found yet. Add chat logs or transaction details to deepen automated extraction.',
      severity: 'info',
      confidence: 0.72,
      reason: 'Baseline case scan completed.',
      evidenceRefs: ['description'],
      reviewStatus: 'unreviewed',
      modelVersion: DEMO_MODEL_VERSION,
      createdAt: nowIso,
    });
  }

  return insights;
}
