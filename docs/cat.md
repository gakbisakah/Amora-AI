# MASTER EXECUTION PROMPT — AMORA AI FINAL REFACTOR & QUALITY ASSURANCE

## ROLE

Act as a Senior Full-Stack Software Engineer, Application Security Engineer, UI/UX Designer, Product Architect, and QA Automation Engineer.

You are working on an existing application called:



Your assignment is to refactor and improve the existing codebase into a focused, reliable, professional, secure, and competition-ready web application and Mode kerja: Agent / Coding Agent

Workspace: Buka root repository Amora AI, bukan hanya folder frontend.

Tugas: Audit → Refactor → Implementasi → Automated Testing → Final Report..

This is an implementation task, NOT merely a design proposal.

You must inspect the repository, understand its actual architecture, implement the agreed product changes, preserve working functionality, run automated tests, and produce a truthful final QA report.

Do not stop after writing a plan. Implement the approved changes in the existing project.

---

# PART 1 — PROJECT CONTEXT AND PRODUCT DIRECTION

Amora AI is a pre-forensic digital evidence preservation platform for victims of Online Gender-Based Violence (KBGO).

Target competition category:

**Sub-Theme 1 — Smart Governance & Public Service Web Innovation for Efficient and Transparent Public Services.**

Related SDG:

**SDG 16 — Peace, Justice, and Strong Institutions.**

The central problem:

Victims may possess screenshots, videos, audio recordings, and other digital evidence but lack a safe, structured, and understandable process to:

1. Preserve their digital evidence.
2. Protect the confidentiality of evidence.
3. Share evidence with authorized legal assistants or investigators.
4. Verify evidence integrity.
5. Maintain a traceable activity history.
6. Prepare reports and monitor follow-up.

Amora AI must solve this problem through one coherent user journey.

## Final product positioning

Amora AI is:

"A secure pre-forensic digital evidence platform that enables victims to preserve digital evidence locally, securely share evidence with authorized parties, verify evidence integrity, and manage reporting follow-up through a structured and privacy-conscious workflow."

Do not reposition Amora as:
- A generic AI chatbot.
- A mental-health diagnosis application.
- A court decision prediction tool.
- An official police reporting system.
- A government database integration that does not actually exist.

The main product value is DIGITAL EVIDENCE PRESERVATION AND ACCOUNTABLE CASE FOLLOW-UP.

AI is a supporting capability, not the foundation of the platform.

---

# PART 2 — FIRST AUDIT THE EXISTING CODEBASE

Before changing anything:

1. Inspect the full repository structure.
2. Read `final.md` if it exists in the workspace.
3. Inspect README, package.json, lockfiles, configuration, environment examples, Supabase configuration, SQL migrations, and existing documentation.
4. Identify the actual frontend framework, backend, database, libraries, routing system, authentication, styling system, and testing framework.
5. Inspect all existing routes and identify their dependencies.
6. Check the current Git status and preserve all pre-existing user modifications.
7. Identify currently working features and existing failures.
8. Locate duplicated components, unused pages, dead code, insecure client-side authorization, and duplicated business logic.

The known architecture documented for Amora includes:

- React + Vite.
- Supabase Auth.
- PostgreSQL.
- Supabase Row Level Security.
- Supabase Edge Functions.
- Web Crypto API.
- IndexedDB.
- SHA-256.
- ECDSA P-256.
- AES-256-GCM.
- OpenTimestamps.
- AI proxy using a backend service.
- Role-based navigation.

However, verify these against the actual repository. The existing source code is authoritative when documentation and implementation differ.

Do not blindly rewrite the entire application.

Do not replace the existing stack without a compelling technical reason.

Do not introduce a new UI framework when the existing one can support the requested interface.

Do not overwrite existing user changes.

Create an implementation plan based on the real codebase, then execute it.

---

# PART 3 — FINAL FEATURE DECISIONS

This section is mandatory. Follow these decisions.

## A. FEATURES THAT MUST BE PRESERVED

### 1. Evidence Vault

Preserve and improve:

- Local file selection and drag-and-drop.
- SHA-256 file hashing.
- ECDSA P-256 digital signatures.
- Non-extractable private key storage in IndexedDB, subject to existing browser support.
- Evidence metadata.
- JSON evidence manifest.
- PDF pre-forensic report.
- Key fingerprint registration.
- Local-first evidence processing.

IMPORTANT:

The original evidence file must not be uploaded to Supabase during the sealing process.

