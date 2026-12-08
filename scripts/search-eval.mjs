#!/usr/bin/env node
// Lab 4 Step 3 — search correctness and latency for SQL LIKE, FTS5 and semantic (Vectorize).
// usage: node scripts/search-eval.mjs [baseUrl=http://127.0.0.1:8787] [trials=5]
// Relevance labels are fixed BELOW, before running, from the book descriptions in sql/seed.sql.
const base = process.argv[2] ?? 'http://127.0.0.1:8787';
const trials = Number(process.argv[3] ?? 5);

const DB_TOPIC = [1, 2, 3, 9, 10, 12]; // books whose subject is databases / SQL
const QUERIES = [
  {q: 'database', kind: 'exact keyword', relevant: DB_TOPIC},
  {q: 'Nora Sample', kind: 'exact author', relevant: [5, 9]},
  {q: '  DATABASE  ', kind: 'case + whitespace', relevant: DB_TOPIC},
  {q: 'databa', kind: 'word prefix', relevant: DB_TOPIC},
  {q: 'beginner books for learning databases', kind: 'natural language', relevant: [1, 9, 10]},
  {q: 'how can my app find books by meaning', kind: 'natural language', relevant: [6, 7]},
  {q: 'keeping data correct when two people buy the last copy', kind: 'natural language', relevant: [3]},
  {q: 'chocolate cake', kind: 'no match', relevant: []},
];
const METHODS = {
  like: q => `/api/books/search?q=${encodeURIComponent(q)}`,
  fts: q => `/api/books/search?q=${encodeURIComponent(q)}&engine=fts`,
  semantic: q => `/api/books/semantic?q=${encodeURIComponent(q)}`,
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

async function timed(url) {
  for (;;) {
    const t = performance.now();
    const r = await fetch(base + url);
    const body = await r.json();
    const ms = performance.now() - t;
    if (r.status === 429) { await sleep(15000); continue; } // AI rate limit: wait, do not count
    return {status: r.status, ids: (body.books ?? []).map(b => b.id), ms};
  }
}

const rows = [];
for (const {q, kind, relevant} of QUERIES) {
  for (const [method, path] of Object.entries(METHODS)) {
    const runs = [];
    for (let i = 0; i < trials; i++) runs.push(await timed(path(q)));
    const ids = runs[0].ids;
    const same = runs.every(r => JSON.stringify(r.ids) === JSON.stringify(ids));
    const top = ids.slice(0, 5);
    const hits = top.filter(id => relevant.includes(id)).length;
    const precision = relevant.length === 0 ? (top.length === 0 ? 'correct (empty)' : `wrong (${top.length} returned)`)
      : top.length === 0 ? '0 returned' : `${hits}/${top.length} = ${(hits / top.length).toFixed(2)}`;
    const recall = relevant.length === 0 ? '—' : `${top.filter(id => relevant.includes(id)).length}/${relevant.length}`;
    rows.push({q, kind, method, relevant, ids, status: runs[0].status, precision, recall,
      first: runs[0].ms, warm: median(runs.slice(1).map(r => r.ms)), stable: same});
  }
}

const fmt = n => n.toFixed(1);
console.log(`# Search evaluation run — ${new Date().toISOString()} — ${base} — ${trials} trials per query/method`);
console.log('| Query | Kind | Relevant IDs | Method | Status | Returned IDs (rank order) | Precision@≤5 | Recall@5 | First ms | Warm median ms | Same IDs every trial |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| \`${r.q}\` | ${r.kind} | ${r.relevant.join(', ') || '∅'} | ${r.method} | ${r.status} | ${r.ids.join(', ') || '∅'} | ${r.precision} | ${r.recall} | ${fmt(r.first)} | ${fmt(r.warm)} | ${r.stable ? 'yes' : 'no'} |`);
const byMethod = m => rows.filter(r => r.method === m);
console.log('\n| Method | Median of warm medians (ms) |\n|---|---|');
for (const m of Object.keys(METHODS)) console.log(`| ${m} | ${fmt(median(byMethod(m).map(r => r.warm)))} |`);
