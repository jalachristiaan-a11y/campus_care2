// Post-fix verification: node verify-fixes.mjs <webBase> <apiBase> <label>
// e.g. node verify-fixes.mjs http://127.0.0.1:5173 http://127.0.0.1:5011 pre-restart
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, '..');
const shots = path.join(outDir, 'screenshots');
const WEB = process.argv[2] || 'http://127.0.0.1:5173';
const API = process.argv[3] || 'http://127.0.0.1:5011';
const LABEL = process.argv[4] || 'run';
const ts = Date.now();
const suf = (n) => String(10000 + (ts % 80000) + n).slice(-5);
const ADMIN = { id: `qa-admin-${suf(0)}`, email: `qa.admin.${ts}@wmsu.edu.ph`, pw: 'QA-Admin123!' };
const PLAIN = { id: `2099-${suf(5)}`, email: `qa.plain.${ts}@wmsu.edu.ph`, pw: 'Plaintext123!' };
const results = [];
const rec = (id, status, actual) => { results.push({ id, status, actual }); console.log(`[${status}] ${id} :: ${String(actual).slice(0, 200)}`); };
function db(...args) {
  const out = execFileSync(process.execPath, [path.join(here, 'dbsetup.cjs'), ...args], {
    encoding: 'utf8', env: { ...process.env, QA_ADMIN_PASSWORD: ADMIN.pw, QA_STUDENT_PASSWORD: 'QA-Stu123!', QA_PLAIN_PW: PLAIN.pw },
  });
  return JSON.parse(out.trim().split('\n').pop());
}
const login = async (base, identifier, password) => {
  const r = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' },
    body: JSON.stringify({ identifier, password }),
  });
  return { status: r.status, body: await r.text(), headers: r.headers };
};

// provision disposable users
let setup = null;
try {
  setup = db('setup-admin-suite', ADMIN.id, ADMIN.email, `2099-${suf(1)}`, `qa.stua.${ts}@wmsu.edu.ph`, `2099-${suf(2)}`, `qa.stub.${ts}@wmsu.edu.ph`, `2099-${suf(3)}`, `qa.stuc.${ts}@wmsu.edu.ph`, `CMP-2026-QF${String(ts).slice(-6)}`);
  db('setup-plaintext', PLAIN.id, PLAIN.email);
  rec('F0-provision', 'PASS', JSON.stringify(setup));
} catch (e) { rec('F0-provision', 'FAIL', e.message); }

// API health + headers
try {
  const live = await fetch(`${API}/api/health/live`);
  const ready = await fetch(`${API}/api/health/ready`);
  const health = await fetch(`${API}/api/health`);
  rec('F1-health', live.status === 200 && ready.status === 200 && health.status === 200 ? 'PASS' : 'FAIL',
    `live=${live.status} ${await live.text()} ready=${ready.status} ${await ready.text()} health=${health.status}`);
  rec('F2-headers', !health.headers.get('x-powered-by') && /no-store/.test(health.headers.get('cache-control') || '') ? 'PASS' : 'FAIL',
    `x-powered-by=${health.headers.get('x-powered-by')} cache-control=${health.headers.get('cache-control')}`);
} catch (e) { rec('F1/F2', 'FAIL', e.message); }

// plaintext fallback removed; bcrypt login still works
try {
  const plain = await login(API, PLAIN.email, PLAIN.pw);
  rec('F3-plaintext-rejected', plain.status === 401 ? 'PASS' : 'FAIL', `plaintext user login -> HTTP ${plain.status} (expected 401)`);
  const wrong = await login(API, ADMIN.email, 'WrongAdmin123');
  const ok = await login(API, ADMIN.email, ADMIN.pw);
  rec('F4-bcrypt-login', wrong.status === 401 && ok.status === 200 ? 'PASS' : 'FAIL',
    `wrong=${wrong.status} correct=${ok.status} cookie=${ok.headers.get('set-cookie') ? 'set' : 'none'}`);
} catch (e) { rec('F3/F4', 'FAIL', e.message); }

// browser: privacy page via footer link + direct hash, back button returns to login
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  await p.goto(`${WEB}/#login`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1800);
  await p.getByRole('link', { name: /Data Privacy/i }).click(); await p.waitForTimeout(1500);
  let t = await p.locator('body').innerText();
  rec('F5-privacy-link', /Data Privacy Notice \(RA 10173\)/.test(t) && /Information We Collect/.test(t) ? 'PASS' : 'FAIL',
    `url=${p.url()} hasNotice=${/Data Privacy Notice/.test(t)}`);
  await p.screenshot({ path: path.join(shots, `40-privacy-fixed-${LABEL}.png`), fullPage: true });
  await p.getByRole('button', { name: /Back to Log In/i }).first().click(); await p.waitForTimeout(1500);
  t = await p.locator('body').innerText();
  rec('F6-privacy-back', p.url().includes('#login') && /Welcome to CampusCare/.test(t) ? 'PASS' : 'FAIL', `url=${p.url()}`);
  await p.goto(`${WEB}/#privacy`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
  t = await p.locator('body').innerText();
  rec('F7-privacy-direct', /Your Rights as a Data Subject/.test(t) ? 'PASS' : 'FAIL', `url=${p.url()}`);
  await ctx.close();
} catch (e) { rec('F5-F7', 'FAIL', e.message); }
await browser.close().catch(() => {});

// cleanup disposable users
try {
  const c1 = db('cleanup', PLAIN.id);
  const c2 = db('cleanup-admin-suite', ADMIN.id, `2099-${suf(1)}`, `2099-${suf(2)}`, `2099-${suf(3)}`, setup?.complaint?.public_id || '');
  rec('F8-cleanup', c1.remainingUsers === 0 && c2.remainingUsers === 0 ? 'PASS' : 'FAIL', JSON.stringify({ c1, c2, counts: db('counts') }));
} catch (e) { rec('F8-cleanup', 'FAIL', e.message); }

fs.writeFileSync(path.join(outDir, `verify-fixes-${LABEL}.json`), JSON.stringify({ label: LABEL, web: WEB, api: API, at: new Date().toISOString(), results }, null, 2));
console.log('VERIFY', LABEL, JSON.stringify({ pass: results.filter((r) => r.status === 'PASS').length, fail: results.filter((r) => r.status === 'FAIL').length }));
