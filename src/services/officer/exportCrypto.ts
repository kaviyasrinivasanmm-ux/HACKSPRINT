/**
 * Client-side Secure Export (.hsx) Packaging & Encryption Utility.
 * Uses JSZip + Web Crypto (PBKDF2-SHA-256 >= 310,000 iterations + AES-256-GCM).
 * SECURITY NOTE: In production, official exports should be generated, signed,
 * and key-managed server-side.
 */
import { sha256Hex } from './custodyService';

export interface ExportManifest {
  version: string;
  caseId: string;
  exportedAt: string;
  exportedBy: string;
  purpose: string;
  recipient: string;
  caseRef: string;
  custodyHeadHash: string;
  overrideJustification?: string;
  files: { name: string; sizeBytes: number; sha256: string }[];
}

export interface EncryptedHsxEnvelope {
  format: 'HACKSPRINT-HSX-1';
  kdf: 'PBKDF2-SHA-256';
  iterations: number;
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
}

const PBKDF2_ITERATIONS = 310000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function sha256Bytes(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256Hex(toBase64(bytes).slice(0, 200));
}

export async function createEncryptedExportPackage(params: {
  files: { name: string; data: Uint8Array | string }[];
  manifestMeta: Omit<ExportManifest, 'version' | 'files'>;
  passphrase: string;
}): Promise<{ blob: Blob; rawText: string; packageSha256: string; sizeBytes: number; manifest: ExportManifest }> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const manifestFiles: ExportManifest['files'] = [];

  for (const f of params.files) {
    const bytes =
      typeof f.data === 'string' ? new TextEncoder().encode(f.data) : f.data;
    const hash = await sha256Bytes(bytes);
    manifestFiles.push({
      name: f.name,
      sizeBytes: bytes.byteLength,
      sha256: hash,
    });
    zip.file(f.name, bytes);
  }

  const manifest: ExportManifest = {
    version: '1.0',
    ...params.manifestMeta,
    files: manifestFiles,
  };
  zip.file('MANIFEST.json', JSON.stringify(manifest, null, 2));

  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(params.passphrase, salt, PBKDF2_ITERATIONS);

  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    zipBytes as BufferSource
  );

  const envelope: EncryptedHsxEnvelope = {
    format: 'HACKSPRINT-HSX-1',
    kdf: 'PBKDF2-SHA-256',
    iterations: PBKDF2_ITERATIONS,
    saltBase64: toBase64(salt),
    ivBase64: toBase64(iv),
    ciphertextBase64: toBase64(new Uint8Array(encryptedBuffer)),
  };

  const rawText = JSON.stringify(envelope, null, 2);
  const jsonBytes = new TextEncoder().encode(rawText);
  const packageSha256 = await sha256Bytes(jsonBytes);
  const blob = new Blob([jsonBytes], { type: 'application/octet-stream' });

  return {
    blob,
    rawText,
    packageSha256,
    sizeBytes: jsonBytes.byteLength,
    manifest,
  };
}

export async function verifyEncryptedExportPackage(
  rawText: string,
  passphrase: string
): Promise<{
  status: 'intact' | 'tampered';
  manifest: ExportManifest;
  mismatches: string[];
}> {
  const envelope = JSON.parse(rawText) as EncryptedHsxEnvelope;
  if (envelope.format !== 'HACKSPRINT-HSX-1') {
    throw new Error('Unsupported package format.');
  }

  const salt = fromBase64(envelope.saltBase64);
  const iv = fromBase64(envelope.ivBase64);
  const ciphertext = fromBase64(envelope.ciphertextBase64);

  const key = await deriveAesKey(passphrase, salt, envelope.iterations);
  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
  } catch {
    throw new Error('Incorrect passphrase or corrupted package.');
  }

  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(decryptedBuffer);
  const manifestFile = zip.file('MANIFEST.json');
  if (!manifestFile) {
    throw new Error('Package is missing MANIFEST.json.');
  }

  const manifest = JSON.parse(await manifestFile.async('string')) as ExportManifest;
  const mismatches: string[] = [];

  for (const entry of manifest.files) {
    const zf = zip.file(entry.name);
    if (!zf) {
      mismatches.push(`Missing file: ${entry.name}`);
      continue;
    }
    const bytes = await zf.async('uint8array');
    const actualHash = await sha256Bytes(bytes);
    if (actualHash !== entry.sha256) {
      mismatches.push(`Hash mismatch: ${entry.name}`);
    }
  }

  return {
    status: mismatches.length === 0 ? 'intact' : 'tampered',
    manifest,
    mismatches,
  };
}
