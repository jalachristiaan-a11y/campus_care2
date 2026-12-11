# CampusCare — Final QA Report

**Date:** 11 December 2026  
**Application:** CampusCare — WMSU Student Grievance Portal  
**Build tested:** production build served at `http://127.0.0.1:5000`  
**Test framework:** Playwright (system Chrome) + Node test runner  
**QA accounts:** isolated `qaadmin1`, `qaadmin2`, and student `2099-99001` (all removed after the run)

---

## 1. Scope

Tested end to end:

- Landing page, responsive layouts, registration, login, session handling, logout
- Student dashboard, email verification, COR upload/approval, grievance submission with attachment, ticket tracking, editing, blocking enforcement
- Admin grievance queue, COR reviews, reviewer assignment, in-progress/resolve workflow, student filer directory, block/unblock, direct notices, web analytics + CSV export, portal settings/intake toggle
- Superadmin overview, role separation, admin account creation, audit log, portal settings
- Authorization boundaries, CSRF protection, console/network errors

**Excluded by request:** customer, booking, payment, delivery, and driver modules. These modules are not present in this codebase and were not tested or counted.

---

## 2. Results summary

| Metric | Result |
|---|---|
| Functional/UI checks executed | **47** |
| Passed | **47** |
| Failed | **0** |
| Critical issues | **0** |
| High issues | **0** |
| Medium functional issues | **0** |
| Low issues found | **2** (both fixed) |
| Security hardening gaps | **1** (fixed) |
| Console errors in final run | 8 — all expected negative-test responses (401/400/403) |
| Failed network requests | **0** |
| Automated tests | **28/28 passed** (21 unit + 7 integration) |
| Lint | **0 errors** |
| Production build | **Success** |

### Checks by module

| Module | Checks | Passed |
|---|---|---|
| Landing page | 1 | 1 |
| Authentication/session | 11 | 11 |
| UI/UX responsive | 3 | 3 |
| Student portal | 11 | 11 |
| Admin portal | 16 | 16 |
| Superadmin console | 5 | 5 |
| **Total** | **47** | **47** |

### Representative verified flows

- Registration rejects empty/invalid input and creates a student with a department.
- COR upload rejects a `.txt` file and accepts a valid PNG; admin approval marks the COR approved.
- Grievance submission with a 2 MB image issues a ticket (`CMP-2026-A0F5522A` in the final run).
- The submitted grievance appears in **My Grievances**; tracking shows history and opens the attachment as `data:image/png`.
- Editing a still-unclaimed complaint saves the new title.
- Admin case detail shows the attachment; reviewer assignment moves the case to **Under Review**; **Mark in progress** works.
- **Resolve complaint** is disabled until an administrator note is entered; with a note it moves the case to **Resolved**.
- The student sees the resolution and ticket status in tracking.
- Blocking submissions makes student filing fail with the blocked message; unblocking restores filing.
- Direct notice sent by an admin appears in the student's dashboard **Recent updates**.
- Web Analytics renders summary data and downloads a non-empty CSV.
- Closing intake shows **Intake paused** and disables student submission; reopening restores it.
- Superadmin cannot be redirected into admin casework; admin creation returns a one-time password; audit log shows account and settings events.
- Forced password change works, and a new admin reaches the queue afterward.
- Logout clears the session; direct `#dashboard` access afterward redirects to login.
- No horizontal overflow at 390 px, 768 px, or 1440 px.

Full machine-readable results: `qa-report/test-run/results.json`  
Screenshots: `qa-report/test-run/shots/` (26 main screenshots + 3 debugging probes)

---

## 3. Defects and fixes

Both defects found during this QA cycle were Low severity and are fixed. Full reproduction details are in `qa-report/BUG-REPORT.md`.

| # | Defect | Severity | Status |
|---|---|---|---|
| 1 | Invalid HTML `pattern` disabled Account ID validation in Superadmin → Admin Accounts | Low | Fixed; probe confirms invalid IDs rejected client-side, no console error |
| 2 | Analytics export filename used UTC date (previous day before 08:00 PHT) | Low | Fixed; post-fix export named `CampusCare_Complaint_Report_2026-12-11.csv` |
| 3 | SPA HTML/static responses lacked framing and content-type hardening headers | Low–Medium | Fixed; headers verified on `GET /` |

### Fix verification

- Bug #1: Playwright probe reported `patternCompiles=true`, `invalidValueAccepted=false`, `validValueAccepted=true`, and no pattern console error.
- Bug #2: Fresh end-to-end export after the fix produced the local date in the filename (926-byte CSV), and the temporary verification admin was removed afterward.
- Security header: `curl -I /` now returns `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; form-action 'self'`.
- Regression suites after fixes: `npm run lint` 0 errors, `npm test` 28/28, `npm run build` success.

---

## 4. UI/UX observations

