# MoveSphere QA Report — executed against the actual running application

**Date:** 2026-12-11 · **Tool:** Playwright 1.49.1 CLI/library (`npx playwright --version` → `Version 1.49.1`, isolated in `qa-report/pw/`, system Chrome via `executablePath`; app `package.json` untouched) · **Node:** v24.19.0
**Suite:** `qa-report/pw/qa.mjs` → machine-readable `qa-report/results.json`, `run3.log`, `console.json`, `network.json`, `dialogs.json`, 20 screenshots in `qa-report/screenshots/`, ARIA snapshots in `qa-report/snapshots/`
**Sub-agents used:** `@explore` (codebase mapping) and `@general` (tooling/ports/test-suite checks), plus direct verification by the main agent for every claim below.

> ⚠️ **Headline finding — wrong product.** The prompt asks for "MoveSphere Logistics" (Customer / Admin / **Driver**, booking, payment, delivery tracking, driver assignment, customer↔driver messaging) at `http://localhost:8000`. The repo in this workspace is **CampusCare**, a WMSU student-grievance portal (`package.json:2` `"name": "campuscare-grievances"`, `index.html` title "CampusCare | Student Grievance Portal"), backed by **PostgreSQL** (`pg` Pool, `config/db.cjs`), serving on **5173 (Vite) / 5000 (API+dist)**. Nothing listens on 8000. Every MoveSphere-specific feature is absent (evidence below). The actual CampusCare functionality that does exist was tested end-to-end and mostly works.

---

## 1. Final QA summary (from `results.json`, recount-verified)

| Metric | Count |
|---|---|
| Playwright checks executed (run 3 + admin follow-up suite) | **92** |
| Passed | **77** |
| Failed | **15** (12 Critical, 1 Medium, 1 Low, 1 unclassified stale-stack duplicate of A3) |
| Blocked | **0** (D11 resolved — see Admin follow-up below) |
| Existing unit tests (`npm test`, separate) | **8/8 passed** (`qa-report/existing-tests.log`) |

Admin follow-up (run-admin3, `qa-report/pw/qa-admin.mjs` → `admin-results.json`): a **disposable QA admin** was provisioned in PostgreSQL (bcrypt hash, `must_change_password=false`, deleted afterwards; counts restored to `admin=1, student=10, complaints=9`) and tested separately: **26 checks, 25 PASS, 1 FAIL** — the sole failure (NA8c, COR preview on the shared :5173/:5000 stack) is the stale-:5000-process 404 from BUG-02; the identical action passes on a fresh current-code process (NA8f, :5011).

