import { chromium } from 'playwright';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = 'C:/Users/sne bq 2026/OneDrive/Desktop/campusCare2/campus_care2';
require(root + '/config/loadEnv.cjs');
const db = require(root + '/config/db.cjs');
const bcrypt = require(root + '/node_modules/bcryptjs');
const ID = 'qacheck1';
const EMAIL = 'qacheck1@wmsu.edu.ph';
const PASS = 'QaCheckpass1';

let browser;
try {
  await db.query('DELETE FROM users WHERE id = $1', [ID]);
  await db.query(
    `INSERT INTO users (id, full_name, email, password_hash, role, is_active, must_change_password)
     VALUES ($1, 'QA Export Check', $2, $3, 'admin', TRUE, FALSE)`,
    [ID, EMAIL, await bcrypt.hash(PASS, 12)],
  );

  browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  await page.goto('http://127.0.0.1:5000/#login');
  await page.fill('#campus-identifier', EMAIL);
  await page.fill('#campus-password', PASS);
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForTimeout(3500);
  const toggle = page.locator('.admin-sidebar-toggle').first();
  if (await toggle.count() > 0) await toggle.click({ force: true }).catch(() => {});
  await page.locator('#admin-sidebar-navigation button', { hasText: 'Web Analytics' }).first().click({ force: true });
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /export report/i }).first().click();
  await page.waitForTimeout(500);
  const downloadPromise = page.waitForEvent('download', { timeout: 20000 });
  await page.getByRole('button', { name: /generate report/i }).first().click();
  const download = await downloadPromise;
  console.log('downloaded filename:', download.suggestedFilename());
  console.log('local date:', new Date().toLocaleDateString('en-CA'));
  await download.saveAs('qa-report/test-run/export-date-check.csv');
  console.log('size:', (await import('node:fs')).statSync('qa-report/test-run/export-date-check.csv').size);
} finally {
  if (browser) await browser.close();
  await db.query('DELETE FROM admin_audit_log WHERE actor_user_id = $1', [ID]);
  await db.query('DELETE FROM users WHERE id = $1', [ID]);
  const n = (await db.query('SELECT COUNT(*)::int AS n FROM users')).rows[0].n;
  console.log('users after cleanup:', n);
  await db.end();
}
