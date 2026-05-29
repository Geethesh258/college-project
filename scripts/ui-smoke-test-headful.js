const { chromium } = require('playwright');
const path = require('path');

const BASE = process.env.TEST_BASE || 'http://localhost:3001';

async function run() {
  const browser = await chromium.launch({ headless: false, slowMo: 50 });
  const page = await browser.newPage({ timeout: 60000 });

  try {
    console.log('Headful: navigate to /auth/register');
    await page.goto(`${BASE}/auth/register`);
    const unique = Date.now();
    const email = `smoke+${unique}@example.com`;
    const password = 'Password123!';
    await page.fill('#name', `Headful Tester ${unique}`);
    await page.fill('#email', email);
    await page.fill('#password', password);
    await page.fill('#confirm_password', password);
    try { await page.check('#terms'); } catch(e) {}
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null),
      page.click('button[type="submit"]')
    ]);
    console.log('Headful: registration submitted, url=', page.url());

    console.log('Headful: navigate to /auth/login');
    await page.goto(`${BASE}/auth/login`);
    await page.fill('#email', email);
    await page.fill('#password', password);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null),
      page.click('button[type="submit"]')
    ]);
    console.log('Headful: login url=', page.url());

    console.log('Headful: navigate to /jobs');
    await page.goto(`${BASE}/jobs`, { waitUntil: 'load', timeout: 60000 });
    console.log('Headful: /jobs loaded, title=', await page.title());

    console.log('Headful: test complete — leaving browser open for inspection');
  } catch (err) {
    console.error('Headful test error:', err.message);
    process.exitCode = 2;
  }
}

run();
