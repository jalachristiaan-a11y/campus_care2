import { chromium } from 'playwright';
const BASE = 'http://127.0.0.1:5000';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({ executablePath: CHROME });

async function login(ctx, email, password) {
  const page = await ctx.newPage();
  await page.goto(BASE + '/#login');
  await page.waitForSelector('#campus-identifier');
  await page.fill('#campus-identifier', email);
  await page.fill('#campus-password', password);
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForTimeout(3500);
  return page;
}
async function status(page, url, options = {}) {
  return page.evaluate(async ({ url, options }) => {
    const res = await fetch(url, { credentials: 'same-origin', ...options });
    return { status: res.status, body: (await res.text()).slice(0, 120) };
  }, { url, options });
}

// ---- 1. Superadmin: invalid pattern regression check ----
const superCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const superErrors = [];
superCtx.on('page', (p) => p.on('console', (m) => { if (m.type() === 'error') superErrors.push(m.text()); }));
const sp = await login(superCtx, 'superadmin@wmsu.edu.ph', 'QaSuperpass1');
console.log('superadmin landed:', /super admin|overview|audit/i.test(await sp.locator('body').innerText()));
await sp.getByRole('button', { name: /admin accounts/i }).first().click();
await sp.waitForTimeout(1500);
const idInput = sp.getByLabel(/account id/i).first();
const pattern = await idInput.getAttribute('pattern');
const patternCompiles = await sp.evaluate((p) => { try { new RegExp(p, 'v'); return true; } catch { return false; } }, pattern);
await idInput.fill('bad id!');
const badValid = await idInput.evaluate((el) => el.checkValidity());
await idInput.fill('qa-good-id1');
const goodValid = await idInput.evaluate((el) => el.checkValidity());
console.log('PATTERN', JSON.stringify({ pattern, patternCompiles, invalidValueAccepted: badValid, validValueAccepted: goodValid }));
console.log('patternConsoleError:', superErrors.some((e) => /pattern attribute/i.test(e)));

// ---- 2. Authorization probes ----
console.log('superadmin GET /api/auth/accounts ->', (await status(sp, '/api/auth/accounts')).status);
console.log('superadmin POST /api/auth/accounts (no body) ->', (await status(sp, '/api/auth/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' }, body: '{}' })).status);

const adminCtx = await browser.newContext();
const ap2 = await login(adminCtx, 'qaadmin@wmsu.edu.ph', 'QaAdminpass1');
console.log('admin GET /api/auth/accounts ->', (await status(ap2, '/api/auth/accounts')).status);
console.log('admin POST /api/auth/accounts ->', (await status(ap2, '/api/auth/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' }, body: '{}' })).status);
console.log('admin GET /api/auth/students/pending ->', (await status(ap2, '/api/auth/students/pending')).status);

const studentCtx = await browser.newContext();
const stp = await login(studentCtx, 'qa.student@wmsu.edu.ph', 'QaStudent1pass');
console.log('student GET /api/auth/accounts ->', (await status(stp, '/api/auth/accounts')).status);
console.log('student GET /api/auth/superadmin/overview ->', (await status(stp, '/api/auth/superadmin/overview')).status);
console.log('student POST /api/notices ->', (await status(stp, '/api/notices', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' }, body: JSON.stringify({ recipient: '2099-99001', subject: 'x', message: 'y' }) })).status);
console.log('student GET /api/settings ->', (await status(stp, '/api/settings')).status);
const csrf = await status(stp, '/api/complaints', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
console.log('student POST /api/complaints without CSRF header ->', csrf.status, csrf.body.replace(/\s+/g, ' '));

await browser.close();
