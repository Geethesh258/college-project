const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.TEST_BASE || 'http://localhost:3001';
const pages = ['/', '/auth/register', '/auth/login', '/jobs', '/resume', '/notifications', '/aggregation', '/aggregation/test-greenhouse'];

async function run() {
  const outDir = path.join(__dirname, '..', 'tmp_screenshots');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, timeout: 60000 });

  try {
    for (const p of pages) {
      const url = BASE + p;
      try {
        console.log('Capturing', url);
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        // wait a moment for client-side rendered bits
        await page.waitForTimeout(500);
        const safeName = p === '/' ? 'root' : p.replace(/[^a-z0-9_-]/gi, '_').replace(/^_/, '');
        const out = path.join(outDir, `${safeName}.png`);
        await page.screenshot({ path: out, fullPage: true });
        console.log('-> saved', out);
      } catch (err) {
        console.error('Failed capture', url, err.message);
      }
    }
  } finally {
    await browser.close();
  }
}

run().catch(err => { console.error(err); process.exit(2); });
