# HACKSPRINT Features Architecture

This directory contains self-contained feature modules for the **Citizen Portal** of HACKSPRINT.

## Implemented Features (Citizen Module)
- `auth/` — Login (Citizen & Investigator role selector, ticker, mock Google sign-in), Registration, Forgot Password, Officer coming-soon holding page.
- `home/` — Citizen landing dashboard after login.
- `check-content/` — Pre-report suspicious content checker (URL, Image, Email, SMS/WhatsApp) with simulated deterministic AI analysis and Block/Avoid or Report guidance.
- `report/` — 6-step cybercrime reporting wizard (Enrollment, Incident Type & Description, Date/Time & Victim Info, Suspect Info, Evidence Upload with SHA-256 fingerprinting, Review & Submit) + Case Creation receipt.
- `cases/` — Case list with filters/search, Case Details with citizen Case Tracker, timeline, evidence viewer, and info-request responses.
- `notifications/` — Citizen notifications page and bell dropdown integration.
- `profile/` — Citizen profile view, edit profile, and settings (appearance, notifications, security, privacy).
- `static/` — Privacy Policy, Terms of Service, Help & Safety Center, Contact & Emergency Help.

## Reserved Future Modules (Not Implemented Here)
- `officer/` — Future Officer Portal (Investigation dashboard, Evidence Graph, Chain of Custody, Secure Export).
- `ai/` — Future backend-powered AI analysis, entity extraction, and correlation engine.

> **Rule:** Features must NOT import directly from other features. Share code only through `src/shared/` or `src/store/`.

