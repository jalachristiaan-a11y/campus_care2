import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ts = Date.now(); const suf = (n) => String(10000 + (ts % 80000) + n).slice(-5);
const A = { adminId: `qa-admin-${suf(0)}`, adminEmail: `qa.admin.${ts}@wmsu.edu.ph`, adminPw: 'QA-Admin123!',
  a: `2099-${suf(1)}`, ae: `qa.stua.${ts}@wmsu.edu.ph`, b: `2099-${suf(2)}`, be: `qa.stub.${ts}@wmsu.edu.ph`, c: `2099-${suf(3)}`, ce: `qa.stuc.${ts}@wmsu.edu.ph`, pub: `CMP-2026-QP${String(ts).slice(-6)}` };
const db = (...args) => JSON.parse(execFileSync(process.execPath, [path.join(here, 'dbsetup.cjs'), ...args], { encoding: 'utf8', env: { ...process.env, QA_ADMIN_PASSWORD: A.adminPw, QA_STUDENT_PASSWORD: 'QA-Stu123!' } }).trim().split('\n').pop());
console.log('setup', JSON.stringify(db('setup-admin-suite', A.adminId, A.adminEmail, A.a, A.ae, A.b, A.be, A.c, A.ce, A.pub)));
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  p.on('response', (r) => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url()); });
  p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 160)); });
  await p.goto('http://127.0.0.1:5011/#login', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2000);
  console.log('loginpage url', p.url(), 'identifierCount', await p.locator('#campus-identifier').count());
  await p.fill('#campus-identifier', A.adminEmail); await p.fill('#campus-password', A.adminPw);
  await p.getByRole('button', { name: /^Log in$/i }).click(); await p.waitForTimeout(3500);
  console.log('after login url', p.url());
  console.log('body head:', (await p.locator('body').innerText()).slice(0, 300).replace(/\n/g, ' | '));
  const clicked = await p.evaluate(() => { const b = [...document.querySelectorAll('#admin-sidebar-navigation button')].find((x) => x.textContent.includes('Verification Reviews')); if (b) { b.click(); return b.textContent.trim(); } return null; });
  console.log('nav click result', clicked);
  await p.waitForTimeout(3000);
  const body = await p.locator('body').innerText();
  console.log('verification body has Bravo:', body.includes('QA Student Bravo'), 'has heading:', body.includes('Student Verification Reviews'));
  console.log('articles:', await p.locator('article').count());
  await p.screenshot({ path: path.join(here, '..', 'screenshots', 'probe-5011-verification.png'), fullPage: true });
  const bravoBtns = p.locator('article', { hasText: 'QA Student Bravo' }).first().locator('button');
  console.log('bravo button texts:', await bravoBtns.allInnerTexts().catch((e) => e.message));
  await bravoBtns.first().click().catch((e) => console.log('first button click err', e.message.slice(0, 200)));
  await p.waitForTimeout(2000);
  console.log('dialogs after click:', await p.locator('[role="dialog"]').count());
  await p.screenshot({ path: path.join(here, '..', 'screenshots', 'probe-5011-cor.png'), fullPage: true });
  await ctx.close();
} finally {
  await browser.close();
  console.log('cleanup', JSON.stringify(db('cleanup-admin-suite', A.adminId, A.a, A.b, A.c, A.pub)));
}
