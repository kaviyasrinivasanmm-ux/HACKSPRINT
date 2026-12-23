# HACKSPRINT — Citizen & Investigator Cyber Intelligence Platform

HACKSPRINT is a unified, role-aware platform consisting of:
1. **Citizen Portal** (`/home`, `/report`, `/check`, `/cases`, `/profile`)
2. **Investigator (Officer) Portal** (`/officer/dashboard`, `/officer/queue`, `/officer/cases/:caseId/*`, `/officer/reports`, `/officer/audit`, `/officer/settings`)
3. **Python FastAPI AI Microservice** (`/ai-service`) + deterministic frontend fallback mocks

## Demo Credentials (Mock Mode)
- **Citizen:** `demo@hacksprint.test` / `Demo@1234`
- **Investigator 1:** `officer@hacksprint.test` / `Officer@1234` (2FA OTP: `123456`)
- **Investigator 2:** `officer2@hacksprint.test` / `Officer@1234` (2FA OTP: `123456`)

## Quick Start (Docker — One Command)
```bash
docker compose up --build
```
- **Frontend (Nginx):** http://localhost:8080
- **AI Service (FastAPI):** http://localhost:8000/v1/health

## Quick Start (Non-Docker Dev)
```bash
npm install
cp .env.example .env
npm run dev
```
And optionally in a second terminal for the Python AI service:
```bash
cd ai-service && pip install -r requirements.txt && python train.py && uvicorn app.main:app --port 8000
```
Set `VITE_USE_AI_MOCK=false` and `VITE_AI_BASE_URL=http://localhost:8000` in `.env` to route Citizen Check Content and Officer AI tabs to the FastAPI service.

## Known Limitations & Production Hardening
- **Prototype AI Classifier:** The scikit-learn TF-IDF + Logistic Regression model in `/ai-service` is trained on synthetic data (`ai-service/data/synthetic_samples.csv`). Retrain and validate on real reviewed data before official use.
- **Client-side Custody & Encryption Demo:** The SHA-256 hash chain (`custodyService.ts`) and PBKDF2 + AES-256-GCM `.hsx` export (`exportCrypto.ts`) demonstrate tamper-evident design in browser storage. Production deployments MUST enforce server-side RBAC, write-once custody storage with server timestamps, server-side KMS/key management, signed exports, malware scanning of uploads, and `HttpOnly` cookie sessions.
- **Security Headers / CSP:** Enforce `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict CORS origins.
