import { APP_CONFIG } from '@/shared/constants/config';
import type { ApiError } from '@/shared/types/models';
import { sessionManager } from './session';

export class HttpApiError extends Error implements ApiError {
  status: number;
  code: string;
  details?: Record<string, string>;

  constructor(error: ApiError) {
    super(error.message);
    this.name = 'HttpApiError';
    this.status = error.status;
    this.code = error.code;
    this.details = error.details;
  }
}

export interface RequestOptions extends RequestInit {
  timeoutMs?: number;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { timeoutMs = 15000, headers, ...rest } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const token = sessionManager.getToken();

  try {
    const response = await fetch(`${APP_CONFIG.apiBaseUrl}${endpoint}`, {
      ...rest,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });

    if (!response.ok) {
      let body: Partial<ApiError> = {};
      try {
        body = (await response.json()) as Partial<ApiError>;
      } catch {
        // ignore JSON parse failure
      }
      throw new HttpApiError({
        status: response.status,
        code: body.code || `HTTP_${response.status}`,
        message:
          body.message ||
          (response.status === 401
            ? 'Your session has expired. Please sign in again.'
            : 'Unable to complete your request. Please try again.'),
        details: body.details,
      });
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof HttpApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new HttpApiError({
        status: 408,
        code: 'TIMEOUT',
        message: 'The request timed out. Please check your connection and try again.',
      });
    }
    throw new HttpApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Network error. Please check your internet connection and try again.',
    });
  } finally {
    window.clearTimeout(timer);
  }
}

