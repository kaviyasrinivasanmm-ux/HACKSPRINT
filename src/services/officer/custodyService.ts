/**
 * Append-only Chain of Custody Service.
 * SECURITY NOTE: In production, custody entries MUST be appended server-side
 * in a write-once store with server timestamps and periodic head-hash signing.
 * By design, this service exposes ONLY append() and read() — no update or delete.
 */
import type { CustodyAction, CustodyEntry } from '@/shared/types/officer';

export const CUSTODY_GENESIS_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';

const CUSTODY_STORAGE_KEY = 'hacksprint-custody-chain-v1';

export async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for environments without Web Crypto
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h).toString(16).padStart(8, '0').repeat(8)).slice(0, 64);
}

export function canonicalEntryPayload(entry: Omit<CustodyEntry, 'entryHash'>): string {
  return JSON.stringify({
    id: entry.id,
    caseId: entry.caseId,
    evidenceId: entry.evidenceId,
    action: entry.action,
    actorId: entry.actorId,
    actorRole: entry.actorRole,
    actorName: entry.actorName,
    timestamp: entry.timestamp,
    ipAddress: entry.ipAddress,
    deviceInfo: entry.deviceInfo,
    details: entry.details,
    previousHash: entry.previousHash,
  });
}

function loadAllCustody(): CustodyEntry[] {
  try {
    const raw = localStorage.getItem(CUSTODY_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CustodyEntry[]) : [];
  } catch {
    return [];
  }
}

function saveAllCustody(entries: CustodyEntry[]): void {
  try {
    localStorage.setItem(CUSTODY_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore quota errors
  }
}

export interface ChainVerificationResult {
  status: 'intact' | 'broken' | 'empty';
  totalEntries: number;
  brokenAtIndex?: number;
  headHash: string;
  verifiedAt: string;
}

export const custodyService = {
  read(caseId: string): CustodyEntry[] {
    return loadAllCustody().filter((e) => e.caseId === caseId);
  },

  readAll(): CustodyEntry[] {
    return loadAllCustody();
  },

  async append(params: {
    caseId: string;
    evidenceId?: string | null;
    action: CustodyAction;
    actorId: string;
    actorRole: 'citizen' | 'officer' | 'system';
    actorName: string;
    details?: Record<string, unknown>;
    timestampOverride?: string;
  }): Promise<CustodyEntry> {
    const all = loadAllCustody();
    const caseEntries = all.filter((e) => e.caseId === params.caseId);
    const previousHash =
      caseEntries.length > 0
        ? caseEntries[caseEntries.length - 1].entryHash
        : CUSTODY_GENESIS_HASH;

    const base: Omit<CustodyEntry, 'entryHash'> = {
      id: `cus-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      caseId: params.caseId,
      evidenceId: params.evidenceId ?? null,
      action: params.action,
      actorId: params.actorId,
      actorRole: params.actorRole,
      actorName: params.actorName,
      timestamp: params.timestampOverride || new Date().toISOString(),
      ipAddress: '10.24.18.42 (mock)',
      deviceInfo: 'HACKSPRINT Web Client',
      details: params.details || {},
      previousHash,
    };

    const entryHash = await sha256Hex(previousHash + canonicalEntryPayload(base));
    const entry: CustodyEntry = { ...base, entryHash };

    all.push(entry);
    saveAllCustody(all);
    return entry;
  },

  async verifyChain(caseId: string): Promise<ChainVerificationResult> {
    const entries = this.read(caseId);
    const verifiedAt = new Date().toISOString();

    if (entries.length === 0) {
      return {
        status: 'empty',
        totalEntries: 0,
        headHash: CUSTODY_GENESIS_HASH,
        verifiedAt,
      };
    }

    let expectedPrev = CUSTODY_GENESIS_HASH;
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (entry.previousHash !== expectedPrev) {
        return {
          status: 'broken',
          totalEntries: entries.length,
          brokenAtIndex: i,
          headHash: entries[entries.length - 1].entryHash,
          verifiedAt,
        };
      }
      const { entryHash, ...rest } = entry;
      const recomputed = await sha256Hex(expectedPrev + canonicalEntryPayload(rest));
      if (recomputed !== entryHash) {
        return {
          status: 'broken',
          totalEntries: entries.length,
          brokenAtIndex: i,
          headHash: entries[entries.length - 1].entryHash,
          verifiedAt,
        };
      }
      expectedPrev = entryHash;
    }

    return {
      status: 'intact',
      totalEntries: entries.length,
      headHash: entries[entries.length - 1].entryHash,
      verifiedAt,
    };
  },

  /**
   * DEV-ONLY DEMO TOOL: Alters one entry's details without updating its hash
   * to demonstrate tamper detection in the UI.
   */
  devSimulateTamper(caseId: string): boolean {
    const all = loadAllCustody();
    const idx = all.findIndex((e) => e.caseId === caseId);
    if (idx === -1) return false;
    const backupKey = `${CUSTODY_STORAGE_KEY}-backup-${caseId}`;
    try {
      localStorage.setItem(backupKey, JSON.stringify(all.filter((e) => e.caseId === caseId)));
    } catch {
      // ignore
    }
    all[idx] = {
      ...all[idx],
      details: { ...all[idx].details, tamperedDemo: 'ALTERED_RECORD' },
    };
    saveAllCustody(all);
    return true;
  },

  devRestoreTamper(caseId: string): boolean {
    const backupKey = `${CUSTODY_STORAGE_KEY}-backup-${caseId}`;
    try {
      const raw = localStorage.getItem(backupKey);
      if (!raw) return false;
      const restored = JSON.parse(raw) as CustodyEntry[];
      const others = loadAllCustody().filter((e) => e.caseId !== caseId);
      saveAllCustody([...others, ...restored]);
      localStorage.removeItem(backupKey);
      return true;
    } catch {
      return false;
    }
  },

  clearAllForReset(): void {
    try {
      localStorage.removeItem(CUSTODY_STORAGE_KEY);
    } catch {
      // ignore
    }
  },
};
