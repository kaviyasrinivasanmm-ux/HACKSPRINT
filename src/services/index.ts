import { APP_CONFIG } from '@/shared/constants/config';
import { INCIDENT_TYPES } from '@/shared/constants/incidentTypes';
import { generateCaseId } from '@/shared/utils/validators';
import type {
  AnalysisResult,
  Case,
  CaseStatus,
  Complaint,
  ContentCheck,
  Evidence,
  Notification,
  PaginatedResponse,
  User,
  UserRole,
} from '@/shared/types/models';
import type { ExtendedCase } from '@/shared/types/officer';
import { aiRequest } from './ai/aiClient';
import { apiRequest, HttpApiError } from './api/client';
import { API_ENDPOINTS } from './api/endpoints';
import { sessionManager } from './api/session';
import {
  type AnalyzeContentInput,
  extractTextFromImageDataUrl,
  runContentAnalysisWithOcr,
} from './mock/contentAnalysisMock';
import { loadMockDb, resetMockDb, saveMockDb } from './mock/mockDb';
import { custodyService } from './officer/custodyService';

function delay(ms?: number): Promise<void> {
  const duration =
    ms ??
    Math.floor(
      APP_CONFIG.mockLatencyMinMs +
        Math.random() * (APP_CONFIG.mockLatencyMaxMs - APP_CONFIG.mockLatencyMinMs)
    );
  return new Promise((resolve) => window.setTimeout(resolve, duration));
}

/**
 * SECURITY: Whitelists ONLY citizen-safe fields so internal officer notes,
 * AI insights, entity graphs, custody chains, and officer personal info
 * are NEVER exposed to the Citizen module.
 */
export function sanitizeCaseForCitizen(ext: ExtendedCase): Case {
  return {
    caseId: ext.caseId,
    title: ext.title,
    category: ext.category,
    subcategory: ext.subcategory,
    status: ext.status,
    submittedAt: ext.submittedAt,
    updatedAt: ext.updatedAt,
    assignedOfficer: ext.assignedOfficerId ? 'Assigned' : 'Pending',
    complaint: ext.complaint,
    evidence: ext.evidence
      .filter((e) => e.uploadedBy !== 'officer' || e.sharedWithCitizen)
      .map((e) => ({
        id: e.id,
        fileName: e.fileName,
        mimeType: e.mimeType,
        sizeBytes: e.sizeBytes,
        sha256: e.sha256,
        evidenceType: e.evidenceType,
        caption: e.caption,
        uploadedAt: e.uploadedAt,
        status: e.status,
        errorReason: e.errorReason,
        previewUrl: e.previewUrl,
      })),
    timeline: ext.timeline.map((t) => ({
      id: t.id,
      caseId: t.caseId,
      type: t.type,
      title: t.title,
      description: t.description,
      timestamp: t.timestamp,
      requiresAction: t.requiresAction,
      actionResolved: t.actionResolved,
    })),
  };
}

export interface LoginPayload {
  identifier: string;
  password: string;
  role: UserRole;
  rememberMe?: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  mobile: string;
  username: string;
  password: string;
  dob?: string;
  state?: string;
  city?: string;
}