**Strengths**
- Clean, consistent visual language across student, admin, and superadmin areas.
- Responsive layouts held at 390, 768, and 1440 px with no horizontal overflow.
- Required-field and blocked-submission errors are visible and specific.
- Sidebar collapse uses `aria-label`/`aria-expanded`; icon-only mode remains operable.
- Attachments preview/download cleanly, and tracking exposes a readable activity timeline.

**Friction points / improvement suggestions**
1. After **Resolve complaint**, the case-detail overlay stays open and must be closed manually before navigating. Consider auto-closing after a short confirmation or adding a "Back to queue" action.
2. Admin sidebar always remounts collapsed after reload. Remembering the user's expanded/collapsed preference would reduce repeat clicks.
3. Guest pages log an expected 401 from the session probe. Returning a 204 "no session" response would keep the console clean.
4. Long admin tables rely on horizontal space; at tablet width, confirm sticky first columns or a card layout remain comfortable for frequent reviewers.

---

## 5. Security observations

**Verified controls**
- Role separation: student requests to admin/superadmin endpoints returned **403**; admin requests to superadmin account management returned **403**; superadmin access returned **200**.
- State-changing request without the `X-CSRF-Protection` header returned **403** (`This request could not be verified`).
- API responses send `Cache-Control: no-store`, `Content-Security-Policy: default-src 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: SAMEORIGIN`.
- Session cookie flags and 43-character base64url session token parsing are covered by automated tests.
- Rate limiting is covered by tests: 429 with retry interval, and fail-closed behavior when storage fails.
- Upload validation rejects mismatched MIME types and malformed payloads.
- Analytics CSV export neutralizes spreadsheet-formula injection and enforces an explicit row cap.
- No secrets or database dumps remain in the repository or branch history (verified earlier in this project).

**Residual risks / recommendations**
1. **No second factor for superadmin.** A single password protects the highest-privilege account. Add TOTP or WebAuthn for superadmin and optionally for admins.
2. **No self-service password reset.** Compromised or locked-out users depend on out-of-band temporary passwords. Add a verified reset flow (email token or admin-approved reset).
3. **SMTP is not configured.** Verification and notices fall back to portal messaging. Configure a transactional email provider before production if email verification is required.
4. **No formal penetration test.** This QA covered authorization boundaries, CSRF, headers, uploads, and rate limiting, but not exhaustive XSS/IDOR/fuzzing. A dedicated security assessment is recommended before public launch.
5. **Static assets have no long-lived immutable caching.** `express.static` serves hashed assets without `immutable` caching; this is a performance recommendation, not a vulnerability.

---

## 6. Features needing improvement

| Area | Recommendation |
|---|---|
| Email | Configure SMTP and verify delivery/retry behavior; show clear fallback status when unavailable |
| Account recovery | Add self-service reset with expiring tokens and audit logging |
| Superadmin security | Add MFA and step-up confirmation for account creation/password resets |
| Case workflow | Auto-close the detail modal after resolve; persist sidebar state |
| Accessibility | Run a dedicated WCAG audit (keyboard traps in modals, focus return, screen-reader announcements) |
| Observability | Add structured request/error logging and alerting for failed logins, rate-limit trips, and export failures |
| Data lifecycle | Document retention and deletion policy for complaints, attachments, and audit logs |

---

## 7. Environment restoration

After testing:

| Item | State |
|---|---|
| Users | 16 |
| Complaints | 9 |
| Departments | 6 |
| QA accounts (`qaadmin1`, `qaadmin2`, `2099-99001`) | Deleted |
| Superadmin password hash | Restored byte-for-byte; `must_change_password = false` |
| Superadmin sessions created during QA | Revoked (0 remaining) |
| Portal settings | `intakeOpen: true`, `slaHours: 48`, `urgentSlaHours: 12` |
| QA audit entries | Removed |
| QA complaints/notices | Removed |

The verification admin used for the post-fix export check was also deleted; user count returned to 16.

---

## 8. Overall readiness

**Verdict: Ready for controlled production use within the tested scope.**

- All **47/47** functional and UI checks passed against the production build.
- All **28/28** automated tests passed, including 7 end-to-end API tests.
- No Critical, High, or Medium functional defects were found.
- The two Low-severity defects and the static-header hardening gap found during this QA were fixed and re-verified.
- Authorization, CSRF, rate limiting, upload validation, and role separation behaved correctly in targeted probes.

**Conditions before public launch**

1. Configure and test real email delivery (or formally accept portal-only verification).
2. Add MFA for superadmin and a self-service password reset flow.
3. Complete an independent penetration test and accessibility audit.
4. Re-run this QA suite against the production-like environment after those changes.

---

### Evidence index

- `qa-report/test-run/results.json` — 47 check results
- `qa-report/test-run/console-errors.json` — console and network summary
- `qa-report/test-run/shots/` — visual evidence
- `qa-report/test-run/export-date-check.csv` — post-fix export artifact
- `qa-report/BUG-REPORT.md` — detailed defect reports and fixes
