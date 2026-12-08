// Local-only isolated runtime: every run builds fresh local D1 databases in a temp folder.
// Three Workers are started (all local, never remote):
//   readonly  — the real Worker, WRITES_ENABLED=false, seed only           (Lab 1 tests, AC-ORDER-08, AC-SEC-01 burst)
//   write     — the real Worker, WRITES_ENABLED=true, seed + Lab 2 fixtures (AC-ORDER-*, AC-FTS-*, concurrency,
//               Lab 3: local Queue producer+consumer, --test-scheduled cron, TEST_HOOKS, AC-EVT/SEM/RAG/EXT)
// Both real Workers use AI_MODE=fake (deterministic adapter in src/services/ai.ts): no remote AI/Vectorize calls.
//   unsafe    — TEST-ONLY fault worker for the negative control (tests/concurrency/unsafe-worker.ts),
//               two separate DBs: without and with CHECK (stock >= 0). Never imported by src/.
import {spawn} from 'node:child_process';
import {mkdtemp, rm, cp, symlink, readFile, writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve, join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const root = process.cwd();
const temp = await mkdtemp(join(root, '.integration-'));
const wranglerBin = resolve('node_modules/wrangler/bin/wrangler.js');
const env = {...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false'};
const workers = [];
const sql = name => readFile(join(root, name), 'utf8');

async function run(args) {
  const p = spawn(process.execPath, [wranglerBin, ...args], {cwd: temp, env, stdio: 'inherit'});
  const code = await new Promise((res, rej) => { p.once('error', rej); p.once('exit', res); });
  if (code !== 0) throw new Error(`wrangler ${args.slice(0, 4).join(' ')} failed`);
}
async function freePort() {
  const server = createServer();
  await new Promise((res, rej) => { server.once('error', rej); server.listen(0, '127.0.0.1', res); });
  const port = server.address().port;
  await new Promise(res => server.close(res));
  return port;
}

// One local config + persist folder per Worker. Returns what the tests need to reach it and its D1.
async function startWorker({name, main, assets, d1, vars, healthPath, extra = {}, devArgs = []}) {
  const config = `wrangler.${name}.json`;
  const persist = join(temp, `state-${name}`);
  await writeFile(join(temp, config), JSON.stringify({
    name: `bookstore-${name}`, main, compatibility_date: base.compatibility_date,
    ...(assets ? {assets: base.assets} : {}),
    d1_databases: d1.map((d, i) => ({binding: d.binding, database_name: `test-${name}-${i}`,
      database_id: `00000000-0000-0000-0000-00000000000${i + 1}`, migrations_dir: 'migrations'})),
    vars,
    ...extra,
  }));
  for (const d of d1) {
    if (d.migrate) await run(['d1', 'migrations', 'apply', d.binding, '--local', '--config', config, '--persist-to', persist]);
    // --command= instead of --file: wrangler 4.50 --file can crash on newer Node (FileHandle GC error),
    // and "=" stops SQL that starts with a "--" comment from being read as a flag.
    for (const file of d.files) await run(['d1', 'execute', d.binding, '--local', `--command=${await sql(file)}`, '--config', config, '--persist-to', persist]);
  }
  const port = await freePort();
  const worker = spawn(process.execPath, [wranglerBin, 'dev', '--local', '--config', config, '--ip', '127.0.0.1',
    '--port', String(port), '--persist-to', persist, ...devArgs], {cwd: temp, env, stdio: 'inherit'});
  workers.push(worker);
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i++) {
    if (worker.exitCode !== null) break;
    try { if ((await fetch(`${url}${healthPath}`, {signal: AbortSignal.timeout(1000)})).ok) {
      return {url, d1: Object.fromEntries(d1.map(d => [d.binding, {binding: d.binding, config, persist, cwd: temp}]))};
    } } catch {}
    await sleep(500);
  }
  throw new Error(`Local Worker ${name} did not start`);
}

const base = JSON.parse(await readFile(join(root, 'wrangler.jsonc'), 'utf8'));
try {
  for (const dir of ['src', 'public', 'migrations', 'tests/concurrency']) await cp(join(root, dir), join(temp, dir), {recursive: true});
  await symlink(join(root, 'node_modules'), join(temp, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');

  const [readonly, write, unsafe] = await Promise.all([
    startWorker({name: 'readonly', main: 'src/index.ts', assets: true, healthPath: '/api/health',
      vars: {WRITES_ENABLED: 'false', AI_MODE: 'fake', SEMANTIC_MIN_SCORE: '0.3'},
      extra: {ratelimits: [{name: 'AI_LIMITER', namespace_id: '9001', simple: {limit: 5, period: 60}}]},
      d1: [{binding: 'DB', migrate: true, files: ['sql/seed.sql']}]}),
    startWorker({name: 'write', main: 'src/index.ts', assets: true, healthPath: '/api/health',
      vars: {WRITES_ENABLED: 'true', AI_MODE: 'fake', SEMANTIC_MIN_SCORE: '0.3', TEST_HOOKS: 'true'},
      extra: {
        queues: {producers: [{binding: 'ORDER_QUEUE', queue: 'it-order-events'}],
          consumers: [{queue: 'it-order-events', max_batch_size: 10, max_batch_timeout: 1, max_retries: 3}]},
        ratelimits: [{name: 'AI_LIMITER', namespace_id: '9002', simple: {limit: 1000, period: 60}}],
      },
      devArgs: ['--test-scheduled'],
      d1: [{binding: 'DB', migrate: true, files: ['sql/seed.sql', 'tests/fixtures/lab2-fixtures.sql', 'tests/fixtures/lab3-fixtures.sql']}]}),
    startWorker({name: 'unsafe', main: 'tests/concurrency/unsafe-worker.ts', assets: false, vars: {}, healthPath: '/health',
      d1: [
        {binding: 'DB_NOCHECK', migrate: false, files: ['tests/fixtures/unsafe-schema-nocheck.sql', 'tests/fixtures/unsafe-fixtures.sql']},
        {binding: 'DB_CHECK', migrate: false, files: ['migrations/0001_initial.sql', 'tests/fixtures/unsafe-fixtures.sql']},
      ]}),
  ]);

  const tests = spawn(process.execPath, [resolve('node_modules/vitest/vitest.mjs'), 'run', '--config', 'vitest.integration.config.ts'], {
    cwd: root, stdio: 'inherit',
    env: {...env, TEST_BASE_URL: readonly.url, TEST_WRITE_URL: write.url, TEST_UNSAFE_URL: unsafe.url,
      TEST_D1: JSON.stringify({readonly: readonly.d1.DB, write: write.d1.DB, nocheck: unsafe.d1.DB_NOCHECK, check: unsafe.d1.DB_CHECK}),
      TEST_WRANGLER: wranglerBin},
  });
  const code = await new Promise((res, rej) => { tests.once('error', rej); tests.once('exit', res); });
  if (code !== 0) process.exitCode = 1;
} finally {
  for (const w of workers) if (w.exitCode === null) w.kill();
  await Promise.race([Promise.all(workers.map(w => w.exitCode === null ? new Promise(res => w.once('exit', res)) : null)), sleep(3000)]);
  await rm(temp, {recursive: true, force: true, maxRetries: 3, retryDelay: 200});
}
