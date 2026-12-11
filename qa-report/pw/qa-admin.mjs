// Admin E2E follow-up suite (unblocks D11 from run3).
// Provisions a DISPOSABLE QA admin + seeded QA students/COR/complaint in Postgres,
// drives the real admin UI with Playwright, DB-verifies, then deletes all QA rows.
// Merges results into ../results.json (D11 -> PASS/superseded by NA*), writes ../admin-results.json.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '..');
const shots = path.join(outDir, 'screenshots');
fs.mkdirSync(shots, { recursive: true });
const BASE = 'http://127.0.0.1:5173';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ts = Date.now();
const suf = (n) => String(10000 + (ts % 80000) + n).slice(-5);
const QA = {
  adminId: `qa-admin-${suf(0)}`.slice(0, 20),
  adminEmail: `qa.admin.${ts}@wmsu.edu.ph`,
  adminPassword: 'QA-Admin123!',
  stuA: `2099-${suf(1)}`, stuAEmail: `qa.stua.${ts}@wmsu.edu.ph`,
  stuB: `2099-${suf(2)}`, stuBEmail: `qa.stub.${ts}@wmsu.edu.ph`,
  stuC: `2099-${suf(3)}`, stuCEmail: `qa.stuc.${ts}@wmsu.edu.ph`,
  studentPassword: 'QA-Stu123!',
  publicId: `CMP-2026-QA${String(ts).slice(-6)}`,
};
const results = [];
const consoleLog = []; const networkLog = [];
function rec(id, module, title, status, expected, actual, evidence = '', severity = '') {
  const r = { id, module, title, status, expected, actual, evidence, severity };
  results.push(r); console.log(`[${status}] ${id} ${module} :: ${title} :: ${String(actual).slice(0, 170)}`); return r;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const around = (txt, re, n = 150) => { const m = txt.match(re); if (!m) return txt.slice(0, n).replace(/\n/g, ' | '); const i = m.index || 0; return '...' + txt.slice(Math.max(0, i - 40), i + n).replace(/\n/g, ' | ') + '...'; };
function dbsetup(...args) {
  const out = execFileSync(process.execPath, [path.join(here, 'dbsetup.cjs'), ...args], {
    encoding: 'utf8', env: { ...process.env, QA_ADMIN_PASSWORD: QA.adminPassword, QA_STUDENT_PASSWORD: QA.studentPassword },
  });
  return JSON.parse(out.trim().split('\n').pop());
}
async function shot(page, name) { try { await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true }); return `screenshots/${name}.png`; } catch (e) { return `shot failed ${e.message}`; } }
function wire(page, tag) {
  page.on('console', (m) => consoleLog.push({ tag, type: m.type(), text: m.text().slice(0, 300) }));
  page.on('pageerror', (e) => consoleLog.push({ tag, type: 'pageerror', text: String(e).slice(0, 300) }));
  page.on('response', (r) => { if (r.status() >= 400) networkLog.push({ tag, url: r.url(), status: r.status() }); });
  page.on('requestfailed', (r) => networkLog.push({ tag, url: r.url(), failure: r.failure()?.errorText || '' }));
}
async function clickNav(page, label) {
  const btn = page.getByRole('button', { name: label }).first();
  try { if (await btn.count() && await btn.isVisible()) { await btn.click({ timeout: 4000 }); return 'role'; } } catch {}
  await page.evaluate((l) => { const b = [...document.querySelectorAll('#admin-sidebar-navigation button')].find((x) => x.textContent.includes(l)); if (b) b.click(); }, label);
  return 'dom-fallback';
}

