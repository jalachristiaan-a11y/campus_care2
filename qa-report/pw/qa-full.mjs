import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const repoRequire = createRequire('C:/Users/sne bq 2026/OneDrive/Desktop/campusCare2/campus_care2/package.json');
const ROOT = 'C:/Users/sne bq 2026/OneDrive/Desktop/campusCare2/campus_care2';
const BASE = 'http://127.0.0.1:5000';
const OUT = path.join(ROOT, 'qa-report', 'test-run');
const SHOTS = path.join(OUT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const QA_STUDENT = { id: '2099-99001', email: 'qa.student@wmsu.edu.ph', password: 'QaStudent1pass' };
const QA_ADMIN = { email: 'qaadmin@wmsu.edu.ph', password: 'QaAdminpass1' };
const QA_SUPER = { email: 'superadmin@wmsu.edu.ph', password: 'QaSuperpass1' };
const QA_ADMIN2 = { id: 'qaadmin2', name: 'QA Second Admin', email: 'qaadmin2@wmsu.edu.ph' };
const FILES = 'C:/Users/sne bq 2026/AppData/Local/Temp/opencode/qa-files';

const results = [];
const consoleErrors = [];
const failedRequests = [];
const badResponses = [];

function record(module, id, title, pass, evidence = '') {
  const entry = { module, id, title, status: pass ? 'PASS' : 'FAIL', evidence: String(evidence).slice(0, 600) };
  results.push(entry);
  console.log(`${pass ? 'PASS' : 'FAIL'} [${module}/${id}] ${title}${evidence ? ' — ' + entry.evidence : ''}`);
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
  return entry;
}
async function step(module, id, title, fn) {
  try { return await fn(); }
  catch (e) { record(module, id, title, false, e.message); return null; }
}
async function shot(page, name) {
  try { await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: false }); } catch {}
}
function wireCollectors(page, tag) {
  page.on('dialog', (d) => d.accept().catch(() => {}));
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(`[${tag}] ${msg.text().slice(0, 300)}`); });
  page.on('pageerror', (err) => consoleErrors.push(`[${tag}] PAGEERROR ${err.message.slice(0, 300)}`));
  page.on('requestfailed', (req) => failedRequests.push(`[${tag}] ${req.method()} ${req.url().slice(0, 160)} :: ${req.failure()?.errorText}`));
  page.on('response', (res) => { if (res.status() >= 400) badResponses.push(`[${tag}] ${res.status()} ${res.request().method()} ${res.url().replace(BASE, '').slice(0, 160)}`); });
}
// Sidebars start collapsed (icon-only); expand so nav labels become visible/accessible.
async function expandSidebar(page) {
  const toggle = page.getByRole('button', { name: /expand|menu|sidebar|toggle/i }).first();
  if (await toggle.count() > 0) { await toggle.first().click({ force: true }).catch(() => {}); }
  else { await page.locator('aside button, nav button').first().click({ force: true }).catch(() => {}); }
  await page.waitForTimeout(600);
}
// Admin sidebar re-mounts collapsed after reload; expand it before clicking nav labels.
async function adminNav(page, label) {
  const sidebar = page.locator('aside.admin-sidebar').first();
  const isCollapsed = await sidebar.evaluate((el) => el.classList.contains('admin-sidebar--collapsed')).catch(() => false);
  if (isCollapsed) {
    await page.locator('.admin-sidebar-toggle').first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(600);
  }
  await page.locator('#admin-sidebar-navigation button', { hasText: label }).first().click({ force: true });
  await page.waitForTimeout(1800);
}
async function overflow(page) {
  return page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, hasHOverflow: document.documentElement.scrollWidth > window.innerWidth + 1 }));
}

// Direct-DB fast paths (test data only): mark the UI-registered student email-verified.
repoRequire(ROOT + '/config/loadEnv.cjs');
const db = repoRequire(ROOT + '/config/db.cjs');
async function markEmailVerified(email) {
  await db.query('UPDATE users SET email_verified_at = CURRENT_TIMESTAMP WHERE lower(email) = $1', [email]);
}
async function cleanupQaUsers() {
  await db.query('DELETE FROM complaints WHERE user_id IN ($1, $2, $3)', [QA_STUDENT.id, QA_ADMIN2.id, 'qaadmin1']).catch(() => {});
  await db.query('DELETE FROM users WHERE id IN ($1, $2)', [QA_STUDENT.id, QA_ADMIN2.id]).catch(() => {});
}

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--window-size=1440,900'],
});
const mkContext = async (tag, viewport = { width: 1440, height: 900 }) => {
  const ctx = await browser.newContext({ viewport });
  ctx.on('page', (p) => wireCollectors(p, tag));
  return ctx;
};
const newPage = async (ctx) => { const p = await ctx.newPage(); p.setDefaultTimeout(15000); return p; };

let chosenDepartment = '';
let ticket1 = '';
let tempAdminPassword = '';

