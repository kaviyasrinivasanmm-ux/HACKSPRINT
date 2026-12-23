import type { CaseStatus } from '@/shared/types/models';

export interface CaseStatusMetadata {
  status: CaseStatus;
  label: string;
  shortLabel: string;
  colorTone: 'info' | 'warning' | 'success' | 'danger' | 'neutral';
  iconName: 'Send' | 'FileCheck' | 'Search' | 'ShieldAlert' | 'AlertCircle' | 'CheckCircle2' | 'XCircle' | 'Ban';
  explanation: string;
  expectedNextStep: string;
  trackerStageIndex: number; // 0..5 for standard pipeline, -1 for terminal withdrawn/rejected
}

export const CASE_STATUS_META: Record<CaseStatus, CaseStatusMetadata> = {
  submitted: {
    status: 'submitted',
    label: 'Submitted',
    shortLabel: 'Submitted',
    colorTone: 'info',
    iconName: 'Send',
    explanation: 'Your complaint has been received by the HACKSPRINT Citizen Portal.',
    expectedNextStep: 'Your case will be assigned a formal intake review shortly.',
    trackerStageIndex: 0,
  },
  case_created: {
    status: 'case_created',
    label: 'Case Created',
    shortLabel: 'Case Created',
    colorTone: 'info',
    iconName: 'FileCheck',
    explanation: 'Your official Case ID has been generated and your evidence is securely logged.',
    expectedNextStep: 'An intake coordinator will review the details of your report.',
    trackerStageIndex: 1,
  },
  under_review: {
    status: 'under_review',
    label: 'Under Review',
    shortLabel: 'Under Review',
    colorTone: 'info',
    iconName: 'Search',
    explanation: 'Your report and uploaded evidence are currently being reviewed for completeness.',
    expectedNextStep: 'Once verified, your case will move to active investigation.',
    trackerStageIndex: 2,
  },
  in_progress: {
    status: 'in_progress',
    label: 'Investigation In Progress',
    shortLabel: 'In Progress',
    colorTone: 'warning',
    iconName: 'ShieldAlert',
    explanation: 'The cyber investigation team is actively reviewing your case.',
    expectedNextStep: 'You will be notified here if any additional details are needed.',
    trackerStageIndex: 3,
  },
  info_required: {
    status: 'info_required',
    label: 'Additional Info Required',
    shortLabel: 'Action Needed',
    colorTone: 'warning',
    iconName: 'AlertCircle',
    explanation: 'Investigators need a bit more information or clarification from you to proceed.',
    expectedNextStep: 'Please respond using the action card below.',
    trackerStageIndex: 4,
  },
  resolved: {
    status: 'resolved',
    label: 'Resolved / Closed',
    shortLabel: 'Resolved',
    colorTone: 'success',
    iconName: 'CheckCircle2',
    explanation: 'This case has been completed and closed.',
    expectedNextStep: 'You can still view or download your case summary at any time.',
    trackerStageIndex: 5,
  },
  withdrawn: {
    status: 'withdrawn',
    label: 'Withdrawn',
    shortLabel: 'Withdrawn',
    colorTone: 'neutral',
    iconName: 'XCircle',
    explanation: 'You withdrew this complaint.',
    expectedNextStep: 'No further action is being taken on this case.',
    trackerStageIndex: -1,
  },
  rejected: {
    status: 'rejected',
    label: 'Closed — Not Actionable',
    shortLabel: 'Closed',
    colorTone: 'danger',
    iconName: 'Ban',
    explanation: 'This report could not be processed further due to insufficient or outside-scope details.',
    expectedNextStep: 'You may contact support or submit a new report with additional evidence.',
    trackerStageIndex: -1,
  },
};

export const TRACKER_STAGES: { status: CaseStatus; label: string }[] = [
  { status: 'submitted', label: 'Submitted' },
  { status: 'case_created', label: 'Case Created' },
  { status: 'under_review', label: 'Under Review' },
  { status: 'in_progress', label: 'Investigation In Progress' },
  { status: 'info_required', label: 'Additional Info Required' },
  { status: 'resolved', label: 'Resolved / Closed' },
];

export const WITHDRAWABLE_STATUSES: CaseStatus[] = [
  'submitted',
  'case_created',
  'under_review',
  'info_required',
];

