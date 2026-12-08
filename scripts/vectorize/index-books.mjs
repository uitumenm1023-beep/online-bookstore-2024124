#!/usr/bin/env node
// Re-index book embeddings into the Vectorize index that belongs to one target.
//   node scripts/vectorize/index-books.mjs dev    → local D1   → bookstore-2024124-books-dev
//   node scripts/vectorize/index-books.mjs demo   → remote D1  → bookstore-2024124-books-demo
//   node scripts/vectorize/index-books.mjs dev --probe "beginner books for learning databases"
// Optional: --delete 13,14  removes vectors of books that were deleted from D1.
// Uses Workers AI (small, billed to the student's account). Run only with the student's approval.
import {spawn, spawnSync} from 'node:child_process';
import {writeFileSync, rmSync} from 'node:fs';
import {createServer} from 'node:net';
import {setTimeout as sleep} from 'node:timers/promises';

const target = process.argv[2];
const INDEX = {dev: 'bookstore-2024124-books-dev', demo: 'bookstore-2024124-books-demo'}[target];
if (!INDEX) { console.error('usage: index-books.mjs dev|demo [--probe "query"]... [--delete 1,2]'); process.exit(2); }
const args = process.argv.slice(3);
const probes = args.flatMap((a, i) => a === '--probe' ? [args[i + 1]] : []);
const delArg = args.indexOf('--delete');
const deleteIds = delArg >= 0 ? args[delArg + 1].split(',').map(Number).filter(n => Number.isSafeInteger(n) && n > 0) : [];
const wrangler = ['node_modules/wrangler/bin/wrangler.js'];
const env = {...process.env, WRANGLER_SEND_METRICS: 'false'};

// 1. Read the books from the target's own D1.
const where = target === 'demo' ? '--remote' : '--local';
const q = spawnSync(process.execPath, [...wrangler, 'd1', 'execute', 'DB', where, '--json',
  '--command=SELECT id, title, author, description FROM books ORDER BY id'], {encoding: 'utf8', env, maxBuffer: 1 << 24});
if (q.status !== 0) { console.error(q.stderr || q.stdout); process.exit(1); }
const books = JSON.parse(q.stdout.slice(q.stdout.indexOf('[')))[0].results;
console.log(`read ${books.length} books from ${target} D1 (${where})`);

// 2. Start the indexing Worker with remote AI + the target's Vectorize index.
const config = '.wrangler-indexer.json';
writeFileSync(config, JSON.stringify({name: 'bookstore-indexer', main: 'scripts/vectorize/indexer.ts', compatibility_date: '2025-11-15',
  ai: {binding: 'AI', remote: true}, vectorize: [{binding: 'VECTORIZE', index_name: INDEX, remote: true}]}));
const port = await new Promise(res => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const dev = spawn(process.execPath, [...wrangler, 'dev', '--config', config, '--ip', '127.0.0.1', '--port', String(port)], {env, stdio: ['ignore', 'inherit', 'inherit']});
const base = `http://127.0.0.1:${port}`;
try {
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${base}/nope`)).status === 404) break; } catch {}
    if (i > 120 || dev.exitCode !== null) throw new Error('indexer did not start');
    await sleep(500);
  }
  if (probes.length === 0) {
    const r = await fetch(`${base}/upsert`, {method: 'POST', body: JSON.stringify({books, deleteIds})});
    console.log('upsert', r.status, await r.text());
    if (!r.ok) process.exitCode = 1;
    // 3. Vectorize is eventually consistent: wait until every vector is visible.
    const ids = books.map(b => b.id).join(',');
    for (let i = 0; i < 60; i++) {
      const v = await (await fetch(`${base}/visible?ids=${ids}`)).json();
      console.log(`visible ${v.visible}/${v.requested}`);
      if (v.visible === v.requested) break;
      await sleep(5000);
    }
  }
  for (const p of probes) console.log(JSON.stringify(await (await fetch(`${base}/probe?q=${encodeURIComponent(p)}`)).json()));
} finally {
  dev.kill();
  rmSync(config, {force: true});
}
