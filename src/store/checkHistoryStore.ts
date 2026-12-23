import { create } from 'zustand';
import type { AnalysisResult, ContentCheck, ContentInputType } from '@/shared/types/models';

const HISTORY_STORAGE_KEY = 'hacksprint-check-history-v1';

export interface CheckFormDrafts {
  url: string;
  imageFileName: string;
  imageDataUrl: string;
  emailSender: string;
  emailSubject: string;
  emailBody: string;
  smsChannel: 'sms' | 'whatsapp';
  smsSender: string;
  smsBody: string;
  smsImageName: string;
  smsImageDataUrl: string;
}

const INITIAL_FORM_DRAFTS: CheckFormDrafts = {
  url: '',
  imageFileName: '',
  imageDataUrl: '',
  emailSender: '',
  emailSubject: '',
  emailBody: '',
  smsChannel: 'sms',
  smsSender: '',
  smsBody: '',
  smsImageName: '',
  smsImageDataUrl: '',
};

function loadSavedHistory(): ContentCheck[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ContentCheck[]) : [];
  } catch {
    return [];
  }
}

function persistHistory(items: ContentCheck[]) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, 30)));
  } catch {
    // ignore
  }
}

interface CheckHistoryState {
  activeInputType: ContentInputType;
  formDrafts: CheckFormDrafts;
  saveToHistoryEnabled: boolean;
  sessionResults: Record<string, AnalysisResult>;
  savedHistory: ContentCheck[];
  setActiveInputType: (type: ContentInputType) => void;
  updateFormDrafts: (patch: Partial<CheckFormDrafts>) => void;
  setSaveToHistoryEnabled: (enabled: boolean) => void;
  recordResult: (result: AnalysisResult) => void;
  saveResultToHistory: (result: AnalysisResult) => void;
  markHandled: (resultId: string, outcome: ContentCheck['handledOutcome'], linkedCaseId?: string) => void;
  getResultById: (id: string) => AnalysisResult | undefined;
  clearHistory: () => void;
  resetSession: () => void;
}

export const useCheckHistoryStore = create<CheckHistoryState>((set, get) => ({
  activeInputType: 'url',
  formDrafts: { ...INITIAL_FORM_DRAFTS },
  saveToHistoryEnabled: false, // Privacy-first default: off unless user opts in
  sessionResults: {},
  savedHistory: loadSavedHistory(),

  setActiveInputType: (activeInputType) => set({ activeInputType }),

  updateFormDrafts: (patch) =>
    set((state) => ({
      formDrafts: { ...state.formDrafts, ...patch },
    })),

  setSaveToHistoryEnabled: (saveToHistoryEnabled) => set({ saveToHistoryEnabled }),

  recordResult: (result) => {
    set((state) => {
      const nextSession = { ...state.sessionResults, [result.id]: result };
      let nextSaved = state.savedHistory;
      if (state.saveToHistoryEnabled) {
        const entry: ContentCheck = {
          id: result.id,
          inputType: result.inputType,
          result,
          createdAt: result.createdAt,
        };
        nextSaved = [entry, ...state.savedHistory.filter((h) => h.id !== result.id)];
        persistHistory(nextSaved);
      }
      return { sessionResults: nextSession, savedHistory: nextSaved };
    });
  },

  saveResultToHistory: (result) => {
    set((state) => {
      const exists = state.savedHistory.some((h) => h.id === result.id);
      if (exists) return state;
      const entry: ContentCheck = {
        id: result.id,
        inputType: result.inputType,
        result,
        createdAt: result.createdAt,
      };
      const nextSaved = [entry, ...state.savedHistory];
      persistHistory(nextSaved);
      return { savedHistory: nextSaved };
    });
  },

  markHandled: (resultId, outcome, linkedCaseId) => {
    set((state) => {
      const existing = state.savedHistory.find((h) => h.id === resultId);
      const res = state.sessionResults[resultId] || existing?.result;
      if (!res) return state;

      const updatedEntry: ContentCheck = {
        id: resultId,
        inputType: res.inputType,
        result: res,
        handledOutcome: outcome,
        linkedCaseId,
        createdAt: res.createdAt,
      };

      const nextSaved = [
        updatedEntry,
        ...state.savedHistory.filter((h) => h.id !== resultId),
      ];
      persistHistory(nextSaved);
      return { savedHistory: nextSaved };
    });
  },

  getResultById: (id) => {
    const state = get();
    return (
      state.sessionResults[id] ||
      state.savedHistory.find((h) => h.id === id)?.result
    );
  },

  clearHistory: () => {
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // ignore
    }
    set({ savedHistory: [] });
  },

  resetSession: () =>
    set({
      formDrafts: { ...INITIAL_FORM_DRAFTS },
      sessionResults: {},
    }),
}));