Metadata, digest, signature, and required manifest information may be synchronized according to the application's consent and security rules.

Do not describe all application data as 100% local when metadata is transmitted to cloud services.

Show a clearly visible privacy explanation before the user seals evidence.

### 2. OpenTimestamps

Keep OpenTimestamps as the primary external timestamp mechanism.

Preserve:

- SHA-256 digest submission.
- OTS file generation and storage.
- Pending state.
- Confirmed state.
- Local verification of available attestations.
- Chain of Custody event for timestamp creation.

Remove RFC 3161 as an active user-facing MVP feature.

Do not delete existing code or migrations until dependencies have been inspected.

Do not label a pending attestation as confirmed.

A timestamp must not be represented as proof of the actual occurrence date of a criminal incident.

### 3. E2EE Case Sharing

Preserve:

- AES-256-GCM encryption.
- Browser-side encryption.
- Encrypted package storage.
- Secure decryption in the recipient's browser.
- Authorized recipient roles.
- Expiration setting.
- Access revocation.
- Package activity history.

Simplify the interface:

- Keep expiration settings.
- Keep immediate revocation.
- Remove user-configurable maximum-open settings from the MVP.
- Remove the access-extension request and approval workflow from the MVP.

If the current database RPC still requires `max_opens`, preserve a safe server-side limit internally rather than introducing a breaking database change.

Do not remove server-side authorization checks.

IMPORTANT SECURITY REQUIREMENT:

The existing documentation uses a decryption key inside a URL fragment such as `#k=...`.

Preserve the principle that the key is not sent in HTTP requests.

Do not log the fragment, encryption key, or plaintext case data.

Inspect whether keys can leak through browser history, copying, screenshots, browser extensions, or unsafe links. Add an appropriate warning and safer link-handling behavior.

Also ensure that the original evidence file can actually be delivered to the authorized recipient through a separately agreed secure transfer process.

The encrypted metadata package alone must not be falsely presented as containing the original evidence file.

Revocation must be described accurately: it blocks future server-authorized package openings, but cannot erase copies already downloaded or decrypted by the recipient.

### 4. Four-Layer Evidence Verifier

Preserve all four verification layers:

1. SHA-256 file integrity.
2. ECDSA P-256 signature verification.
3. Public-key registry and key status.
4. OpenTimestamps verification.

The verifier must be usable by public visitors without forcing them to register.

Required inputs:

- Original evidence file.
- JSON manifest.
- Optional OTS file.

Display four clearly separated results with:

- PASS.
- FAIL.
- PENDING.
- UNAVAILABLE.

Each result must explain what was verified.

Do not show an overall "VALID" status when a required verification layer has failed.

Clearly explain that successful integrity verification does not automatically establish authenticity of the original event or legal admissibility.

### 5. Chain of Custody

Preserve:

- Append-only event recording.
- SHA-256 hash chaining.
- Sequence numbering.
- Previous hash.
- Current entry hash.
- Server-side append RPC.
- Database protection against UPDATE and DELETE.
- Client and server verification when available.

Keep these core events:

- EVIDENCE_SEALED.
- OTS_ANCHORED.
- PACKAGE_SHARED_E2EE.
- PACKAGE_OPENED.
- PACKAGE_REVOKED.

Remove access-extension-specific events from the MVP if those features are disabled.

Do not fabricate custody events.

Do not claim local-only logs have the same tamper resistance as server-enforced append-only records.

### 6. Takedown Tracking

Preserve and improve:

- Platform selection.
- Incident category.
- Report preparation.
- Official reporting links.
- Checklist.
- Ticket or reference number.
- Follow-up timeline.
- Status management.
- User-controlled escalation notes.

Use the following lifecycle:

DISUSUN → DILAPOR → DITANGGAPI → SELESAI / DIEKSKALASI.

IMPORTANT:

Distinguish the source of each status.

User-entered status:
- Prepared.
- Submitted.
- Follow-up recorded.

Institution-confirmed status:
- Received by institution.
- Institution is responding.
- Institution confirms completion.

Never label user-entered information as an official government confirmation.

Do not imply the application is connected to police, government, or platforms unless an actual integration exists.

Keep SLA as a personal follow-up reminder only.

Do not claim that 48 hours is a legally guaranteed response time.

### 7. Security, RBAC, and Privacy

Preserve:

- `korban`.
- `pendamping`.
- `penyidik`.
- `admin`.
- Guest/local mode, if supported.
- Server-authoritative role management.
- Supabase RLS.
- Database role-protection trigger.
- Invitation-based institutional access.
- Consent records.
- Privacy settings.
- Account deletion.
- PII redaction before AI requests.

