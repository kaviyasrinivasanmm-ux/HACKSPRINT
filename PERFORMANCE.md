# HACKSPRINT Performance & Bundle Report

## Before vs. After Production Bundle (Measured)

| Metric / Chunk | Before | After | Notes |
| --- | --- | --- | --- |
| Main entry (`index.js`) | 332.30 KB | **165.74 KB** | Split `react-vendor` & `forms-vendor` |
| React vendor (`react-vendor.js`) | Bundled in entry | **162.95 KB** (46.60 KB br) | Cached independently via `manualChunks` |
| Forms vendor (`forms-vendor.js`) | Bundled in entry / routes | **88.55 KB** | `zod` + `react-hook-form` |
| `ExportTab.js` | 106.85 KB | **12.17 KB** | `JSZip` moved to dynamic `import('jszip')` (`zip-vendor.js` 95.40 KB) |
| PDF generation (`pdf-vendor.js`) | 381.67 KB + 197.64 KB | **580.94 KB** (142.82 KB br) | Loaded on demand only on "Download PDF" |
| Graph (`graph-vendor.js`) | 158.31 KB + 156.03 KB | **148.42 KB** | Loaded on demand only on Graph tab |
| Fonts | External Google Fonts CDN | **Self-hosted `@fontsource/inter`** | Weights 400/500/600/700 woff2, zero external font requests |
| Compression | None | **Gzip (`.gz`) + Brotli (`.br`)** | Served via `nginx.conf` `gzip_static on` |
| Default mock latency | 250–600ms | **0–120ms** | Configurable via `VITE_MOCK_LATENCY` |
| Vitest suite duration | 16.48s (tests) | **5.55s (tests)** | 25/25 tests passing |

## Optimizations Applied
1. **Route & Library Code Splitting:** All auth, citizen, and officer routes use `React.lazy` + `Suspense`. Heavy dependencies (`reactflow`, `jspdf`, `jszip`) are isolated in `manualChunks` and dynamically imported only when their screen or action is triggered.
2. **Dev-Only Code Stripping:** `/dev/components` and dev simulation helpers are gated with `import.meta.env.DEV`.
3. **Self-Hosted Inter Font:** Removed external `fonts.googleapis.com` links and bundled `@fontsource/inter` (400/500/600/700).
4. **Off-Main-Thread Hashing:** Files > 1 MB are hashed via `src/shared/workers/sha256Worker.ts` using Web Crypto inside a Web Worker.
5. **AI Service Startup & Caching:** FastAPI loads and warms up the scikit-learn pipeline once in `lifespan`, caches repeated `/v1/entities/extract` calls, and runs with `--workers 2`.
6. **Production Docker + Nginx:** Multi-stage `frontend/Dockerfile` serves `dist/` with `gzip_static on`, 1-year immutable cache for `/assets/*`, `no-cache` for `index.html`, and security headers.

## Lighthouse Status
- Lighthouse CLI was not executed in this environment because headless Chrome/Lighthouse is not installed here; run `npx lighthouse http://localhost:8080/login --view` after `docker compose up --build` to verify live Lighthouse scores.