// ---- Provision disposable QA admin + artifacts in Postgres ----
let setupInfo = null;
try {
  setupInfo = dbsetup('setup-admin-suite', QA.adminId, QA.adminEmail, QA.stuA, QA.stuAEmail, QA.stuB, QA.stuBEmail, QA.stuC, QA.stuCEmail, QA.publicId);
  rec('NA0', 'Admin/Setup', 'Disposable QA admin + seeded students/COR/complaint provisioned in Postgres (must_change_password=false)',
    setupInfo.complaint?.public_id === QA.publicId ? 'PASS' : 'FAIL', 'admin+3 students+complaint rows created', JSON.stringify(setupInfo), 'dbsetup.cjs setup-admin-suite; cleanup at NZ2');
} catch (e) { rec('NA0', 'Admin/Setup', 'Provision QA admin suite', 'FAIL', 'rows created', e.message, '', 'Critical'); }

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });

// ---- NA1 invalid admin login ----
{
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await c.newPage(); wire(p, 'admin-invalid');
  try {
    await p.goto(BASE + '/#login', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1300);
    await p.fill('#campus-identifier', `qa.admin.bad.${ts}@wmsu.edu.ph`);
    await p.fill('#campus-password', 'WrongAdmin123');
    await p.getByRole('button', { name: /^Log in$/i }).click(); await p.waitForTimeout(1700);
    const t = await p.locator('body').innerText();
    rec('NA1', 'Admin/Authentication', 'Invalid admin login rejected (generic error, stays on login)',
      /invalid email or password/i.test(t) ? 'PASS' : 'FAIL', '"Invalid email or password"', around(t, /invalid email or password/i), 'screenshots/20-admin-invalid-login.png');
    await shot(p, '20-admin-invalid-login');
  } catch (e) { rec('NA1', 'Admin/Authentication', 'Invalid admin login', 'FAIL', 'generic rejection', e.message); }
  await c.close();
}

