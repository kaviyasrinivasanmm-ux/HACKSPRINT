# Testing & QA Guide (Citizen + Officer + AI)

## Automated Commands
- **Frontend Unit, Component & Integration Tests:** `npm test`
- **Type Check & Production Build:** `npm run build`
- **Linter:** `npm run lint`
- **Python AI Service Tests:** `cd ai-service && pytest`

## Manual QA Checklist
### Citizen Portal
1. Suspicious SMS Check -> Block/Avoid -> Mark as handled.
2. Safe URL Check -> Report as case anyway.
3. Check to Report Prefill -> Evidence Upload (SHA-256) -> Submit -> Case ID `HS-YYYY-XXXXXX`.
4. Draft persistence across Back and page refresh.

### Investigator (Officer) Portal & AI
1. Sign in as Officer (`officer@hacksprint.test` / `Officer@1234`) + 2FA OTP `123456` -> lands on `/officer/dashboard`.
2. Open `/officer/queue`, filter by risk/status, assign a case, open workspace `/officer/cases/HS-2026-004821/overview`.
3. Run AI analysis in `/ai` tab -> inspect Entities (defanged URLs, cross-case links), Evidence Graph (with Table view toggle), and AI Incident Timeline.
4. Open `/officer/cases/HS-2026-004833/evidence` -> click **Verify integrity** on the seeded tampered file to see Hash Mismatch & header alert.
5. Open `/custody` -> click **Verify chain**, test dev-only **Simulate tampering** and **Restore**.
6. Send an Information Request in `/investigation` -> sign in as Citizen and verify the action-required card appears without exposing internal officer notes.
7. Build & finalize a report in `/report` (PDF/Print), then generate an encrypted `.hsx` package in `/export` and validate it with **Verify .hsx package**.
