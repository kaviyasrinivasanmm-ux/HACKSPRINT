import { APP_CONFIG } from '@/shared/constants/config';

export interface AiHealthStatus {
  status: 'online' | 'offline';
  usingMock: boolean;
  modelVersion: string;
  ocrAvailable: boolean;
  spacyAvailable: boolean;
}

export class AiServiceError extends Error {
  code: string;
  requestId?: string;

  constructor(code: string, message: string, requestId?: string) {
    super(message);
    this.name = 'AiServiceError';
    this.code = code;
    this.requestId = requestId;
  }
}

export async function aiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    signal?: AbortSignal;
    timeoutMs?: number;
    retries?: number;
  } = {}
): Promise<T> {
  const {
    method = 'POST',
    body,
    signal,
    timeoutMs = 4500,
    retries = method === 'GET' ? 1 : 0,
  } = options;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    if (signal) {
      signal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    try {
      const res = await fetch(`${APP_CONFIG.aiBaseUrl}${path}`, {
        method,
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

      window.clearTimeout(timer);

      if (!res.ok) {
        let errBody: { code?: string; message?: string; requestId?: string } = {};
        try {
          errBody = (await res.json()) as typeof errBody;
        } catch {
          // ignore
        }
        throw new AiServiceError(
          errBody.code || `AI_HTTP_${res.status}`,
          errBody.message || 'AI service returned an error.',
          errBody.requestId
        );
      }

      return (await res.json()) as T;
    } catch (err) {
      window.clearTimeout(timer);
      lastError = err;
      if (signal?.aborted) throw err;
      if (attempt < retries) {
        await new Promise((r) => window.setTimeout(r, 250 * (attempt + 1)));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new AiServiceError('AI_UNREACHABLE', 'AI service is unreachable.');
}

export async function checkAiHealth(): Promise<AiHealthStatus> {
  if (APP_CONFIG.useAiMock) {
    return {
      status: 'offline',
      usingMock: true,
      modelVersion: 'demo-heuristic-v1.0',
      ocrAvailable: false,
      spacyAvailable: false,
    };
  }
  try {
    const res = await aiRequest<{
      status: string;
      model_version: string;
      ocr_available: boolean;
      spacy_available: boolean;
    }>('/v1/health', { method: 'GET', timeoutMs: 2500, retries: 0 });
    return {
      status: 'online',
      usingMock: false,
      modelVersion: res.model_version,
      ocrAvailable: res.ocr_available,
      spacyAvailable: res.spacy_available,
    };
  } catch {
    return {
      status: 'offline',
      usingMock: true,
      modelVersion: 'demo-heuristic-v1.0',
      ocrAvailable: false,
      spacyAvailable: false,
    };
  }
}
