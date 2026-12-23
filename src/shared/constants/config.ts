export const APP_CONFIG = {
  appName: 'HACKSPRINT',
  emergencyHelpline: import.meta.env.VITE_EMERGENCY_HELPLINE || '1930',
  emergencyPortalUrl: import.meta.env.VITE_EMERGENCY_PORTAL_URL || 'https://cybercrime.gov.in',
  useMock: import.meta.env.VITE_USE_MOCK !== 'false',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  aiBaseUrl: import.meta.env.VITE_AI_BASE_URL || 'http://localhost:8001',
  useAiMock: import.meta.env.VITE_USE_AI_MOCK !== 'false',
  aiFallbackToMock: import.meta.env.VITE_AI_FALLBACK_TO_MOCK !== 'false',
  enableDevTools: import.meta.env.DEV && import.meta.env.VITE_DEV_TOOLS !== 'false',
  mockLatencyMinMs: import.meta.env.VITE_MOCK_LATENCY
    ? Number(import.meta.env.VITE_MOCK_LATENCY)
    : 0,
  mockLatencyMaxMs: import.meta.env.VITE_MOCK_LATENCY
    ? Number(import.meta.env.VITE_MOCK_LATENCY)
    : 120,
  inactivityTimeoutMs: 15 * 60 * 1000, // Citizen 15 minutes
  officerInactivityTimeoutMs:
    Number(import.meta.env.VITE_OFFICER_INACTIVITY_MINUTES || 10) * 60 * 1000,
  inactivityWarningMs: 60 * 1000, // 1 minute warning
  overdueCaseDays: Number(import.meta.env.VITE_OVERDUE_CASE_DAYS || 5),
} as const;

export const EVIDENCE_LIMITS = {
  maxFileSizeBytes: 25 * 1024 * 1024, // 25MB
  maxFileSizeLabel: '25MB',
  maxFiles: 10,
  maxTotalSizeBytes: 100 * 1024 * 1024, // 100MB
  maxTotalSizeLabel: '100MB',
  acceptedExtensions: [
    '.jpg', '.jpeg', '.png', '.webp',
    '.pdf', '.docx', '.txt',
    '.mp3', '.wav', '.m4a',
    '.mp4', '.mov', '.log',
  ],
  acceptedMimeTypes: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/mp4',
    'audio/x-m4a',
    'video/mp4',
    'video/quicktime',
  ],
} as const;

export const CHECK_IMAGE_LIMITS = {
  maxFileSizeBytes: 10 * 1024 * 1024, // 10MB
  maxFileSizeLabel: '10MB',
  acceptedExtensions: ['.jpg', '.jpeg', '.png', '.webp'],
  acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
} as const;

export const AVATAR_LIMITS = {
  maxFileSizeBytes: 2 * 1024 * 1024, // 2MB
  maxFileSizeLabel: '2MB',
  acceptedMimeTypes: ['image/jpeg', 'image/png'],
} as const;
