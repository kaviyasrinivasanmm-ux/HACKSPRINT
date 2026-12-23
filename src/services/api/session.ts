/**
 * Token & session storage module.
 * SECURITY NOTE: In production, authentication tokens should be stored in
 * Secure, HttpOnly, SameSite=Strict cookies managed by the backend rather than
 * browser storage. This isolated module exists to support the mock and SPA dev flows.
 */

const TOKEN_KEY = 'hacksprint-session-token';
const SESSION_PERSIST_KEY = 'hacksprint-session-persist';

export const sessionManager = {
  getToken(): string | null {
    try {
      return (
        sessionStorage.getItem(TOKEN_KEY) ||
        localStorage.getItem(TOKEN_KEY) ||
        null
      );
    } catch {
      return null;
    }
  },

  setToken(token: string, rememberMe = true): void {
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
      if (rememberMe) {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(SESSION_PERSIST_KEY, 'true');
      } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.setItem(SESSION_PERSIST_KEY, 'false');
      }
    } catch {
      // ignore storage errors
    }
  },

  clearToken(): void {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(SESSION_PERSIST_KEY);
    } catch {
      // ignore
    }
  },
};