Do not use frontend-only authorization.

Server-side authorization must remain authoritative.

Preserve existing migrations and security policies unless a verified, necessary change is implemented through a safe, reviewed migration.

Do not drop production tables.

### 8. AI Case Preparation Assistant

Keep one primary AI feature.

Rename or consolidate the relevant user-facing AI functionality as:

**AI Case Preparation Assistant.**

Its responsibilities:

1. Accept a victim-written incident chronology.
2. Redact unnecessary personal information.
3. Organize the chronology clearly.
4. Generate a draft report.
5. Provide a relevant preparation checklist.
6. Show available verified official references.
7. Allow the victim to review and edit the output before using it.

AI must not:

- Determine guilt or innocence.
- Claim to make legal decisions.
- Diagnose mental conditions.
- Guarantee takedown success.
- Generate threatening or deceptive responses to perpetrators.
- Invent legal provisions.
- Replace lawyers, investigators, or emergency services.

All AI output must be explicitly labeled.

If AI is unavailable, show a clear unavailable state or a clearly labeled local simulation.

Never present mock output as a genuine AI response.

All provider API keys must remain server-side.

---

## B. FEATURES THAT MUST BE SIMPLIFIED

1. Dashboard: show only relevant real data.
2. Institutional invitations: retain basic issue, revoke, and redeem actions.
3. Legal assistant: convert it into searchable official legal references with source links; no unrestricted legal chatbot.
4. PWA: preserve a minimal offline application shell and local hashing; remove complex synchronization.
5. Realtime: use basic data refresh where realtime is not required.
6. Security settings: preserve key status, privacy consent, and safe logout.
7. Quick Exit: provide a safe exit to a neutral public page without unexpectedly deleting the user's evidence or cryptographic keys.
8. Case sharing: retain expiration and revocation, but simplify the user interface.

For Legal Assistant:

Only show results from verified official sources in `legal_corpus`.

If there is no matching official source, display:

"Tidak ditemukan rujukan resmi yang sesuai."

Do not fabricate article numbers, legal provisions, or URLs.

---

## C. FEATURES TO DISABLE OR REMOVE FROM THE MVP

These features must not remain in the primary navigation or active user journey:

1. AI Safeguard parallel crisis classification.
2. AI-generated three delaying-response drafts for perpetrators.
3. AI-generated Python forensic audit scripts.
4. AI comparison of Merkle Root results.
5. AI trial simulation with readiness scores of 0–100%.
6. Dedicated courtroom simulation workflow.
7. User-facing RFC 3161 timestamp workflow.
8. Case access-extension request and approval workflow.
9. User-configurable maximum package-opening counts.
10. Advanced disguised calculator/diary interface.
11. Automatic destructive Panic Wipe that deletes all IndexedDB databases and keys.
12. Realtime multi-tab synchronization if it is not required by the core journey.
13. Public live statistics until data governance and real data availability are established.

Do not simply hide these functions while leaving broken buttons.

Remove or disconnect unused navigation, route references, imports, handlers, UI components, and obsolete tests safely.

If deleting a module creates a dependency problem, refactor carefully.

Do not delete Supabase tables, historical data, RLS policies, production records, or migrations just because a module has been postponed.

Keep postponed database capabilities intact until a separate database migration review.

For the public transparency page:

- Remove live or unverified statistics from the MVP.
- If a visual prototype is retained, clearly label every record as SIMULASI.
- Never imply simulated cases are real reports.

For the emergency support feature:

KEEP emergency resources and official links.

Only remove AI-based crisis diagnosis.

---

## D. FEATURES TO DEFER TO A FUTURE ROADMAP

Do not develop these as active MVP features:

1. Merkle Tree forensic audit module.
2. Courtroom simulation.
3. Public transparency analytics using real victim data.
4. Encrypted backup and restoration.
5. Advanced disguise mode.
6. Advanced multi-tab and cross-device synchronization.

Keep a short roadmap document for these capabilities.

Do not display inactive capabilities as completed features.

---

# PART 4 — FINAL ROUTES AND PAGE STRUCTURE

Refactor the application navigation into this final structure.

## PUBLIC PAGES

### `/`

Landing page.

Sections:

1. Hero.
2. Problem explanation.
3. How Amora works.
4. Privacy and security principles.
5. Product features.
6. Official assistance information.
7. Final CTA.

Hero title:

