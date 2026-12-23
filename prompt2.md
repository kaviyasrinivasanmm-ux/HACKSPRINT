MASTER PROMPT FOR GOOGLE ANTIGRAVITY: HACKSPRINT INVESTIGATOR (OFFICER) PORTAL + AI/ML MODULE
(Phase 2. The Citizen module is already built. Extend it; do not rebuild it.)

═══ 1. ROLE AND NON-NEGOTIABLE RULES ═══
1. Act as a senior UI/UX designer, frontend architect, ML engineer, and full-stack product engineer. Build the Investigator (Officer) Portal and the AI/ML module for HACKSPRINT on top of the finished Citizen module.
2. FIRST inspect the whole workspace: package.json, router and route config, layouts, design tokens, Tailwind config, shared components, stores, services, mock data, types, tests, README, and API_CONTRACT.md. Write a short findings summary (what exists, what will be reused, what will be extended) before coding.
3. DESIGN PARITY IS MANDATORY. The Officer Portal must look and behave like the same product: same tokens, typography, spacing, radius, shadows, components, Light/Dark/System theming, Back button behavior, empty/loading/error patterns, and responsive rules. Do not introduce a new visual language, a new UI library, or new colors outside the existing token system. Add only new semantic tokens when truly needed (e.g., entity-type colors), defined for both themes.
4. Do NOT rewrite or break Citizen features. Any change to shared code must be backward compatible, and the existing Citizen tests must still pass.
5. Reuse existing components (Button, Card, Table, Tabs, Modal, Stepper, Timeline, StatusBadge, FileList, PageHeader, BackButton, EmptyState, Skeleton, Toast, ConfirmDialog, etc.). Extract and generalize a component only when the Officer UI needs a variant; never duplicate it.
6. Every visible button, tab, filter, menu item, and link must work. No decorative controls, no dead links, no blank pages.
7. Be honest in the UI and code. AI output is assistive, shows confidence and "why", and requires human review. Mock/simulated parts are labeled in code. Never present fabricated results as real forensic findings.
8. After building, run the app, test every route in both themes and at 360, 768, 1024, and 1440px, fix console errors, broken routes, and layout issues.

═══ 2. SCOPE (FROM THE PROJECT WORKFLOW) ═══
9. Build, in order of the workflow: (4) AI Analysis: Entity Extraction, Correlation Analysis, Timeline Generation; (5) Evidence Graph; (6) Evidence Fingerprint (SHA-256 + metadata + timestamp); (7) Chain of Custody (every action logged with tamper-proof logs); (8) Officer Portal (authorized login, access and manage cases); (9A) Investigation (analyze evidence, review AI insights, build the case); (9B) Case Report; (10) Secure Export (encrypt and export safely for official use).
10. Also upgrade the Citizen "Check Content" analysis (URL, Image, Email, SMS/WhatsApp) from the simulated heuristic to the real AI service interface built here (Threat Type, Risk Score, Indicators, recommendation), keeping the Citizen UI unchanged.
11. Officer-side changes must flow back to the Citizen module: status changes, information requests, and updates appear in the citizen's Case Tracker, Timeline, and Notifications.
12. Out of scope: admin/supervisor management consoles, real government integrations, real payments, real SMS/email delivery.

═══ 3. ARCHITECTURE AND FOLDERS ═══
13. Frontend: add src/features/officer/ with subfolders: auth-redirect, dashboard, queue, workspace, evidence, ai-insights, entities, graph, timeline, custody, investigation, report, export, audit, settings. Each has pages/, components/, hooks/, schemas.ts, types.ts.
14. Add src/core/layouts/OfficerLayout.tsx beside CitizenLayout. Add src/core/guards for role-based routes (roles array). Features must not import from each other; share via shared/ or stores.
15. Add src/services/ai/ (aiClient, entityService, correlationService, timelineService, contentAnalysisService, insightService) and src/services/mock/ai/ (deterministic mock implementations). A single flag VITE_USE_AI_MOCK switches between the mock and the real AI service. Keep VITE_USE_MOCK for the general API.
16. Add src/services/officer/ (officerCaseService, custodyService, reportService, exportService, auditService, noteService, assignmentService).
17. Add a Python AI microservice in /ai-service (FastAPI). It is a standalone service called over HTTP. The frontend never imports Python logic.
18. Add shared domain types: Case (extended), Evidence (extended), Entity, EntityRelation, GraphNode, GraphEdge, TimelineEvent (extended), AiInsight, CustodyEntry, CaseNote, Task, InfoRequest, Report, ExportPackage, AuditLogEntry, Officer.
19. Citizen-facing types must never expose internal fields (internalNotes, aiInsights, custody details beyond what is allowed, assigned-officer personal data). Enforce this in the citizen service layer by field whitelisting.
20. Update API_CONTRACT.md with every new endpoint, request/response shape, and error shape. Add /ai-service/README.md with run instructions.

═══ 4. TECH ADDITIONS (ONLY WHAT IS NEEDED) ═══
21. Keep the existing stack (React, TypeScript, Tailwind tokens, React Router, Zustand, React Hook Form + Zod, lucide-react, Vitest).
22. Graph visualization: use React Flow (or Cytoscape.js if already present). Lazy-load it. Style nodes and edges with tokens so it works in both themes.
23. Report/PDF: use the browser print stylesheet plus jsPDF or pdf-lib (lazy-loaded) for a generated PDF. Zipping: JSZip. Hashing and encryption: native Web Crypto (SHA-256, PBKDF2, AES-256-GCM). No custom crypto.
24. Charts on the dashboard: reuse the existing chart approach, or a lightweight library (Recharts) if none exists. Must be theme-aware.
25. AI service stack: Python 3.11, FastAPI, Pydantic, uvicorn, regex + validators, phonenumbers, tldextract, dateparser, networkx, scikit-learn (TF-IDF + Logistic Regression for threat type), optional spaCy small model for names/orgs/dates, Pillow + pytesseract (optional OCR for images, gracefully disabled if not installed). Provide requirements.txt and a Dockerfile. Include CORS config from env.

