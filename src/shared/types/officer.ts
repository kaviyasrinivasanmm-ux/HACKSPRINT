import type { AnalysisResult, Case, Evidence, RiskLevel, TimelineEvent, User } from './models';

export type OfficerBadgeInfo = {
  badgeId: string;
  rank: string;
  station: string;
  department: string;
};

export interface Officer extends User {
  role: 'officer';
  badgeId: string;
  rank: string;
  station: string;
  department: string;
}

export type EntityType =
  | 'ip'
  | 'email'
  | 'phone'
  | 'bank_account'
  | 'upi'
  | 'domain'
  | 'url'
  | 'social_handle'
  | 'crypto_wallet'
  | 'person_org';

export interface EntitySourceRef {
  evidenceId?: string;
  field: string;
  start: number;
  end: number;
  snippet: string;
}

export type EntityReviewStatus = 'unreviewed' | 'confirmed' | 'dismissed';

export interface Entity {
  id: string;
  caseId: string;
  type: EntityType;
  rawValue: string;
  normalizedValue: string;
  confidence: number; // 0..1
  reason: string;
  sources: EntitySourceRef[];
  firstSeen: string;
  occurrences: number;
  flags: string[]; // e.g., 'disposable_email', 'shortener', 'lookalike_brand'
  reviewStatus: EntityReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  isManual?: boolean;
}

export type RelationType =
  | 'co-occurs-in-evidence'
  | 'same-entity-across-cases'
  | 'entity-linked-to-account'
  | 'domain-hosts-url'
  | 'sender-of'
  | 'same-victim-pattern'
  | 'temporal-proximity';

export interface EntityRelation {
  id: string;
  sourceId: string;
  targetId: string;
  type: RelationType;
  weight: number; // 0..1
  confidence: number; // 0..1
  evidenceRefs: string[];
  reason: string;
  dismissed?: boolean;
  linkedCaseId?: string;
}

export interface GraphNode {
  id: string;
  kind: 'case' | 'evidence' | 'entity' | 'linked_case';
  label: string;
  entityType?: EntityType;
  confidence?: number;
  evidenceId?: string;
  entityId?: string;
  linkedCaseId?: string;
  x?: number;
  y?: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relationType: RelationType;
  label: string;
  confidence: number;
  reason: string;
}

export type AiTimelineEventType =
  | 'contact'
  | 'message'
  | 'payment'
  | 'account-access'
  | 'discovery'
  | 'report'
  | 'evidence';

export interface AiTimelineEvent {
  id: string;
  caseId: string;
  timestamp: string;
  precision: 'exact' | 'approximate' | 'date-only';
  title: string;
  description: string;
  sourceRef: string;
  confidence: number;
  type: AiTimelineEventType;
  origin: 'generated' | 'officer';
  reviewStatus: 'unreviewed' | 'confirmed' | 'dismissed';
  changedFrom?: { timestamp: string; title: string; description: string };
  inconsistencyWarning?: string;
}

export interface AiInsight {
  id: string;
  caseId: string;
  title: string;
  explanation: string;
  severity: 'info' | 'notable' | 'important';
  confidence: number; // 0..1
  reason: string;
  evidenceRefs: string[];
  linkedCaseIds?: string[];
  reviewStatus: 'unreviewed' | 'accepted' | 'dismissed';
  acceptedBy?: string;
  acceptedAt?: string;
  addedToReport?: boolean;
  feedback?: 'useful' | 'not_useful';
  modelVersion: string;
  createdAt: string;
}

export interface AiJob {
  id: string;
  caseId: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  stageLabel: string;
  startedAt: string;
  finishedAt?: string;
  modelVersion: string;
  error?: string;
}

export type CustodyAction =
  | 'UPLOADED'
  | 'VIEWED'
  | 'DOWNLOADED'
  | 'HASH_VERIFIED'
  | 'HASH_MISMATCH_DETECTED'
  | 'ANNOTATED'
  | 'AI_ANALYSIS_RUN'
  | 'ENTITY_CONFIRMED'
  | 'SHARED_WITH_CITIZEN'
  | 'ADDED_TO_REPORT'
  | 'REPORT_FINALIZED'
  | 'EXPORTED'
  | 'ACCESS_DENIED'
  | 'STATUS_CHANGED'
  | 'ASSIGNED'
  | 'REVEALED_SENSITIVE_FIELD';

