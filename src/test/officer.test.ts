import { beforeEach, describe, expect, it } from 'vitest';
import { sanitizeCaseForCitizen } from '@/services';
import { defangUrl, mockExtractEntities } from '@/services/mock/ai/deterministicAiMock';
import { loadMockDb, resetMockDb, SEED_CITIZEN_USER, SEED_OFFICER_USER } from '@/services/mock/mockDb';
import { custodyService } from '@/services/officer/custodyService';
import {
  createEncryptedExportPackage,
  verifyEncryptedExportPackage,
} from '@/services/officer/exportCrypto';
import { officerCaseService } from '@/services/officer/officerCaseService';
import {
  computePriorityScore,
  isStatusTransitionAllowed,
} from '@/services/officer/priorityUtils';

describe('Officer & AI Unit Tests', () => {
  beforeEach(() => {
    localStorage.clear();
    custodyService.clearAllForReset();
    resetMockDb();
  });

  it('enforces custodyService append-only immutability (no update or delete)', () => {
    const keys = Object.keys(custodyService);
    expect(keys).not.toContain('update');
    expect(keys).not.toContain('delete');
    expect(keys).not.toContain('remove');
    expect(typeof custodyService.append).toBe('function');
    expect(typeof custodyService.read).toBe('function');
    expect(typeof custodyService.verifyChain).toBe('function');
  });

  it('appends hash-chained custody entries and detects tampering', async () => {
    await custodyService.append({
      caseId: 'HS-TEST-CHAIN',
      action: 'UPLOADED',
      actorId: 'u1',
      actorRole: 'citizen',
      actorName: 'Ananya',
      details: { file: 'a.png' },
    });
    await custodyService.append({
      caseId: 'HS-TEST-CHAIN',
      action: 'VIEWED',
      actorId: 'o1',
      actorRole: 'officer',
      actorName: 'Inspector Verma',
    });

    const ok = await custodyService.verifyChain('HS-TEST-CHAIN');
    expect(ok.status).toBe('intact');
    expect(ok.totalEntries).toBe(2);

    custodyService.devSimulateTamper('HS-TEST-CHAIN');
    const broken = await custodyService.verifyChain('HS-TEST-CHAIN');
    expect(broken.status).toBe('broken');
    expect(broken.brokenAtIndex).toBe(0);
  });

  it('computes priority score with explainable breakdown and validates status transitions', () => {
    const db = loadMockDb();
    const target = db.cases[0];
    const prio = computePriorityScore(target);
    expect(prio.score).toBeGreaterThan(0);
    expect(prio.breakdown.length).toBeGreaterThan(0);

    expect(isStatusTransitionAllowed('submitted', 'case_created')).toBe(true);
    expect(isStatusTransitionAllowed('withdrawn', 'in_progress')).toBe(false);
    expect(isStatusTransitionAllowed('resolved', 'resolved')).toBe(false);
  });

  it('encrypts and verifies .hsx package round trip and rejects wrong passphrase', async () => {
    const pkg = await createEncryptedExportPackage({
      files: [{ name: 'report.txt', data: 'Official investigation summary' }],
      manifestMeta: {
        caseId: 'HS-2026-004821',
        exportedAt: new Date().toISOString(),
        exportedBy: 'Inspector Verma',
        purpose: 'Court docket',
        recipient: 'Magistrate',
        caseRef: 'HS-2026-004821',
        custodyHeadHash: 'abc123',
      },
      passphrase: 'SuperStrongPassphrase!123',
    });

    const verified = await verifyEncryptedExportPackage(pkg.rawText, 'SuperStrongPassphrase!123');
    expect(verified.status).toBe('intact');
    expect(verified.manifest.files).toHaveLength(1);

    await expect(
      verifyEncryptedExportPackage(pkg.rawText, 'WrongPassphrase!123')
    ).rejects.toThrow();
  });

  it('strips internal officer and AI fields from citizen-facing case objects', () => {
    const db = loadMockDb();
    const ext = {
      ...db.cases[0],
      assignedOfficerId: SEED_OFFICER_USER.id,
      aiSummary: 'Secret AI summary',
      notes: [
        {
          id: 'n1',
          caseId: db.cases[0].caseId,
          authorId: SEED_OFFICER_USER.id,
          authorName: 'Inspector Verma',
          content: 'Internal officer note',
          visibility: 'internal' as const,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    const citizenCase = sanitizeCaseForCitizen(ext);
    expect(citizenCase.assignedOfficer).toBe('Assigned');
    expect((citizenCase as unknown as Record<string, unknown>).notes).toBeUndefined();
    expect((citizenCase as unknown as Record<string, unknown>).aiSummary).toBeUndefined();
    expect((citizenCase as unknown as Record<string, unknown>).assignedOfficerId).toBeUndefined();
  });

  it('extracts and defangs entities deterministically', () => {
    const db = loadMockDb();
    const entities = mockExtractEntities(db.cases[0]);
    const types = new Set(entities.map((e) => e.type));
    expect(types.has('phone')).toBe(true);
    expect(types.has('upi')).toBe(true);
    expect(types.has('url')).toBe(true);
    expect(defangUrl('http://secure-bank-verify.xyz/login')).toBe(
      'hxxp://secure-bank-verify[.]xyz/login'
    );
  });

  it('syncs officer info request to citizen case status and keeps internal notes isolated', async () => {
    const db = loadMockDb();
    const cid = db.cases[0].caseId;
    await officerCaseService.addNote(cid, 'Internal secret note', SEED_OFFICER_USER);
    await officerCaseService.sendInfoRequest(
      cid,
      'Please upload bank statement PDF',
      ['Bank PDF'],
      undefined,
      SEED_OFFICER_USER
    );

    const updatedDb = loadMockDb();
    const ext = updatedDb.cases.find((c) => c.caseId === cid)!;
    const citizenView = sanitizeCaseForCitizen(ext);
    expect(citizenView.status).toBe('info_required');
    expect(citizenView.timeline.some((t) => t.requiresAction)).toBe(true);
    expect((citizenView as unknown as Record<string, unknown>).notes).toBeUndefined();
    expect(SEED_CITIZEN_USER.role).toBe('citizen');
  });
});