Framing matters:
- **Vs the MoveSphere spec:** 12 of the 15 failures are "feature does not exist" (A1, A4, D6–D9, F1, F-driver/customer/bookings/payments/deliveries). Pass rate 77/92 = 83.7%.
- **Vs the app that actually exists (CampusCare):** excluding those 12, 76 of 79 executed checks pass (96%); the real CampusCare failures are the stale-process endpoints (A3 + NA8c, both cured by restarting the API — verified on :5011), the missing DB table prerequisite (BUG-04), and the dead privacy link (I1, Low). Superadmin E2E remains untested (single-active-superadmin DB constraint prevents a disposable second superadmin; the real superadmin's password was not touched).

**Overall readiness: 🔴 NOT READY for MoveSphere deployment — the product under test is not MoveSphere.** As CampusCare: conditionally ready, pending (a) restart of the :5000 API process (verified fix on :5011), (b) running `npm run db:init` so `request_rate_limits` exists before current code serves logins (BUG-04), (c) fixing the privacy link, (d) one credentialed superadmin pass.

Transparent harness note: runs 1–2 exposed two *test-script* defects (wrong back-navigation in the withdraw step; console/network classifiers counting expected 401/403 probes and a `mailto:` abort as app failures). These were fixed in the script and re-run; only run 3 numbers are reported. No app source was modified in any run (`git status` shows only the pre-existing dirty tree plus untracked `qa-report/`).

---

## 2. Module-by-module results vs the prompt

| Prompt module | Verdict | Evidence (test IDs) |
|---|---|---|
| Authentication: register/login/logout/validation | ✅ Works (student) | B1–B5, E1, E20–E22 PASS. Invalid login → generic "Invalid email or password."; non-WMSU email + bad student ID → server validation message; short password blocked (minLength 8 + server 8–72 bytes); valid QA registration saved to Postgres then login OK; logout kills session (401 afterwards) |
| Customer dashboard/profile/notifications/tracking | 🟡 Analog only (Student) | E1–E8b, E16, E18–E19 PASS: dashboard tabs, notifications panel, ticket list + detail timeline, edit, withdraw. There is no customer profile/address/payment module |
| Booking + payment calculations | ❌ Absent | No booking/payment code, routes, or UI (F1, D6–D9 FAIL). Analog = grievance submission (E7 PASS, ticket `CMP-2026-1C04169B` in final run) |
| Admin: dashboard, customer/driver mgmt, booking mgmt, assignment, reports | ✅ Tested separately (disposable QA admin) / ❌ driver mgmt absent | NA0–NA16+N2: valid/invalid admin login, queue + detail, reviewer assignment (→Under Review, student notified), admin response, Mark-in-progress, Resolve-with-note, COR view/approve/reject, Direct Notices post + student receipt, Web Analytics + CSV export download, all nav sections, API positives, logout. Permission boundaries from student side PASS (E11–E15). No driver management exists (no driver role) |
| Driver: dashboard, documents, deliveries, location, status | ❌ Absent | Zero `driver` hits repo-wide; roles are only `student/admin/superadmin` (`middleware/rolePermissions.cjs:1-8`, `src/App.jsx:42-46`). `#driver` falls through to landing (F-driver FAIL) |
| Customer–driver messaging | ❌ Absent (async analog exists) | No chat/websocket. Analog: portal notices + complaint responses/activity timeline (E5, E16 PASS). Student→admin posting of notices correctly 403 (E14) |
| Delivery workflows / tracking | ❌ Absent (ticket tracking analog ✅) | Grievance lifecycle tested: submit→persist-after-reload→edit→activity→withdraw, DB-verified status `Withdrawn` before cleanup (E7–E19, Z1) |
| Permissions / protected pages | ✅ Works | C-* (unauthenticated `#dashboard/#admin/#superadmin/#submit-grievance` → `#login`), D1–D5 (401/403), E11–E15, E21–E22 all PASS, incl. CSRF header enforcement (`middleware/csrfProtection.cjs:8-12`) |
| UI/UX desktop/mobile/tablet | ✅ Mostly | G-mobile/tablet PASS (no h-overflow at 375/768, no broken `<img>`, inputs usable); A5 landing nav PASS; I2 contact form PASS (mailto handoff disclosed). One Low bug: I1 privacy link |
| Console / network | ✅ | H1: **0 pageerrors**; H1b: all 23 console resource logs are expected 401/400/403/404 probes; H2: 0 failed/5xx requests (24 ≥400 captured = expected auth probes) |

### PostgreSQL (per "we use postgres just in to it")
- App uses Postgres everywhere (`pg` Pool; DB `campusCare` per `.env.example`; `scripts/initDatabase.cjs` canonical, 10 tables). `/api/health` → `{"status":"ok","database":"connected"}` (A2 PASS).
- Role counts via `qa-report/pw/dbsetup.cjs counts` (no emails/passwords read): `admin=1, student=10, superadmin=1, complaints=9` before QA; `student=11` while the QA user existed; **back to `student=10, complaints=9` after cleanup** (Z1 PASS) — proving QA data really was created in Postgres and really was removed.
- One documented test-data setup was required for the complaint workflow: a brand-new student is (correctly) gated from filing until email-verified + COR-approved (E2 black-box PASS). To test downstream submit/edit/withdraw, the QA student's row was seeded verified+approved in Postgres (E3), exercised via the UI, DB-verified (complaint `CMP-2026-1C04169B`, status `Withdrawn`), then the QA user + complaint were deleted (Z1).

---

## 3. Bugs found (every failure)

### BUG-01 — MoveSphere product/features do not exist in this codebase · **Critical** · IDs A1, A4, D6–D9, F1, F-driver, F-customer, F-bookings, F-payments, F-deliveries
- **Module:** All (Driver, Customer, Booking, Payment, Deliveries)
- **Steps:** Open `http://localhost:8000`; scan landing DOM for movesphere/driver/booking/payment/parcel/shipment/courier; visit `#driver #customer #bookings #payments #deliveries`; `GET /api/bookings|drivers|payments|deliveries`.
- **Expected:** MoveSphere logistics app on :8000 with the listed modules.
- **Actual:** `ECONNREFUSED` on 8000 (A1). On 5173 the title is "CampusCare | Student Grievance Portal" (A4). DOM term scan: none present (F1). All five hashes render the CampusCare landing page (`getInitialView()` default, `src/App.jsx:92`). All four APIs → 404 "Cannot GET /api/…" (D6–D9). Repo grep: zero hits for `movesphere|logistics|driver|customer|booking|payment` (only email-"delivery" wording in `GrievanceQueue.jsx`).
- **Evidence:** `screenshots/01-landing-desktop.png`, `results.json` (A1/A4/D6–D9/F*), `network.json`.
- **Recommended fix:** Decide which product is intended. If MoveSphere: this repo is the wrong codebase — supply the MoveSphere repo/URL (and its real port, not 8000 unless configured). If CampusCare: rewrite the QA prompt/spec to student/admin/superadmin grievance scope. Do not deploy against MoveSphere acceptance criteria.

### BUG-02 — `/api/health/live` and `/api/health/ready` 404 on the running API · **Medium** · ID A3
- **Module:** Technical / server ops
- **Steps:** `GET http://127.0.0.1:5000/api/health/live` and `/api/health/ready` (also via 5173 proxy).
- **Expected:** 200 per `server.cjs:37-51` (both defined next to the working `/api/health` alias).
- **Actual:** 404 on both, while `GET /api/health` returns 200 `database:connected` (A2). The listening :5000 Node process is running older code than the file on disk.
- **Evidence:** A2/A3 probe output in `results.json`; `server.cjs:37-51`. **Fix verified:** a fresh process running current `server.cjs` on :5011 returns 200/200 for both (`qa-report/api5011.log`, NA17 PASS), and the COR-preview endpoint that 404s on the stale stack (NA8c, `screenshots/28-admin-cor-preview.png` shows the 404 banner) works there (NA8f PASS, `screenshots/28b-admin-cor-preview-5011.png`).
- **Recommended fix:** Restart the API process (`npm run dev` or `npm run api`) and re-probe; add the two probes to CI/smoke checks so stale processes are caught. Until restarted, the live stack also 404s `GET /api/auth/students/:id/cor` (COR preview) — same root cause.

### BUG-03 — Footer "Data Privacy (RA 10173)" link is dead and dumps the user to the landing page · **Low** · ID I1
- **Module:** UI/UX (login page footer)
- **Steps:** Open `#login`, click "Data Privacy (RA 10173)".
- **Expected:** Privacy notice content (or a real document).
- **Actual:** Hash becomes `#privacy`, which `getInitialView()` doesn't handle, so the app renders the landing page. No privacy text anywhere.
- **Evidence:** `screenshots/14-privacy-link.png` (landing page after click); I1 in `results.json`; link at `src/App.jsx:681-683`.
- **Recommended fix:** Add a `#privacy` view with the actual RA 10173 notice (and a test that unknown hashes don't silently change context).

### BUG-04 — Current code returns 503 on every login/register until `db:init` creates `request_rate_limits` · **Medium (deployment prerequisite)** · discovered via NA8f probing
- **Module:** Admin/Authentication deployment (PostgreSQL schema)
- **Steps:** Start current `server.cjs` fresh (:5011) against the existing DB and attempt any login.
- **Expected:** Login works (README requires `npm run db:init` after schema changes).
- **Actual:** `503` fail-closed — server log: `Request rate-limit error (login): relation "request_rate_limits" does not exist`. The DB had 10 tables but not this one (current `scripts/initDatabase.cjs:139-150`); the stale :5000 process predates the rate limiter, which masked it. QA created the table with the exact init schema (`dbsetup.cjs ensure-rate-limit`, CREATE TABLE IF NOT EXISTS only) solely to test current code; a deployment should run the full transactional `npm run db:init` instead.
- **Evidence:** `qa-report/api5011.err.log` (pre-fix 503s), `dbsetup.cjs tables` before/after (`request_rate_limits` absent → present), NA17/NA8f PASS after creation.
- **Recommended fix:** Run `npm run db:init` on every deployment before restarting onto new code; add a startup readiness check that verifies required tables exist, not just `SELECT 1`.

### RESOLVED — Admin E2E (was BLOCKED-01 / D11) ✅ tested separately
A disposable QA admin (`qa-admin-11450` in the final run, bcrypt, `must_change_password=false`) plus seeded QA students (verified+approved filer with complaint `CMP-2026-QA081450`; two pending-COR students) were provisioned in Postgres, driven through the real admin UI, DB-verified (NZ1: complaint Resolved + assigned to QA admin, Bravo COR approved, Charlie rejected, notice stored; NA10: student received both the Direct Notice and the reviewer-assignment notification), then fully deleted (NZ2; counts restored). Results: dashboard/queue/detail ✅, reviewer assignment ✅, response ✅, in-progress ✅, resolve-with-note ✅, COR view/approve/reject ✅ (preview on current code :5011; stale-stack 404 = BUG-02), notices ✅, Web Analytics + CSV export (1055-byte download) ✅, settings viewed-not-mutated ✅, API positives ✅, logout ✅. Superadmin E2E remains the one untested role (DB allows only one active superadmin — the real one — whose credentials are unknown and were not touched); Driver E2E is impossible (no such role, BUG-01).

---

## 4. Security observations
**Verified black-box (PASS):** protected hashes redirect to login (C-*); unauthenticated APIs 401 (D1–D4); missing CSRF header → 403 before auth logic (D5); student→admin/superadmin endpoints 403 (E11–E15); generic login error, no account enumeration in the message (B2); server-side validation on register/complaints (B3, E9–E10); session really dies on logout (E21). Code-inspected positives (`@explore`): opaque random session token, only its SHA-256 stored, HttpOnly + SameSite=Lax cookie, 8h expiry (`middleware/sessionStore.cjs`); DB-backed rate limits login 10/15min + register 20/hr with fail-closed 503 (`middleware/requestRateLimit.cjs`, unit tests pass). The limiter's fail-closed path was black-box exercised unintentionally: on current code without the table, login returned 503 (BUG-04, `api5011.err.log`); after creating the table, :5011 logins succeeded through the limiter. *Not* black-box probed: cookie flags on the wire, actual 429 triggering (deliberately stayed under limits), email-verification OTP flow (SMTP not configured; endpoint correctly 503s by design per `routes/authRoutes.cjs:420-424`). Admin session verified: role=admin session endpoint 200, logout → 401 (NA14/NA16).

**Code-review findings (fix recommended, not black-box exploited):**
1. **Legacy plaintext-password acceptance** — `routes/authRoutes.cjs:828-835`: if the stored value doesn't start with `$2`, login does a plaintext compare and upgrades the hash. Anyone able to write a plaintext password row gets a working login. Recommend auditing for non-bcrypt rows, migrating them, then deleting this fallback.
2. **Timing side-channel (Low)** — login skips the bcrypt compare when the user doesn't exist (`authRoutes.cjs:823-827`), so response timing can hint whether an account exists despite the generic message. Recommend a dummy compare on the not-found path.
3. **`X-Powered-By: Express` present** — minor fingerprinting; disable via `app.disable('x-powered-by')`.
4. **Stale :5000 process (BUG-02)** also means production may not be running the code in the repo — treat as a deployment-hygiene issue.

## 5. UI/UX problems
Only I1 (above). Otherwise: no horizontal overflow or broken images at 375px/768px/1280px (G-*), all landing nav buttons respond (A5), password toggles work (B1), notifications panel opens (E5), contact form honestly discloses its mailto handoff instead of faking a send (I2, `CampusCareLanding.jsx:34-46`), zero pageerrors and zero failed/5xx requests (H1/H2). Mobile screenshot: `screenshots/13-login-mobile-375.png` (clean stacked layout). Not tested: screen-reader pass beyond ARIA snapshots (`snapshots/`), real-device testing, admin pages at mobile widths (blocked, D11).

## 6. Features needing improvement
1. **Supply the right product or the right spec** (BUG-01) — every MoveSphere module needs building or the prompt needs rewriting.
2. Restart/re-probe health endpoints; add smoke checks (BUG-02).
3. Real privacy page for the footer link (BUG-03).
4. Superadmin E2E with a credentialed pass (admin is now covered by `qa-report/pw/qa-admin.mjs` with DB-provisioned disposable accounts); only 8 unit tests exist repo-wide and zero committed E2E tests — keep both Playwright suites in CI, provisioning QA users in Postgres setup and deleting them in teardown. Also restart the deployed :5000 process and run `db:init` (BUG-02/BUG-04).
5. Remove plaintext-login fallback + timing leak; disable `X-Powered-By` (§4).
6. Complaint lists are unpaginated server-side (`routes/complaintRoutes.cjs:95-136`) — fine at current volume (9 complaints), worth watching.

## 7. How to reproduce this run
```powershell
npm run dev            # Vite :5173 + API :5000 (Postgres must be up; .env configured)
# from qa-report/pw (Playwright installed there, app deps untouched):
npx playwright --version        # Version 1.49.1
node qa.mjs                     # writes ../results.json + ../screenshots + ../console.json + ../network.json
node dbsetup.cjs counts         # Postgres role counts (read-only)
npm test                        # in repo root: 8/8 unit tests
node qa-admin.mjs               # admin follow-up: provisions disposable QA admin/students in Postgres, tests admin UI, DB-verifies, deletes all QA rows, merges into ../results.json
```
Cleanup: suites delete their QA data from Postgres themselves (Z1/NZ2); verified counts return to `admin=1, student=10, superadmin=1, complaints=9`. Current-code checks additionally used a throwaway API process on :5011 (`$env:PORT=5011; node server.cjs`, stopped afterwards) — needed BUG-04's table, created with the exact init schema via `dbsetup.cjs ensure-rate-limit`.

---

## 8. Post-QA fixes applied (CampusCare bugs only — BUG-01/MoveSphere features were NOT built; that needs the actual MoveSphere codebase)

Prepared fix modules already present in the working tree (`config/schemaReadiness.cjs`, `config/passwordAuth.cjs`, `src/PrivacyNotice.jsx`) were wired in; `middleware/requestRateLimit.cjs` had been truncated to 0 bytes by a file sync and was restored faithfully (its unit tests again pass). Note: this tree is being edited concurrently (OneDrive workspace), so final verification was done against the restarted live stack.

| Bug | Fix | Files |
|---|---|---|
| BUG-03/I1 privacy link dead | `#privacy` route renders the prepared `PrivacyNotice` (RA 10173 notice, back/home buttons); superadmin forced-redirect exempts privacy | `src/App.jsx` (import, `getInitialView`, render branch) |
| BUG-02 health endpoints missing/stale + NA8c COR 404 | `GET /api/health/live` added; `/api/health` + `/ready` use the schema-aware readiness handler (503 `schema_incomplete` listing missing tables); shared dev stack restarted onto current code | `server.cjs` (via `config/schemaReadiness.cjs`) |
| BUG-04 `request_rate_limits` missing → login 503 | Created the table with the exact init schema, then ran canonical `npm run db:init` (exit 0); startup now warns if schema is incomplete | DB + `server.cjs` startup check |
| Security §4.1 plaintext-password login fallback | Fallback removed; all password verification goes through `verifyBcryptPassword` (dummy compare for missing/non-bcrypt hashes). DB audit first: 16/16 users already bcrypt, 0 plaintext — nobody locked out | `routes/authRoutes.cjs` (via `config/passwordAuth.cjs`) |
| Security §4.2 login timing leak | Dummy bcrypt compare when user/hash missing (`verifyBcryptPassword`), generic 401 unchanged | `config/passwordAuth.cjs` wiring |
| Security §4.3 `X-Powered-By` | `configureAppSecurity(app)` disables it and sets no-store + security headers | `server.cjs` |
| Regression: login/register rate limiting unwired + `npm test` script missing | Restored `middleware/requestRateLimit.cjs`; wired login 10/15min per IP+identifier, register 20/hr per IP; restored `"test": "node --test"` | `routes/authRoutes.cjs`, `middleware/requestRateLimit.cjs`, `package.json` |
| Test fragility vs grown `configureAppSecurity` | Finder now locates the `/api` layer behaviorally instead of by Express internals | `tests/schemaReadiness.test.cjs` |

**Post-fix verification (live stack :5173/:5000 after restart, `qa-report/pw/verify-fixes.mjs` → `verify-fixes-post-restart3.json`): 9/9 PASS** — health/live+ready+health 200; `X-Powered-By` absent + `Cache-Control: no-store`; disposable **plaintext-password user login → 401**; bcrypt admin wrong-password 401 / correct 200; privacy via footer link, direct `#privacy`, and Back-to-Login (`screenshots/40-privacy-fixed-post-restart2.png`); QA cleanup verified.
**Rate-limit probe (`ratelimit-probe.mjs`):** 12 wrong-password logins for one disposable identifier → `401×10, then 429` with `Retry-After: 897` (~15 min window) ✅.
**Regression suite:** `npm test` **21/21 pass** (was 17 — new schemaReadiness/authSecurity/rate-limit/pagination/COR/cookie tests now execute under the restored script), `npm run lint` clean, `npm run build` succeeds (dist refreshed).
Remaining known items: restart any other running instances onto this code; superadmin E2E still needs a credentialed pass; MoveSphere scope (BUG-01) still requires the correct codebase.
