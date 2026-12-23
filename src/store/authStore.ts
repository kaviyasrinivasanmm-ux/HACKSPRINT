import { create } from 'zustand';
import { sessionManager } from '@/services/api/session';
import { authService } from '@/services';
import type { User, UserRole } from '@/shared/types/models';

const USER_STORAGE_KEY = 'hacksprint-auth-user';
const SELECTED_ROLE_KEY = 'hacksprint-login-role';

function loadStoredUser(): User | null {
  try {
    const token = sessionManager.getToken();
    if (!token) return null;
    const raw =
      sessionStorage.getItem(USER_STORAGE_KEY) ||
      localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function loadSelectedRole(): UserRole {
  try {
    const raw = sessionStorage.getItem(SELECTED_ROLE_KEY);
    return raw === 'officer' ? 'officer' : 'citizen';
  } catch {
    return 'citizen';
  }
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  selectedLoginRole: UserRole;
  logoutNotice: string | null;
  setSelectedLoginRole: (role: UserRole) => void;
  setSession: (user: User, rememberMe?: boolean) => void;
  updateUser: (user: User) => void;
  logout: (notice?: string) => Promise<void>;
  clearLogoutNotice: () => void;
  syncFromStorage: () => void;
}

const initialUser = loadStoredUser();

export const useAuthStore = create<AuthState>((set) => ({
  user: initialUser,
  isAuthenticated: Boolean(initialUser && sessionManager.getToken()),
  selectedLoginRole: loadSelectedRole(),
  logoutNotice: null,

  setSelectedLoginRole: (role) => {
    try {
      sessionStorage.setItem(SELECTED_ROLE_KEY, role);
    } catch {
      // ignore
    }
    set({ selectedLoginRole: role });
  },

  setSession: (user, rememberMe = true) => {
    try {
      const json = JSON.stringify(user);
      sessionStorage.setItem(USER_STORAGE_KEY, json);
      if (rememberMe) {
        localStorage.setItem(USER_STORAGE_KEY, json);
      } else {
        localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
    set({ user, isAuthenticated: true, logoutNotice: null });
  },

  updateUser: (user) => {
    try {
      const json = JSON.stringify(user);
      sessionStorage.setItem(USER_STORAGE_KEY, json);
      if (localStorage.getItem(USER_STORAGE_KEY)) {
        localStorage.setItem(USER_STORAGE_KEY, json);
      }
    } catch {
      // ignore
    }
    set({ user });
  },

  logout: async (notice = 'You have been logged out.') => {
    await authService.logout();
    try {
      sessionStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // ignore
    }
    set({ user: null, isAuthenticated: false, logoutNotice: notice });
  },

  clearLogoutNotice: () => set({ logoutNotice: null }),

  syncFromStorage: () => {
    const token = sessionManager.getToken();
    const user = loadStoredUser();
    set({
      user: token ? user : null,
      isAuthenticated: Boolean(token && user),
    });
  },
}));