═══ 5. AUTH, ROLES AND ACCESS CONTROL ═══
26. Reuse the existing /login page. The "Investigator login" segmented option now authenticates the role "officer" and routes to /officer/dashboard (replace the earlier /officer-coming-soon page, and keep a redirect from it).
27. Roles: citizen, officer. Reserve supervisor and admin in the type only. Guards accept a roles array. A citizen visiting /officer/* sees the existing 403 page. An officer visiting citizen-only routes is redirected to /officer/dashboard.
28. Officer demo account in the mock layer: officer@hacksprint.test / Officer@1234 with badge ID, rank, station, and department. Add a second officer for assignment demos. Show a dismissible dev-only hint on the login page (already exists; keep it).
29. Officer login adds a second factor step (mock OTP 123456) because officers access sensitive evidence. Show it only for the officer role, with the same OtpInput component.
30. Session: shorter inactivity timeout for officers (configurable, default 10 minutes) with a "Stay signed in" prompt. Lock the workspace (blur the content, require the password) after inactivity instead of a hard logout, where practical.
31. Sensitive actions require re-authentication (password prompt modal): export, evidence download, closing a case, and deleting a note (soft delete only). Log each.
32. Authorization on the case level: an officer sees only cases assigned to them or unassigned in the queue. Show a clear "Access restricted" state for others. All checks go through officerCaseService, never just the UI.
33. Add comments that production must enforce authorization, rate limiting, and token handling server-side.

═══ 6. OFFICER SHELL AND NAVIGATION ═══
34. OfficerLayout mirrors CitizenLayout: header (logo, page title/breadcrumb, theme toggle, notifications bell, user menu with profile, settings, and logout) plus the primary navigation. Show a small "Investigator Portal" tag and the officer's badge/rank in the user menu.
35. Primary navigation items: Dashboard, Case Queue, My Cases, Content Checks (read-only view of citizen-submitted reports), Reports, Audit Log, Settings. Desktop/laptop: left sidebar. Tablet: collapsible rail. Mobile: bottom nav with the 4 most-used items plus a "More" sheet.
36. Use aria-current for the active item. Show badges for new assignments and info responses.
37. Add global search in the header (Case ID, entity value such as a phone number, UPI ID, or domain). Results link to the case. Debounce 300ms.
38. Routes (protected, role=officer): /officer/dashboard, /officer/queue, /officer/my-cases, /officer/cases/:caseId (workspace with nested tabs), /officer/cases/:caseId/evidence/:evidenceId, /officer/reports, /officer/reports/:reportId, /officer/audit, /officer/notifications, /officer/settings.
39. Case workspace tab routes: /officer/cases/:caseId/overview | evidence | ai | entities | graph | timeline | custody | investigation | report | export. The tabs are deep-linkable.
40. Define all routes in the existing central route config with metadata (title, parent, breadcrumb, auth, roles) so the router, breadcrumbs, titles, and Back fallback stay in sync.
41. Reserve /ai/* as unimplemented (404). The AI is surfaced inside the case workspace, not as a separate portal.

═══ 7. BACK BUTTON AND UNSAVED CHANGES ═══
42. Reuse BackButton and useSmartBack on EVERY officer page, tab, and sub-page. Extend the route-parent map: workspace tabs → /officer/cases/:caseId/overview, /officer/cases/:caseId → /officer/queue (or /officer/my-cases if the user came from there), evidence detail → the evidence tab, report detail → /officer/reports.
43. Fallback is /officer/dashboard for officers. Never a blank, broken, external, or citizen page.
44. Reuse the unsaved-changes guard for notes, report editing, and the info-request composer. The same "Save draft / Discard / Keep editing" pattern.
45. Preserve filters, the page, and the scroll position in the queue when returning with Back.

═══ 8. OFFICER DASHBOARD ═══
46. Route /officer/dashboard. A greeting with the officer's name, rank, and station.
47. KPI cards (each links to a filtered queue): New/unassigned cases, My open cases, Awaiting citizen response, High-risk cases, Overdue (no activity for N days; configurable).
48. "My priorities" list: the top 5 cases by priority score with Case ID, title, category, risk badge, status, and the last activity.
49. "Recent AI insights" panel: the latest high-confidence insights across the officer's cases (e.g., "Same UPI ID appears in 3 cases") with links to the case's AI tab.
50. "Recent activity" feed from the audit log (own actions), and a small trend chart of cases by status and by category (theme-aware, with accessible text alternatives).
51. Quick actions: "Open queue", "Search entity", and "Create report draft".
52. Loading skeletons, an empty state when no cases, and an error state with retry.

═══ 9. CASE QUEUE AND MY CASES ═══
53. Route /officer/queue. A table (stacked cards on mobile) with columns: Case ID, Title, Category, Risk (AI), Priority, Status, Submitted, Last activity, Assigned to.
54. Search (Case ID, title, entity value). Filters: status, category, risk level, assigned (me, unassigned, other), date range, "has new citizen response". Sort: priority, newest, oldest, last activity. All of it is URL-deep-linkable.
55. Priority score is computed from: AI risk score, ongoing-incident flag, financial loss, minor involved, sensitive category (sextortion), and the age of the case. Show the score with a tooltip breakdown. Keep the formula in one documented function.
56. Row actions: View, "Assign to me" (unassigned only), and "Assign to…" (a modal with the officer list). Bulk select to assign to me. All actions are logged to the audit log.
57. Pagination (10 per page) preserved on Back. Empty, "no results" (with Clear filters), loading, and error states.
58. /officer/my-cases reuses the same table preset to assigned=me.

═══ 10. CASE WORKSPACE FRAME ═══
59. Route /officer/cases/:caseId. A persistent header: Case ID (copy), title, status badge, AI risk badge, priority, category, assigned officer, submitted date, last activity, and an "Integrity: verified" indicator (from the custody chain check).
60. Header actions: Change status (a modal with a required note), Assign, Request information from the citizen, Generate report, and Export (jumps to the tabs).
61. Tabs: Overview, Evidence, AI Insights, Entities, Graph, Timeline, Custody, Investigation, Report, Export. On mobile, tabs scroll horizontally and the active one scrolls into view.
62. Opening a case logs a CASE_VIEWED audit event. Unknown or unauthorized IDs show "Case not found" or "Access restricted", with a button back to the queue.

═══ 11. OVERVIEW TAB ═══
63. Show the citizen's submitted data read-only: incident type and subcategory, title, description, incident and discovery date/time, location, victim info (with a minor flag and guardian contact), financial loss, platform, transaction ID, the ongoing flag, and the reporter's contact preferences. Mask phone/email partially by default with a "Reveal" action that logs the access.
64. Suspect info as submitted (names, phones, emails, handles, URLs, domains, bank/UPI IDs).
65. A "Case summary" card combining the AI summary (if available) and the key facts. The AI part is visibly tagged "AI-generated, review required".
66. Status controls follow an allowed-transitions map (Submitted → Case Created → Under Review → Investigation In Progress → Additional Information Required ↔ Investigation In Progress → Resolved → Closed; plus Rejected). Disallowed transitions are disabled with a tooltip explaining why.
67. Every status change requires a note (visible to the citizen as a plain-language update if "Share with citizen" is checked, otherwise internal). It creates a timeline event, a custody/audit entry, and a citizen notification when shared.

═══ 12. EVIDENCE TAB AND FINGERPRINT (WORKFLOW STEPS 3 AND 6) ═══
68. List all evidence for the case (cards on mobile, a table on desktop): thumbnail/icon, file name, type tag, size, MIME, uploaded by (citizen/officer), uploaded at, SHA-256 fingerprint (shortened with copy), integrity status (Verified, Not yet verified, Mismatch), AI status (Not analyzed, Analyzed), and custody count.
69. Evidence detail view /officer/cases/:caseId/evidence/:evidenceId: a preview (image, PDF, text, audio and video via native controls), the full metadata (name, size, MIME, timestamps, the hash, the uploader, the optional EXIF if available), the extracted entities found in this file, annotations, and the custody history for this item.
70. Viewing evidence is read-only. The original file is never modified. Officer "annotations" are stored separately, linked to the evidence and, for images and text, to a region or a text range. Annotations are logged.
71. "Verify integrity": recompute SHA-256 client-side from the stored file and compare it with the recorded fingerprint. Show Match / Mismatch with timestamps. A mismatch is a critical, prominent warning, flagged on the case header, and logged as HASH_VERIFIED (result) in custody. Reuse the hashing util built in the Citizen module.
72. Evidence fingerprint card shows: algorithm SHA-256, hash, file metadata snapshot, capture/upload timestamp, and "First recorded by" (the citizen or the officer) so the fingerprint is the combination of SHA-256 + metadata + timestamp, as in the workflow.
73. Officers can add evidence (e.g., seized screenshots) via the existing upload component and validation. The new item gets its own fingerprint and a custody entry (UPLOADED by officer). It is labeled as officer-added and not shown to the citizen unless "Share" is toggled.
74. Download original: requires re-authentication and a reason; it logs DOWNLOADED. Add a comment that production must serve files through an authorized, audited endpoint.
75. Seed the mock with evidence of several types, including at least one deliberately tampered item to demonstrate the Mismatch flow (dev-only seed flag).

═══ 13. AI SERVICE: ARCHITECTURE AND CONTRACT ═══
76. The AI module has three layers: (a) the Python FastAPI service (/ai-service), (b) the typed frontend clients in src/services/ai, and (c) the deterministic mock for when the service is not running. The UI only talks to (b).
77. Endpoints: POST /v1/entities/extract, POST /v1/correlate, POST /v1/timeline/generate, POST /v1/content/analyze, POST /v1/insights/generate, GET /v1/health, GET /v1/models. All accept and return JSON with Pydantic validation, a requestId, a modelVersion, and processing time. Errors use one shape: {code, message, requestId}.
78. Every AI response includes per-item confidence (0–1), the evidence/source reference (evidenceId plus a text span or a field name), and a short "reason" string so the UI can explain why the item was produced.
79. The frontend aiClient adds a timeout, a retry with a backoff for idempotent calls, cancellation (AbortController), and normalized errors. When VITE_USE_AI_MOCK=true, or when the health check fails and the fallback is enabled, use the mock and show a discreet "AI service offline: using demo analysis" banner in the AI tab.
80. AI runs are tracked as jobs with a status (queued, running, completed, failed), progress, startedAt/finishedAt, and the model version. Results are stored with the case (versioned) so that re-running keeps the history. Show "Last analyzed" and a "Re-run analysis" button.
81. Mock implementations must be deterministic and rule-based (the same input gives the same output) and use the same response shapes as the real service. Mark with "SIMULATED AI: demo mode".
82. Log AI runs to custody/audit (AI_ANALYSIS_RUN with the model version and the evidence IDs). AI never modifies evidence.
83. Privacy: the AI service must not persist inputs beyond the request unless configured. Add that in the README and make the log level not print the content.

═══ 14. AI: ENTITY EXTRACTION (WORKFLOW 4) ═══
84. Extract entities of these types from the case description, the suspect info, the text evidence (txt, docx, email, chat logs), and the OCR text of images (when OCR is available): IP address (v4/v6), Email, Phone, Bank Account number, UPI ID, Domain, URL, Social handle, Crypto wallet address, and optionally Person/Organization names (spaCy).
85. Implementation in the Python service: regex with validation (ipaddress module, phonenumbers for phone parsing/normalization, tldextract for domains, UPI pattern handle@bank, IBAN/account heuristics, wallet patterns for BTC/ETH). Normalize the values (lowercase email/domain, E.164 phones, defanged URLs such as hxxp:// and [.] are refaned for matching but displayed as defanged).
86. Each entity: id, type, rawValue, normalizedValue, confidence, sources[] (evidenceId or field, character span), firstSeen, occurrences, and flags (e.g., disposable email domain, newly seen, shortener, lookalike of a known brand via a small edit-distance check against a configurable brand list).
87. The Entities tab: a filterable, searchable table grouped by type with counts. Columns: Value, Type, Confidence, Occurrences, Sources (clickable to open the evidence at the spot), and "Appears in other cases" count. Support officer actions: Confirm, Dismiss (false positive), Add manually, and Edit. Confirmed/dismissed states are stored and fed back to the graph and the report. All of it is logged.
88. Never auto-open or fetch URLs/domains found. Render them as inert, defanged text with a copy button.
89. Show a "Why was this extracted?" popover with the reason and the highlighted source snippet.

═══ 15. AI: CORRELATION ANALYSIS (WORKFLOW 4) ═══
90. Correlation finds relationships between entities and evidence, and across cases (the officer's accessible cases only, per the access rules in section 5).
91. Relation types: co-occurs-in-evidence, same-entity-across-cases, entity-linked-to-account (e.g., UPI ↔ phone appear together), domain-hosts-url, sender-of, same-victim-pattern, and temporal-proximity (events within a configurable window).
92. Implementation: build the graph with networkx on the service side; compute connected components, degree/betweenness centrality, and the shared-entity case clusters. Return the edges with a weight, the type, the evidence refs, and a confidence. Keep it explainable. No black-box claims.
93. Cross-case matches: for each confirmed entity, return the other accessible cases that contain it, with a link. Show them in the Entities tab and the AI Insights tab as "Possible link to HS-… (shared UPI ID)". Make it clear it is a lead to verify, not proof.
94. Provide a "Run correlation" action with progress, a result summary (new links found), and the ability to dismiss a link as not relevant (the dismissal is stored and respected on re-runs).

═══ 16. AI: TIMELINE GENERATION (WORKFLOW 4) ═══
95. Generate a chronological timeline of the incident from: the incident/discovery dates in the report, the dates and times extracted from the description and the evidence text (using dateparser, with timezone assumptions stated), the evidence upload and metadata timestamps, and the transaction references.
96. Each generated event: timestamp (with a precision flag: exact, approximate, date-only), a title, a description, the source reference, a confidence, the type (contact, message, payment, account-access, discovery, report, evidence), and the "generated" origin tag.
97. The Timeline tab (officer) shows two layers with a toggle: "Incident timeline" (AI-generated, editable) and "Case activity" (system/officer/citizen events). Use the existing Timeline component. Group by date, with a tooltip for the absolute time.
98. The officer can add, edit, reorder within the same timestamp, confirm, or dismiss events. Edits keep the original AI value in a "changed from" record. Detect and flag inconsistencies (e.g., a payment before the first contact, an event after discovery) with a warning icon and an explanation.
99. Export the confirmed incident timeline into the report automatically.

═══ 17. EVIDENCE GRAPH (WORKFLOW 5) ═══
100. The Graph tab shows a visual representation of connections between entities and evidence. Nodes: Evidence items, Entities (colored/iconed by type), the Case itself (center), and optionally the linked cases (dashed outline). Edges: relation types from section 15 with labels.
101. Controls: zoom, pan, fit view, a minimap, a layout selector (force, hierarchical, radial), filter by entity type/relation/confidence, a confidence threshold slider, "Show linked cases" toggle, a search to highlight a node, and a "Reset view" button.
102. Selecting a node opens a side panel (a bottom sheet on mobile): the details, the sources, the connected nodes, the confirm/dismiss action, and "Open evidence" or "Open case". Hovering highlights the neighbors.
103. Node and edge styling uses tokens, and works in both themes. Do not rely on color alone: use icons, shapes, and labels per entity type, and provide a legend.
104. Accessibility: provide a non-visual alternative: a "Table view" toggle listing the nodes and the relations, keyboard-navigable nodes, and an aria-live message on selection.
105. Performance: handle up to ~300 nodes smoothly. Cluster or collapse beyond that, with a notice. Lazy-load the library.
106. "Export graph" to PNG and JSON (logged). Save the officer's layout positions per case.
107. Empty state: "Run AI analysis to build the evidence graph" with a working button.

═══ 18. AI INSIGHTS TAB AND HUMAN-IN-THE-LOOP ═══
108. Route tab /ai. A header with the model version, "Last analyzed", the job status, and the "Run analysis" (entities, correlation, timeline, and insights in sequence with a stage-by-stage progress view) and "Re-run" buttons.
109. Insight cards, each with: a title, a plain-language explanation, a severity (info, notable, important), a confidence, the evidence references, and the actions (Accept, Dismiss, Add to report, Open source). Example insights: repeated entity across cases, payment destination reused, urgency or impersonation language, a possible victim-pattern match, an inconsistency in the timeline, a mismatched evidence hash.
110. Insight generation (the service): rule-based plus the scikit-learn classifier for the threat type and the risk score. The risk score blends the classifier probability and the rule signals (urgency, OTP/PIN requests, lookalike domains, financial loss, cross-case links), with a documented, unit-tested formula and a visible score breakdown.
111. Ship a small, clearly labeled seed training dataset (synthetic examples in /ai-service/data) and a train script that produces the model file. State in the README that the model is a prototype trained on synthetic data and must be retrained and validated on real data before official use. Show a small disclaimer in the UI: "AI assistance only. Officer review required."
112. Nothing AI-generated is final until accepted. Accepted insights are marked with the officer's name and the time. Dismissed insights stay in the history (hidden by default).
113. Every AI item has a "Why?" explanation. Never show fabricated certainty: show confidence as a label (Low/Medium/High) plus the number.
114. A feedback control per insight (useful / not useful) stored for future model improvement (mock storage).

═══ 19. CITIZEN CONTENT CHECK UPGRADE ═══
115. Replace the Citizen module's simulated analysis with contentAnalysisService backed by POST /v1/content/analyze (URL, image, email, SMS/WhatsApp). Keep the existing AnalysisResult shape and the whole Citizen UI unchanged.
116. The service returns the threatType, the riskScore (0–100), the riskLevel (0–33 Low, 34–66 Medium, 67–100 High), the indicators[], the recommendation (safe or suspicious), and the summary. The indicator rules include: urgency language, OTP/PIN/CVV requests, KYC/bank bait, lookalike or shortened URLs, suspicious TLDs, newly-patterned domains, a mismatched sender, prize/lottery language, a threat/blackmail language, and the credential-harvest form hints.
117. URL analysis is static and lexical only: parse and score the string. The service must NEVER fetch, resolve, or visit the submitted URL. Document this.
118. Image analysis: optional OCR to extract the text, then the same text analysis; if OCR is unavailable return an "image could not be read" indicator with a safe fallback recommendation (Suspicious/unknown, with guidance to report).
119. Keep the fall-back to the deterministic mock when the service is offline. Keep the existing tests green and add the tests for the new service.
120. When a citizen reports a check as a case, carry the AnalysisResult into the case so the officer sees it as "Citizen pre-check result" in the AI tab, labeled and separate from the officer-run analysis.

═══ 20. CHAIN OF CUSTODY (WORKFLOW 7) ═══
121. Every action on evidence and on the case creates an append-only CustodyEntry: id, caseId, evidenceId (nullable), action, actorId, actorRole, actorName, timestamp (ISO-8601 UTC), ipAddress (mock), deviceInfo (mock), details (JSON), previousHash, entryHash.
122. Actions: UPLOADED, VIEWED, DOWNLOADED, HASH_VERIFIED, HASH_MISMATCH_DETECTED, ANNOTATED, AI_ANALYSIS_RUN, ENTITY_CONFIRMED, SHARED_WITH_CITIZEN, ADDED_TO_REPORT, EXPORTED, ACCESS_DENIED, STATUS_CHANGED, ASSIGNED, REVEALED_SENSITIVE_FIELD.
123. Tamper-proofing: entryHash = SHA-256(previousHash + canonical-JSON of the entry fields). Each entry links to the previous one for the same case, forming a hash chain. The first entry uses a documented genesis hash.
124. The custodyService exposes only append() and read(). There is no update or delete anywhere in the code, the API, or the mock. Add a unit test that asserts this.
125. verifyChain(caseId): recompute and compare every link. The result is Intact or Broken (with the first broken entry index). Run it when the Custody tab opens, when exporting, and on a manual "Verify chain" button. Show the result in the case header and log the verification.
126. The Custody tab: a vertical log (the existing Timeline component style) with filters by evidence, action, actor, and date range; a chain-status banner; each entry shows the action, the actor, the time, the short hashes (expandable full), and the details. "Export custody log" as JSON/CSV is available (logged).
127. Add a dev-only "Simulate tampering" button that alters one stored entry so the Broken-chain state can be demonstrated, plus a "Restore" button. Hide it in production builds via an env flag.
128. Include a visible honesty note in the README and a tooltip: the client/mock hash chain demonstrates the design; production must append entries server-side, in a write-once store, ideally with periodic anchoring/signing of the head hash.
129. Custody timestamps come from the service layer (the server time in production), not from the UI.

═══ 21. INVESTIGATION WORKSPACE (WORKFLOW 9A) ═══
130. Tab /investigation. Sections: Notes, Tasks, Information Requests, Findings, and Case Links.
131. Notes: a rich-text-lite editor (bold, lists, links disabled or inert) with a visibility selector (Internal only, never shown to the citizen). The notes are timestamped, attributed, editable only by the author with an "edited" marker (history kept), and "deleted" via a soft delete with a reason (re-auth). Autosave drafts and use the unsaved-changes guard.
132. Tasks: create, assign, due date, priority, and status (To do, In progress, Done). Filters, overdue highlighting, and links to the evidence/entities.
133. Information Requests: compose a plain-language request to the citizen (templates provided: "Please share the transaction receipt", "Please provide the original message"), with an optional due date and the list of the requested file types. Sending it sets the status to "Additional Information Required", creates the citizen-side action-required card (from the Citizen module), a timeline event, a notification, and a custody/audit entry.
134. When the citizen responds (text/files), the officer gets a notification and a "New citizen response" badge. The response files appear in Evidence with their own fingerprints and the custody entries (UPLOADED by citizen).
135. Findings: the officer's structured conclusions (a title, a description, linked evidence/entities/insights, and a confidence label chosen by the officer). Only Findings and the accepted insights flow into the report by default.
136. Case Links: manually link related cases (with a reason). Linked cases are subject to the access rules.
137. Closing a case requires an outcome (Resolved, Closed – no action, Rejected, Transferred) and a summary. It creates the final citizen-visible update. It cannot be reopened except by a status transition allowed in the map, with a note.

═══ 22. CASE REPORT (WORKFLOW 9B) ═══
138. Tab /report and the /officer/reports list. A report builder produces a comprehensive investigation report from the case data.
139. Standard sections (toggle on/off and reorder): Case Summary, Complainant and Victim Details (masked options), Incident Description, Incident Timeline (confirmed events), Evidence Inventory (file, type, SHA-256, timestamps), Entities of Interest (confirmed), Evidence Graph snapshot (an image), Cross-Case Links (confirmed), AI-Assisted Findings (accepted insights, labeled as AI-assisted with the model version), Officer Findings, Chain of Custody Summary (the chain status plus key entries), Actions Taken, and Conclusions/Recommendations.
140. Only confirmed/accepted items are included automatically. Unreviewed AI items are excluded, with a pre-generation checklist that shows what is excluded and why, and a link to review them.
141. The report editor: section-level editing, a live preview, and a version history (draft, final). Finalizing requires the officer's confirmation and creates a locked version with a SHA-256 of the report content, recorded in custody (ADDED_TO_REPORT/REPORT_FINALIZED). Edits after finalizing create a new version.
142. Output: an on-screen preview, "Print / Save as PDF" (print stylesheet), and a generated PDF download via the lazy-loaded library. Include a header with the Case ID, the report version, the generated timestamp, the officer name/badge, and a page footer with the version hash and "Confidential: for official use".
143. Reports list: filters by case, status (draft/final), and date, with working open, duplicate, and view-versions actions.

═══ 23. SECURE EXPORT (WORKFLOW 10) ═══
144. Tab /export. Choose the package contents via checkboxes: the final report (PDF), the evidence manifest (the file names, sizes, SHA-256, timestamps), the evidence files (optional, large), the custody log (JSON/CSV), the entities (CSV/JSON), the graph (JSON/PNG), and the incident timeline.
145. Export flow (a stepper): 1) select the contents, 2) the purpose and the recipient (required: a reason, the recipient agency/name, a case reference), 3) set the passphrase (with the strength meter, 12+ chars) and the optional expiry label, 4) re-authenticate, 5) generate and download.
146. Verify before export: run verifyChain and the evidence hash verification. If the chain is Broken or a hash mismatches, block the export with an explanation unless the officer provides an override justification, which is logged prominently and printed in the package manifest.
147. Packaging: build a ZIP (JSZip) containing the selected files plus MANIFEST.json (the file list with SHA-256, the export metadata, the officer, the purpose, the timestamps, the custody head hash, the app version). Then encrypt the ZIP with AES-256-GCM using a key derived via PBKDF2-SHA-256 (>=310,000 iterations, a random 16-byte salt, a random 12-byte IV) with Web Crypto. Output a single .hsx file: a small JSON/binary header (the version, the salt, the iv, the kdf parameters) plus the ciphertext. Never store the passphrase.
148. After the export, show the package SHA-256, the size, the contents summary, and the instruction that the passphrase must be shared through a separate channel. Log EXPORTED in custody and the audit log (what, why, to whom, the package hash).
149. Add an "Verify package" utility (a modal on the Export tab): the officer selects a .hsx file, enters the passphrase, and the app decrypts it, validates MANIFEST.json hashes, and reports Intact or Tampered. This proves the round trip and is used in the tests.
150. Export history list per case (time, the officer, the contents, the purpose, the package hash). No re-download links (the packages are not stored).
151. Note in the README that this is client-side encryption for the demo, and the production should generate exports server-side, with key management, access-limited storage, and signed packages.

═══ 24. CITIZEN SYNC ═══
152. Officer actions propagate through the shared mock store/service so the Citizen module reflects them live: status changes (Tracker and Timeline), shared updates, information requests (action-required card), and notifications.
153. Citizens see only plain-language, shared content: the status label and explanation, the shared notes, and the requests. They never see the internal notes, the AI insights, the entities, the graph, the custody details, or the officer's personal details (show "Assigned officer: Assigned" or the station only).
154. Mark the citizen-facing endpoints and the officer endpoints separately in API_CONTRACT.md, and write the tests proving that the citizen service strips the internal fields.
155. Add a "Citizen view preview" button in the officer's Overview that opens a read-only modal showing exactly what the citizen sees for this case.

═══ 25. OFFICER NOTIFICATIONS AND AUDIT LOG ═══
156. Reuse the notification components. Officer types: New assignment, Citizen response received, AI analysis completed, Integrity alert (hash mismatch or chain broken), Task due, and System. The bell dropdown plus /officer/notifications, with the mark read, the mark-all, the filters, and the click-through to the exact tab.
157. /officer/audit: the officer's audit trail (login, case views, assignments, status changes, reveals, downloads, exports, AI runs) with filters by action, case, and date range, a search, pagination, and an export (CSV, logged). It is read-only and append-only.
158. Show an integrity alert banner globally in the officer layout when any assigned case has a Broken chain or a hash mismatch, with a link to the case.

═══ 26. OFFICER SETTINGS ═══
159. /officer/settings: Appearance (reuse: Light/Dark/System, text size, reduced motion), Notifications, Security (change the password, the mock 2FA status, the active sessions, the inactivity lock duration), AI preferences (the confidence threshold for the display, the default layout of the graph, the auto-run analysis on case open: off by default), and Display (mask sensitive fields by default: on).
160. The settings persist and apply immediately, with a success toast.

═══ 27. STATES, VALIDATION AND COPY ═══
161. Reuse EmptyState, Skeleton, ErrorState, ConfirmDialog, Toast, and the ErrorBoundary. Add the specific empty states: no assigned cases, no evidence, no entities ("Run AI analysis"), no graph, no timeline events, no custody entries, no reports, no exports.
162. Loading: layout-matching skeletons for the dashboard, the queue, the workspace tabs, and the graph (a placeholder canvas). AI jobs show the staged progress with a Cancel button. The mock latency uses the existing config constant.
163. Errors: a retry-able inline card per tab, so one failing tab never breaks the workspace. The AI service failure falls back per section 13 and keeps the user's work.
164. Forms (notes, requests, tasks, status change, export, report) use Zod, validate on blur and submit, show labeled fields with aria-describedby errors, and focus the first invalid field.
165. Tone: professional, concise, and precise for officers. Keep the plain-language for anything citizen-visible.

═══ 28. RESPONSIVE, THEME AND ACCESSIBILITY ═══
166. Follow the existing breakpoints. The workspace works on tablet and mobile: tabs scroll horizontally, the tables become cards, the graph's side panel becomes a bottom sheet, and the modals become full-screen sheets. The graph and the report preview remain usable at 360px (pan/zoom by touch).
167. All new components work in Light, Dark, and System with no flash. Verify the contrast (WCAG AA) for the entity colors, the risk badges, the graph nodes/edges, and the chain-status banners in both themes.
168. Accessibility: semantic HTML, one h1 per page, keyboard operable everything (including the graph through the table alternative), focus-trapped modals, aria-live for the AI job progress and the integrity alerts, never color alone (icons and text for the risk, the status, the integrity, and the entity types), reduced-motion respected, and a 200% text scale.
169. Run an axe check on the dashboard, the queue, the workspace tabs, the report, and the export, and fix the violations.

═══ 29. SECURITY AND PRIVACY ═══
170. Treat all case data as highly sensitive. No personal data, evidence content, hashes of secrets, passphrases, or tokens in the console logs or error messages. Mask by default with an audited reveal.
171. Never render user or evidence content as HTML. Sanitize everything. Never auto-open the URLs or the files. Render the URLs inert. The preview of the PDF and images uses safe viewers only.
172. Evidence is read-only: no code path modifies the original files or the recorded hashes. Add a test.
173. Rate-limit-style UX in the mock for the repeated failed re-auth attempts (a lockout countdown).
174. Add security notes to the README: the server-side RBAC, the audit immutability, the encrypted storage at rest, the signed exports, the key management, the malware scanning of uploads, the CSP headers, and the data retention policy.

═══ 30. MOCK DATA AND SEEDING ═══
175. Extend the existing mock layer (header: "MOCK DATA: replace with real API integration"). Seed 12 or more cases for officers across the statuses and categories, where several share entities (the same UPI ID, the same phone, the same domain) so that correlation and cross-case links are demonstrable.
176. Seed the evidence with text-heavy items (chat logs, emails, a transaction note) so that the entity extraction and the timeline generation produce rich results. Seed 2 officers and the assignment states.
177. Seed the custody chains for the cases using the real hash-chain function, not the hard-coded hashes. Seed one tampered item and one broken chain behind the dev flag.
178. Persist the mock mutations in localStorage (without the file binaries) and keep the "Reset demo data" action working for both modules.

═══ 31. AI SERVICE IMPLEMENTATION DETAILS ═══
179. /ai-service structure: app/main.py, app/routers/, app/services/{entities,correlation,timeline,content,insights}.py, app/models/schemas.py, app/utils/, data/, models/, tests/, requirements.txt, Dockerfile, README.md.
180. The entity extraction returns the spans (start, end) in the source text. Include unit tests with positive and negative samples for every entity type (valid and invalid IPs, phones in the Indian formats, UPI IDs, defanged URLs).
181. The timeline generation handles relative expressions ("yesterday", "last Friday") relative to the report's submission time, the Indian date formats (DD/MM/YYYY), and the 12/24-hour times, and flags the ambiguous ones with a lower confidence.
182. The classifier: TF-IDF + Logistic Regression with the classes matching the threat types (Phishing, Fake/impersonation, Financial scam, Malware link, Sextortion/blackmail, Fake job/investment, Lottery/prize scam, Other suspicious, None detected). Provide the train.py, the evaluation output (a classification report on a held-out split), and the saved model with a version string returned on every response.
183. Provide GET /v1/health (status plus model version plus the optional-capability flags such as ocr_available, spacy_available) so the UI can show the accurate capability notes.
184. Add the Pydantic request-size limits and the content-type checks. Reject files in the AI service (text only plus the base64 image for OCR, with a size cap). Add the CORS config from the env.
185. Provide a docker-compose.yml (or a documented npm script) to run the frontend and the AI service together, and document the VITE_AI_BASE_URL, VITE_USE_AI_MOCK, and the VITE_AI_FALLBACK_TO_MOCK variables in .env.example.
186. Add the pytest tests for each service and a contract test confirming that the mock's response shape equals the real service's schema (generate the TypeScript types from the OpenAPI schema if feasible, otherwise keep them hand-synced with a test).

═══ 32. PERFORMANCE ═══
187. Lazy-load the officer routes, the graph library, the PDF/zip libraries, and the evidence viewers. Virtualize or paginate the long lists (entities, the custody logs, the audit logs).
188. Run the AI jobs asynchronously with a progress UI. Never block the main thread (compute the SHA-256 and the encryption through the Web Crypto async APIs and chunk the large files, with a progress indicator).
189. Debounce the search (300ms). Memoize the graph data transforms. Cache the AI results per case and the model version, and invalidate on the evidence change.

═══ 33. TESTING ═══
190. Unit tests: the hash-chain append and verify (including tamper detection), the custody immutability (no update/delete exist), the priority score, the allowed status transitions, the risk score mapping and the breakdown, the evidence hash verification, the encryption/decryption round trip and the wrong-passphrase failure, the manifest verification, the field whitelisting for the citizen view, and the entity normalizers.
191. Component tests: the OfficerLayout navigation, the queue filters (URL sync), the Graph panel and its table alternative, the insight card actions, the custody log, the export stepper, and the BackButton in the new routes.
192. Integration tests: the officer login (with 2FA) to the queue, assign, open the case, run the AI analysis, confirm entities, build the report, export, and verify the package; the info request creates the citizen action card; the citizen response notifies the officer.
193. Regression: run the full existing Citizen test suite and confirm it passes. Run the build, the linter, and the type check with zero errors and zero console errors. Run pytest for the AI service.
194. Update TESTING.md with the new commands and a manual QA checklist for both modules.

═══ 34. SCENARIOS TO VERIFY ═══
195. A (investigation end to end): Login as the officer (with the 2FA), open the queue, assign a case to yourself, open the workspace, run the AI analysis, review the entities (confirm 2, dismiss 1), view the graph and the cross-case link, correct one timeline event, add a note and a finding, generate the report, finalize it, and export an encrypted package; verify the package with the Verify tool.
196. B (integrity): Open the seeded case with the tampered file, run "Verify integrity", see the Mismatch warning and the header flag, see the export blocked until the override justification is given, and confirm everything is logged. Use "Simulate tampering" on the custody log and see the Broken chain.
197. C (citizen sync): As the officer, request information from the citizen. As the citizen (another session), see the action-required card on the case, respond with a file, and see the officer receive a notification and the new evidence with its fingerprint and custody entry.
198. D (privacy): Confirm that the citizen view shows no internal notes, insights, entities, the graph, or the custody data, and use the "Citizen view preview" to compare.
199. E (citizen check upgrade): As a citizen, check a phishing SMS, a lookalike URL, and a benign URL through the real AI service (and again with the service stopped, with the fallback), and confirm the same Citizen UI behavior.
200. F (device and theme): Run scenario A's key steps in the Dark mode at 360px and 768px with no layout break, usable graph, and working Back buttons everywhere.
201. G (access): A citizen opening /officer/* gets the 403 page. An officer opening a case they are not assigned to sees "Access restricted" and the denied attempt is logged as ACCESS_DENIED.

═══ 35. ACCEPTANCE CRITERIA ═══
202. The Officer Portal is visually and behaviorally consistent with the Citizen module (the same tokens, the components, the themes, the Back behavior), and every route works in both themes at all breakpoints.
203. Officer login (with 2FA) works from the existing login page, and the role-based access is enforced for both roles.
204. The dashboard, the queue (search, filters, sort, bulk assign, URL deep links), and the case workspace with all 10 tabs work.
205. AI: the entity extraction, the correlation (including cross-case), the timeline generation, and the insights run through the service interface, show the confidence and the reasons, require the officer review, and fall back to the labeled mock when the service is offline.
206. The Evidence Graph renders, filters, and is explorable with the table alternative, and is exportable.
207. The evidence fingerprints (SHA-256 + metadata + timestamp) are recorded, and the integrity verification detects the mismatch.
208. The chain of custody is an append-only hash chain, verified on demand, and the tampering is detected and displayed.
209. The investigation workspace (notes, tasks, info requests, findings) works, and the citizen sync works both ways without leaking the internal data.
210. The report builder produces a versioned, hash-stamped report with print/PDF output, and the secure export produces an AES-256-GCM encrypted package that the verify tool can decrypt and validate.
211. The Citizen Check Content uses the real AI service contract with the unchanged UI.
212. No dead controls, no blank pages, no console errors; the Citizen tests still pass; the new tests pass; the AI service tests pass; the mock and the real AI are swappable by the env flag.

═══ 36. IMPLEMENTATION ORDER ═══
213. Phase 1: Inspect the workspace and write the findings. Add the deps. Create the folders, the env variables, and the officer types.
214. Phase 2: The role-based guards, OfficerLayout, the navigation, the route config, the BackButton extensions, and the officer login with 2FA (replace the coming-soon page).
215. Phase 3: The extended services, the mock data (the seeded cases, the entities, the real hash chains), and the stores.
216. Phase 4: The AI service (FastAPI): the schemas, the entities, the timeline, the correlation, the classifier plus the insights, the content analysis, the tests, and the Docker setup.
217. Phase 5: The frontend AI clients and the mocks, the health check and the fallback, and the job tracking.
218. Phase 6: The dashboard and the case queue (My Cases, assign, bulk, filters).
219. Phase 7: The workspace frame, the Overview, the status transitions, and the Citizen view preview.
220. Phase 8: The Evidence tab, the fingerprint, the integrity verification, the annotations, and the officer upload.
221. Phase 9: The Custody tab, the hash chain, the verification, and the dev tamper tool.
222. Phase 10: The AI Insights, the Entities, and the Timeline tabs.
223. Phase 11: The Evidence Graph.
224. Phase 12: The Investigation tab (notes, tasks, info requests, findings, links) and the citizen sync.
225. Phase 13: The Report builder and the reports list.
226. Phase 14: The Secure Export and the package verifier.
227. Phase 15: The upgrade of the Citizen content check to the AI service.
228. Phase 16: The notifications, the audit log, and the officer settings.
229. Phase 17: The accessibility, security, performance passes; the tests (frontend plus pytest); the scenarios in section 34.
230. Phase 18: Fix the defects. Update the README, the TESTING.md, the API_CONTRACT.md, and the /ai-service/README.md.

═══ 37. FINAL CHECKLIST ═══
231. Confirm the existing code was inspected and reused, the Citizen module still works, and the Citizen tests pass.
232. Confirm the design parity: the same tokens, the components, the themes (Light/Dark/System), the responsive patterns, and the Back button on every officer page.
233. Confirm that every workflow step 4 to 10 exists: the entity extraction, the correlation, the timeline generation, the evidence graph, the evidence fingerprint, the chain of custody, the officer portal, the investigation, the case report, and the secure export.
234. Confirm that the AI output is explainable, shows the confidence, requires the human review, and is never auto-final; the mock/simulated parts are labeled.
235. Confirm that the evidence is never modified, the custody is append-only and verifiable, and the exports are encrypted and verified.
236. Confirm that the citizens never see the internal officer data.
237. Confirm that no control is non-functional, and every route resolves with the 403/404/access-restricted states handled.
238. Confirm that the build, the lint, the type check, the Vitest, and the pytest all pass, with zero console errors.
239. Produce a final summary: what was built, the file structure, how to run the frontend and the AI service, the demo accounts, the demo flows, the known limitations (the prototype model, the client-side custody/encryption), and the production hardening steps.
240. If any requirement is ambiguous, choose the safest, simplest interpretation, document the assumption in the README, and continue.