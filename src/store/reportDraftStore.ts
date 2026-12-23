import { create } from 'zustand';
import type { AnalysisResult, Complaint, Evidence, User } from '@/shared/types/models';

const DRAFT_STORAGE_KEY = 'hacksprint-report-draft-v1';

export function createEmptyComplaint(user?: User | null): Complaint {
  return {
    idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    reporterName: user?.fullName || '',
    reporterMobile: user?.mobile || '',
    reporterEmail: user?.email || '',
    reportingFor: 'myself',
    victimRelationship: '',
    allowOfficerContact: true,
    preferredContactMethod: 'phone',
    incidentType: '',
    incidentSubcategory: '',
    incidentOtherText: '',
    title: '',
    description: '',
    financialLossAmount: undefined,
    financialLossCurrency: 'INR',
    platformOrApp: '',
    transactionId: '',
    isOngoing: false,
    incidentDate: '',
    incidentTime: '',
    incidentTimeUnknown: false,
    discoveryDate: '',
    country: 'India',
    state: user?.state || '',
    city: user?.city || '',
    victimName: user?.fullName || '',
    victimAgeRange: '25-34',
    victimContact: user?.mobile || user?.email || '',
    victimIsMinor: false,
    guardianContact: '',
    suspectUnknown: false,
    suspect: {
      names: [],
      phones: [],
      emails: [],
      socialHandles: [],
      urls: [],
      bankOrUpiIds: [],
      otherDetails: '',
    },
    evidence: [],
  };
}

interface PersistedDraft {
  draft: Complaint;
  highestValidStep: number;
  currentStep: number;
  lastSavedAt: string;
}

function loadDraftFromStorage(): PersistedDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedDraft;
  } catch {
    return null;
  }
}

function saveDraftToStorage(payload: PersistedDraft) {
  try {
    // Strip in-memory previewUrls so we never persist binary blobs
    const sanitized: PersistedDraft = {
      ...payload,
      draft: {
        ...payload.draft,
        evidence: payload.draft.evidence.map((e) => ({
          ...e,
          previewUrl: undefined,
        })),
      },
    };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // ignore quota errors
  }
}

interface ReportDraftState {
  draft: Complaint;
  hasDraft: boolean;
  isDirty: boolean;
  highestValidStep: number; // 1..6
  currentStep: number;
  lastSavedAt: string | null;
  returnToReviewStep: boolean;
  initFromUser: (user?: User | null) => void;
  updateDraft: (patch: Partial<Complaint>, markDirty?: boolean) => void;
  setStep: (step: number) => void;
  markStepValid: (step: number) => void;
  setReturnToReviewStep: (val: boolean) => void;
  saveDraftNow: () => void;
  clearDraft: (user?: User | null) => void;
  prefillFromCheck: (result: AnalysisResult, user?: User | null) => void;
}

const stored = loadDraftFromStorage();

export const useReportDraftStore = create<ReportDraftState>((set, get) => ({
  draft: stored?.draft || createEmptyComplaint(null),
  hasDraft: Boolean(stored),
  isDirty: false,
  highestValidStep: stored?.highestValidStep || 1,
  currentStep: stored?.currentStep || 1,
  lastSavedAt: stored?.lastSavedAt || null,
  returnToReviewStep: false,

  initFromUser: (user) => {
    const state = get();
    if (state.hasDraft) return;
    set({
      draft: createEmptyComplaint(user),
    });
  },

  updateDraft: (patch, markDirty = true) => {
    set((state) => {
      const nextDraft = { ...state.draft, ...patch };
      return {
        draft: nextDraft,
        hasDraft: true,
        isDirty: markDirty ? true : state.isDirty,
      };
    });
  },

  setStep: (step) => set({ currentStep: step }),

  markStepValid: (step) =>
    set((state) => ({
      highestValidStep: Math.max(state.highestValidStep, Math.min(6, step + 1)),
    })),

  setReturnToReviewStep: (returnToReviewStep) => set({ returnToReviewStep }),

  saveDraftNow: () => {
    const state = get();
    const nowIso = new Date().toISOString();
    saveDraftToStorage({
      draft: state.draft,
      highestValidStep: state.highestValidStep,
      currentStep: state.currentStep,
      lastSavedAt: nowIso,
    });
    set({ hasDraft: true, isDirty: false, lastSavedAt: nowIso });
  },

  clearDraft: (user) => {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
    set({
      draft: createEmptyComplaint(user),
      hasDraft: false,
      isDirty: false,
      highestValidStep: 1,
      currentStep: 1,
      lastSavedAt: null,
      returnToReviewStep: false,
    });
  },

  prefillFromCheck: (result, user) => {
    const base = createEmptyComplaint(user);
    const threatToIncident: Record<string, string> = {
      Phishing: 'phishing',
      'Fake/impersonation': 'fake_impersonation',
      'Financial scam': 'financial_fraud',
      'Malware link': 'ransomware_malware',
      'Sextortion/blackmail': 'sextortion',
      'Fake job/investment': 'fake_job_investment',
      'Lottery/prize scam': 'financial_fraud',
      'Other suspicious': 'other',
      'None detected': 'other',
    };

    const indicatorSummary = result.indicators
      .map((i) => `- ${i.label}: ${i.description}`)
      .join('\n');

    const prefilledEvidence: Evidence[] = [];
    if (result.rawInputMeta?.imageDataUrl && result.rawInputMeta.fileName) {
      prefilledEvidence.push({
        id: `ev-chk-${Date.now()}`,
        fileName: result.rawInputMeta.fileName,
        mimeType: 'image/png',
        sizeBytes: 120000,
        sha256: 'precheck-screenshot-sha256-pending-verification',
        evidenceType: 'Screenshot',
        caption: 'Screenshot attached from Check Content',
        uploadedAt: new Date().toISOString(),
        status: 'ready',
        previewUrl: result.rawInputMeta.imageDataUrl,
      });
    }

    const prefilled: Complaint = {
      ...base,
      incidentType: threatToIncident[result.threatType] || 'other',
      incidentOtherText:
        threatToIncident[result.threatType] === 'other'
          ? `Suspicious ${result.inputType.toUpperCase()} content`
          : '',
      title: `Suspicious ${result.inputType.toUpperCase()} — ${result.threatType}`,
      description: [
        `Checked content (${result.inputType.toUpperCase()}):`,
        result.rawInputPreview,
        '',
        `Automated check findings (Risk ${result.riskScore}/100):`,
        indicatorSummary,
      ].join('\n'),
      platformOrApp:
        result.rawInputMeta?.channel === 'whatsapp'
          ? 'WhatsApp'
          : result.inputType.toUpperCase(),
      suspect: {
        ...base.suspect,
        emails: result.rawInputMeta?.sender?.includes('@')
          ? [result.rawInputMeta.sender]
          : [],
        phones:
          result.rawInputMeta?.sender && !result.rawInputMeta.sender.includes('@')
            ? [result.rawInputMeta.sender]
            : [],
        urls: result.inputType === 'url' ? [result.rawInputPreview] : [],
      },
      evidence: prefilledEvidence,
      prefilledFromCheckId: result.id,
    };

    set({
      draft: prefilled,
      hasDraft: true,
      isDirty: true,
      highestValidStep: 2,
      currentStep: 1,
    });
  },
}));

