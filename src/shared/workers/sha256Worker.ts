// Off-main-thread SHA-256 hashing Web Worker for large evidence files
self.onmessage = async (event: MessageEvent<{ buffer: ArrayBuffer }>) => {
  try {
    const hashBuffer = await crypto.subtle.digest('SHA-256', event.data.buffer);
    const hex = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    self.postMessage({ ok: true, hex });
  } catch (err) {
    self.postMessage({
      ok: false,
      error: err instanceof Error ? err.message : 'Hash failed',
    });
  }
};