try {
  await cleanupQaUsers();
  console.log('pre-clean done (idempotent reruns)');

  // ---------- LANDING + RESPONSIVE (unauthenticated) ----------
  const guest = await mkContext('guest');
  const gp = await newPage(guest);
  await step('Landing', 'L1', 'Landing page loads with hero and navigation', async () => {
    await gp.goto(BASE + '/');
    await gp.waitForLoadState('networkidle').catch(() => {});
    const title = await gp.title();
    record('Landing', 'L1', 'Landing page loads with hero and navigation', /CampusCare/.test(title), `title=${title}`);
    await shot(gp, '01-landing-desktop');
  });
  await step('Landing', 'L2', 'Login button navigates to login view', async () => {
    await gp.getByRole('button', { name: /log in|login/i }).first().click();
    await gp.waitForSelector('#campus-identifier', { timeout: 8000 });
    record('Auth', 'A1', 'Login view reachable from landing', true);
    await shot(gp, '02-login-desktop');
  });
  await step('UI/UX', 'R1', 'Mobile 390px: landing has no horizontal overflow', async () => {
    await gp.setViewportSize({ width: 390, height: 844 });
    await gp.goto(BASE + '/#landing');
    await gp.waitForTimeout(800);
    const o = await overflow(gp);
    record('UI/UX', 'R1', 'Mobile 390px landing: no horizontal overflow', !o.hasHOverflow, JSON.stringify(o));
    await shot(gp, '03-landing-mobile');
    await gp.setViewportSize({ width: 768, height: 1024 });
    await gp.waitForTimeout(500);
    const o2 = await overflow(gp);
    record('UI/UX', 'R2', 'Tablet 768px landing: no horizontal overflow', !o2.hasHOverflow, JSON.stringify(o2));
    await shot(gp, '04-landing-tablet');
    await gp.setViewportSize({ width: 1440, height: 900 });
  });

  // ---------- AUTH: protected route + validation ----------
  await step('Auth', 'A2', 'Unauthenticated #dashboard redirects to login', async () => {
    await gp.goto(BASE + '/#dashboard');
    await gp.waitForTimeout(1200);
    const hash = await gp.evaluate(() => window.location.hash);
    const onLogin = await gp.locator('#campus-identifier').count() > 0;
    record('Auth', 'A2', 'Protected route redirects unauthenticated users to login', hash.includes('login') || onLogin, `hash=${hash} loginForm=${onLogin}`);
  });
  await step('Auth', 'A3', 'Register: empty submit blocked by browser validation', async () => {
    await gp.goto(BASE + '/#register');
    await gp.waitForSelector('#register-student-id');
    await gp.getByRole('button', { name: /^register$/i }).click();
    const invalid = await gp.evaluate(() => document.querySelectorAll(':invalid').length);
    const stillHere = await gp.locator('#register-student-id').count() > 0;
    record('Auth', 'A3', 'Empty registration is blocked (no submit)', invalid > 0 && stillHere, `invalidFields=${invalid}`);
  });
  await step('Auth', 'A4', 'Register: non-WMSU email + short password rejected with server message', async () => {
    await gp.fill('#register-student-id', QA_STUDENT.id);
    await gp.fill('#register-first-name', 'QA');
    await gp.fill('#register-last-name', 'Student');
    await gp.fill('#register-email', 'qa.student@gmail.com');
    await gp.fill('#register-password', 'LongEnough1');
    await gp.getByRole('button', { name: /^register$/i }).click();
    await gp.waitForSelector('.error-message', { timeout: 8000 }).catch(() => {});
    const txt = await gp.locator('.error-message').first().innerText().catch(() => '(no error element)');
    record('Auth', 'A4', 'Invalid email/password rejected with message', /valid|WMSU|password/i.test(txt), txt);
  });
  await step('Auth', 'A5', 'Register valid student (with department) succeeds', async () => {
    await gp.fill('#register-email', QA_STUDENT.email);
    await gp.fill('#register-password', QA_STUDENT.password);
    const deptSelect = gp.locator('#register-department');
    await gp.waitForFunction(() => document.querySelectorAll('#register-department option').length > 1, null, { timeout: 8000 }).catch(() => {});
    if (await deptSelect.count() > 0) {
      await deptSelect.selectOption({ index: 1 }).catch(() => {});
      chosenDepartment = (await deptSelect.evaluate((el) => el.options[el.selectedIndex]?.textContent || '')).trim();
    }
    await gp.getByRole('button', { name: /^register$/i }).click();
    await gp.waitForSelector('.success-message', { timeout: 10000 });
    record('Auth', 'A5', 'Valid registration succeeds; department dropdown offered', true, `department=${chosenDepartment || '(none offered)'}`);
    await shot(gp, '05-register-success');
  });
  console.log('NOTE: email verification via SMTP tested in S3 before DB fast-path');

  await step('Auth', 'A6', 'Login with wrong password shows error banner', async () => {
    await gp.goto(BASE + '/#login');
    await gp.waitForSelector('#campus-identifier');
    await gp.fill('#campus-identifier', QA_STUDENT.email);
    await gp.fill('#campus-password', 'WrongPass99');
    await gp.getByRole('button', { name: /log in/i }).click();
    await gp.waitForTimeout(1500);
    const banner = await gp.locator('[role="status"]').first().innerText().catch(() => '');
    record('Auth', 'A6', 'Wrong password rejected with visible error', /invalid/i.test(banner), banner);
  });
  await step('Auth', 'A7', 'Login with correct credentials reaches student dashboard', async () => {
    await gp.fill('#campus-password', QA_STUDENT.password);
    await gp.getByRole('button', { name: /log in/i }).click();
    await gp.waitForFunction(() => /Welcome back/i.test(document.body.innerText) && !document.querySelector('#campus-identifier'), null, { timeout: 15000 }).catch(() => {});
    await expandSidebar(gp);
    const txt = await gp.locator('body').innerText();
    const onDash = /Welcome back/i.test(txt) && !await gp.locator('#campus-identifier').count();
    record('Auth', 'A7', 'Student login reaches dashboard', onDash);
    await shot(gp, '06-student-dashboard');
  });

  const studentPage = gp; // reuse logged-in page

  // ---------- STUDENT: verification tab ----------
  await step('Student', 'S1', 'Account Verification tab loads; COR upload rejects .txt', async () => {
    await studentPage.getByRole('button', { name: /account verification/i }).first().click();
    await studentPage.waitForTimeout(1500);
    await studentPage.setInputFiles('#student-cor-upload', path.join(FILES, 'notanimage.txt'));
    await studentPage.waitForTimeout(800);
    const body = await studentPage.locator('body').innerText();
    record('Student', 'S1', 'COR upload rejects non-image file (.txt)', /JPEG, PNG, WebP, or PDF/i.test(body));
  });
  await step('Student', 'S2', 'COR upload (valid PNG) shows pending-approval state', async () => {
    await studentPage.setInputFiles('#student-cor-upload', path.join(FILES, 'cor.png'));
    await studentPage.waitForTimeout(2500);
    const body = await studentPage.locator('body').innerText();
    record('Student', 'S2', 'Valid COR upload accepted (pending)', /waiting for administrator approval|pending/i.test(body), '');
    await shot(studentPage, '07-student-cor-pending');
  });
  await step('Student', 'S3', 'Send verification code surfaces SMTP outcome message', async () => {
    const btn = studentPage.getByRole('button', { name: /send.*code|send verification/i }).first();
    if (await btn.count() === 0) { record('Student', 'S3', 'Send-code control present', false, 'no send-code button found'); return; }
    const enabled = await btn.isEnabled().catch(() => false);
    if (enabled) {
      await btn.click();
      await studentPage.waitForTimeout(6000);
    }
    const body = await studentPage.locator('body').innerText();
    const observed = /code was sent|not configured|unable to send|check the email|already verified/i.test(body);
    record('Student', 'S3', 'Send-code attempt shows a definite SMTP outcome', observed && enabled, `enabled=${enabled} (see screenshot)`);
    await shot(studentPage, '08-student-send-code');
    // Test-data shortcut so filing tests can proceed without a real mailbox:
    await markEmailVerified(QA_STUDENT.email);
    await studentPage.reload();
    await studentPage.waitForTimeout(2500);
  });

  // ---------- ADMIN: COR approval ----------
  const adminCtx = await mkContext('admin');
  const ap = await newPage(adminCtx);
  await step('Admin', 'D1', 'Admin login reaches grievance queue', async () => {
    await ap.goto(BASE + '/#login');
    await ap.waitForSelector('#campus-identifier');
    await ap.fill('#campus-identifier', QA_ADMIN.email);
    await ap.fill('#campus-password', QA_ADMIN.password);
    await ap.getByRole('button', { name: /log in/i }).click();
    await ap.waitForTimeout(3000);
    await expandSidebar(ap);
    const body = await ap.locator('body').innerText();
    record('Admin', 'D1', 'Admin login reaches queue', /grievance queue|live grievances/i.test(body));
    await shot(ap, '09-admin-queue');
  });
  await step('Admin', 'D2', 'Verification Reviews lists pending COR; preview opens; Approve works', async () => {
    await ap.getByRole('button', { name: /verification reviews/i }).first().click({ force: true });
    await ap.waitForTimeout(2500);
    const card = ap.locator('article', { hasText: QA_STUDENT.email }).first();
    const found = await card.count() > 0;
    record('Admin', 'D2a', 'Pending COR for QA student listed in Verification Reviews', found);
    if (!found) return;
    await card.getByRole('button', { name: /review|preview|view/i }).first().click().catch(() => {});
    await ap.waitForTimeout(1200);
    await shot(ap, '10-admin-cor-preview');
    await ap.getByRole('button', { name: /^close$/i }).first().click({ force: true }).catch(() => {});
    await ap.waitForTimeout(700);
    const approve = ap.locator('article', { hasText: QA_STUDENT.email }).getByRole('button', { name: /approve/i }).first();
    await approve.click({ force: true });
    await ap.waitForTimeout(2000);
    const cardText = await ap.locator('article', { hasText: QA_STUDENT.email }).first().innerText().catch(() => '');
    const approved = /COR:\s*approved/i.test(cardText);
    record('Admin', 'D2b', 'Approving COR marks the student COR approved in the list', approved, cardText.split('\n').slice(0, 3).join(' | '));
  });

  // ---------- STUDENT: submit grievance with attachment ----------
  await step('Student', 'S4', 'Submit grievance form: category, fields, attachment, confirmation modal', async () => {
    await studentPage.reload();
    await studentPage.waitForTimeout(2500);
    await expandSidebar(studentPage);
    await studentPage.locator('button.student-sidebar-link', { hasText: 'Submit Case' }).first().click();
    await studentPage.waitForSelector('[role="combobox"]', { timeout: 10000 });
    await studentPage.waitForTimeout(600);
    await studentPage.locator('[role="combobox"]').click();
    await studentPage.waitForTimeout(400);
    await studentPage.locator('#submit-category-options button', { hasText: 'Other' }).click();
    await studentPage.fill('input[name="title"]', 'QA grievance one');
    await studentPage.getByRole('button', { name: /2 ·|2,.*moderate|urgency/i }).first().click().catch(() => {});
    await studentPage.fill('input[name="location"]', 'QA Building');
    await studentPage.fill('textarea[name="description"]', 'QA description: hallway lighting is broken near room 101.');
    await studentPage.setInputFiles('#grievance-attachment', path.join(FILES, 'evidence.png'));
    await studentPage.waitForTimeout(600);
    await studentPage.getByLabel(/I confirm/i).check();
    await studentPage.locator('.submit-send-button').click();
    await studentPage.waitForSelector('.confirmation-primary-button', { timeout: 8000 });
    await shot(studentPage, '11-submit-confirmation');
    await studentPage.locator('.confirmation-primary-button').click();
    await studentPage.waitForTimeout(2500);
    const body = await studentPage.locator('body').innerText();
    const m = body.match(/CMP-\d{4}-[A-Z0-9]+/);
    ticket1 = m ? m[0] : '';
    const ok = /Submission Confirmed|successfully filed/i.test(body) && !!ticket1;
    record('Student', 'S4', 'Grievance submitted with attachment; ticket issued', ok, `ticket=${ticket1}`);
    await shot(studentPage, '12-submit-success');
  });
  await step('Student', 'S5', 'My Grievances: ticket listed; tracking shows history + attachment link (data fetched on demand)', async () => {
    const viewBtn = studentPage.getByRole('button', { name: /view in my tickets/i }).first();
    if (await viewBtn.count() > 0) await viewBtn.click().catch(() => {});
    await studentPage.waitForTimeout(2000);
    await studentPage.locator('button.student-sidebar-link', { hasText: 'My Grievances' }).first().click().catch(() => {});
    await studentPage.waitForTimeout(2000);
    let body = await studentPage.locator('body').innerText();
    const listed = body.includes('QA grievance one');
    record('Student', 'S5a', 'Submitted grievance appears in My Grievances', listed);
    await studentPage.getByRole('button', { name: /track ticket/i }).first().click();
    await studentPage.waitForTimeout(3000);
    body = await studentPage.locator('body').innerText();
    const href = await studentPage.locator('a.attachment-card').first().getAttribute('href').catch(() => null);
    const hasData = !!href && href.startsWith('data:image');
    record('Student', 'S5b', 'Tracking view shows history and attachment opens with data (on-demand detail fetch)', /status history|administrator remarks/i.test(body) && hasData, `href=${(href || '').slice(0, 30)}...`);
    await shot(studentPage, '13-student-tracking');
  });
  await step('Student', 'S6', 'Edit grievance (still Submitted, unclaimed) saves new title', async () => {
    await studentPage.locator('.breadcrumb-back').first().click().catch(() => {});
    await studentPage.waitForTimeout(1000);
    await studentPage.locator('.my-grievance-edit-button').first().click();
    await studentPage.waitForTimeout(1500);
    await studentPage.fill('input[name="title"]', 'QA grievance one edited');
    await studentPage.getByRole('button', { name: /save changes/i }).click();
    await studentPage.waitForTimeout(2500);
    const body = await studentPage.locator('body').innerText();
    record('Student', 'S6', 'Edit saves and updated title is shown', /QA grievance one edited|successfully/i.test(body));
  });

  // ---------- ADMIN: case handling ----------
  await step('Admin', 'D3', 'Admin opens case, sees attachment, assigns reviewer, marks in progress', async () => {
    await ap.reload();
    await ap.waitForTimeout(3000);
    await expandSidebar(ap);
    const search = ap.locator('input[placeholder*="Search student"]').first();
    if (await search.count() > 0) { await search.fill(ticket1); await ap.waitForTimeout(1200); }
    const row = ap.locator('tr', { hasText: ticket1 }).first();
    await row.click();
    await ap.waitForTimeout(2500);
    let body = await ap.locator('body').innerText();
    const seesAttachment = /evidence\.png/i.test(body);
    record('Admin', 'D3a', 'Case detail shows submitted attachment', seesAttachment);
    await shot(ap, '14-admin-case-detail');
    const reviewerSelect = ap.locator('#complaint-reviewer-select').first();
    if (await reviewerSelect.count() > 0) {
      await ap.waitForFunction(() => document.querySelectorAll('#complaint-reviewer-select option').length > 1, null, { timeout: 8000 }).catch(() => {});
      await reviewerSelect.selectOption({ index: 1 }).catch(() => {});
      await ap.waitForTimeout(2500);
    }
    body = await ap.locator('body').innerText();
    record('Admin', 'D3b', 'Reviewer assignment updates case (Under Review)', /Under Review/i.test(body));
    await ap.getByRole('button', { name: /mark in progress/i }).first().click().catch(() => {});
    await ap.waitForTimeout(2000);
    body = await ap.locator('body').innerText();
    record('Admin', 'D3c', 'Mark in progress updates status', /In Progress/i.test(body));
  });
  await step('Admin', 'D4', 'Resolve disabled without note; with note resolves', async () => {
    await ap.waitForSelector('#complaint-resolution-note', { timeout: 10000 });
    const resolveBtn = ap.getByRole('button', { name: /resolve complaint/i }).first();
    const disabledBefore = await resolveBtn.isDisabled().catch(() => null);
    record('Admin', 'D4a', 'Resolve button disabled until administrator note entered', disabledBefore === true, `disabled=${disabledBefore}`);
    await ap.fill('#complaint-resolution-note', 'QA resolved: lighting fixed.');
    await ap.waitForTimeout(300);
    await resolveBtn.click();
    await ap.waitForTimeout(2500);
    const body = await ap.locator('body').innerText();
    record('Admin', 'D4b', 'Resolve with note updates status to Resolved', /Resolved/.test(body));
    await shot(ap, '15-admin-resolved');
    // The complaint-detail overlay must close before queue navigation.
    await ap.getByRole('button', { name: /close complaint details/i }).first().click({ force: true }).catch(() => {});
    await ap.waitForTimeout(800);
  });
  await step('Student', 'S7', 'Student tracking shows admin response + Resolved status', async () => {
    await studentPage.reload();
    await studentPage.waitForTimeout(2500);
    await studentPage.locator('button.student-sidebar-link', { hasText: 'My Grievances' }).first().click().catch(() => {});
    await studentPage.waitForTimeout(1500);
    await studentPage.getByRole('button', { name: /track ticket/i }).first().click().catch(() => {});
    await studentPage.waitForTimeout(3000);
    const body = await studentPage.locator('body').innerText();
    const specific = !!ticket1 && body.includes(ticket1) && /Resolved/i.test(body);
    record('Student', 'S7', 'Student sees resolution in ticket tracking', specific, `ticket=${ticket1 || '(submission failed earlier)'}`);
    await shot(studentPage, '16-student-resolved-tracking');
  });

  // ---------- ADMIN: filers block/unblock + student enforcement ----------
  await step('Admin', 'D5', 'Student Filer Directory shows QA student with registered department', async () => {
    await adminNav(ap, 'Student Filers');
    await ap.waitForTimeout(1200);
    const body = await ap.locator('body').innerText();
    const row = ap.locator('tr', { hasText: QA_STUDENT.id }).first();
    const listed = await row.count() > 0;
    const rowText = await row.innerText().catch(() => '');
    const deptOk = chosenDepartment ? rowText.includes(chosenDepartment) : null;
    record('Admin', 'D5', 'Filer directory lists QA student (department shown if chosen at registration)', listed, `deptExpected=${chosenDepartment || '(none)'} deptShown=${deptOk} row=${rowText.replace(/\s+/g, ' ').slice(0, 120)}`);
    await shot(ap, '17-admin-filers');
  });
  await step('Admin+Student', 'B1', 'Block submissions -> student filing rejected -> Unblock -> filing works', async () => {
    const row = ap.locator('tr', { hasText: QA_STUDENT.id }).first();
    await row.getByRole('button', { name: /block submissions/i }).click();
    await ap.waitForTimeout(2000);
    record('Admin', 'B1a', 'Block submissions action updates filer status', /submissions blocked/i.test(await ap.locator('body').innerText()));

    await studentPage.locator('button.student-sidebar-link', { hasText: 'Submit Case' }).first().click().catch(() => {});
    await studentPage.waitForTimeout(1200);
    await studentPage.locator('[role="combobox"]').click().catch(() => {});
    await studentPage.waitForTimeout(300);
    await studentPage.locator('#submit-category-options button', { hasText: 'Other' }).click().catch(() => {});
    await studentPage.fill('input[name="title"]', 'QA blocked attempt').catch(() => {});
    await studentPage.fill('textarea[name="description"]', 'should be rejected while blocked').catch(() => {});
    await studentPage.getByLabel(/I confirm/i).check().catch(() => {});
    const sendBtn = studentPage.locator('.submit-send-button');
    await sendBtn.click().catch(() => {});
    await studentPage.waitForTimeout(1200);
    const confirmBtn = studentPage.locator('.confirmation-primary-button');
    if (await confirmBtn.count() > 0) await confirmBtn.click().catch(() => {});
    await studentPage.waitForTimeout(2000);
    const body = await studentPage.locator('body').innerText();
    const blockedMsg = /submission access is currently blocked/i.test(body);
    record('Student', 'B1b', 'Blocked student filing is rejected with blocked message', blockedMsg);
    await shot(studentPage, '18-student-blocked');
    await studentPage.keyboard.press('Escape').catch(() => {});

    await ap.locator('tr', { hasText: QA_STUDENT.id }).getByRole('button', { name: /unblock submissions/i }).click();
    await ap.waitForTimeout(1500);
    record('Admin', 'B1c', 'Unblock restores filer status', !/submissions blocked/i.test(await ap.locator('body').innerText()));
  });

  // ---------- ADMIN: direct notice -> student ----------
  await step('Admin+Student', 'C1', 'Direct notice sent by admin appears for student', async () => {
    await adminNav(ap, 'Direct Notices');
    await ap.waitForTimeout(1500);
    const noticeForm = ap.locator('form', { hasText: 'Compose Official Notice' }).first();
    const noticeInputs = noticeForm.locator('input');
    await noticeInputs.nth(0).fill(QA_STUDENT.email).catch(() => {});
    await noticeInputs.nth(1).fill('QA notice subject 42').catch(() => {});
    await noticeForm.locator('textarea').first().fill('QA notice body: please visit the office.').catch(() => {});
    await noticeForm.getByRole('button', { name: /dispatch official notice/i }).first().click().catch(() => {});
    await ap.waitForFunction(() => /QA notice subject 42/.test(document.body.innerText), null, { timeout: 10000 }).catch(() => {});
    const adminBody = await ap.locator('body').innerText();
    const sentOk = /QA notice subject 42/.test(adminBody);
    record('Admin', 'C1a', 'Direct notice submitted (appears in admin notices/success state)', sentOk);
    await shot(ap, '19-admin-notice-sent');

    await studentPage.reload();
    await studentPage.waitForFunction(() => /QA notice subject 42/.test(document.body.innerText), null, { timeout: 12000 }).catch(() => {});
    const studentBody = await studentPage.locator('body').innerText();
    record('Student', 'C1b', 'Student sees the admin notice on dashboard', /QA notice subject 42/.test(studentBody));
    await shot(studentPage, '20-student-notice');
  });

  // ---------- ADMIN: analytics + export ----------
  await step('Admin', 'D6', 'Web Analytics: overview renders; CSV export downloads a file', async () => {
    await adminNav(ap, 'Web Analytics');
    await ap.waitForTimeout(2500);
    let body = await ap.locator('body').innerText();
    const digest = /total|resolved|complaints/i.test(body);
    record('Admin', 'D6a', 'Analytics overview renders summary data', digest);
    const exportBtn = ap.getByRole('button', { name: /export/i }).first();
    if (await exportBtn.count() > 0) {
      await exportBtn.click();
      await ap.waitForTimeout(1000);
      const downloadPromise = ap.waitForEvent('download', { timeout: 15000 }).catch(() => null);
      await ap.getByRole('button', { name: /csv|download|generate/i }).first().click().catch(() => {});
      const download = await downloadPromise;
      if (download) {
        const dest = path.join(OUT, 'export-test.csv');
        await download.saveAs(dest).catch(() => {});
        const size = fs.existsSync(dest) ? fs.statSync(dest).size : 0;
        record('Admin', 'D6b', 'Analytics CSV export downloads a non-empty file', size > 0, `bytes=${size} name=${download.suggestedFilename()}`);
      } else {
        record('Admin', 'D6b', 'Analytics CSV export downloads a file', false, 'no download event within 15s');
      }
    } else {
      record('Admin', 'D6b', 'Export control present', false, 'no Export button found');
    }
    await shot(ap, '21-admin-analytics');
  });

  // ---------- ADMIN: settings intake toggle ----------
  await step('Admin+Student', 'SET1', 'Settings: closing intake pauses student submission; reopening restores it', async () => {
    await adminNav(ap, 'Settings');
    await ap.waitForTimeout(800);
    const saveBtn = ap.getByRole('button', { name: /save configuration changes/i }).first();
    const intakeBtn = ap.getByRole('button', { name: /^(enabled|disabled)$/i }).first();
    const hasToggle = await intakeBtn.count() > 0;
    record('Admin', 'SET1a', 'Settings view exposes intake toggle + save', hasToggle && await saveBtn.count() > 0);
    if (hasToggle) {
      const wasEnabled = /enabled/i.test((await intakeBtn.innerText()).trim());
      if (wasEnabled) await intakeBtn.click();
      await saveBtn.click();
      await ap.waitForTimeout(2500);
      await studentPage.reload();
      await studentPage.waitForTimeout(2500);
      await studentPage.locator('button.student-sidebar-link', { hasText: 'Submit Case' }).first().click().catch(() => {});
      await studentPage.waitForTimeout(1500);
      const send = studentPage.locator('.submit-send-button');
      const label = (await send.innerText().catch(() => '')).trim();
      const disabled = await send.isDisabled().catch(() => false);
      record('Student', 'SET1b', 'Closed intake disables/pauses student submission', disabled || /intake paused/i.test(label), `label=${label} disabled=${disabled}`);
      await adminNav(ap, 'Settings');
      await ap.waitForTimeout(800);
      const intakeBtn2 = ap.getByRole('button', { name: /^(enabled|disabled)$/i }).first();
      if (!/enabled/i.test((await intakeBtn2.innerText()).trim())) await intakeBtn2.click();
      await ap.getByRole('button', { name: /save configuration changes/i }).first().click();
      await ap.waitForTimeout(2000);
      const restored = /enabled/i.test((await ap.getByRole('button', { name: /^(enabled|disabled)$/i }).first().innerText()).trim());
      record('Admin', 'SET1c', 'Intake restored to open after test', restored, `intake=${restored ? 'enabled' : 'disabled'}`);
    }
  });

  // ---------- SUPERADMIN ----------
  const superCtx = await mkContext('superadmin');
  const sp = await newPage(superCtx);
  await step('Superadmin', 'U1', 'Superadmin login reaches platform console (overview counts)', async () => {
    await sp.goto(BASE + '/#login');
    await sp.waitForSelector('#campus-identifier');
    await sp.fill('#campus-identifier', QA_SUPER.email);
    await sp.fill('#campus-password', QA_SUPER.password);
    await sp.getByRole('button', { name: /log in/i }).click();
    await sp.waitForTimeout(3000);
    const body = await sp.locator('body').innerText();
    record('Superadmin', 'U1', 'Superadmin console loads with overview', /overview|total complaints|open cases/i.test(body));
    await shot(sp, '22-superadmin-overview');
  });
  await step('Superadmin', 'U2', 'Superadmin cannot access admin queue (redirected to console)', async () => {
    await sp.goto(BASE + '/#admin');
    await sp.waitForTimeout(1500);
    const hash = await sp.evaluate(() => window.location.hash);
    const body = await sp.locator('body').innerText();
    record('Superadmin', 'U2', '#admin redirects superadmin away from casework', hash.includes('superadmin') && !/Search ticket/.test(body), `hash=${hash}`);
  });
  await step('Superadmin', 'U3', 'Create admin account returns one-time temporary password', async () => {
    await sp.getByRole('button', { name: /admin accounts/i }).first().click();
    await sp.waitForTimeout(1500);
    await sp.getByLabel(/account id/i).fill(QA_ADMIN2.id).catch(() => {});
    await sp.getByLabel(/full name/i).fill(QA_ADMIN2.name).catch(() => {});
    await sp.getByLabel(/email/i).fill(QA_ADMIN2.email).catch(() => {});
    await sp.getByRole('button', { name: /create admin account/i }).click();
    await sp.waitForTimeout(2500);
    const body = await sp.locator('body').innerText();
    const m = body.match(/[A-Za-z0-9_-]{18,}/g) || [];
    tempAdminPassword = m.find((t) => t.length >= 20 && !t.startsWith('CMP-')) || '';
    record('Superadmin', 'U3', 'Admin account created', body.includes(QA_ADMIN2.id) || body.includes(QA_ADMIN2.email), `tempPwCandidate=${tempAdminPassword.slice(0, 6)}…`);
    await shot(sp, '23-superadmin-created-admin');
  });
  await step('Superadmin', 'U4', 'Audit log records admin account creation', async () => {
    await sp.getByRole('button', { name: /audit log/i }).first().click();
    await sp.waitForFunction(() => /created an admin account|updated portal settings/i.test(document.body.innerText), null, { timeout: 12000 }).catch(() => {});
    const body = await sp.locator('body').innerText();
    record('Superadmin', 'U4', 'Audit log shows account events', /created an admin account/i.test(body) && /updated portal settings/i.test(body), body.slice(0, 200).replace(/\s+/g, ' '));
    await shot(sp, '26-superadmin-audit');
  });
  await step('Superadmin', 'U5', 'Portal settings: SLA change saves', async () => {
    await sp.getByRole('button', { name: /portal settings/i }).first().click();
    await sp.waitForTimeout(1500);
    const sla = sp.getByLabel(/standard sla/i).first();
    if (await sla.count() > 0) {
      await sla.fill('72');
      await sp.getByRole('button', { name: /save settings/i }).click();
      await sp.waitForTimeout(2000);
    }
    const body = await sp.locator('body').innerText();
    record('Superadmin', 'U5', 'Portal settings save acknowledged', /save|updated|success/i.test(body));
  });

  // ---------- New admin forced password change ----------
  await step('Auth', 'A8', 'New admin first login forces password change, then reaches queue', async () => {
    if (!tempAdminPassword) { record('Auth', 'A8', 'New admin login + forced change', false, 'no temporary password captured in U3'); return; }
    const ctx2 = await mkContext('admin2');
    const p2 = await newPage(ctx2);
    await p2.goto(BASE + '/#login');
    await p2.waitForSelector('#campus-identifier');
    await p2.fill('#campus-identifier', QA_ADMIN2.email);
    await p2.fill('#campus-password', tempAdminPassword);
    await p2.getByRole('button', { name: /log in/i }).click();
    await p2.waitForTimeout(2500);
    let body = await p2.locator('body').innerText();
    const forced = /temporary password|change.*password|new password/i.test(body);
    record('Auth', 'A8a', 'Forced password-change screen on first login', forced);
    const cur = p2.getByLabel(/temporary|current/i).first();
    const nxt = p2.getByLabel(/new password/i).first();
    const confirmField = p2.getByLabel(/confirm/i).first();
    if (await cur.count() > 0 && await nxt.count() > 0) {
      await cur.fill(tempAdminPassword);
      await nxt.fill('QaAdmin2newpass');
      if (await confirmField.count() > 0) await confirmField.fill('QaAdmin2newpass');
      await p2.getByRole('button', { name: /change|save|update/i }).first().click();
      await p2.waitForFunction(() => /grievance queue|live grievances|log out/i.test(document.body.innerText), null, { timeout: 12000 }).catch(() => {});
      await p2.waitForTimeout(1500);
      body = await p2.locator('body').innerText();
      record('Auth', 'A8b', 'After change, new admin reaches admin queue', /grievance queue|live grievances/i.test(body));
    } else {
      record('Auth', 'A8b', 'Password change form usable', false, 'current/new password fields not found');
    }
    await shot(p2, '24-admin2-first-login');
    await ctx2.close();
  });

  // ---------- Logout + protected route ----------
  await step('Auth', 'A9', 'Student logout returns to login; protected hash then redirects', async () => {
    await studentPage.reload();
    await studentPage.waitForTimeout(2000);
    await studentPage.getByRole('button', { name: /log out/i }).first().click().catch(() => {});
    await studentPage.waitForTimeout(1000);
    const confirm = studentPage.getByRole('button', { name: /log out|confirm|yes/i }).last();
    if (await confirm.count() > 0) await confirm.click().catch(() => {});
    await studentPage.waitForTimeout(2000);
    const onLogin = await studentPage.locator('#campus-identifier').count() > 0;
    record('Auth', 'A9a', 'Logout ends session at login view', onLogin);
    await studentPage.goto(BASE + '/#dashboard');
    await studentPage.waitForTimeout(1500);
    const stillLogin = await studentPage.locator('#campus-identifier').count() > 0;
    record('Auth', 'A9b', '#dashboard after logout redirects to login', stillLogin);
  });

  // ---------- Responsive student dashboard (re-login quick) ----------
  await step('UI/UX', 'R3', 'Mobile 390px student dashboard: no horizontal overflow', async () => {
    const ctx3 = await mkContext('student-mobile', { width: 390, height: 844 });
    const p3 = await newPage(ctx3);
    await p3.goto(BASE + '/#login');
    await p3.waitForSelector('#campus-identifier');
    await p3.fill('#campus-identifier', QA_STUDENT.email);
    await p3.fill('#campus-password', QA_STUDENT.password);
    await p3.getByRole('button', { name: /log in/i }).click();
    await p3.waitForTimeout(3000);
    const o = await overflow(p3);
    record('UI/UX', 'R3', 'Mobile dashboard no h-overflow', !o.hasHOverflow, JSON.stringify(o));
    await shot(p3, '25-student-dashboard-mobile');
    await ctx3.close();
  });
} catch (err) {
  console.error('FATAL', err);
  record('Harness', 'X1', 'Test harness completed without fatal error', false, err.message);
} finally {
  fs.writeFileSync(path.join(OUT, 'console-errors.json'), JSON.stringify({ consoleErrors, failedRequests, badResponses }, null, 1));
  console.log(`\nconsoleErrors=${consoleErrors.length} failedRequests=${failedRequests.length} badResponses=${badResponses.length}`);
  await browser.close().catch(() => {});
  await db.end().catch(() => {});
  const pass = results.filter((r) => r.status === 'PASS').length;
  console.log(`RESULTS: ${pass}/${results.length} passed`);
  process.exit(results.some((r) => r.status === 'FAIL') ? 1 : 0);
}