"Amankan Bukti Digital. Kendalikan Akses. Perkuat Langkah Menuju Keadilan."

Hero subtitle:

"Platform preservasi bukti digital pra-forensik yang membantu korban KBGO mengamankan bukti secara lokal, membagikannya secara aman, dan mengelola tindak lanjut pelaporan."

Primary button:

"Mulai Amankan Bukti"

Secondary button:

"Coba Verifikasi Bukti"

Include a disclaimer that Amora is an independent support platform and does not replace official law enforcement or legal institutions.

### `/masuk`

Minimal, secure login page.

### `/daftar`

Registration page.

Public registration must always assign the initial `korban` role from the server.

Do not expose direct role selection.

### `/verifikasi`

Public Four-Layer Verification.

No login requirement.

### `/bantuan`

Public emergency and support resource directory.

Use verified official sources and working links.

Keep contact information updated against official sources.

Do not invent contacts.

REMOVE `/transparansi` as an active real-data dashboard from the MVP unless a verified data-governance implementation exists.

Do not delete associated historical database structures without a separate migration review.

---

## AUTHENTICATED APPLICATION

### `/app`

Role-aware dashboard.

Show:

- Welcome message.
- User role.
- Evidence count from real data.
- Sealed evidence count.
- Recent activity.
- Primary action.
- Relevant next steps.

Primary action for victims:

"Amankan Bukti"

Primary action for legal assistants and investigators:

"Buka Kasus Masuk"

Never display fabricated statistics.

Guest mode must have a visible persistent "MODE TAMU" indicator.

### `/app/brankas`

Evidence Vault.

Use a three-step layout:

STEP 1 — SELECT EVIDENCE

- Drag and drop.
- Browse files.
- Allowed format information based on actual implementation.
- Privacy notice.

STEP 2 — PROCESS EVIDENCE

- SHA-256 calculation.
- ECDSA signature.
- Manifest creation.
- Processing progress.

STEP 3 — COMPLETED

- Evidence reference.
- SHA-256 result.
- Signature status.
- Timestamp state.
- Download JSON manifest.
- Download PDF report.

Use a clearly visible notice:

"Berkas asli diproses di perangkat Anda dan tidak diunggah ke penyimpanan Amora."

Only show that claim after verifying the actual network behavior.

### `/app/kasus-saya`

Victim case management.

Show:

- Case list.
- Case title.
- Evidence linked to the case.
- Incident chronology.
- Recipient.
- Expiration.
- Sharing status.
- Revoke action.

Create case through a guided form.

Do not display maximum-open configuration or access-extension requests.

Display a clear explanation before sharing.

### `/app/kasus-masuk`

Recipient case inbox.

Available to `pendamping` and `penyidik`.

Show:

- Shared case list.
- Open case action.
- Decryption status.
- Verification shortcut.
- Chain of Custody.
- Case metadata.

Ensure the recipient knows that original evidence may need to be received separately and provided to the local verifier.

### `/app/verifikator`

Authenticated verification interface.

Reuse the same deterministic verifier component as the public `/verifikasi` page.

Do not create two independent verification implementations.

### `/app/takedown`

Guided reporting and follow-up workflow.

Use four steps:

1. Incident details.
2. Platform and reporting destination.
3. Report preparation and checklist.
4. Follow-up timeline.

Display status provenance clearly.

### `/app/hukum`

Simplify to official legal-reference search.

Show:

- Search field.
- Official source name.
- Provision number when verified.
- Relevant description.
- Source link.
- Last verified date when available.

Do not use generative AI to invent legal citations.

### `/app/keamanan`

Simplified security settings.

Preserve:
- Key registration status.
- Key-management information.
- Session security.
- Safe logout.

Do not expose unfinished disguise or backup features.

### `/app/privasi`

Privacy and consent.

Preserve:
- Consent management.
- Data processing explanation.
- AI processing consent.
- Data deletion.
- Account deletion.

All destructive actions require an explicit confirmation dialog.

Explain what is deleted and what cannot be recalled, especially copies that recipients already downloaded.

### `/app/admin`

Admin-only institutional invitation management.

Do not expose to other roles.

---

# PART 5 — FINAL SIDEBAR AND NAVIGATION

Create one consistent authenticated application shell.

## DESKTOP SIDEBAR

Width: approximately 256px.

Collapsed width: approximately 76px.

Sidebar background: #FFFFFF.

Sidebar border-right: #E2E8F0.

Top brand:

