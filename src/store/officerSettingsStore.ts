import { create } from 'zustand';

const STORAGE_KEY = 'hacksprint-officer-settings-v1';

export type GraphLayoutMode = 'force' | 'hierarchical' | 'radial';

interface OfficerSettingsData {
  aiConfidenceThreshold: number; // 0..100
  defaultGraphLayout: GraphLayoutMode;
  autoRunAnalysisOnOpen: boolean;
  maskSensitiveFieldsByDefault: boolean;
  inactivityLockMinutes: number;
}

const DEFAULTS: OfficerSettingsData = {
  aiConfidenceThreshold: 60,
  defaultGraphLayout: 'force',
  autoRunAnalysisOnOpen: false,
  maskSensitiveFieldsByDefault: true,
  inactivityLockMinutes: 10,
};

function loadSettings(): OfficerSettingsData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<OfficerSettingsData>) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

interface OfficerSettingsState extends OfficerSettingsData {
  updateSettings: (patch: Partial<OfficerSettingsData>) => void;
}

export const useOfficerSettingsStore = create<OfficerSettingsState>((set, get) => ({
  ...loadSettings(),

  updateSettings: (patch) => {
    const next = { ...get(), ...patch };
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          aiConfidenceThreshold: next.aiConfidenceThreshold,
          defaultGraphLayout: next.defaultGraphLayout,
          autoRunAnalysisOnOpen: next.autoRunAnalysisOnOpen,
          maskSensitiveFieldsByDefault: next.maskSensitiveFieldsByDefault,
          inactivityLockMinutes: next.inactivityLockMinutes,
        })
      );
    } catch {
      // ignore
    }
    set(patch);
  },
}));
