const { chromium } = require('playwright');
const path = require('path');

const BASE = process.env.TEST_BASE || 'http://localhost:3001';

async function run() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ timeout: 60000 });

  try {
    console.log('1) Navigate to register page');
    await page.goto(`${BASE}/auth/register`);

    const unique = Date.now();
    const name = `Smoke Tester ${unique}`;
    const email = `smoke+${unique}@example.com`;
    const password = 'Password123!';

    await page.fill('#name', name);
    await page.fill('#email', email);
    await page.fill('#password', password);
    await page.fill('#confirm_password', password);
    // check terms checkbox if present
    try { await page.check('#terms'); } catch (e) {}
    await page.click('button[type="submit"]');
    // Wait for either navigation, a response to the register POST, or a flash message
    await Promise.race([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => null),
      page.waitForResponse(resp => resp.url().includes('/auth/register') && [200,201,302].includes(resp.status()), { timeout: 15000 }).catch(() => null),
      page.waitForSelector('.alert-danger, .alert-success, .flash', { timeout: 15000 }).catch(() => null)
    ]);
    console.log('-> Registration submitted, current url:', page.url());

    // Login
    console.log('2) Logging in with newly created account');
    await page.goto(`${BASE}/auth/login`);
    await page.fill('#email', email);
    await page.fill('#password', password);
    await page.click('button[type="submit"]');
    await Promise.race([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => null),
      page.waitForResponse(resp => resp.url().includes('/auth/login') && [200,201,302].includes(resp.status()), { timeout: 15000 }).catch(() => null),
      page.waitForSelector('.alert-danger, .alert-success, .flash', { timeout: 15000 }).catch(() => null)
    ]);
    console.log('-> Login navigation complete, url:', page.url());

    // Visit resume page and upload sample resume
    console.log('3) Uploading resume');
    await page.goto(`${BASE}/resume`);
    const resumePath = path.resolve(__dirname, '..', 'uploads', 'test_resume.txt');
    // ensure input is visible via DOM (it's hidden) and set files
    const input = await page.$('#resumeFile');
    if (!input) throw new Error('Resume file input not found');
    await input.setInputFiles(resumePath);

    // Wait for success message or for page to reload after upload
    try {
      await page.waitForSelector('#uploadSuccess', { state: 'visible', timeout: 15000 });
      console.log('-> Upload success message visible');
    } catch (err) {
      // maybe server responded with JSON and page reloaded
      console.warn('-> Upload success not detected within timeout');
    }

    // Visit /jobs
    console.log('4) Visiting /jobs');
    let jobsResp;
    try {
      jobsResp = await page.goto(`${BASE}/jobs`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      console.log('-> /jobs status (via goto):', jobsResp && jobsResp.status ? jobsResp.status() : 'unknown');
    } catch (e) {
      console.warn('-> /jobs goto failed, trying request fallback:', e.message);
      try {
        const resp = await page.request.get(`${BASE}/jobs`);
        console.log('-> /jobs status (via request):', resp.status());
      } catch (err) {
        console.error('-> /jobs request fallback failed:', err.message);
        throw err;
      }
    }

    // Visit aggregation test route
    console.log('5) Visiting /aggregation/test-greenhouse');
    const aggResp = await page.goto(`${BASE}/aggregation/test-greenhouse`);
    console.log('-> /aggregation/test-greenhouse status:', aggResp.status());

    console.log('\nSMOKE TEST: Completed without uncaught errors');
  } catch (error) {
    console.error('SMOKE TEST: Error during run:', error && error.message);
    process.exitCode = 2;
  } finally {
    await browser.close();
  }
}

run();
