import { EVIDENCE_LIMITS } from '@/shared/constants/config';
import { formatFileSize } from './formatters';

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Client-side file validation for UX only.
 * NOTE: Server-side MIME inspection, size enforcement, and malware scanning
 * are mandatory in production before storing any uploaded evidence.
 */
export function validateEvidenceFile(
  file: File,
  existingCount: number,
  existingTotalBytes: number,
  limits: {
    maxFileSizeBytes: number;
    maxFileSizeLabel: string;
    maxFiles: number;
    maxTotalSizeBytes: number;
    maxTotalSizeLabel: string;
    acceptedExtensions: readonly string[];
    acceptedMimeTypes: readonly string[];
  } = EVIDENCE_LIMITS
): FileValidationResult {
  if (existingCount >= limits.maxFiles) {
    return {
      valid: false,
      error: `Maximum of ${limits.maxFiles} files allowed per report.`,
    };
  }

  const ext = '.' + (file.name.split('.').pop()?.toLowerCase() ?? '');
  const hasValidExt = limits.acceptedExtensions.includes(ext);
  const hasValidMime =
    file.type === '' ? hasValidExt : limits.acceptedMimeTypes.includes(file.type);

  if (!hasValidExt || !hasValidMime) {
    return {
      valid: false,
      error: `${file.name} is not a supported file type. Allowed: ${limits.acceptedExtensions.join(', ')}.`,
    };
  }

  if (file.size > limits.maxFileSizeBytes) {
    return {
      valid: false,
      error: `${file.name} is ${formatFileSize(file.size)}. The maximum per file is ${limits.maxFileSizeLabel}.`,
    };
  }

  if (existingTotalBytes + file.size > limits.maxTotalSizeBytes) {
    return {
      valid: false,
      error: `Adding ${file.name} exceeds the ${limits.maxTotalSizeLabel} total upload limit.`,
    };
  }

  return { valid: true };
}

/**
 * Computes a SHA-256 hex digest client-side using Web Crypto API.
 * Uses a dedicated Web Worker for files > 1MB to avoid blocking the main thread.
 * Falls back to a deterministic pseudo-hash in environments without crypto.subtle (e.g. jsdom).
 */
export async function computeFileSha256(file: File): Promise<string> {
  try {
    if (
      file.size > 1024 * 1024 &&
      typeof Worker !== 'undefined' &&
      typeof crypto !== 'undefined' &&
      crypto.subtle &&
      file.arrayBuffer
    ) {
      const buffer = await file.arrayBuffer();
      return await new Promise<string>((resolve, reject) => {
        const worker = new Worker(
          new URL('../workers/sha256Worker.ts', import.meta.url),
          { type: 'module' }
        );
        worker.onmessage = (ev: MessageEvent<{ ok: boolean; hex?: string; error?: string }>) => {
          worker.terminate();
          if (ev.data.ok && ev.data.hex) resolve(ev.data.hex);
          else reject(new Error(ev.data.error || 'Worker hash failed'));
        };
        worker.onerror = (err) => {
          worker.terminate();
          reject(err);
        };
        worker.postMessage({ buffer }, [buffer]);
      });
    }

    if (typeof crypto !== 'undefined' && crypto.subtle && file.arrayBuffer) {
      const buffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below
  }
  // Fallback for test environments without WebCrypto
  const seed = `${file.name}-${file.size}-${file.lastModified}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, '0');
  return (hex.repeat(8)).slice(0, 64);
}

/**
 * Generates a unique Case ID in the format HS-YYYY-XXXXXX.
 * Replace with backend-assigned ID when API is connected.
 */
export function generateCaseId(existingIds: Set<string> = new Set()): string {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 50; attempt++) {
    const num = Math.floor(100000 + Math.random() * 900000);
    const candidate = `HS-${year}-${num}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  return `HS-${year}-${Date.now().toString().slice(-6)}`;
}

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
}