export const authService = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    if (!APP_CONFIG.useMock) {
      return apiRequest<AuthResponse>(API_ENDPOINTS.AUTH.LOGIN, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }

    await delay();
    const db = loadMockDb();
    const idLower = payload.identifier.trim().toLowerCase();
    const match = db.accounts.find(
      (a) =>
        (a.user.email.toLowerCase() === idLower ||
          a.user.username.toLowerCase() === idLower) &&
        a.passwordForMockOnly === payload.password &&
        a.user.role === payload.role
    );

    if (!match) {
      throw new HttpApiError({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Username or password is incorrect.',
      });
    }

    const token = `mock-jwt-${match.user.role}-${Date.now()}`;
    sessionManager.setToken(token, payload.rememberMe ?? true);
    return { token, user: match.user };
  },

  async googleLogin(role: UserRole, rememberMe = true): Promise<AuthResponse> {
    if (!APP_CONFIG.useMock) {
      return apiRequest<AuthResponse>(API_ENDPOINTS.AUTH.GOOGLE_LOGIN, {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
    }

    await delay(500);
    const db = loadMockDb();
    const target = db.accounts.find((a) => a.user.role === role);
    if (!target) {
      throw new HttpApiError({
        status: 404,
        code: 'ACCOUNT_NOT_FOUND',
        message: 'No account found for the selected role.',
      });
    }
    const token = `mock-google-jwt-${role}-${Date.now()}`;
    sessionManager.setToken(token, rememberMe);
    return { token, user: target.user };
  },

  async register(payload: RegisterPayload): Promise<{ maskedContact: string }> {
    if (!APP_CONFIG.useMock) {
      return apiRequest(API_ENDPOINTS.AUTH.REGISTER, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }

    await delay();
    const db = loadMockDb();
    const exists = db.accounts.some(
      (a) => a.user.email.toLowerCase() === payload.email.trim().toLowerCase()
    );
    if (exists) {
      throw new HttpApiError({
        status: 409,
        code: 'DUPLICATE_EMAIL',
        message: 'An account with this email already exists.',
      });
    }

    const newUser: User = {
      id: `usr-${Date.now()}`,
      username: payload.username.trim(),
      fullName: payload.fullName.trim(),
      email: payload.email.trim().toLowerCase(),
      mobile: payload.mobile.trim(),
      role: 'citizen',
      dob: payload.dob,
      state: payload.state,
      city: payload.city,
      emailVerified: true,
      mobileVerified: true,
      twoFactorEnabled: false,
      memberSince: new Date().toISOString(),
    };

    db.accounts.push({ user: newUser, passwordForMockOnly: payload.password });
    saveMockDb(db);

    return { maskedContact: newUser.mobile };
  },

  async verifyOtp(otp: string): Promise<{ verified: boolean }> {
    if (!APP_CONFIG.useMock) {
      return apiRequest(API_ENDPOINTS.AUTH.VERIFY_OTP, {
        method: 'POST',
        body: JSON.stringify({ otp }),
      });
    }
    await delay(300);
    if (otp !== '123456') {
      throw new HttpApiError({
        status: 400,
        code: 'INVALID_OTP',
        message: 'The verification code is incorrect. Use 123456 for demo.',
      });
    }
    return { verified: true };
  },

  async requestPasswordReset(identifier: string): Promise<{ sent: boolean }> {
    if (!APP_CONFIG.useMock) {
      return apiRequest(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
    }
    await delay();
    return { sent: Boolean(identifier.trim()) };
  },

  async resetPassword(identifier: string, newPassword: string): Promise<{ reset: boolean }> {
    if (!APP_CONFIG.useMock) {
      return apiRequest(API_ENDPOINTS.AUTH.RESET_PASSWORD, {
        method: 'POST',
        body: JSON.stringify({ identifier, newPassword }),
      });
    }
    await delay();
    const db = loadMockDb();
    const idLower = identifier.trim().toLowerCase();
    const account = db.accounts.find(
      (a) => a.user.email.toLowerCase() === idLower || a.user.mobile === identifier.trim()
    );
    if (account) {
      account.passwordForMockOnly = newPassword;
      saveMockDb(db);
    }
    return { reset: true };
  },

  async logout(): Promise<void> {
    if (!APP_CONFIG.useMock) {
      try {
        await apiRequest(API_ENDPOINTS.AUTH.LOGOUT, { method: 'POST' });
      } catch {
        // ignore
      }
    }
    sessionManager.clearToken();
  },
};

export const userService = {
  async updateProfile(userId: string, patch: Partial<User>): Promise<User> {
    if (!APP_CONFIG.useMock) {
      return apiRequest<User>(API_ENDPOINTS.USER.UPDATE_PROFILE, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    }
    await delay();
    const db = loadMockDb();
    const idx = db.accounts.findIndex((a) => a.user.id === userId);
    if (idx === -1) {
      throw new HttpApiError({
        status: 404,
        code: 'USER_NOT_FOUND',
        message: 'User account not found.',
      });
    }
    db.accounts[idx].user = { ...db.accounts[idx].user, ...patch };
    saveMockDb(db);
    return db.accounts[idx].user;
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    if (!APP_CONFIG.useMock) {
      return apiRequest(API_ENDPOINTS.USER.CHANGE_PASSWORD, {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
    }
    await delay();
    const db = loadMockDb();
    const acc = db.accounts.find((a) => a.user.id === userId);
    if (!acc || acc.passwordForMockOnly !== currentPassword) {
      throw new HttpApiError({
        status: 400,
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'Current password is incorrect.',
      });
    }
    acc.passwordForMockOnly = newPassword;
    saveMockDb(db);
  },

  async deleteAccount(userId: string, password: string): Promise<void> {
    if (!APP_CONFIG.useMock) {
      return apiRequest(API_ENDPOINTS.USER.DELETE_ACCOUNT, {
        method: 'DELETE',
        body: JSON.stringify({ password }),
      });
    }
    await delay();
    const db = loadMockDb();
    const acc = db.accounts.find((a) => a.user.id === userId);
    if (!acc || acc.passwordForMockOnly !== password) {
      throw new HttpApiError({
        status: 400,
        code: 'INVALID_PASSWORD',
        message: 'Password is incorrect.',
      });
    }
    db.accounts = db.accounts.filter((a) => a.user.id !== userId);
    saveMockDb(db);
    sessionManager.clearToken();
  },
};

export const contentAnalysisService = {
  /**
   * Calls the FastAPI AI service (POST /v1/content/analyze) when VITE_USE_AI_MOCK=false,
   * running client-side OCR first for images if needed, with automatic fallback.
   */
  async analyze(input: AnalyzeContentInput): Promise<AnalysisResult> {
    if (!APP_CONFIG.useAiMock) {
      try {
        let ocrText = input.text;
        if ((input.inputType === 'image' || input.inputType === 'sms') && !ocrText && input.imageDataUrl) {
          ocrText = await extractTextFromImageDataUrl(input.imageDataUrl);
        }
        return await aiRequest<AnalysisResult>('/v1/content/analyze', {
          body: { ...input, text: ocrText || input.text },
        });
      } catch (err) {
        if (!APP_CONFIG.aiFallbackToMock) throw err;
      }
    }
    return runContentAnalysisWithOcr(input);
  },
};

export interface SubmitComplaintStagesCallback {
  onStage?: (stage: 'enrollment' | 'case_creation' | 'evidence_stored') => void;
  simulateFailure?: boolean;
}

export const complaintService = {
  async submit(
    complaint: Complaint,
    options: SubmitComplaintStagesCallback = {}
  ): Promise<Case> {
    if (!APP_CONFIG.useMock) {
      return apiRequest<Case>(API_ENDPOINTS.COMPLAINTS.SUBMIT, {
        method: 'POST',
        body: JSON.stringify(complaint),
      });
    }

    if (options.simulateFailure) {
      await delay(400);
      throw new HttpApiError({
        status: 503,
        code: 'SUBMIT_FAILED',
        message: 'Temporary network error while submitting your complaint. Your data is safe — please retry.',
      });
    }

    const db = loadMockDb();
    const existing = db.cases.find(
      (c) => c.complaint.idempotencyKey === complaint.idempotencyKey
    );
    if (existing) return sanitizeCaseForCitizen(existing);

    options.onStage?.('enrollment');
    await delay(350);

    options.onStage?.('case_creation');
    const existingIds = new Set(db.cases.map((c) => c.caseId));
    const caseId = generateCaseId(existingIds);
    await delay(350);

    options.onStage?.('evidence_stored');
    await delay(300);

    const nowIso = new Date().toISOString();
    const incidentMeta = INCIDENT_TYPES.find((t) => t.id === complaint.incidentType);
    const categoryLabel = incidentMeta?.label || complaint.incidentOtherText || complaint.incidentType;

    const storedEvidence = complaint.evidence
      .filter((e) => e.status === 'ready')
      .map((e) => ({
        ...e,
        previewUrl: undefined,
        uploadedBy: 'citizen' as const,
        uploaderName: complaint.reporterName,
        integrityStatus: 'verified' as const,
      }));

    const newCase: ExtendedCase = {
      caseId,
      title: complaint.title.trim(),
      category: categoryLabel,
      subcategory: complaint.incidentSubcategory,
      status: 'case_created',
      submittedAt: nowIso,
      updatedAt: nowIso,
      assignedOfficer: 'Pending',
      integrityStatus: 'intact',
      complaint: {
        ...complaint,
        id: caseId,
        evidence: storedEvidence,
      },
      evidence: storedEvidence,
      timeline: [
        {
          id: `tl-${Date.now()}-1`,
          caseId,
          type: 'system',
          title: 'Complaint submitted',
          description: `Case Enrollment confirmed and Case ${caseId} created with ${storedEvidence.length} evidence item(s).`,
          timestamp: nowIso,
        },
      ],
    };

    for (const ev of storedEvidence) {
      await custodyService.append({
        caseId,
        evidenceId: ev.id,
        action: 'UPLOADED',
        actorId: 'citizen',
        actorRole: 'citizen',
        actorName: complaint.reporterName,
        details: { fileName: ev.fileName, sha256: ev.sha256 },
      });
    }

    db.cases.unshift(newCase);
    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      type: 'case_update',
      title: `Your complaint ${caseId} has been received`,
      message: `We have logged "${newCase.title}". You can track progress anytime in Case Details.`,
      createdAt: nowIso,
      read: false,
      relatedCaseId: caseId,
    });
    saveMockDb(db);

    return sanitizeCaseForCitizen(newCase);
  },
};

export const evidenceService = {
  async uploadMock(file: Evidence): Promise<Evidence> {
    if (!APP_CONFIG.useMock) {
      return apiRequest<Evidence>(API_ENDPOINTS.EVIDENCE.UPLOAD, {
        method: 'POST',
        body: JSON.stringify(file),
      });
    }
    await delay(250);
    return { ...file, status: 'ready' };
  },
};

export interface CaseQueryParams {
  search?: string;
  status?: string;
  category?: string;
  sort?: 'newest' | 'oldest' | 'updated';
  page?: number;
  pageSize?: number;
}

export const caseService = {
  async list(params: CaseQueryParams = {}): Promise<PaginatedResponse<Case>> {
    if (!APP_CONFIG.useMock) {
      const qs = new URLSearchParams();
      if (params.search) qs.set('search', params.search);
      if (params.status) qs.set('status', params.status);
      if (params.category) qs.set('category', params.category);
      if (params.sort) qs.set('sort', params.sort);
      if (params.page) qs.set('page', String(params.page));
      return apiRequest<PaginatedResponse<Case>>(`${API_ENDPOINTS.CASES.LIST}?${qs.toString()}`);
    }

    await delay(250);
    const db = loadMockDb();
    let items = db.cases.map(sanitizeCaseForCitizen);

    if (params.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      items = items.filter(
        (c) =>
          c.caseId.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q)
      );
    }

    if (params.status && params.status !== 'all') {
      items = items.filter((c) => c.status === params.status);
    }

    if (params.category && params.category !== 'all') {
      items = items.filter((c) => c.category === params.category);
    }

    const sort = params.sort || 'newest';
    items.sort((a, b) => {
      if (sort === 'oldest') {
        return new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
      }
      if (sort === 'updated') {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
    });

    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 6;
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;

    return {
      items: items.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    };
  },

  async getById(caseId: string): Promise<Case> {
    if (!APP_CONFIG.useMock) {
      return apiRequest<Case>(API_ENDPOINTS.CASES.DETAIL(caseId));
    }
    await delay(250);
    const db = loadMockDb();
    const found = db.cases.find((c) => c.caseId === caseId);
    if (!found) {
      throw new HttpApiError({
        status: 404,
        code: 'CASE_NOT_FOUND',
        message: `Case ${caseId} was not found.`,
      });
    }
    return sanitizeCaseForCitizen(found);
  },

  async respondToInfoRequest(
    caseId: string,
    responseText: string,
    newEvidence: Evidence[]
  ): Promise<Case> {
    if (!APP_CONFIG.useMock) {
      return apiRequest<Case>(API_ENDPOINTS.CASES.RESPOND_INFO(caseId), {
        method: 'POST',
        body: JSON.stringify({ responseText, newEvidence }),
      });
    }
    await delay();
    const db = loadMockDb();
    const idx = db.cases.findIndex((c) => c.caseId === caseId);
    if (idx === -1) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const nowIso = new Date().toISOString();
    const target = db.cases[idx];
    target.timeline.forEach((ev) => {
      if (ev.requiresAction) ev.actionResolved = true;
    });
    target.timeline.push({
      id: `tl-${Date.now()}`,
      caseId,
      type: 'citizen_response',
      title: 'Citizen response submitted',
      description: responseText.trim(),
      timestamp: nowIso,
    });
    const cleanEvidence = newEvidence.map((e) => ({
      ...e,
      previewUrl: undefined,
      uploadedBy: 'citizen' as const,
      uploaderName: target.complaint.reporterName,
      integrityStatus: 'verified' as const,
    }));
    target.evidence.push(...cleanEvidence);
    for (const ev of cleanEvidence) {
      await custodyService.append({
        caseId,
        evidenceId: ev.id,
        action: 'UPLOADED',
        actorId: 'citizen',
        actorRole: 'citizen',
        actorName: target.complaint.reporterName,
        details: { fileName: ev.fileName, sha256: ev.sha256, via: 'info_response' },
      });
    }
    target.status = 'in_progress';
    target.hasNewCitizenResponse = true;
    target.updatedAt = nowIso;

    db.notifications.unshift({
      id: `notif-${Date.now()}`,
      type: 'case_update',
      title: `Response received for ${caseId}`,
      message: 'Your additional information was added and investigation has resumed.',
      createdAt: nowIso,
      read: false,
      relatedCaseId: caseId,
    });

    // Notify officer
    db.officerNotifications.unshift({
      id: `onotif-${Date.now()}`,
      type: 'citizen_response',
      title: `Citizen responded on ${caseId}`,
      message: `New response and ${cleanEvidence.length} file(s) submitted by citizen.`,
      createdAt: nowIso,
      read: false,
      relatedCaseId: caseId,
    });

    saveMockDb(db);
    return sanitizeCaseForCitizen(target);
  },

  async addEvidence(caseId: string, items: Evidence[]): Promise<Case> {
    if (!APP_CONFIG.useMock) {
      return apiRequest<Case>(API_ENDPOINTS.CASES.ADD_EVIDENCE(caseId), {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
    }
    await delay();
    const db = loadMockDb();
    const idx = db.cases.findIndex((c) => c.caseId === caseId);
    if (idx === -1) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const nowIso = new Date().toISOString();
    const clean = items.map((e) => ({
      ...e,
      previewUrl: undefined,
      uploadedBy: 'citizen' as const,
      uploaderName: db.cases[idx].complaint.reporterName,
      integrityStatus: 'verified' as const,
    }));
    db.cases[idx].evidence.push(...clean);
    db.cases[idx].updatedAt = nowIso;
    db.cases[idx].timeline.push({
      id: `tl-${Date.now()}`,
      caseId,
      type: 'evidence_added',
      title: 'Additional evidence uploaded',
      description: `${clean.length} new file(s) added with SHA-256 integrity fingerprints.`,
      timestamp: nowIso,
    });
    for (const ev of clean) {
      await custodyService.append({
        caseId,
        evidenceId: ev.id,
        action: 'UPLOADED',
        actorId: 'citizen',
        actorRole: 'citizen',
        actorName: db.cases[idx].complaint.reporterName,
        details: { fileName: ev.fileName, sha256: ev.sha256 },
      });
    }
    saveMockDb(db);
    return sanitizeCaseForCitizen(db.cases[idx]);
  },

  async withdraw(caseId: string, reason: string): Promise<Case> {
    if (!APP_CONFIG.useMock) {
      return apiRequest<Case>(API_ENDPOINTS.CASES.WITHDRAW(caseId), {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    }
    await delay();
    const db = loadMockDb();
    const idx = db.cases.findIndex((c) => c.caseId === caseId);
    if (idx === -1) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const nowIso = new Date().toISOString();
    db.cases[idx].status = 'withdrawn';
    db.cases[idx].updatedAt = nowIso;
    db.cases[idx].timeline.push({
      id: `tl-${Date.now()}`,
      caseId,
      type: 'status_change',
      title: 'Complaint withdrawn',
      description: `Withdrawn by citizen. Reason: ${reason.trim()}`,
      timestamp: nowIso,
    });
    saveMockDb(db);
    return sanitizeCaseForCitizen(db.cases[idx]);
  },

  async simulateStatusAdvance(caseId: string): Promise<{ updatedCase: Case; notification: Notification }> {
    const db = loadMockDb();
    const idx = db.cases.findIndex((c) => c.caseId === caseId);
    if (idx === -1) throw new HttpApiError({ status: 404, code: 'NOT_FOUND', message: 'Case not found.' });

    const order: CaseStatus[] = [
      'submitted',
      'case_created',
      'under_review',
      'in_progress',
      'info_required',
      'resolved',
    ];
    const current = db.cases[idx];
    const pos = order.indexOf(current.status);
    const nextStatus: CaseStatus =
      pos === -1 || pos >= order.length - 1 ? 'resolved' : order[pos + 1];

    const nowIso = new Date().toISOString();
    current.status = nextStatus;
    current.updatedAt = nowIso;
    current.timeline.push({
      id: `tl-${Date.now()}`,
      caseId,
      type: nextStatus === 'info_required' ? 'info_requested' : 'status_change',
      title:
        nextStatus === 'info_required'
          ? 'Additional Information Required'
          : `Status updated to ${nextStatus.replace('_', ' ')}`,
      description:
        nextStatus === 'info_required'
          ? 'Please share any additional transaction screenshots or confirmation details.'
          : 'Simulated status update for citizen demonstration.',
      timestamp: nowIso,
      requiresAction: nextStatus === 'info_required',
      actionResolved: false,
    });

    const notification: Notification = {
      id: `notif-${Date.now()}`,
      type: nextStatus === 'info_required' ? 'action_required' : 'case_update',
      title: `Case ${caseId} updated`,
      message: `Your case status is now ${nextStatus.replace('_', ' ')}.`,
      createdAt: nowIso,
      read: false,
      relatedCaseId: caseId,
    };
    db.notifications.unshift(notification);
    saveMockDb(db);

    return { updatedCase: sanitizeCaseForCitizen(current), notification };
  },
};

export const notificationService = {
  async list(): Promise<Notification[]> {
    if (!APP_CONFIG.useMock) {
      return apiRequest<Notification[]>(API_ENDPOINTS.NOTIFICATIONS.LIST);
    }
    await delay(150);
    return loadMockDb().notifications;
  },

  async markRead(id: string): Promise<void> {
    if (!APP_CONFIG.useMock) {
      return apiRequest(API_ENDPOINTS.NOTIFICATIONS.MARK_READ(id), { method: 'POST' });
    }
    const db = loadMockDb();
    const item = db.notifications.find((n) => n.id === id);
    if (item) item.read = true;
    saveMockDb(db);
  },

  async markAllRead(): Promise<void> {
    if (!APP_CONFIG.useMock) {
      return apiRequest(API_ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ, { method: 'POST' });
    }
    const db = loadMockDb();
    db.notifications.forEach((n) => {
      n.read = true;
    });
    saveMockDb(db);
  },

  async remove(id: string): Promise<void> {
    if (!APP_CONFIG.useMock) {
      return apiRequest(API_ENDPOINTS.NOTIFICATIONS.DELETE(id), { method: 'DELETE' });
    }
    const db = loadMockDb();
    db.notifications = db.notifications.filter((n) => n.id !== id);
    saveMockDb(db);
  },
};

export function resetAllDemoData(): void {
  custodyService.clearAllForReset();
  resetMockDb();
}

export type { ContentCheck, AnalyzeContentInput };