- Shield-check icon.
- Amora wordmark.
- Small "AI" descriptor.
- Avoid oversized branding.

Navigation groups:

GENERAL
- Ringkasan

BUKTI DIGITAL
- Brankas Bukti — korban
- Kasus Saya — korban
- Kasus Masuk — pendamping / penyidik
- Verifikator — permitted roles

PENANGANAN
- Takedown & Pelaporan — korban / pendamping
- Rujukan & Bantuan — all permitted roles

ADMINISTRASI
- Undangan Lembaga — admin only

BOTTOM SIDEBAR
- Privasi & Keamanan
- User profile
- Role indicator
- Guest-mode indicator, when applicable

Use role-based navigation filtering.

Do not show inaccessible links to users.

Do not leave dead menu entries.

Use simple Lucide icons consistently.

Suggested icons:

- LayoutDashboard
- ShieldCheck
- FolderLock
- Share2
- FileSearch
- ClipboardList
- BookOpen
- Settings
- Users

Use active navigation with a subtle pale-teal background, a teal left indicator, and a dark readable label.

Mobile:

- Sidebar becomes a drawer.
- Use a clear menu trigger.
- Do not force a permanent narrow sidebar.
- Maintain accessible navigation and safe content spacing.

---

# PART 6 — HEADER AND PAGE LAYOUT

Authenticated application header:

Height: approximately 64–72px.

Position:
- Breadcrumb on the left.
- Page context in the center-left.
- Role and user menu on the right.
- Mode indicator if local guest mode is active.

Do not create fake notification indicators.

Do not add buttons that do nothing.

Content container:

- Maximum width: approximately 1200–1280px.
- Main page padding: 28–32px on desktop.
- 20–24px on tablet.
- 16px on mobile.

Page title:

- 24–28px desktop.
- 21–24px mobile.
- Clear description below each title.

Use card-based grouping only where it improves information hierarchy.

Use consistent:
- 8px spacing scale.
- 12–16px card radius.
- 1px subtle borders.
- Restrained shadows.
- Strong alignment.
- Clear headings and supporting text.

Avoid extremely large hero elements inside authenticated pages.

Avoid clutter and unnecessary decorative elements.

---

# PART 7 — FINAL VISUAL DESIGN SYSTEM

The visual identity must feel:

- Professional.
- Trustworthy.
- Calm.
- Secure.
- Human-centered.
- Trauma-informed.
- Suitable for a public-service and justice-related platform.

Do not make it look like a generic AI startup template.

## CORE COLOR PALETTE

Use the following exact starting tokens:

Primary Navy:
#17324D

Primary Teal:
#0F766E

Primary Teal Hover:
#115E59

Primary Teal Soft:
#E6F4F1

Application Background:
#F8FAFC

Card Background:
#FFFFFF

Primary Text:
#0F172A

Secondary Text:
#475569

Muted Text:
#64748B

Borders:
#E2E8F0

Success:
#15803D

Success Background:
#DCFCE7

Warning:
#B45309

Warning Background:
#FEF3C7

Danger:
#B91C1C

Danger Background:
#FEE2E2

Information:
#1D4ED8

Information Background:
#DBEAFE

Use teal and navy as the main visual identity.

Do not make red the dominant brand color.

Red is reserved for serious warnings and destructive actions.

Do not use neon purple, aggressive gradients, glowing AI effects, or excessive glassmorphism.

## BUTTON STYLES

Primary button:
- Background #0F766E.
- Text #FFFFFF.
- Hover #115E59.
- Height approximately 44px.
- Radius 8px.
- Semibold text.

Secondary button:
- White background.
- Border #CBD5E1.
- Text #334155.
- Hover #F1F5F9.

Ghost button:
- Transparent background.
- Text #475569.
- Subtle hover background.

Danger button:
- Background #B91C1C.
- Text white.
- Used only for revoke, delete, and irreversible operations.

Disabled button:
- Muted gray background.
- Clear disabled state.
- No misleading appearance.

Primary page CTAs must be consistently positioned near the page heading or at the end of the relevant form.

Do not use two equally strong primary buttons on the same card.

## TYPOGRAPHY

Use the existing project font when appropriate.

If no consistent font exists, use Inter.

Font hierarchy:

- H1: 28–32px.
- H2: 22–24px.
- H3: 17–19px.
- Body: 14–16px.
- Metadata: 12–13px.

Use readable line height.

Never make sensitive warning text too small.

## ICONS

Use a consistent Lucide icon library if already installed.