export interface CustodyEntry {
  id: string;
  caseId: string;
  evidenceId: string | null;
  action: CustodyAction;
  actorId: string;
  actorRole: 'citizen' | 'officer' | 'system';
  actorName: string;
  timestamp: string; // ISO-8601 UTC
  ipAddress: string; // mock
  deviceInfo: string; // mock
  details: Record<string, unknown>;
  previousHash: string;
  entryHash: string;
}

export interface EvidenceAnnotation {
  id: string;
  evidenceId: string;
  caseId: string;
  authorId: string;
  authorName: string;
  note: string;
  regionOrRange?: string;
  createdAt: string;
}

export interface CaseNote {
  id: string;
  caseId: string;
  authorId: string;
  authorName: string;
  content: string;
  visibility: 'internal'; // Always internal only
  createdAt: string;
  updatedAt?: string;
  edited?: boolean;
  editHistory?: { content: string; editedAt: string }[];
  deleted?: boolean;
  deleteReason?: string;
}

export interface Task {
  id: string;
  caseId: string;
  title: string;
  assigneeId: string;
  assigneeName: string;
  dueDate?: string;
  priority: 'low' | 'medium' | 'high';
  status: 'todo' | 'in_progress' | 'done';
  linkedRef?: string;
  createdAt: string;
}

export interface InfoRequest {
  id: string;
  caseId: string;
  message: string;
  requestedFileTypes: string[];
  dueDate?: string;
  createdBy: string;
  createdAt: string;
  respondedAt?: string;
}

export interface OfficerFinding {
  id: string;
  caseId: string;
  title: string;
  description: string;
  confidence: RiskLevel;
  linkedRefs: string[];
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface CaseLink {
  id: string;
  caseId: string;
  linkedCaseId: string;
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface ReportSection {
  id: string;
  key: string;
  title: string;
  enabled: boolean;
  content: string;
}

export interface Report {
  id: string;
  caseId: string;
  title: string;
  version: number;
  status: 'draft' | 'final';
  sections: ReportSection[];
  excludedSummary: { label: string; reason: string }[];
  createdBy: string;
  createdByBadge: string;
  createdAt: string;
  finalizedAt?: string;
  contentHash?: string;
}

export interface ExportPackage {
  id: string;
  caseId: string;
  exportedBy: string;
  exportedAt: string;
  recipient: string;
  purpose: string;
  caseRef: string;
  contentsSummary: string[];
  packageSha256: string;
  sizeBytes: number;
  overrideJustification?: string;
}

export interface AuditLogEntry {
  id: string;
  caseId?: string;
  action: CustodyAction | 'LOGIN' | 'LOGOUT' | 'EXPORT_AUDIT';
  actorId: string;
  actorName: string;
  timestamp: string;
  summary: string;
  details?: Record<string, unknown>;
}

export interface ExtendedEvidence extends Evidence {
  uploadedBy?: 'citizen' | 'officer';
  uploaderName?: string;
  sharedWithCitizen?: boolean;
  integrityStatus?: 'verified' | 'unverified' | 'mismatch';
  lastVerifiedAt?: string;
  textContent?: string; // Text body for chat logs, emails, or mock OCR
  tamperedForDemo?: boolean; // Dev-only flag to demonstrate hash mismatch
  exifSummary?: Record<string, string>;
}

export interface ExtendedCase extends Case {
  assignedOfficerId?: string;
  aiRiskScore?: number;
  aiRiskLevel?: RiskLevel;
  aiSummary?: string;
  aiModelVersion?: string;
  lastAnalyzedAt?: string;
  priorityScore?: number;
  hasNewCitizenResponse?: boolean;
  citizenPreCheckResult?: AnalysisResult;
  evidence: ExtendedEvidence[];
  timeline: TimelineEvent[];
  entities?: Entity[];
  relations?: EntityRelation[];
  aiTimeline?: AiTimelineEvent[];
  aiInsights?: AiInsight[];
  notes?: CaseNote[];
  tasks?: Task[];
  findings?: OfficerFinding[];
  caseLinks?: CaseLink[];
  infoRequests?: InfoRequest[];
  annotations?: EvidenceAnnotation[];
  graphPositions?: Record<string, { x: number; y: number }>;
  integrityStatus?: 'intact' | 'broken' | 'mismatch';
}

