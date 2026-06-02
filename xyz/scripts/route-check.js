const http = require('http');
const https = require('https');

const BASE = process.env.TEST_BASE || 'http://localhost:3001';
const paths = ['/', '/auth/register', '/auth/login', '/jobs', '/resume', '/notifications', '/aggregation', '/aggregation/test-greenhouse'];

function fetch(url, timeout = 20000) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    const req = lib.get(url, (res) => {
      let data = '';
      res.on('data', (d) => data += d.toString());
      res.on('end', () => resolve({ status: res.statusCode, length: data.length, head: data.slice(0, 200) }));
    });
    req.on('error', reject);
    req.setTimeout(timeout, () => { req.abort(); reject(new Error('timeout')); });
  });
}

(async function run() {
  console.log('Route check base:', BASE);
  for (const p of paths) {
    const url = BASE + p;
    try {
      const r = await fetch(url);
      console.log(`${p} -> ${r.status} (${r.length} bytes)`);
    } catch (err) {
      console.error(`${p} -> ERROR: ${err.message}`);
    }
  }
})();
