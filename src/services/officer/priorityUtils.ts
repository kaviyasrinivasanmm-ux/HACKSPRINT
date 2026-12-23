import type { CaseStatus } from '@/shared/types/models';
import type { ExtendedCase } from '@/shared/types/officer';

export interface PriorityBreakdownItem {
  label: string;
  points: number;
}

export interface PriorityResult {
  score: number; // 0..100
  breakdown: PriorityBreakdownItem[];
}

/**
 * Computes an explainable priority score (0-100) for officer triage.
 * Formula:
 * - AI Risk Score contribution: up to 35 pts (riskScore * 0.35)
 * - Ongoing incident: +15 pts
 * - Financial loss: +15 pts (>= 50,000), +10 pts (>= 10,000), +5 pts (> 0)
 * - Minor involved: +15 pts
 * - Sensitive category (sextortion / harassment): +10 pts
 * - Case age without resolution: up to +10 pts (1 pt per day, max 10)
 */
export function computePriorityScore(c: ExtendedCase): PriorityResult {
  const breakdown: PriorityBreakdownItem[] = [];

  const riskPts = Math.round((c.aiRiskScore ?? 45) * 0.35);
  breakdown.push({ label: 'AI Risk Score', points: riskPts });

  if (c.complaint.isOngoing) {
    breakdown.push({ label: 'Ongoing incident', points: 15 });
  }

  const loss = c.complaint.financialLossAmount ?? 0;
  if (loss >= 50000) {
    breakdown.push({ label: 'High financial loss (≥50k)', points: 15 });
  } else if (loss >= 10000) {
    breakdown.push({ label: 'Financial loss (≥10k)', points: 10 });
  } else if (loss > 0) {
    breakdown.push({ label: 'Financial loss reported', points: 5 });
  }

  if (c.complaint.victimIsMinor) {
    breakdown.push({ label: 'Minor involved', points: 15 });
  }

  if (
    c.complaint.incidentType === 'sextortion' ||
    c.complaint.incidentType === 'online_harassment'
  ) {
    breakdown.push({ label: 'Sensitive category', points: 10 });
  }

  const ageDays = Math.max(
    0,
    Math.floor((Date.now() - new Date(c.submittedAt).getTime()) / 86400000)
  );
  const agePts = Math.min(10, ageDays);
  if (agePts > 0 && c.status !== 'resolved' && c.status !== 'withdrawn' && c.status !== 'rejected') {
    breakdown.push({ label: `Case age (${ageDays}d)`, points: agePts });
  }

  const total = Math.min(
    100,
    breakdown.reduce((acc, item) => acc + item.points, 0)
  );

  return { score: total, breakdown };
}

export const ALLOWED_STATUS_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  submitted: ['case_created', 'under_review', 'rejected'],
  case_created: ['under_review', 'in_progress', 'rejected'],
  under_review: ['in_progress', 'info_required', 'rejected'],
  in_progress: ['info_required', 'resolved', 'rejected'],
  info_required: ['in_progress', 'resolved', 'rejected'],
  resolved: ['in_progress'], // Reopen with note
  withdrawn: [],
  rejected: ['under_review'], // Reopen with note
};

export function isStatusTransitionAllowed(from: CaseStatus, to: CaseStatus): boolean {
  if (from === to) return false;
  return ALLOWED_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}
