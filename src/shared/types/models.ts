export type UserRole = 'citizen' | 'officer' | 'supervisor' | 'admin';

export interface User {
  id: string;
  username: string;
  fullName: string;
  email: string;
  mobile: string;
  role: UserRole;
  badgeId?: string;
  rank?: string;
  station?: string;
  department?: string;
  avatarUrl?: string;
  dob?: string;
  state?: string;
  city?: string;
  address?: string;
  emergencyContact?: {
    name: string;
    relation: string;
    phone: string;
  };
  emailVerified: boolean;
  mobileVerified: boolean;
  twoFactorEnabled?: boolean;
  memberSince: string;
}

export type ContentInputType = 'url' | 'image' | 'email' | 'sms';

export type ThreatType =
  | 'Phishing'
  | 'Fake/impersonation'
  | 'Financial scam'
  | 'Malware link'
  | 'Sextortion/blackmail'
  | 'Fake job/investment'
  | 'Lottery/prize scam'
  | 'Other suspicious'
  | 'None detected';

export type RiskLevel = 'low' | 'medium' | 'high' | 'needs_review';

export interface AnalysisIndicator {
  id: string;
  label: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
}

export interface AnalysisResult {
  id: string;
  inputType: ContentInputType;
  threatType: ThreatType;
  riskScore: number; // 0-100
  riskLevel: RiskLevel;
  confidence?: number; // 0-100
  extractedText?: string;
  indicators: AnalysisIndicator[];
  recommendation: 'safe' | 'suspicious' | 'needs_review';
  summary: string;
  createdAt: string;
  rawInputPreview: string;
  rawInputMeta?: {
    sender?: string;
    subject?: string;
    channel?: 'sms' | 'whatsapp';
    fileName?: string;
    imageDataUrl?: string;
  };
}

export interface ContentCheck {
  id: string;
  inputType: ContentInputType;
  result: AnalysisResult;
  handledOutcome?: 'blocked_avoided' | 'reported_as_case' | 'dismissed';
  linkedCaseId?: string;
  createdAt: string;
}

export type EvidenceTypeTag =
  | 'Screenshot'
  | 'Chat log'
  | 'Transaction proof'
  | 'Email'
  | 'Call recording'
  | 'Log file'
  | 'Other';

export type EvidenceUploadStatus = 'ready' | 'uploading' | 'failed' | 'rejected';

export interface Evidence {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  evidenceType: EvidenceTypeTag;
  caption?: string;
  uploadedAt: string;
  status: EvidenceUploadStatus;
  errorReason?: string;
  previewUrl?: string; // In-memory object URL or data URL (not persisted to localStorage)
  // Future AI module compatibility fields (not implemented in Citizen Portal)
  analysisStatus?: 'pending' | 'completed' | 'not_applicable';
  extractedEntities?: Record<string, string[]>;
}

export type CaseStatus =
  | 'submitted'
  | 'case_created'
  | 'under_review'
  | 'in_progress'
  | 'info_required'
  | 'resolved'
  | 'withdrawn'
  | 'rejected';

export interface TimelineEvent {
  id: string;
  caseId: string;
  type: 'status_change' | 'evidence_added' | 'info_requested' | 'citizen_response' | 'system';
  title: string;
  description: string;
  timestamp: string;
  requiresAction?: boolean;
  actionResolved?: boolean;
  // Future Officer Portal compatibility (never rendered in Citizen UI)
  internalActorId?: string;
  internalNotes?: string;
}

export interface SuspectInfo {
  names: string[];
  phones: string[];
  emails: string[];
  socialHandles: string[];
  urls: string[];
  bankOrUpiIds: string[];
  otherDetails?: string;
}

export interface Complaint {
  id?: string;
  idempotencyKey: string;
  // Step 1: Enrollment
  reporterName: string;
  reporterMobile: string;
  reporterEmail: string;
  reportingFor: 'myself' | 'someone_else';
  victimRelationship?: string;
  allowOfficerContact: boolean;
  preferredContactMethod: 'phone' | 'email' | 'sms';
  // Step 2: Incident Type & Description
  incidentType: string;
  incidentSubcategory?: string;
  incidentOtherText?: string;
  title: string;
  description: string;
  financialLossAmount?: number;
  financialLossCurrency?: string;
  platformOrApp?: string;
  transactionId?: string;
  isOngoing: boolean;
  // Step 3: Date, Time & Victim Info
  incidentDate: string;
  incidentTime?: string;
  incidentTimeUnknown: boolean;
  discoveryDate: string;
  country: string;
  state: string;
  city: string;
  victimName: string;
  victimAgeRange: string;
  victimContact: string;
  victimIsMinor: boolean;
  guardianContact?: string;
  // Step 4: Suspect Info
  suspectUnknown: boolean;
  suspect: SuspectInfo;
  // Step 5: Evidence
  evidence: Evidence[];
  // Metadata
  prefilledFromCheckId?: string;
}

export interface Case {
  caseId: string;
  title: string;
  category: string;
  subcategory?: string;
  status: CaseStatus;
  submittedAt: string;
  updatedAt: string;
  assignedOfficer: string; // "Pending" placeholder in Citizen Portal
  complaint: Complaint;
  timeline: TimelineEvent[];
  evidence: Evidence[];
  // Future AI / Officer compatibility fields (never rendered in Citizen UI)
  analysisStatus?: 'pending' | 'completed';
  extractedEntities?: Record<string, string[]>;
  internalPriority?: string;
}

export type NotificationType =
  | 'case_update'
  | 'action_required'
  | 'safety_alert'
  | 'system'
  | 'new_assignment'
  | 'citizen_response'
  | 'ai_completed'
  | 'integrity_alert'
  | 'task_due';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  relatedCaseId?: string;
}

export interface ApiError {
  status: number;
  code: string;
  message: string;
  details?: Record<string, string>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

