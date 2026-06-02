const axios = require('axios');

const BASE = 'http://localhost:3001/api';

function truncate(val, max = 120) {
  if (val === undefined || val === null) return String(val);
  const str = JSON.stringify(val);
  if (typeof str !== 'string') return '';
  return str.length > max ? str.slice(0, max) + '…' : str;
}

async function hit(method, path) {
  try {
    const res = await axios({ method, url: `${BASE}${path}`, timeout: 8000 });
    const body = res.data;
    const preview = Array.isArray(body)
      ? body.length > 0
        ? `Array(${body.length}) ${truncate(body[0])}`
        : 'Array(0) []'
      : truncate(body);
    console.log(`  ✓ ${method.toUpperCase()} ${path}  →  ${res.status}  |  ${preview}`);
  } catch (err) {
    const status = err.response?.status ?? 'ERR';
    const detail = err.response?.data?.error ?? err.message;
    console.log(`  ✗ ${method.toUpperCase()} ${path}  →  ${status}  |  ${detail}`);
  }
}

async function main() {
  console.log(`Hitting ${BASE} — make sure the server is running first\n`);

  await hit('GET', '/health');
  await hit('GET', '/today');
  await hit('GET', '/hot');
  await hit('GET', '/slept-on');
  await hit('GET', '/gems');
  await hit('GET', '/runs');

  // Ticker lookup — try a likely symbol from DB, fall back to a test
  await hit('GET', '/ticker/NVDA');
  await hit('GET', '/ticker/FAKEXYZ');  // expect 404

  console.log('\nDone.');
}

main().catch(console.error);
