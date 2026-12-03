// Direct D1 checks for integration tests: runs `wrangler d1 execute --local --json` against the
// isolated test database of one Worker (set up by scripts/test-integration.mjs).
import {spawnSync, type SpawnSyncReturns} from 'node:child_process';

type Target = 'readonly' | 'write' | 'nocheck' | 'check';
type DbInfo = {binding: string; config: string; persist: string; cwd: string};

const info = JSON.parse(process.env.TEST_D1 ?? '{}') as Record<Target, DbInfo>;

/** Runs SQL and returns the rows of the LAST statement. */
export function d1<T = Record<string, unknown>>(target: Target, sql: string): T[] {
  const db = info[target];
  if (!db) throw new Error('Run npm run test:integration (TEST_D1 missing).');
  let r!: SpawnSyncReturns<string>;
  for (let attempt = 1; attempt <= 5; attempt++) {
    r = spawnSync(process.execPath, [process.env.TEST_WRANGLER!, 'd1', 'execute', db.binding, '--local', '--json',
      '--config', db.config, '--persist-to', db.persist, `--command=${sql}`],
    {cwd: db.cwd, encoding: 'utf8', env: {...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false'}, maxBuffer: 16 * 1024 * 1024});
    // The test database file is shared with the running Worker; retry if SQLite reports it is briefly locked.
    if (r.status === 0 || !/SQLITE_BUSY|database is locked/.test(`${r.stderr}${r.stdout}`)) break;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300 * attempt);
  }
  if (r.status !== 0) throw new Error(`d1 query failed: ${(r.stderr || r.stdout).slice(0, 500)}`);
  const out = JSON.parse(r.stdout.slice(r.stdout.indexOf('['))) as {results: T[]}[];
  return out[out.length - 1].results;
}

export const one = <T = Record<string, unknown>>(target: Target, sql: string) => d1<T>(target, sql)[0];