All icons must communicate actual actions or concepts.

Do not use decorative icons in every text line.

Do not use emojis as primary UI icons.

---

# PART 8 — PAGE-SPECIFIC UI REQUIREMENTS

## DASHBOARD

Layout:

1. Welcome header.
2. Main CTA panel.
3. Three or four meaningful statistics cards.
4. Recent evidence activity.
5. Next-step guidance.

For victim:

Primary CTA: "Amankan Bukti"

Secondary CTA: "Buat Paket Kasus"

For legal assistant/investigator:

Primary CTA: "Lihat Kasus Masuk"

Secondary CTA: "Buka Verifikator"

Do not display statistics that are not derived from actual data.

## EVIDENCE VAULT

Use an obvious drag-and-drop area.

Include:

- Local processing badge.
- Supported-format helper.
- Selected-file table.
- Processing progress.
- Hash result with copy action.
- Signature verification result.
- OTS state.
- Download actions.

Do not upload raw file bytes to storage or Supabase.

## CASE SHARING

Use a guided sharing form.

Recommended order:

1. Select evidence.
2. Enter case title and chronology.
3. Select authorized recipient.
4. Set expiration.
5. Review privacy warning.
6. Share package.

After sharing, show:
- Package reference.
- Recipient role.
- Expiration date.
- Active/revoked/expired state.
- Copy secure link.
- Revoke button.

Do not expose encryption secrets in logs.

## VERIFIER

Use four horizontal or vertical verification cards.

Each card has:
- Step number.
- Verification name.
- Current result.
- Short explanation.
- Relevant technical details.

Show an overall result only after all required checks have completed.

## TAKEDOWN

Use a clear progress tracker.

Show:
- Incident category.
- Platform.
- Report reference.
- Checklist.
- Status.
- Status source.
- Follow-up notes.

Distinguish user-entered status from institution-confirmed status.

## HELP AND SUPPORT

Use a calm, highly readable layout.

Show emergency assistance prominently.

Group official resources by:
- Emergency.
- Victim assistance.
- Content reporting.
- Legal assistance.
- Digital safety.

All external links must be checked for validity.

Do not invent official partnerships.

---

# PART 9 — RESPONSIVE DESIGN AND ACCESSIBILITY

The entire application must work on:

- 360px mobile.
- 390px mobile.
- 768px tablet.
- 1024px laptop.
- 1440px desktop.

Requirements:

1. No horizontal overflow.
2. Sidebar must collapse properly.
3. Tables become scrollable or transform into readable cards.
4. Forms must remain usable on mobile.
5. Buttons must be comfortably tappable.
6. Modal dialogs must fit smaller screens.
7. Keyboard navigation must work.
8. Focus states must be visible.
9. Color contrast should target WCAG 2.2 AA.
10. Labels must be associated with form controls.
11. Error messages must be understandable.
12. Sensitive user flows must not depend only on color to communicate status.

Run automated accessibility checks where tooling is available.

---

# PART 10 — AUTOMATED SECURITY AND FUNCTIONAL TESTING

This section is mandatory.

Do not only create a QA checklist. Implement executable tests.

Inspect the existing testing tools first.

Prefer existing dependencies.

If no end-to-end framework exists, introduce Playwright as a development dependency, provided it does not conflict with the current project.

Use the existing package manager and lockfile.

Create or improve these scripts as appropriate:

- test:unit
- test:integration
- test:e2e
- test:a11y
- build
- lint
- typecheck, if supported
- verify:all

The `verify:all` command must run the available relevant checks in a reproducible order and return a non-zero exit code on genuine failure.

Do not mark skipped tests as passed.

## REQUIRED AUTOMATED TEST CASES

### TEST 1 — ZERO RAW FILE UPLOAD

Verify:

- Selecting an evidence file does not upload the original file to Supabase Storage.
- The sealing request does not contain raw original file bytes.
- Only the expected metadata, digest, signature, and manifest fields are sent when cloud synchronization is enabled.

Use browser request interception and suitable integration tests.

A passing test must establish what was actually checked.

### TEST 2 — SHA-256 INTEGRITY

Test:

- Same file creates same SHA-256.
- Different content creates a different digest.
- One-byte modification is detected.
- Empty and invalid file inputs are handled safely.

### TEST 3 — ECDSA DIGITAL SIGNATURE

Test:

- Valid public key verifies a signature.
- Modified signed payload fails verification.
- Incorrect key fails verification.
- Fingerprint mismatch is detected.
- Existing registered key status is handled correctly.

