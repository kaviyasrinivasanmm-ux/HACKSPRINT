# HACKSPRINT — API Contract (Citizen, Officer & AI Service)

## 1. Citizen-Facing Endpoints (`VITE_API_BASE_URL`)
- `POST /auth/login`, `POST /auth/google`, `POST /auth/register`, `POST /auth/verify-otp`, `POST /auth/logout`
- `POST /complaints` -> Returns citizen-sanitized `Case` (never includes `notes`, `aiInsights`, `entities`, `custody`)
- `GET /cases`, `GET /cases/:caseId` -> Citizen-whitelisted fields only (`assignedOfficer` is `"Assigned"` or `"Pending"`)
- `POST /cases/:caseId/respond`, `POST /cases/:caseId/evidence`, `POST /cases/:caseId/withdraw`
- `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`, `DELETE /notifications/:id`

## 2. Officer-Facing Endpoints (`VITE_API_BASE_URL`)
- `GET /officer/cases?search=&status=&category=&risk=&assigned=&sort=&page=` -> `PaginatedResponse<ExtendedCase>`
- `GET /officer/cases/:caseId` -> `ExtendedCase` (enforces officer assignment authorization; 403 logged as `ACCESS_DENIED`)
- `POST /officer/cases/:caseId/assign`, `POST /officer/cases/:caseId/status`
- `POST /officer/cases/:caseId/evidence`, `POST /officer/cases/:caseId/evidence/:evidenceId/verify`, `POST /officer/cases/:caseId/evidence/:evidenceId/annotate`
- `GET /officer/cases/:caseId/custody`, `POST /officer/cases/:caseId/custody/verify` (append-only; no PUT/PATCH/DELETE)
- `POST /officer/cases/:caseId/notes`, `POST /officer/cases/:caseId/tasks`, `POST /officer/cases/:caseId/info-requests`, `POST /officer/cases/:caseId/findings`
- `POST /officer/cases/:caseId/reports`, `POST /officer/cases/:caseId/reports/:reportId/finalize`
- `POST /officer/cases/:caseId/export`
- `GET /officer/audit`

## 3. Python AI Microservice Endpoints (`VITE_AI_BASE_URL`)
- `GET /v1/health` -> `{ status, model_version, ocr_available, spacy_available }`
- `GET /v1/models` -> `{ models[] }`
- `POST /v1/content/analyze` -> `AnalysisResult` (used by Citizen Check Content)
- `POST /v1/entities/extract` -> `{ requestId, model_version, processingMs, entities[] }`
- `POST /v1/correlate` -> `{ requestId, model_version, processingMs, relations[] }`
- `POST /v1/timeline/generate` -> `{ requestId, model_version, processingMs, events[] }`
- `POST /v1/insights/generate` -> `{ requestId, model_version, processingMs, insights[] }`

Error shape across all services: `{ status?, code, message, requestId? }`.
