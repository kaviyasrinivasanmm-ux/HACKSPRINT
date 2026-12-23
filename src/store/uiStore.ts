import { create } from 'zustand';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface UiState {
  toasts: ToastItem[];
  isOffline: boolean;
  sessionExpiredOpen: boolean;
  sessionExpiredReturnTo: string | null;
  inactivityWarningOpen: boolean;
  addToast: (toast: Omit<ToastItem, 'id'>) => string;
  removeToast: (id: string) => void;
  setOffline: (offline: boolean) => void;
  openSessionExpired: (returnTo?: string) => void;
  closeSessionExpired: () => void;
  setInactivityWarningOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  toasts: [],
  isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  sessionExpiredOpen: false,
  sessionExpiredReturnTo: null,
  inactivityWarningOpen: false,

  addToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts, { ...toast, id }],
    }));
    const duration = toast.durationMs ?? 4500;
    if (duration > 0 && typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      }, duration);
    }
    return id;
  },

  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),

  setOffline: (isOffline) => set({ isOffline }),

  openSessionExpired: (returnTo) =>
    set({
      sessionExpiredOpen: true,
      sessionExpiredReturnTo: returnTo ?? null,
    }),

  closeSessionExpired: () =>
    set({
      sessionExpiredOpen: false,
      sessionExpiredReturnTo: null,
    }),

  setInactivityWarningOpen: (inactivityWarningOpen) => set({ inactivityWarningOpen }),
}));