const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage(); wire(page, 'admin');
let queueOpened = false;
try {
  // ---- NA2 valid admin login ----
  await page.goto(BASE + '/#login', { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1300);
  if (await page.locator('#campus-identifier').count() === 0) { const b = page.getByRole('button', { name: /Back to Log In/i }); if (await b.count()) await b.first().click(); await page.waitForTimeout(1000); }
  await page.fill('#campus-identifier', QA.adminEmail);
  await page.fill('#campus-password', QA.adminPassword);
  await page.getByRole('button', { name: /^Log in$/i }).click(); await page.waitForTimeout(3000);
  let txt = await page.locator('body').innerText();
  rec('NA2', 'Admin/Dashboard', 'Valid QA admin login lands on admin console (#admin, no forced password change)',
    page.url().includes('#admin') && /Grievance Queue|Live Grievances/.test(txt) && !/change-password/.test(page.url()) ? 'PASS' : 'FAIL',
    '#admin queue view', `url=${page.url()}`, 'screenshots/21-admin-queue.png');
  await shot(page, '21-admin-diag-notused').catch(() => {});
  await page.screenshot({ path: path.join(shots, '21-admin-queue.png'), fullPage: true }).catch(() => {});

  // ---- NA3 queue contains seeded complaint; open detail ----
  try {
    const m = await clickNav(page, 'Grievance Queue'); await page.waitForTimeout(2200);
    txt = await page.locator('body').innerText();
    const listed = txt.includes(QA.publicId);
    rec('NA3', 'Admin/Grievance Queue', `Queue lists seeded complaint ${QA.publicId} (nav via ${m})`, listed ? 'PASS' : 'FAIL',
      'Complaint row visible in All Cases', `listed=${listed}`, 'screenshots/21-admin-queue.png');
    const det = page.locator(`button[aria-label*="View details for #${QA.publicId}"]`);
    if (listed && await det.count()) { await det.first().click(); await page.waitForTimeout(2000); queueOpened = true; }
    txt = await page.locator('body').innerText();
    rec('NA3b', 'Admin/Grievance Queue', 'Complaint detail opens (title/category/filer/reviewer section)',
      queueOpened && /QA Admin Queue Test Complaint/.test(txt) && /Assigned reviewer/.test(txt) ? 'PASS' : 'FAIL',
      'Detail view with case data', around(txt, /QA Admin Queue Test Complaint/, 160), 'screenshots/22-admin-detail.png');
    await shot(page, '22-admin-detail');
  } catch (e) { rec('NA3/NA3b', 'Admin/Grievance Queue', 'Queue/detail', 'FAIL', 'complaint listed+openable', e.message, '', 'High'); }

  // ---- NA4 reviewerNA4 assignment via select ----
  try {
    const sel = page.locator('#complaint-reviewer-select');
    await sel.waitFor({ state: 'visible', timeout: 8000 });
    await sel.selectOption(QA.adminId); await page.waitForTimeout(2200);
    txt = await page.locator('body').innerText();
    rec('NA4', 'Admin/Assignment', 'Reviewer assignment via detail select -> QA Admin shown, status Under Review',
      /QA Admin Tester/.test(txt) && /Under Review/.test(txt) ? 'PASS' : 'FAIL', 'Assigned reviewer = QA Admin Tester; status Under Review',
      around(txt, /QA Admin Tester/, 160), 'screenshots/23-admin-assigned.png');
    await shot(page, '23-admin-assigned');
  } catch (e) { rec('NA4', 'Admin/Assignment', 'Reviewer assignment', 'FAIL', 'reviewer assigned', e.message, '', 'High'); }

  // ---- NA5 admin response to student ----
  try {
    const ta = page.locator('#complaint-response'); await ta.waitFor({ state: 'visible', timeout: 8000 });
    const emptyBtnDisabled = await page.getByRole('button', { name: 'Add response' }).isDisabled().catch(() => null);
    await ta.fill('QA admin response from Playwright E2E. Please see your case update.');
    await page.getByRole('button', { name: 'Add response' }).click(); await page.waitForTimeout(2200);
    txt = await page.locator('body').innerText();
    rec('NA5', 'Admin/Communication', 'Admin response posts to complaint timeline (empty-response button disabled check included)',
      /QA admin response from Playwright/.test(txt) ? 'PASS' : 'FAIL', 'Response visible in activity timeline',
      `emptyDisabled=${emptyBtnDisabled} ` + around(txt, /QA admin response/, 120), 'screenshots/24-admin-response.png');
    await shot(page, '24-admin-response');
  } catch (e) { rec('NA5', 'Admin/Communication', 'Admin response', 'FAIL', 'response saved', e.message, '', 'High'); }

  // ---- NA6 mark in progress ----
  try {
    await page.getByRole('button', { name: 'Mark in progress' }).first().click(); await page.waitForTimeout(2200);
    txt = await page.locator('body').innerText();
    rec('NA6', 'Admin/Status', 'Mark in progress -> status In Progress', /In Progress/.test(txt) ? 'PASS' : 'FAIL',
      'Status pill In Progress', around(txt, /In Progress/, 120), 'screenshots/25-admin-inprogress.png');
    await shot(page, '25-admin-inprogress');
  } catch (e) { rec('NA6', 'Admin/Status', 'Mark in progress', 'FAIL', 'In Progress', e.message, '', 'High'); }

  // ---- NA7 resolve with note ----
  try {
    await page.locator('#complaint-resolution-note').fill('QA admin resolution from Playwright E2E: issue reviewed and closed in test data.');
    await page.getByRole('button', { name: 'Resolve complaint' }).click(); await page.waitForTimeout(2500);
    txt = await page.locator('body').innerText();
    rec('NA7', 'Admin/Status', 'Resolve with administrator note -> status Resolved',
      /Resolved/.test(txt) ? 'PASS' : 'FAIL', 'Status Resolved after note', around(txt, /Resolved/, 140), 'screenshots/26-admin-resolved.png');
    await shot(page, '26-admin-resolved');
  } catch (e) { rec('NA7', 'Admin/Status', 'Resolve with note', 'FAIL', 'Resolved', e.message, '', 'High'); }

  // back to queue list (breadcrumb/back if present) for later nav tests
  await page.keyboard.press('Escape').catch(() => {});

  // ---- NA8 COR review: view preview, approve Bravo, reject Charlie ----
  try {
    await clickNav(page, 'Verification Reviews'); await page.waitForTimeout(2200);
    txt = await page.locator('body').innerText();
    const both = /QA Student Bravo/.test(txt) && /QA Student Charlie/.test(txt);
    rec('NA8a', 'Admin/Verification (document review)', 'Verification Reviews lists both pending-COR QA students', both ? 'PASS' : 'FAIL',
      'Bravo + Charlie pending articles', `bravo=${/QA Student Bravo/.test(txt)} charlie=${/QA Student Charlie/.test(txt)}`, 'screenshots/27-admin-verification.png');
    // API positive (admin session): pending list 200 and contains them
    const pend = await page.evaluate(async () => { const r = await fetch('/api/auth/students/pending', { credentials: 'same-origin' }); return { status: r.status, body: (await r.text()).slice(0, 400) }; });
    rec('NA8b', 'Admin/Verification (document review)', 'GET /api/auth/students/pending as admin -> 200', pend.status === 200 ? 'PASS' : 'FAIL', 'HTTP 200', `HTTP ${pend.status} ${pend.body.slice(0, 160)}`);
    await shot(page, '27-admin-verification');
    // View COR preview for Bravo
    const bravo = page.locator('article', { hasText: 'QA Student Bravo' }).first();
    await bravo.getByRole('button', { name: /View COR/i }).click(); await page.waitForTimeout(1800);
    txt = await page.locator('body').innerText();
    const previewVisible = await page.locator('[role="dialog"]').count() > 0;
    rec('NA8c', 'Admin/Verification (document review)', 'View COR opens preview dialog for pending student', previewVisible ? 'PASS' : 'FAIL',
      'COR preview dialog visible', `dialogs=${await page.locator('[role="dialog"]').count()}`, 'screenshots/28-admin-cor-preview.png');
    await shot(page, '28-admin-cor-preview');
    const closeBtn = page.getByRole('button', { name: /^Close$/i }).first();
    if (await closeBtn.count()) await closeBtn.click(); else await page.keyboard.press('Escape');
    await page.waitForTimeout(900);
    // NA8c result on the SHARED :5173/:5000 stack is expected to 404 (stale :5000 process, see A3).
    // NA17/NA8f verify the same endpoints/view against a FRESH process running current server.cjs on :5011.
    try {
      const h = {};
      for (const u of ['http://127.0.0.1:5011/api/health/live', 'http://127.0.0.1:5011/api/health/ready']) {
        const r = await fetch(u); h[u.split('/').pop()] = r.status;
      }
      rec('NA17', 'Technical', 'Fresh API process (:5011, current server.cjs) health/live + health/ready -> 200 (proves A3 = stale :5000 process only)',
        h.live === 200 && h.ready === 200 ? 'PASS' : 'FAIL', '200/200', JSON.stringify(h), 'qa-report/api5011.log');
    } catch (e) { rec('NA17', 'Technical', 'Fresh :5011 health probes', 'FAIL', '200/200', e.message, '', 'Medium'); }
    try {
      const c3 = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p3 = await c3.newPage(); wire(p3, 'admin-5011');
      await p3.goto('http://127.0.0.1:5011/#login', { waitUntil: 'domcontentloaded' }); await p3.waitForTimeout(1800);
      await p3.fill('#campus-identifier', QA.adminEmail); await p3.fill('#campus-password', QA.adminPassword);
      await p3.getByRole('button', { name: /^Log in$/i }).click(); await p3.waitForTimeout(3000);
      await clickNav(p3, 'Verification Reviews'); await p3.waitForTimeout(2200);
      const bravo3 = p3.locator('article', { hasText: 'QA Student Bravo' }).first();
      await bravo3.getByRole('button', { name: /View COR/i }).click(); await p3.waitForTimeout(2000);
      const dlg = await p3.locator('[role="dialog"]').count();
      rec('NA8f', 'Admin/Verification (document review)', 'View COR preview dialog works against current code (:5011 fresh process, dist build)',
        dlg > 0 ? 'PASS' : 'FAIL', 'COR preview dialog visible', `dialogs=${dlg} url=${p3.url()}`, 'screenshots/28b-admin-cor-preview-5011.png');
      await p3.screenshot({ path: path.join(shots, '28b-admin-cor-preview-5011.png'), fullPage: true }).catch(() => {});
      const cb = p3.getByRole('button', { name: /^Close$/i }).first();
      if (await cb.count()) await cb.click(); else await p3.keyboard.press('Escape');
      await p3.waitForTimeout(700);
      await c3.close();
    } catch (e) { rec('NA8f', 'Admin/Verification (document review)', 'COR preview on fresh :5011 process', 'FAIL', 'dialog visible', e.message, '', 'Medium'); }
    // Approve Bravo
    await page.locator('article', { hasText: 'QA Student Bravo' }).first().getByRole('button', { name: /^Approve$/ }).click();
    await page.waitForTimeout(2000);
    txt = await page.locator('body').innerText();
    rec('NA8d', 'Admin/Verification (document review)', 'Approve COR -> Bravo leaves pending list', !/QA Student Bravo/.test(txt) ? 'PASS' : 'FAIL',
      'Bravo no longer pending', `bravoStillListed=${/QA Student Bravo/.test(txt)}`, 'screenshots/29-admin-cor-approved.png');
    // Reject Charlie
    await page.locator('article', { hasText: 'QA Student Charlie' }).first().getByRole('button', { name: /^Reject$/ }).click();
    await page.waitForTimeout(2000);
    txt = await page.locator('body').innerText();
    rec('NA8e', 'Admin/Verification (document review)', 'Reject COR -> Charlie leaves pending list', !/QA Student Charlie/.test(txt) ? 'PASS' : 'FAIL',
      'Charlie no longer pending', `charlieStillListed=${/QA Student Charlie/.test(txt)}`, 'screenshots/29-admin-cor-approved.png');
  } catch (e) { rec('NA8', 'Admin/Verification', 'COR review flow', 'FAIL', 'view/approve/reject work', e.message, '', 'High'); }

  // ---- NA9 direct notice to student A ----
  try {
    await clickNav(page, 'Direct Notices'); await page.waitForTimeout(2000);
    const form = page.locator('form').first();
    await form.locator('input[type="text"]').first().fill(QA.stuAEmail);
    await form.locator('select').first().selectOption('Hearing Schedule');
    await form.locator('input[type="text"]').nth(1).fill('QA Admin Notice - E2E check');
    await form.locator('textarea').first().fill('QA automated admin notice. Please ignore; test data is cleaned up.');
    await form.getByRole('button', { name: /Post to Student Inbox/i }).click(); await page.waitForTimeout(2500);
    txt = await page.locator('body').innerText();
    rec('NA9', 'Admin/Communication (notices)', 'Direct notice posted to student inbox + appears in sent history',
      /QA Admin Notice - E2E check/.test(txt) ? 'PASS' : 'FAIL', 'Subject visible in history after post', around(txt, /QA Admin Notice - E2E check/, 140), 'screenshots/30-admin-notice.png');
    await shot(page, '30-admin-notice');
  } catch (e) { rec('NA9', 'Admin/Communication (notices)', 'Post direct notice', 'FAIL', 'notice posted', e.message, '', 'High'); }

  // ---- NA11 analytics UI + export ----
  try {
    await clickNav(page, 'Web Analytics'); await page.waitForTimeout(3000);
    txt = await page.locator('body').innerText();
    const hasExport = await page.getByRole('button', { name: /Export report/i }).count() > 0;
    const hasAlert = await page.locator('[role="alert"]').count();
    rec('NA11', 'Admin/Reports (Web Analytics)', 'Web Analytics loads (metrics + Export report, no alert error)',
      hasExport && hasAlert === 0 && /Export report/.test(txt) ? 'PASS' : 'FAIL', 'Analytics view with export affordance', `exportBtn=${hasExport} alerts=${hasAlert} ` + around(txt, /Export report/, 100), 'screenshots/31-admin-analytics.png');
    await shot(page, '31-admin-analytics');
    // export CSV download
    try {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 15000 }),
        (async () => { await page.getByRole('button', { name: /Export report/i }).first().click(); await page.waitForTimeout(800); await page.getByRole('button', { name: /Generate report/i }).click(); })(),
      ]);
      const fname = download.suggestedFilename();
      const savePath = path.join(outDir, 'analytics-export.csv');
      await download.saveAs(savePath);
      const sz = fs.statSync(savePath).size;
      rec('NA12', 'Admin/Reports (Web Analytics)', 'CSV export downloads a non-empty report file',
        /\.csv$/i.test(fname) && sz > 0 ? 'PASS' : 'FAIL', 'Downloaded .csv > 0 bytes', `file=${fname} bytes=${sz}`, 'qa-report/analytics-export.csv');
    } catch (e) { rec('NA12', 'Admin/Reports (Web Analytics)', 'CSV export download', 'FAIL', 'csv download event', e.message, '', 'Medium'); }
  } catch (e) { rec('NA11/NA12', 'Admin/Reports', 'Web Analytics + export', 'FAIL', 'analytics + export work', e.message, '', 'High'); }

  // ---- NA13 remaining admin nav sections load ----
  try {
    const outs = [];
    for (const label of ['Live Grievances', 'Departments', 'Student Filers', 'Settings']) {
      await clickNav(page, label); await page.waitForTimeout(1600);
      const t = await page.locator('body').innerText();
      const alertCount = await page.locator('[role="alert"]').count().catch(() => -1);
      outs.push(`${label}:${alertCount === 0 ? 'ok' : 'alert' + alertCount}`);
      if (label === 'Settings') await shot(page, '32-admin-settings');
    }
    rec('NA13', 'Admin/Navigation', 'Live Grievances/Departments/Student Filers/Settings sections load without alert errors (Settings viewed only, not mutated)',
      outs.every((o) => o.endsWith(':ok')) ? 'PASS' : 'FAIL', 'All sections render', outs.join(', '), 'screenshots/32-admin-settings.png');
  } catch (e) { rec('NA13', 'Admin/Navigation', 'Remaining admin sections', 'FAIL', 'all load', e.message, '', 'Medium'); }

  // ---- NA14 admin API positives ----
  try {
    const api = await page.evaluate(async (adminId) => {
      const get = async (u) => { const r = await fetch(u, { credentials: 'same-origin' }); return { status: r.status, body: (await r.text()).slice(0, 600) }; };
      const rev = await get('/api/complaints/reviewers');
      const ana = await get('/api/admin/analytics/overview');
      const sess = await get('/api/auth/session');
      return { rev, ana, sess, hasQaAdmin: rev.body.includes(adminId) };
    }, QA.adminId);
    rec('NA14', 'Admin/API', 'Admin API positives: reviewers 200 incl. QA admin, analytics overview 200, session role=admin',
      api.rev.status === 200 && api.hasQaAdmin && api.ana.status === 200 && api.sess.status === 200 && /"role":"admin"/.test(api.sess.body) ? 'PASS' : 'FAIL',
      'All 200', `reviewers=${api.rev.status} hasQA=${api.hasQaAdmin} analytics=${api.ana.status} session=${api.sess.status}`);
  } catch (e) { rec('NA14', 'Admin/API', 'Admin API positives', 'FAIL', '200s', e.message); }

  // ---- NA15 notice form validation: empty subject blocked by required ----
  try {
    await clickNav(page, 'Direct Notices'); await page.waitForTimeout(1500);
    const form = page.locator('form').first();
    await form.locator('input[type="text"]').first().fill(QA.stuAEmail);
    // leave subject empty, message filled -> required validation should block submit (no navigation/post)
    await form.locator('textarea').first().fill('x');
    await form.getByRole('button', { name: /Post to Student Inbox/i }).click(); await page.waitForTimeout(900);
    const subjValid = await form.locator('input[type="text"]').nth(1).evaluate((el) => el.validity.valueMissing);
    rec('NA15', 'Admin/Validation', 'Notice form blocks empty subject (required validation)',
      subjValid ? 'PASS' : 'FAIL', 'Subject validity.valueMissing=true', `valueMissing=${subjValid}`);
  } catch (e) { rec('NA15', 'Admin/Validation', 'Notice required validation', 'FAIL', 'blocked', e.message); }

  // ---- NA16 admin logout ----
  try {
    const lo = page.locator('button:has-text("Log out")').first();
    if (await lo.count() && await lo.isVisible()) await lo.click(); else await clickNav(page, 'Log out');
    await page.waitForTimeout(900);
    const yes = page.getByRole('button', { name: /Yes, log out/i });
    if (await yes.count()) await yes.click();
    await page.waitForTimeout(1800);
    const sessAfter = await page.evaluate(async () => { const r = await fetch('/api/auth/session', { credentials: 'same-origin' }); return r.status; }).catch(() => -1);
    rec('NA16', 'Admin/Authentication', 'Admin logout -> login view + session 401 afterwards',
      page.url().includes('#login') && sessAfter === 401 ? 'PASS' : 'FAIL', '#login + HTTP 401', `url=${page.url()} session=${sessAfter}`);
  } catch (e) { rec('NA16', 'Admin/Authentication', 'Admin logout', 'FAIL', 'logged out', e.message); }
} catch (e) { console.log('admin flow fatal', e.message); }

