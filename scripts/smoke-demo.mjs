#!/usr/bin/env node
// Lab 4 Step 5 — deployed READ-ONLY smoke. Never writes: the POST checks expect 403 and verify D1 is unchanged.
// usage: node scripts/smoke-demo.mjs [url] [--with-ai] [--burst]
//   --with-ai  one semantic + one recommendation call (real Workers AI, small cost)
//   --burst    12 rapid semantic calls with an empty query (no AI cost) to show 429 RATE_LIMITED
import {spawnSync} from 'node:child_process';
const url = process.argv.find(a => a.startsWith('https://')) ?? 'https://bookstore-2024124-demo.uitumenm1023.workers.dev';
const withAi = process.argv.includes('--with-ai');
const burst = process.argv.includes('--burst');
let failed = 0;
const check = (name, ok, detail) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`); };
const get = async (p, init) => { const r = await fetch(url + p, init); const t = await r.text(); let j; try { j = JSON.parse(t); } catch {} return {status: r.status, json: j, text: t, type: r.headers.get('content-type') ?? ''}; };
const sql = q => { const r = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'DB', '--remote', '--json', `--command=${q}`], {encoding: 'utf8'}); return JSON.parse(r.stdout.slice(r.stdout.indexOf('[')))[0].results; };
const ids = j => (j?.books ?? []).map(b => b.id);

console.log(`# Deployed read-only smoke — ${new Date().toISOString()} — ${url}\n`);
for (const [p, type] of [['/', 'text/html'], ['/styles.css', 'text/css'], ['/assets/app.js', 'javascript']]) {
  const r = await get(p); check(`GET ${p}`, r.status === 200 && r.type.includes(type), `${r.status} ${r.type}`);
}
let r = await get('/api/health'); check('GET /api/health', r.json?.status === 'ok' && r.json?.d1 === 1, r.text);
r = await get('/api/books'); check('GET /api/books (12 seed books)', r.json?.books?.length === 12, `${r.json?.books?.length} books`);
r = await get('/api/books/search?q=database'); check('LIKE search "database"', JSON.stringify(ids(r.json)) === '[10,1,2]', `ids ${ids(r.json)}`);
r = await get('/api/books/search?q=databa&engine=fts'); check('FTS5 search "databa"', ids(r.json).length === 3, `ids ${ids(r.json)}`);
r = await get(`/api/books/search?q=${encodeURIComponent('keeping data correct when two people buy the last copy')}`); check('CHG-003 long query → 200', r.status === 200, `${r.status}`);
r = await get('/api/books/1'); check('GET /api/books/1', r.json?.id === 1, `${r.json?.title} ${r.json?.priceCents} stock ${r.json?.stock}`);
r = await get('/api/courses'); check('GET /api/courses', r.json?.courses?.length === 5, (r.json?.courses ?? []).map(c => `${c.code}:${c.bookCount}`).join(' '));
r = await get('/api/courses/1/books'); const sqlIds = sql('SELECT book_id FROM course_books WHERE course_id = 1 AND required = 1 ORDER BY book_id').map(x => x.book_id);
check('CS204 required books = remote SQL', JSON.stringify(ids(r.json).sort((a, b) => a - b)) === JSON.stringify(sqlIds), `api ${ids(r.json)} / sql ${sqlIds}`);
r = await get('/api/courses/999/books'); check('unknown course → 404 COURSE_NOT_FOUND', r.status === 404 && r.json?.error?.code === 'COURSE_NOT_FOUND');
r = await get('/api/orders/1/status', {headers: {'X-Request-Key': 'wrong-key-1234'}}); check('status with wrong key → 404', r.status === 404 && r.json?.error?.code === 'NOT_FOUND');

const before = sql('SELECT (SELECT stock FROM books WHERE id = 1) AS stock, (SELECT COUNT(*) FROM orders) AS orders, (SELECT COUNT(*) FROM course_books) AS links')[0];
r = await get('/api/orders', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({customerId: 1, bookId: 1, qty: 1, requestKey: `smoke-${Date.now()}`})});
check('POST /api/orders → 403 WRITES_DISABLED', r.status === 403 && r.json?.error?.code === 'WRITES_DISABLED', r.text);
r = await get('/api/courses/5/books', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{"bookId":1}'});
check('POST /api/courses/5/books → 403', r.status === 403);
r = await get('/api/admin/outbox/drain', {method: 'POST'}); check('POST /api/admin/outbox/drain → 403', r.status === 403);
const after = sql('SELECT (SELECT stock FROM books WHERE id = 1) AS stock, (SELECT COUNT(*) FROM orders) AS orders, (SELECT COUNT(*) FROM course_books) AS links')[0];
check('remote D1 unchanged (stock, orders, links)', JSON.stringify(before) === JSON.stringify(after), `before ${JSON.stringify(before)} after ${JSON.stringify(after)}`);

if (withAi) {
  r = await get(`/api/books/semantic?q=${encodeURIComponent('beginner books for learning databases')}`);
  check('semantic search (real Vectorize)', r.status === 200 && ids(r.json).length > 0, (r.json?.books ?? []).map(b => `${b.id}:${b.score}`).join(' ') || r.text);
  const rows = sql(`SELECT id, price_cents, stock FROM books WHERE id IN (${ids(r.json).join(',') || 0})`);
  check('semantic prices/stock = remote D1', (r.json?.books ?? []).every(b => rows.some(x => x.id === b.id && x.price_cents === b.priceCents && x.stock === b.stock)));
  r = await get('/api/recommendations', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({question: 'I am new to SQL. What should I read first?'})});
  check('RAG recommendation (real Workers AI)', r.status === 200 && r.json?.match === true, (r.json?.books ?? []).map(b => `${b.id} "${b.reason}"`).join(' | ') || r.text);
  r = await get(`/api/books/semantic?q=${encodeURIComponent('gardening tomatoes')}`); check('off-topic semantic → empty', r.status === 200 && ids(r.json).length === 0);
}
if (burst) {
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await get('/api/books/semantic?q=%20')).status);
  check('burst → 429 RATE_LIMITED after the limit (10/min)', codes.includes(429), codes.join(' '));
}
console.log(`\n${failed === 0 ? 'ALL PASS' : `${failed} FAILED`}`);
process.exitCode = failed ? 1 : 0;
