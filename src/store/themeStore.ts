import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';
export type TextSizeMode = 'normal' | 'large';

const THEME_STORAGE_KEY = 'hacksprint-theme';
const TEXT_SIZE_KEY = 'hacksprint-text-size';
const REDUCED_MOTION_KEY = 'hacksprint-reduced-motion';

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);

  if (isDark) {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
}

function getInitialTheme(): ThemeMode {
  if (typeof localStorage === 'undefined') return 'system';
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  return 'system';
}

function getInitialTextSize(): TextSizeMode {
  if (typeof localStorage === 'undefined') return 'normal';
  return localStorage.getItem(TEXT_SIZE_KEY) === 'large' ? 'large' : 'normal';
}

function getInitialReducedMotion(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(REDUCED_MOTION_KEY) === 'true';
}

interface ThemeState {
  theme: ThemeMode;
  textSize: TextSizeMode;
  reducedMotion: boolean;
  setTheme: (theme: ThemeMode) => void;
  cycleTheme: () => void;
  setTextSize: (size: TextSizeMode) => void;
  setReducedMotion: (reduced: boolean) => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: getInitialTheme(),
  textSize: getInitialTextSize(),
  reducedMotion: getInitialReducedMotion(),

  setTheme: (theme) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
    applyThemeToDom(theme);
    set({ theme });
  },

  cycleTheme: () => {
    const current = get().theme;
    const next: ThemeMode =
      current === 'system' ? 'light' : current === 'light' ? 'dark' : 'system';
    get().setTheme(next);
  },

  setTextSize: (textSize) => {
    try {
      localStorage.setItem(TEXT_SIZE_KEY, textSize);
    } catch {
      // ignore
    }
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('text-size-large', textSize === 'large');
    }
    set({ textSize });
  },

  setReducedMotion: (reducedMotion) => {
    try {
      localStorage.setItem(REDUCED_MOTION_KEY, String(reducedMotion));
    } catch {
      // ignore
    }
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('reduce-motion', reducedMotion);
    }
    set({ reducedMotion });
  },
}));