### TEST 4 — AES-256-GCM ENCRYPTION

Test:

- Valid key decrypts the expected content.
- Incorrect key fails.
- Modified ciphertext fails.
- IV handling is valid.
- Sensitive values are not exposed in application logs.

### TEST 5 — RBAC

Test all roles:

- korban.
- pendamping.
- penyidik.
- admin.
- guest.

Verify:

- Unauthorized pages are blocked.
- Unauthorized backend operations are rejected.
- Frontend route guards do not substitute for backend authorization.
- Public routes remain accessible when intended.
- Invitation redemption does not allow arbitrary self-promotion.

When possible, use Supabase local integration tests to verify real RLS policies.

Do not substitute a frontend-only test for a database security test.

If the Supabase test environment is unavailable, report the test as BLOCKED rather than PASS.

### TEST 6 — PACKAGE REVOCATION AND EXPIRATION

Test:

- Active package can be opened by an eligible recipient.
- Unauthorized recipient is blocked.
- Revoked package cannot be opened again.
- Expired package cannot be opened.
- The server enforces authorization on every opening.

### TEST 7 — FOUR-LAYER VERIFIER

Test:

- Correct original file and manifest pass the hash check.
- Modified file fails.
- Valid ECDSA signature passes.
- Invalid signature fails.
- Registered and rotated key states are distinguished.
- Pending OTS is not mislabeled as confirmed.
- Missing optional timestamp is clearly reported as unavailable or not provided.

### TEST 8 — CHAIN OF CUSTODY

Test:

- Events are appended in the correct sequence.
- Previous hash linkage is correct.
- Entry hash is recomputed correctly.
- Altered entry is detected.
- Missing entry is detected.
- Unauthorized UPDATE and DELETE are denied by database protections.

### TEST 9 — TAKEDOWN TRACKING

Test:

- Valid status transitions.
- Invalid transitions are rejected.
- User-created statuses are labeled correctly.
- Institution-confirmed statuses cannot be fabricated through ordinary victim input.
- Official links are valid and point to intended destinations.

### TEST 10 — AI PRIVACY

Test:

- PII redaction occurs before AI requests.
- Raw evidence files are not sent to the AI provider.
- Provider API keys are not present in frontend bundles.
- Failed AI requests are handled safely.
- AI output is labeled correctly.
- Mock output is explicitly marked SIMULASI.
- AI cannot fabricate legal references from an empty official corpus.

### TEST 11 — PRIVACY AND ACCOUNT DELETION

Test:

- Consent changes are recorded.
- Account deletion requires confirmation.
- The delete operation is restricted to the authenticated account owner.
- Relevant application data is deleted according to the documented scope.
- Local cleanup is verified.
- Copies already downloaded by other recipients are not falsely claimed to be deleted.

### TEST 12 — UI AND NAVIGATION

Test:

- Public navigation.
- Authenticated navigation.
- Role-specific sidebar.
- Mobile sidebar drawer.
- Primary CTAs.
- Forms and validation.
- Modal confirmation.
- Logout and Quick Exit.
- Empty, loading, success, and error states.

### TEST 13 — RESPONSIVE AND ACCESSIBILITY

Run checks at:

- 360px.
- 390px.
- 768px.
- 1024px.
- 1440px.

Check:

- Horizontal overflow.
- Sidebar collision.
- Form overflow.
- Modal clipping.
- Broken cards.
- Missing labels.
- Keyboard accessibility.
- Contrast failures.

Use axe-core or an equivalent existing accessibility tool if available.

---

# PART 11 — TEST AUTOMATION AND CI

Create an automated verification workflow.

If the repository already uses GitHub Actions, integrate into the existing CI pipeline.

Otherwise, inspect the existing CI provider before adding configuration.

The pipeline should:

1. Install dependencies reproducibly.
2. Run lint.
3. Run type checking, if available.
4. Run unit tests.
5. Run integration tests where configured.
6. Run production build.
7. Run Playwright end-to-end tests.
8. Run accessibility checks where configured.
9. Preserve test reports and failure screenshots.

Use test fixtures and dummy users.

Never put production credentials or private API keys into test scripts.

Create:

`docs/QA_REPORT.md`

The report must contain:

- Test name.
- Test objective.
- Command used.
- Result.
- Relevant output or evidence.
- Limitations.
- Outstanding blockers.

Allowed result values:

PASS
FAIL
BLOCKED
NOT RUN

Never report PASS for a test that was not executed.