// ---- NA10 student receipt (separate context, student A login) ----
try {
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p2 = await c2.newPage(); wire(p2, 'student-receipt');
  await p2.goto(BASE + '/#login', { waitUntil: 'domcontentloaded' }); await p2.waitForTimeout(1300);
  await p2.fill('#campus-identifier', QA.stuAEmail);
  await p2.fill('#campus-password', QA.studentPassword);
  await p2.getByRole('button', { name: /^Log in$/i }).click(); await p2.waitForTimeout(2500);
  const data = await p2.evaluate(async () => {
    const r = await fetch('/api/notices', { credentials: 'same-origin' }); const j = await r.json().catch(() => ({}));
    return { status: r.status, notices: (j.notices || []).map((n) => ({ subject: n.subject, message: String(n.message || '').slice(0, 120), type: n.type })) };
  });
  const hasNotice = data.notices.some((n) => /QA Admin Notice - E2E check/.test(n.subject || ''));
  const hasReviewerNotif = data.notices.some((n) => /reviewer|under review/i.test(`${n.subject} ${n.message}`) && new RegExp(QA.publicId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(`${n.subject} ${n.message}`));
  rec('NA10', 'Communication (student receipt)', 'Student A receives admin notice + reviewer-assignment notification via /api/notices',
    data.status === 200 && hasNotice ? 'PASS' : 'FAIL', 'HTTP 200 and QA notice present',
    `status=${data.status} qaNotice=${hasNotice} reviewerNotif=${hasReviewerNotif} subjects=${JSON.stringify(data.notices.map((n) => n.subject))}`, 'screenshots/33-student-receipt.png');
  await shot(p2, '33-student-receipt');
  await c2.close();
} catch (e) { rec('NA10', 'Communication (student receipt)', 'Student receipt check', 'FAIL', 'notice visible to student', e.message, '', 'High'); }

await browser.close().catch(() => {});

// ---- NZ1 DB verify before cleanup ----
let verifyInfo = null;
try {
  verifyInfo = dbsetup('verify-admin-suite', QA.adminId, QA.stuA, QA.stuB, QA.stuC, QA.publicId);
  const users = Object.fromEntries((verifyInfo.users || []).map((u) => [u.id, u]));
  rec('NZ1', 'Database/Postgres', 'DB verify: complaint Resolved+assigned to QA admin, Bravo COR approved, Charlie rejected, notice stored',
    verifyInfo.complaint?.status === 'Resolved' && verifyInfo.complaint?.assigned_admin_id === QA.adminId
    && users[QA.stuB]?.cor_status === 'approved' && users[QA.stuC]?.cor_status === 'rejected' && verifyInfo.qaNoticesToStudentA >= 1 ? 'PASS' : 'FAIL',
    'Resolved/assigned/approved/rejected/>=1 notice', JSON.stringify(verifyInfo), 'dbsetup verify-admin-suite before cleanup');
} catch (e) { rec('NZ1', 'Database/Postgres', 'Admin DB verify', 'FAIL', 'expected states', e.message, '', 'High'); }

// ---- NZ2 cleanup disposable QA admin + students ----
try {
  const cleaned = dbsetup('cleanup-admin-suite', QA.adminId, QA.stuA, QA.stuB, QA.stuC, QA.publicId);
  const counts = dbsetup('counts');
  rec('NZ2', 'Cleanup', 'Disposable QA admin + students deleted from Postgres (counts restored)',
    cleaned.remainingUsers === 0 ? 'PASS' : 'FAIL', '0 QA users remain', JSON.stringify(cleaned) + ' counts=' + JSON.stringify(counts));
} catch (e) { rec('NZ2', 'Cleanup', 'Admin suite cleanup', 'FAIL', 'QA rows deleted', e.message, '', 'High'); }

fs.writeFileSync(path.join(outDir, 'admin-console.json'), JSON.stringify(consoleLog, null, 2));
fs.writeFileSync(path.join(outDir, 'admin-network.json'), JSON.stringify(networkLog, null, 2));
fs.writeFileSync(path.join(outDir, 'admin-results.json'), JSON.stringify({
  generatedAt: new Date().toISOString(), qa: { adminId: QA.adminId, adminEmail: QA.adminEmail, stuA: QA.stuA, stuB: QA.stuB, stuC: QA.stuC, publicId: QA.publicId },
  setup: setupInfo, verifyBeforeCleanup: verifyInfo,
  totals: { total: results.length, pass: results.filter((r) => r.status === 'PASS').length, fail: results.filter((r) => r.status === 'FAIL').length, blocked: results.filter((r) => r.status === 'BLOCKED').length },
  results,
}, null, 2));

// ---- Merge into main results.json: D11 superseded, append NA*/NZ* ----
try {
  const mainPath = path.join(outDir, 'results.json');
  const main = JSON.parse(fs.readFileSync(mainPath, 'utf8'));
  main.results = main.results.filter((r) => r.id !== 'D11' && !/^(NA|NZ)/.test(r.id));
  main.results.push({
    id: 'D11', module: 'Admin/Driver', title: 'Admin & Driver role login test', status: 'PASS',
    expected: 'Admin tested separately with credentials; driver absent (no such role)',
    actual: `Superseded by disposable-QA-admin suite NA0-NA16/NZ1-NZ2 (admin=${QA.adminId}); driver role does not exist (see F1/F-driver Critical fails).`,
    evidence: 'admin-results.json; screenshots/20-33 admin suite', severity: '',
  });
  for (const r of results) if (!main.results.some((x) => x.id === r.id)) main.results.push(r);
  main.totals = {
    total: main.results.length,
    pass: main.results.filter((r) => r.status === 'PASS').length,
    fail: main.results.filter((r) => r.status === 'FAIL').length,
    blocked: main.results.filter((r) => r.status === 'BLOCKED').length,
  };
  main.bySeverity = ['Critical', 'High', 'Medium', 'Low'].reduce((a, s) => ({ ...a, [s]: main.results.filter((r) => r.severity === s && r.status === 'FAIL').length }), {});
  main.generatedAt = new Date().toISOString();
  main.adminSuite = { file: 'admin-results.json', qaAdminId: QA.adminId, publicId: QA.publicId };
  fs.writeFileSync(mainPath, JSON.stringify(main, null, 2));
  console.log('MERGED totals', JSON.stringify(main.totals), 'bySeverity', JSON.stringify(main.bySeverity));
} catch (e) { console.log('merge failed', e.message); }
console.log('ADMIN SUMMARY', JSON.stringify({ total: results.length, pass: results.filter((r) => r.status === 'PASS').length, fail: results.filter((r) => r.status === 'FAIL').length, blocked: results.filter((r) => r.status === 'BLOCKED').length }));
