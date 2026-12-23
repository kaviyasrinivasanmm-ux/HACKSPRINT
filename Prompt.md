MASTER PROMPT FOR GOOGLE ANTIGRAVITY: HACKSPRINT CITIZEN MODULE ONLY

═══ 1. ROLE AND RULES ═══
1. Act as a senior UI/UX designer, frontend architect, and full-stack product engineer building ONLY the Citizen module of HACKSPRINT (Cyber Investigation & Evidence Intelligence platform).
2. First inspect the existing workspace: read package.json, configs, routes, components, and styles. Reuse existing code and conventions. Do not replace the project unnecessarily.
3. Build the Citizen module as one unified, modular application. Do not build the Officer Portal, Evidence Graph, Chain of Custody, Secure Export, or officer-side AI analysis.
4. Every visible button, tab, link, and control must work. No decorative controls, no dead links, no blank pages.
5. Where no backend exists, use clearly separated mock services that mirror real API shapes. Never invent backend functionality silently.
6. After building, run the app, test every route in both themes and at all breakpoints, fix console errors, and fix broken routes and layouts.

═══ 2. PRODUCT SCOPE (FROM THE USER'S WORKFLOW) ═══
7. Citizen/People Portal has exactly four primary tabs: (1) Report, (2) Check Content, (3) Case Details, (4) Profile.
8. Citizen flow A (Check Content): the citizen checks suspicious content BEFORE reporting: URL, Image, Email, or SMS/WhatsApp message. An AI analysis returns Threat Type, Risk Score, and Indicators, then a Result/Recommendation.
9. If the result is Safe/Low: show "No significant threat detected" and offer an optional "Report as case". If Suspicious: show "Potential threat detected" with two outcomes: "Block / Avoid" (stay safe guidance) and "Report as case".
10. Citizen flow B (Report): Case Enrollment, Case Creation (unique Case ID), Evidence Upload, Case Details (incident details, date/time, victim info, description).
11. After submission, the citizen tracks the case in Case Details with a Case Tracker (progress status only; officer-side steps like graph and custody are not shown).
12. Users are ordinary citizens with low technical knowledge. Use calm, plain, reassuring language.
13. Keep the architecture ready for the later Officer Portal and AI module without implementing them.

═══ 3. TECH STACK ═══
14. Keep the existing framework if present. Otherwise use React 18 + TypeScript + Vite.
15. Tailwind CSS with CSS-variable design tokens; dark mode via the class strategy.
16. React Router v6 (nested routes, lazy loading, route guards).
17. Zustand for global state; React Hook Form + Zod for forms and validation.
18. lucide-react icons; CSS transitions or minimal Framer Motion respecting prefers-reduced-motion.
19. Vitest + React Testing Library for tests.

═══ 4. FOLDER STRUCTURE ═══
20. src/core/: App, router, route config, layouts, guards, theme provider.
21. src/shared/: components/ui, hooks, utils, constants, types.
22. src/features/auth/, report/, check-content/, cases/, profile/, home/ (landing after login), each with pages/, components/, hooks/, schemas.ts, types.ts.
23. src/services/api/ (client, endpoints), src/services/mock/ (mock handlers and data), src/services/index.ts switching on VITE_USE_MOCK.
24. src/store/: authStore, themeStore, reportDraftStore, checkHistoryStore, notificationStore, uiStore.
25. Features must not import from each other; share through shared/ or the stores.
26. Add src/features/README.md noting where officer/ and ai/ features will be added later. Create no implementation files for them.
27. All entities get TypeScript interfaces: User, Complaint, Evidence, Case, TimelineEvent, ContentCheck, AnalysisResult, Notification.

═══ 5. DESIGN SYSTEM AND BRANDING ═══
28. Create design tokens for color, spacing (8px grid), radius (8 inputs/buttons, 12 cards, 16 modals), shadows, z-index, and breakpoints.
29. Brand feel: trustworthy, secure, modern, premium. Cyber-security flavored (shield/lock motif) but calm, not "hacker green".
30. Primary: deep indigo-blue. Accent: cyan/teal. Semantic colors: success green, warning amber, danger red, info blue, each with light and dark variants.
31. Risk colors for results: Safe/Low = green, Medium = amber, High = red. Always pair color with an icon and text label.
32. Typography: Inter (system fallback). Scale: display, h1–h4, body-lg, body, body-sm, caption. Minimum body size 16px.
33. Create a text wordmark "HACKSPRINT" with a shield icon component working in both themes.
34. Define states for every control: default, hover, focus-visible, active, disabled, loading.
35. Components use tokens only; no hard-coded colors.

═══ 6. LIGHT AND DARK MODE ═══
36. Support Light, Dark, and System (default System).
37. Light: soft off-white background, white surfaces, slate text, subtle borders.
38. Dark: deep navy background (#0B1020), elevated surfaces (#131A2E), off-white text, de-saturated accents.
39. Apply the theme to every page, component, form, modal, dropdown, toast, tab bar, ticker, chart, skeleton, and notification.
40. Style native elements for dark mode: scrollbars, date/time pickers, file inputs, autofill, selection; set color-scheme.
41. Add a theme toggle in the header on ALL pages, including the login page, plus a selector in Profile settings.
42. Persist the choice in localStorage (hacksprint-theme) and prevent flash via an inline script in index.html.
43. Theme switching is instant with no reload and no loss of form data.
44. Verify WCAG AA contrast in both themes.

═══ 7. RESPONSIVE RULES ═══
45. Breakpoints: mobile <640, tablet 640–1023, laptop 1024–1439, desktop ≥1440; mobile-first.
46. The four tabs (Report, Check Content, Case Details, Profile) appear as a top tab/nav bar on desktop and laptop, a compact tab bar on tablet, and a bottom navigation bar on mobile.
47. Tables become stacked cards on mobile; multi-column grids collapse to one column; modals become full-screen sheets on mobile.
48. Touch targets at least 44×44px. No horizontal scroll from 320px to 1920px.
49. Max content width about 1200px, centered, on large screens.

═══ 8. BACK BUTTON BEHAVIOR ═══
50. Build one reusable <BackButton /> and a useSmartBack() hook. Use it on EVERY page and every sub-page/major section.
51. It is visible, labeled ("Back" with an arrow), at the top-left of page content, and has an aria-label.
52. If in-app history exists (location.key !== "default" or a tracked stack), navigate(-1).
53. Otherwise navigate to the logical parent from a route-parent map (e.g., /cases/:id → /cases, /report/new/3 → /report/new/2, /check/result/:id → /check, /profile/edit → /profile).
54. Final fallback is the Home/Report landing page for authenticated users, or /login for unauthenticated users. Never a blank, broken, or external page.
55. In the report wizard, Back goes to the previous step and preserves all entered data via reportDraftStore.
56. In Check Content, Back from a result returns to the input screen with the previously entered content preserved.
57. Add an unsaved-changes guard: if a form is dirty, show "You have unsaved information: Save draft / Discard / Keep editing" before leaving via Back, tabs, or logout. Also handle beforeunload.
58. Browser back and mobile hardware back behave consistently with the in-app Back button.
59. On top-level tab roots (Report, Check Content, Case Details, Profile) Back goes to the Home landing, or is replaced by a Home label if already at the root.

═══ 9. LOGIN PAGE (FROM YOUR SKETCH #1) ═══
60. Route /login. Layout from the sketch: a header strip at the top, then a rotating information strip (#1), then the role selector, then the login form.
61. Information Strip #1: "display continuously changing information about the application". Build an auto-rotating ticker/carousel of short messages: platform features, cyber safety tips, how reporting works, helpline info, and evidence integrity (SHA-256) highlights.
62. Ticker behavior: change every ~4 seconds with a smooth fade or slide; pause on hover, focus, and touch; manual prev/next and dots; aria-live="polite"; with prefers-reduced-motion, switch to no animation (manual or slow fade).
63. Ticker content comes from a mock config file (src/features/auth/tickerMessages.ts) with at least 10 messages, replaceable by an API later.
64. Role selector: two clearly toggleable options, "Citizen login" and "Investigator login" (segmented control or tabs). Default: Citizen. The selection is remembered during the session.
65. Citizen login form fields (from sketch): Username/Email and Password (show/hide toggle), a "Remember me" checkbox, and a "Login" button with a loading state.
66. Add a "Login with Google" button below the form with a divider "or". Implement it as a mock Google sign-in (simulated popup/consent screen and delay) via authService.googleLogin(). Note in code comments that real OAuth needs a backend/Google client ID. Do not pretend it is real.
67. Add "Forgot password?" and "Create an account" links, both functional.
68. Investigator login uses the same form and Google option, but authenticates a role "officer". After a successful mock officer login, route to /officer-coming-soon: a friendly holding page ("Officer Portal is coming soon") with Logout and Back to login buttons. Do not build any officer features.
69. Validation: inline errors, a generic invalid credentials banner ("Username or password is incorrect") without revealing which, and a temporary lockout countdown after 5 failed attempts.
70. Seed demo accounts in the mock layer: citizen demo@hacksprint.test / Demo@1234 and officer officer@hacksprint.test / Officer@1234; show them in a dismissible dev-only hint box.
71. Responsive: on desktop use a split layout (brand panel plus the ticker on the left, form on the right) while keeping the sketch's order on mobile (ticker above the role selector above the form).
72. Theme toggle and a minimal logo header are visible on the login page.

═══ 10. REGISTRATION AND FORGOT PASSWORD ═══
73. /register fields: Full name, Email, Mobile, Username, Password, Confirm password, Terms and Privacy checkbox. Optional: DOB, State/City.
74. Show a password strength meter and live checklist (8+ characters, upper, lower, number, symbol).
75. Add a mock OTP step (6-digit input with auto-advance, 30-second resend timer, masked contact). Demo OTP is 123456.
76. Block duplicate emails with "An account with this email already exists." Show a success screen after registering.
77. /forgot-password has 3 steps: enter email or mobile, OTP, new password. Use neutral wording to avoid account enumeration. Resend limit of 3.
78. Each step has a working Back with preserved data. Step 1 Back goes to /login.

═══ 11. AUTH, SESSION AND GUARDS ═══
79. authService mimics a real API (async, latency, success and failure, token plus user with a role field: citizen | officer).
80. Isolate token handling in one session module. Add a comment that production should use httpOnly cookies.
81. ProtectedRoute (redirect to /login?returnTo=…) and PublicOnlyRoute. The guards accept a roles array. Citizen routes require role=citizen.
82. After login, redirect to returnTo or the Home landing.
83. Handle 401 with a "Session expired" modal that preserves the current path. Add a configurable inactivity warning with "Stay signed in".
84. Logout: confirm only if a draft or unsaved change exists; clear sensitive state (keep theme), navigate to /login with the message "You have been logged out", and block protected pages via the browser Back button (re-check auth on pageshow/popstate).

═══ 12. CITIZEN SHELL AND NAVIGATION ═══
85. CitizenLayout: header (logo, current page title/breadcrumb, theme toggle, notification bell, user menu with Profile and Logout) plus the four-tab navigation (Report, Check Content, Case Details, Profile).
86. Highlight the active tab using aria-current. Show an unread badge on the bell.
87. Home landing /home (after login): greeting, two large action cards ("Check suspicious content" and "Report a cybercrime"), the latest case status summary, and a safety tip. Both cards route to working flows.
88. Add an "Emergency help" banner/link with configurable constants (for India: helpline 1930, cybercrime.gov.in) and a note to contact the bank immediately for financial fraud.
89. Add the Footer pages as real routes: /privacy, /terms, /help, /contact with sensible static content.
90. Set document titles per route and manage focus on route change.
91. Define all routes in one config with metadata (title, parent, breadcrumb, auth) used by the router, breadcrumbs, document titles, and Back fallback.

═══ 13. CHECK CONTENT: INPUT (TAB 2) ═══
92. Route /check. Heading: "Check suspicious content before you act". Subtext: "Paste or upload something suspicious and we'll help you decide what to do."
93. Four input type selector cards/tabs: URL, Image, Email, SMS/WhatsApp message. Each shows an icon and a one-line description; selecting one reveals its form.
94. URL: a single input with format validation, a "Paste from clipboard" button, and a note "Don't open the link, just paste it here."
95. Image: a drag-and-drop or browse upload for screenshots and photos (jpg, png, webp, up to 10MB) with a preview and a remove button, plus a mobile "Take photo" option.
96. Email: a textarea for the email body, plus optional fields for Sender address and Subject, and an optional upload of a .eml or .txt file.
97. SMS/WhatsApp: a textarea for the message, an optional sender number or name, a channel radio (SMS or WhatsApp), and an optional screenshot upload.
98. Show a privacy note: "We don't store your content unless you choose to report it as a case." (Make the mock behavior consistent with the claim: only persist a check in history if the user opts in. Use a toggle, "Save to my check history".)
99. Primary button "Analyze". Disable it only while a request is in flight. Validate on click and show clear errors.
100. Switching input types preserves each type's entered content within the session. Warn on discard if dirty.
101. Show a "Recent checks" list below the form (from history, if enabled) with the type, the date, the risk label, and a "View result" link. Empty state: "No checks yet".

═══ 14. CHECK CONTENT: AI ANALYSIS (SIMULATED) ═══
102. Analyzing state: a full-card progress view with staged messages ("Reading content…", "Looking for known scam patterns…", "Calculating risk…") taking about 2 to 3 seconds, with a Cancel button.
103. Implement analysis through contentAnalysisService.analyze(input): Promise<AnalysisResult> with a mock implementation. The mock must be deterministic rule-based (keyword and pattern heuristics such as urgency words, lookalike or shortened URLs, requests for OTP or PIN, payment or KYC bait, suspicious TLDs, mismatched sender), not random.
104. Label the mock clearly in code comments: "SIMULATED AI: replace with the real AI module". In the UI show a small discreet note, "Automated analysis. Not a legal verdict."
105. AnalysisResult shape: id, inputType, threatType, riskScore (0–100), riskLevel (low | medium | high), indicators[] (label, description, severity), recommendation (safe | suspicious), summary, createdAt.
106. Threat types include: Phishing, Fake/impersonation, Financial scam, Malware link, Sextortion/blackmail, Fake job/investment, Lottery/prize scam, Other suspicious, and None detected.
107. Map riskScore to a level: 0–33 Low, 34–66 Medium, 67–100 High.
108. Pre-seed test samples in the mock layer so a demo works: e.g., a URL such as "http://secure-bank-verify.xyz/login", an SMS "Your KYC expires today, click here", and an obviously benign sample. Add a dev-only "Try an example" button for each input type.

═══ 15. CHECK CONTENT: RESULT AND RECOMMENDATION ═══
109. Route /check/result/:id. Show three result cards, following the workflow: Threat Type, Risk Score, Indicators.
110. Risk Score card: a gauge or meter plus the number and the label (Low, Medium, or High), with text and an icon, not just color.
111. Threat Type card: the name and a plain-language explanation.
112. Indicators card: a list of detected patterns, each with an icon, a short title, a plain explanation, and a severity tag.
113. Result/Recommendation panel (branching exactly like the workflow):
114. Safe/Low: a green panel, "No significant threat detected". Tips: stay careful; an optional "Report as case anyway" button.
115. Suspicious (medium or high): an amber/red panel, "Potential threat detected". Two clear action buttons: "Block / Avoid" and "Report as case".
116. "Block / Avoid" opens a guidance view or modal: do not click, reply, or pay; how to block the sender (SMS, WhatsApp, email); how to delete safely; how to secure accounts if you already clicked; and links to the relevant Safety content. Include a "Mark as handled" button that stores the outcome in the check history.
117. "Report as case" starts the Report wizard with data prefilled from the check (the category from the threat type, the description including the content and indicators, the evidence attached from the uploaded image or text). The Back button returns to this result.
118. Add secondary actions: "Check another", "Copy summary", and "Save to history" (if not saved).
119. Handle an invalid or missing result ID with a friendly "Result not found" page and a button back to /check.
120. Error state: if the analysis fails, show a retry card, keep the entered content, and never lose input.

═══ 16. REPORT: ENTRY AND CASE ENROLLMENT (TAB 1) ═══
121. Route /report. An intro page that explains the process in 4 plain steps matching the workflow: Case Enrollment, Case Creation, Evidence Upload, Case Details.
122. Include a "What you'll need" checklist, an estimated time (~10 minutes), a privacy assurance, an emergency notice with the helpline, and a note to inform the bank for financial fraud.
123. Buttons: "Start report" (functional), "Resume draft" (if a draft exists), and a link "Not sure? Check suspicious content first" going to /check. Back works.
124. Case Enrollment is step 1 of the wizard: the citizen confirms the reporter identity. Prefill from the profile (name, mobile, email) as editable, and choose "Reporting for: Myself / Someone else". If "Someone else", show an extra victim relationship field.
125. Include a consent checkbox, "Allow officers to contact me", with a preferred contact method radio.

═══ 17. REPORT: WIZARD STRUCTURE ═══
126. Route /report/new/:step with 6 steps: 1 Enrollment, 2 Incident Type and Description, 3 Date, Time and Victim Info, 4 Suspect Information, 5 Evidence Upload, 6 Review and Submit. (Case Creation, with the ID, happens on submit; see section 24.)
127. A stepper: horizontal on desktop and a compact "Step 2 of 6" with a progress bar on mobile. Completed steps are clickable and future steps are locked until the earlier ones are valid.
128. Persist all data in reportDraftStore, mirrored to localStorage (store file metadata only, never the binaries). Auto-save about every 10 seconds with a "Draft saved" indicator, and provide "Save draft" and "Save and exit".
129. Footer actions on each step: Back (previous step), Continue (validates), and Cancel (confirm). Show what is wrong rather than silently blocking.
130. Steps are deep-linkable. A direct visit to a later step without valid earlier data redirects to the first incomplete step.
131. Focus moves to the first field or error when the step changes, and Enter submits where appropriate.

═══ 18. REPORT: INCIDENT DETAILS (STEP 2 and 3) ═══
132. Incident type cards (single select, searchable): Online financial fraud (UPI/card/banking), Phishing or fake links, Social media hacking, Identity theft, Online harassment, Sextortion or blackmail, Ransomware or malware, Fake job or investment scam, Online shopping fraud, Data breach or privacy violation, Fake/impersonation profiles, Other (required free-text).
133. A subcategory dropdown appears per type. Sensitive types (sextortion) show supportive guidance: "Do not pay. Preserve evidence. You are not alone."
134. Description: Short title (10–100 chars) and Detailed description (50–3000 chars) with a live counter, guiding prompts ("What happened? Who contacted you? How? What did you lose?"), and a warning "Never enter passwords or OTPs here."
135. Optional fields: financial loss amount plus currency (required for financial types), platform/website/app, transaction ID, and a toggle "Is the incident still ongoing?" (flags urgency).
136. Step 3 date and time: Incident date (required, a picker, no future dates), Time (optional, with an "I'm not sure" checkbox), and Discovery date (not earlier than the incident date). Location: Country, State, City.
137. Victim info (matching your "victim info" note): name, age range, contact, and whether the victim is a minor (if yes, show extra care guidance and the guardian contact field).
138. Prefilled data from a Check Content result is shown with a subtle "Prefilled from your check" tag and remains editable.

═══ 19. REPORT: SUSPECT INFO (STEP 4) ═══
139. The whole step is optional: "Share only what you know. It's okay to skip."
140. Fields support multiple entries with "Add another" and a remove button: name or alias, phone numbers, emails, social handles or profile URLs, website URLs/domains, bank account/UPI IDs, other details.
141. Use soft format validation (warnings, not blocks). Add an "I don't know the suspect" checkbox that collapses the fields.
142. The labels match the entities the future AI module will extract (IP, email, phone, account, UPI, domain) so the data is structured and ready. Do not run any extraction now.

═══ 20. REPORT: EVIDENCE UPLOAD (STEP 5) ═══
143. A drag-and-drop zone, "Browse files", and mobile "Take photo".
144. Accept images (jpg, png, webp), PDF, docx/txt, audio (mp3, wav, m4a), video (mp4, mov), plus logs and recordings. The limits are config constants (25MB per file, 10 files, 100MB total).
145. A file list with a thumbnail or icon, a name, a size, a simulated progress bar, a remove button with an undo toast, an optional caption, and an evidence type tag (Screenshot, Chat log, Transaction proof, Email, Call recording, Log file, Other).
146. Validation: check type by extension and MIME, per-file size, count, and total with specific messages ("invoice.pdf is 31MB. The maximum is 25MB."). Detect duplicates and offer skip or keep.
147. A per-file status of Ready, Uploading, Failed (Retry), or Rejected (reason). One failed file never blocks the others. Block Continue only while an upload is in progress.
148. Compute a SHA-256 hash of each file client-side (Web Crypto) and store it in the evidence metadata along with the MIME type, size, and timestamps. Show it as an "Integrity fingerprint" in the file details (matches the workflow's Evidence Fingerprint: SHA-256 + metadata + timestamp). Do not build the chain of custody.
149. An "Evidence tips" panel: don't edit or crop originals, keep the original messages, and save URLs and transaction IDs. State that evidence is optional but strongly recommended.
150. A preview modal for images and PDFs. Files persist in memory during Back and Next, with a warning if a refresh would lose them.

═══ 21. REPORT: REVIEW AND SUBMIT (STEP 6) ═══
151. A read-only summary in cards per section, each with "Edit" that jumps to that step and returns to the review after saving.
152. A completeness indicator with warnings for helpful missing info.
153. Required declaration checkbox ("I confirm the information is true to the best of my knowledge") plus an acknowledgment about false complaints.
154. "Submit complaint" with a loading state, double-submit prevention, and an idempotency key. On failure, keep all data and show a retry banner. Do not clear the draft until success.

═══ 22. CASE CREATION AND CASE ID ═══
155. On submit, complaintService.submit() runs the workflow stages with visible progress: Case Enrollment confirmed, Case created, Evidence stored.
156. Generate a unique Case ID in the format HS-YYYY-XXXXXX (e.g., HS-2026-004821) via a service function the backend can replace later. It must be unique within the mock store and never regenerated for the same submission.
157. The success page /report/success/:caseId: a subtle success animation, the Case ID with a copy button, the submission timestamp, 3 plain "what happens next" steps, and a printable acknowledgment receipt.
158. Buttons: "Track this case" (to /cases/:caseId), "Report another incident", and "Go to home". Clear the draft only after success.
159. The first timeline event ("Complaint submitted") and a notification ("Your complaint HS-… has been received") are created automatically.

═══ 23. CASE DETAILS WITH TRACKER (TAB 3) ═══
160. Route /cases: the list of the citizen's cases with search (Case ID or title), status filter chips, a category filter, a date range, and a sort (newest, oldest, recently updated). Filters are URL-deep-linkable (e.g., /cases?status=in_progress).
161. Desktop shows a table (Case ID, Title, Category, Submitted, Last updated, Status badge); mobile shows stacked cards. Rows are clickable and keyboard accessible. Pagination preserves the page and filters when returning with Back.
162. Empty state ("You haven't reported anything yet" + a Report button) and a "no results" state with "Clear filters".
163. Route /cases/:caseId: header with the Case ID (copy), title, status badge, category, submitted date, and last update. An unknown or unauthorized ID shows a "Case not found" page with a button back to /cases.
164. Sections or tabs: Overview, Tracker, Evidence, Updates, and Submitted Details (incident details, date/time, victim info, description, as in your "Case details with case tracker" note).
165. Case Tracker: a horizontal stepper (vertical on mobile) of citizen-friendly stages: Submitted, Case Created, Under Review, Investigation In Progress, Additional Information Required, Resolved/Closed (plus a Withdrawn/Rejected terminal state). The current stage is highlighted, completed stages are checked, and the future stages are dimmed.
166. Centralize the status metadata (label, icon, color token, plain-language explanation, expected next step) in one constants file.
167. A vertical timeline of events (reverse-chronological with a toggle), with an icon, title, description, and a relative timestamp (with an absolute-time tooltip), grouped by date. Events that need the citizen's action are visually distinguished.
168. "Additional Information Required" shows a prominent call-to-action card with a response form (text plus a file upload) that adds a timeline event.
169. Evidence tab: the files with previews, type tags, and hash fingerprints, plus an "Add more evidence" modal that reuses the upload component and validation.
170. Actions: "Download case summary" (print view), "Contact support" (a mock modal form), and "Withdraw complaint" (only in eligible statuses, with a reason and a strong confirmation).
171. Assigned officer shows "Pending" as a placeholder only. Do not invent officer functionality or show any internal fields.
172. Include a dev-only "Simulate update" control (env-flag gated, hidden in production) that advances a case's status so the tracker, the timeline, and the notifications can be demonstrated.
173. Seed the mock data with 6 to 8 cases across the statuses, with full timelines and evidence metadata.

═══ 24. NOTIFICATIONS (CITIZEN UPDATES) ═══
174. Bell dropdown (latest 5, "View all") plus a page at /notifications. Types: Case update, Action required, Safety alert, and System.
175. Actions: mark read, mark all read, delete, and click-through to the related case. Filters: All, Unread, Case updates. The unread badge updates instantly and persists in the mock store.
176. A toast for new notifications (e.g., after a simulated status change), dismissible, and honoring reduced motion.

═══ 25. PROFILE (TAB 4) ═══
177. Route /profile: the avatar (initials fallback), the name, the username, the email, the mobile number, the member-since date, and the verification badges.
178. Sections: Personal information, Contact details, Address, Emergency contact (optional), and Activity summary (the number of cases, the checks, and the evidence files) linking to the relevant tabs.
179. Route /profile/edit with the same validation as registration, an avatar upload with preview (2MB, jpg/png), and a dirty-form guard. Changing the email or mobile requires mock OTP re-verification. The header and the greeting update immediately after saving.
180. Settings area inside Profile (/profile/settings): Appearance (Light/Dark/System, text size Normal/Large, reduced motion), Notifications (in-app, email, SMS toggles, with email and SMS marked "mock only" in comments), Security (change password with the strength meter, a mock two-factor toggle, an active sessions list with "Log out other devices"), and Privacy (a "Download my data" mock JSON export, with the check history clear button).
181. Account deletion requires typing DELETE plus the password, with a warning about active cases. Mock only, noted in comments.
182. A Logout button is available in the profile and the user menu, following the logout rules in section 11.

═══ 26. STATE PATTERNS ═══
183. Reusable EmptyState (icon, title, message, working action) for: no cases, no checks, no notifications, no evidence, no search results, and no timeline.
184. Loading: layout-matching skeletons, inline button spinners with a stable width, a branded lazy-route loader, and simulated mock latency (300–900ms) via a config constant. No spinners for operations under ~200ms.
185. Errors: a global ErrorBoundary ("Something went wrong": Try again / Go home), a 404 page and a 403 page (both with a working Back), retry-able inline error cards, an offline banner, and human-friendly messages with no stack traces. Never lose user-entered data on an error.
186. Success: toasts (about 4 seconds, with a close button and aria-live) and full-page success screens for registration, the case submission, and the password reset, each with a working primary action.

═══ 27. FORM VALIDATION ═══
187. Zod schemas per form, colocated with the feature. Validate on blur and submit, and revalidate on change after the first error. Show no errors before interaction.
188. Every field has a visible label (not placeholder-only), helper text where useful, and errors linked via aria-describedby.
189. On failed submit, focus the first invalid field and scroll to it. Long forms get an error summary with links to the fields.
190. Trim inputs, normalize phone numbers, and never render raw HTML from user input.

═══ 28. ACCESSIBILITY ═══
191. Target WCAG 2.1 AA with semantic HTML, one h1 per page, a skip link, and visible focus rings in both themes.
192. Everything is keyboard operable. Modals trap focus, close on Escape, and restore focus. Use aria-current for the tabs and the stepper, aria-live for the ticker, toasts, and the analysis progress, and aria-label for icon buttons.
193. Never convey meaning by color alone: the risk levels and statuses always carry text and icons.
194. Respect prefers-reduced-motion and support 200% text scaling. Run an axe check on the key pages and fix the issues.

═══ 29. SECURITY AND PRIVACY ═══
195. Treat all data as sensitive: no personal data, tokens, or content in production logs. Never store passwords in the frontend; keep the mock credentials only in the clearly labeled mock files.
196. Escape and sanitize all user content. Never use dangerouslySetInnerHTML with user content.
197. Client-side file validation is only UX. Add comments that the server-side validation and malware scanning are mandatory in production.
198. Keep sensitive data out of URLs and mask it in the UI (e.g., a partly masked mobile number).
199. Never auto-open, fetch, or render submitted URLs. Show them as inert text only (and prevent them from becoming clickable links), so the app can't be used to visit malicious sites.
200. Add security header and CSP notes to the README, plus a visible privacy assurance on the report and the check pages.

═══ 30. REUSABLE COMPONENTS ═══
201. Primitives: Button, IconButton, Input, PasswordInput, Textarea, Select, Checkbox, RadioCard, Toggle, DatePicker, OtpInput, SegmentedControl.
202. Containers and feedback: Card, Badge, StatusBadge, RiskBadge, Tabs, Modal, Drawer/Sheet, Dropdown, Tooltip, Toast, Accordion, ConfirmDialog, Alert/Banner, Skeleton, EmptyState, ErrorState.
203. Data and flow: Stepper, ProgressBar, RiskGauge, Timeline, CaseTracker, Table (responsive), Pagination, SearchInput, FilterChips, FileDropzone, FileList, FilePreviewModal, InfoTicker.
204. Layout: AppShell, TopTabs, BottomNav, PageHeader (title, Back, actions), Breadcrumbs, ThemeToggle, CopyButton, Avatar, Footer.
205. Document each component with a typed props interface. Add a dev-only /dev/components style guide showing all of them in both themes.
206. Prefer composition: if a pattern appears twice, extract it.

═══ 31. STATE, ROUTING AND API ═══
207. Stores: authStore, themeStore, reportDraftStore, checkHistoryStore, notificationStore, uiStore. Persist only what's needed (theme, draft, settings, read states, check history). Reset user-specific stores on logout.
208. Public routes: /login, /register, /forgot-password, /privacy, /terms, /help, /contact.
209. Protected citizen routes: /home, /check, /check/result/:id, /report, /report/new/:step, /report/success/:caseId, /cases, /cases/:caseId, /notifications, /profile, /profile/edit, /profile/settings. Plus /officer-coming-soon for the officer role.
210. Redirect "/" to /home when authenticated, otherwise /login. Add a catch-all 404. Reserve /officer/* and /ai/* (currently 404 or the coming-soon page).
211. Lazy-load the routes; scroll to the top on a route change and restore the scroll on Back.
212. apiClient wrapper (base URL from the env, JSON handling, auth header, timeout, normalized ApiError) plus the service modules: authService, userService, complaintService, evidenceService, caseService, contentAnalysisService, notificationService.
213. Endpoint constants in one file (e.g., POST /auth/login, POST /auth/google, POST /checks, GET /checks/:id, POST /complaints, POST /evidence/upload, GET /cases, GET /cases/:id).
214. The mock implementations mirror the real response shapes (including the pagination and error shapes). Switch with VITE_USE_MOCK. Document the contract in src/services/API_CONTRACT.md.
215. Mock data lives only in src/services/mock/ with a header "MOCK DATA: replace with real API integration." Persist the mock mutations in localStorage and provide a "Reset demo data" action (in the dev tools or the settings).
216. Provide .env.example with VITE_API_BASE_URL, VITE_USE_MOCK, and the helpline constants.

═══ 32. FUTURE COMPATIBILITY ═══
217. Officer Portal: the User.role field and the roles-aware guards, a pluggable layout system (an OfficerLayout can be added without touching CitizenLayout), extensible Case and TimelineEvent types with optional internal fields that the citizen UI never shows.
218. AI module: the analysis lives behind contentAnalysisService (replaceable by the real model). The Evidence and Case types include optional "future" fields (analysisStatus, extractedEntities). Do not implement entity extraction, correlation, the graph, or the chain of custody. Do not show any AI claims for the case internals.
219. Shared components and the design system contain no citizen-specific logic.

═══ 33. PERFORMANCE AND TESTING ═══
220. Route-level code splitting; lazy-load the heavy parts (the file preview, the gauge, the dev tools). Debounce the search (300ms), paginate the long lists, and lazy-load the images with explicit dimensions. Aim for a Lighthouse score of 90 or more.
221. Unit tests: the Zod schemas, the Case ID generator, useSmartBack, the status metadata, the file validators, the mock analysis heuristics, and the risk-level mapping.
222. Component tests: BackButton, ThemeToggle, InfoTicker, FileDropzone, Stepper, CaseTracker, and RiskGauge.
223. Integration tests: login to home, check content to result to report as case (prefilled), the full report submission, the draft persistence, and the unsaved-changes guard.
224. Run the build, the linter, and the type check with zero errors and zero console errors. Provide a TESTING.md with the commands and a manual QA checklist.

═══ 34. USER SCENARIOS TO VERIFY ═══
225. A (suspicious SMS): Login as a citizen, open Check Content, choose SMS/WhatsApp, paste a KYC scam message, Analyze, get Suspicious with indicators, then choose "Block / Avoid" and read the guidance, mark as handled.
226. B (safe content): Check a benign URL, get Safe/Low, then optionally "Report as case anyway".
227. C (check to report): From a Suspicious result click "Report as case", see the prefilled wizard, add the evidence, submit, get the Case ID, and track it in Case Details.
228. D (interruption): Start a report, reach step 4, press Back twice, change the type, go forward (the data is preserved), refresh, and resume the draft.
229. E (investigator toggle): On the login page switch to "Investigator login", sign in with the officer demo account, and land on the coming-soon page, with Logout and Back working.
230. F (theme and device): Switch to Dark mode on a phone-width viewport during the report, rotate, and navigate by the bottom tabs, with no layout break and no data loss.
231. G (errors): Upload an oversized file and a wrong type, simulate a network failure on submit, and confirm the data stays and the retry works.

═══ 35. ACCEPTANCE CRITERIA ═══
232. The login page shows the rotating info strip, the Citizen/Investigator selector, the username and password fields, and "Login with Google", all functional (Google is mocked and labeled).
233. The four tabs (Report, Check Content, Case Details, Profile) are present in the correct navigation pattern for every breakpoint, and every route renders in both themes with the theme persisting without a flash.
234. Check Content supports URL, Image, Email, and SMS/WhatsApp; returns the Threat Type, the Risk Score, the Indicators, and a Safe/Low or Suspicious recommendation; and Suspicious offers working "Block / Avoid" and "Report as case" paths.
235. The report flow covers Case Enrollment, Case Creation with a unique Case ID, Evidence Upload with validation and SHA-256 fingerprints, and Case Details (incident, date/time, victim, description).
236. Case Details shows the case tracker, the timeline, and the evidence, and updates live in mock mode.
237. Every page has a working Back button obeying section 8, including after a refresh or a direct URL visit.
238. No dead controls, no blank pages, no console errors; the forms are accessible and keep their data on navigation, errors, and theme switches.
239. The mock data and the simulated AI are isolated, labeled, and swappable. The Officer Portal and the AI internals are not implemented.

═══ 36. IMPLEMENTATION ORDER ═══
240. Phase 1: Inspect the workspace, set up the tooling, the structure, and the env files.
241. Phase 2: The design tokens, the themes, the persistence, and the no-flash script.
242. Phase 3: The UI primitives and the /dev/components style guide.
243. Phase 4: The route config, the layouts, the four-tab navigation, the BackButton, useSmartBack, and the unsaved-changes guard.
244. Phase 5: The types, the services, the mock data, and the stores.
245. Phase 6: The login page (with the ticker, the role selector, and mock Google), the register page, the forgot password page, the guards, and the officer coming-soon page.
246. Phase 7: The Home landing and the empty, loading, and error components.
247. Phase 8: Check Content (the input, the analysis, the result, Block/Avoid, the history).
248. Phase 9: The Report wizard (the enrollment, the incident, the suspect, the evidence, the review, the success with the Case ID).
249. Phase 10: Case Details (the list, the detail, the tracker, the timeline, the info-request response).
250. Phase 11: The notifications, the profile, the profile editing, the settings, and the logout.
251. Phase 12: The static pages, the 404/403 pages, and the error boundary.
252. Phase 13: The accessibility, security, and performance passes.
253. Phase 14: The tests, the build, the lint, the type check, and the scenarios in section 34.
254. Phase 15: Fix the defects, then write the README, the TESTING.md, and the API_CONTRACT.md.

═══ 37. FINAL CHECKLIST ═══
255. Confirm the workspace was inspected and no working code was needlessly replaced.
256. Confirm Light, Dark, and System work everywhere, including the modals, the toasts, the native inputs, and the print views.
257. Confirm the Back button is on every page and passes the section 8 cases.
258. Confirm the workflow fidelity: Check Content (URL/Image/Email/SMS-WhatsApp, then AI analysis, then the result, then Safe or Suspicious, then Block/Avoid or Report as case), the Report (the enrollment, the creation, the evidence upload, the details), and the tracker.
259. Confirm that no control is non-functional and every route resolves.
260. Confirm the responsive behavior at 360, 768, 1024, and 1440px, including the touch targets.
261. Confirm the simulated AI and Google login are clearly labeled as mocks in code, and the service layer is ready for real APIs.
262. Confirm the build, the lint, the type check, and the tests pass with zero console errors.
263. Produce a final summary: what was built, the file structure, the mock credentials, the known limitations, and the backend integration steps.
264. If any requirement is ambiguous, choose the safest, simplest interpretation, document the assumption in the README, and continue.