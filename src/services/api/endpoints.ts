export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    GOOGLE_LOGIN: '/auth/google',
    REGISTER: '/auth/register',
    VERIFY_OTP: '/auth/verify-otp',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
    LOGOUT: '/auth/logout',
  },
  USER: {
    ME: '/users/me',
    UPDATE_PROFILE: '/users/me',
    CHANGE_PASSWORD: '/users/me/password',
    EXPORT_DATA: '/users/me/export',
    DELETE_ACCOUNT: '/users/me',
  },
  CHECKS: {
    ANALYZE: '/checks',
    LIST: '/checks',
    DETAIL: (id: string) => `/checks/${id}`,
  },
  COMPLAINTS: {
    SUBMIT: '/complaints',
  },
  EVIDENCE: {
    UPLOAD: '/evidence/upload',
  },
  CASES: {
    LIST: '/cases',
    DETAIL: (caseId: string) => `/cases/${caseId}`,
    RESPOND_INFO: (caseId: string) => `/cases/${caseId}/respond`,
    ADD_EVIDENCE: (caseId: string) => `/cases/${caseId}/evidence`,
    WITHDRAW: (caseId: string) => `/cases/${caseId}/withdraw`,
    CONTACT_SUPPORT: (caseId: string) => `/cases/${caseId}/support`,
  },
  NOTIFICATIONS: {
    LIST: '/notifications',
    MARK_READ: (id: string) => `/notifications/${id}/read`,
    MARK_ALL_READ: '/notifications/read-all',
    DELETE: (id: string) => `/notifications/${id}`,
  },
} as const;