Never claim full Supabase security verification without actual RLS tests.

Never claim Zero-Upload verification without observing real browser network requests.

---

# PART 12 — FINAL TECHNICAL DOCUMENTATION

Update documentation to describe the actual resulting application.

Create or update:

1. README.md
2. docs/PRODUCT_SCOPE.md
3. docs/USER_WORKFLOW.md
4. docs/SECURITY_MODEL.md
5. docs/QA_REPORT.md
6. docs/ROADMAP.md

Document:

- Retained features.
- Removed MVP features.
- Deferred features.
- Final routes.
- Roles and permissions.
- Data flow.
- Local processing.
- E2EE sharing flow.
- Evidence verification.
- Chain of Custody.
- Privacy limitations.
- AI limitations.
- Test results.

The documentation must reflect implementation, not planned features.

Do not document an integration as complete unless the actual integration exists.

---

# PART 13 — ACCEPTANCE CRITERIA

The project is not considered complete until all applicable criteria are satisfied.

## PRODUCT

- Core evidence preservation works.
- Manifest export works.
- PDF report export works.
- OpenTimestamps status is clear.
- E2EE sharing works.
- Original file handover is documented and usable.
- Revocation works.
- Four-layer verifier works.
- Chain of Custody integrity checks work.
- Takedown tracking works.
- Legal references come from verified sources.
- AI Case Preparation is optional and properly protected.
- User roles remain secure.

## UI/UX

- Consistent navy and teal identity.
- White and light-gray application background.
- Professional sidebar.
- Correct role filtering.
- Consistent primary and secondary buttons.
- Responsive mobile layout.
- No dead controls.
- No broken routes.
- No fake statistics.
- No confusing AI-generated dashboard decorations.
- Clear privacy warnings.

## SECURITY

- No raw evidence upload during local sealing.
- No secrets in frontend bundles.
- RLS protections remain intact.
- RBAC is enforced server-side.
- Cryptographic verification is deterministic.
- Sensitive data is not exposed in logs.
- Destructive operations require confirmation.

## QUALITY

- Production build succeeds.
- Applicable automated tests pass.
- No unresolved critical security regression.
- QA report is truthful.
- No important test is silently skipped.

---

# PART 14 — EXECUTION ORDER

Execute in this order:

PHASE 1 — Repository audit and dependency mapping.

PHASE 2 — Final product scope and route mapping.

PHASE 3 — Remove or disable unnecessary MVP modules safely.

PHASE 4 — Improve core cryptographic and evidence workflows.

PHASE 5 — Improve E2EE, recipient access, and Chain of Custody.

PHASE 6 — Improve Takedown Tracking and official resources.

PHASE 7 — Simplify AI to AI Case Preparation Assistant.

PHASE 8 — Implement final design system, dashboard, sidebar, pages, and responsive UI.

PHASE 9 — Build automated tests.

PHASE 10 — Run security, functional, responsive, and accessibility checks.

PHASE 11 — Fix detected regressions and rerun relevant checks.

PHASE 12 — Update documentation and deliver final QA report.

Do not stop after Phase 1 or Phase 2.

If a feature cannot safely be modified because a required dependency or external credential is unavailable, implement the safe portion and document the exact blocker.

Do not fake success.

---

# PART 15 — FINAL RESPONSE REQUIRED FROM THE AGENT

After implementation, provide a structured report:

1. Summary of changes.
2. Features preserved.
3. Features simplified.
4. Features removed from MVP.
5. Features postponed.
6. Pages and routes changed.
7. Sidebar and design improvements.
8. Database and security changes.
9. Automated testing commands executed.
10. Test results with PASS / FAIL / BLOCKED.
11. Production build result.
12. Remaining risks.
13. Files modified and files removed.
14. Screenshots or browser evidence of the final UI.

Include the exact test commands and truthful results.

Do not say "everything works" without the corresponding verification evidence.

## FINAL PRODUCT PRINCIPLE

Build a smaller, more coherent, more secure, and more understandable Amora AI.

Preserve the strongest differentiators:

- Local evidence preservation.
- Cryptographic integrity.
- Controlled E2EE sharing.
- Four-layer verification.
- Chain of Custody.
- Structured takedown follow-up.
- Privacy-conscious AI assistance.

Remove technical complexity that does not directly strengthen this user journey.

Prioritize correctness, security, usability, explainability, and demonstrable public impact over the number of features.

**START BY AUDITING THE REPOSITORY, THEN IMPLEMENT THE FULL REFACTOR.**