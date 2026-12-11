# CampusCare QA — Bug Report

**Test run:** 11 December 2026, 04:18–04:25 PHT  
**Build under test:** production build served on `http://127.0.0.1:5000`  
**Result:** 2 Low-severity defects found and fixed; 1 security-hardening gap fixed.

> Scope excludes the customer/booking/payment/delivery/driver modules per instruction; those modules do not exist in this codebase and were not counted.

---

## Bug #1 — Invalid HTML `pattern` disables Account ID validation in Superadmin console

| Field | Detail |
|---|---|
| **Module** | Superadmin → Admin Accounts → Create an admin account |
| **Severity** | Low (client-side validation gap; server-side validation still enforced) |
| **Status** | Fixed and verified |

**Description**  
The Account ID input used `pattern="[A-Za-z0-9-]{1,20}"`. Modern Chromium compiles HTML `pattern` values with the RegExp `v` flag, where the unescaped hyphen is an invalid character class. The attribute throws a syntax error and the browser ignores it, so native pattern validation never runs.

**Steps to reproduce**
1. Sign in as superadmin.
2. Open **Admin Accounts**.
3. Open DevTools Console.
4. Observe the error: `Pattern attribute value [A-Za-z0-9-]{1,20} is not a valid regular expression: ... /v: Invalid character class`.
5. Enter `bad id!` in **Account ID**, fill the other fields, and submit.

**Expected**  
The browser blocks IDs that do not match `[A-Za-z0-9-]{1,20}` before any request is sent.

**Actual**  
The malformed pattern is ignored, so the invalid value reaches the server. The server correctly rejects it with HTTP 400, but the client-side validation layer is silently disabled.

**Evidence**
- Console error captured in `qa-report/test-run/console-errors.json` (earlier run).
- Post-fix probe: `patternCompiles=true`, `invalidValueAccepted=false`, `validValueAccepted=true`, no pattern console error.

**Recommended fix (applied)**  
Escape the literal hyphen: `pattern="[A-Za-z0-9\-]{1,20}"`.

**Fix location**  
`src/SuperadminConsole.jsx:465`

---

## Bug #2 — Analytics export filename uses UTC date instead of local date

| Field | Detail |
|---|---|
| **Module** | Admin → Web Analytics → Export report |
| **Severity** | Low (misleading filename only; exported data unaffected) |
| **Status** | Fixed and verified |

**Description**  
The CSV/PDF filename was generated with `new Date().toISOString().slice(0, 10)`, which is always UTC. For Philippine users (UTC+8), exports made between 00:00 and 08:00 local time carry the previous day's date.

**Steps to reproduce**
1. Sign in as an administrator before 08:00 PHT.
2. Open **Web Analytics**.
3. Click **Export report** → **Generate report**.
4. Inspect the downloaded filename.

**Expected**  
`CampusCare_Complaint_Report_2026-12-11.csv` (local calendar date).

**Actual**  
`CampusCare_Complaint_Report_2026-12-10.csv` while the local date was 11 December 2026.

**Evidence**
- QA check D6b: `bytes=1026 name=CampusCare_Complaint_Report_2026-12-10.csv`.
- Run log timestamp: `12/11/2026, 4:23 AM` (PHT).
- Node reproduction: local `Fri Dec 11 2026 04:30 GMT+0800`, UTC filename `2026-12-10`, local filename `2026-12-11`.
- Post-fix export: `CampusCare_Complaint_Report_2026-12-11.csv` (local date `2026-12-11`), 926 bytes.

**Recommended fix (applied)**  
Use the file's existing local-date helper: `const day = iso(new Date());`.

**Fix location**  
`src/WebAnalytics.jsx:332`

---

## Security finding #1 — Portal HTML lacked framing/content-type hardening headers

| Field | Detail |
|---|---|
| **Area** | HTTP response hardening (all non-API routes) |
| **Severity** | Low–Medium (clickjacking exposure) |
| **Status** | Fixed and verified |

**Description**  
API responses already sent `Content-Security-Policy: default-src 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `X-Frame-Options: SAMEORIGIN`. The SPA document and static assets received none of these, so the portal UI could be framed by another origin.

**Steps to reproduce**
1. Request `GET /` and inspect response headers.
2. Observe only `Cache-Control` (no `X-Frame-Options`, no CSP, no `nosniff`).

**Expected**  
The portal UI cannot be framed by third-party sites and static responses declare a safe content type policy.

**Actual**  
No framing protection on HTML/static responses.

**Evidence**
- Pre-fix: `curl -I http://127.0.0.1:5000/` returned only `Cache-Control: public, max-age=0`.
- Post-fix: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; form-action 'self'`.
- Smoke test after restart: landing page and login form load, only the expected unauthenticated-session 401 is logged.

**Recommended fix (applied)**  
Add safe, resource-neutral headers to all static responses before `express.static`.

**Fix location**  
`server.cjs:42–52`

---

## Observations (not defects)

1. **Manual modal close after resolving a case.** After clicking **Resolve complaint**, the case-detail overlay remains open (it shows the new status and activity). Administrators must close it manually before using the sidebar. This is a UX choice, not a functional bug; an auto-close or "Back to queue" action would reduce friction.
2. **Unauthenticated session probe logs a 401.** The SPA checks `/api/auth/session` on load; guest pages therefore log one expected 401 in the console. It is correct behavior, but a 204-style "no session" response would keep the console clean.
3. **Email delivery is not configured.** The UI explicitly states this; verification and notices rely on the portal inbox. This is an environment/feature gap, not a defect.
4. **No self-service password reset.** Reset accounts receive temporary passwords out-of-band and must change them at first login.
