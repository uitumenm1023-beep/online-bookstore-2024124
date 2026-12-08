// Runs sql/seed.sql through `wrangler d1 execute --command=` (wrangler 4.50 --file crashes on Node >= 24).
// usage: node scripts/seed.mjs --local | --remote   [extra wrangler args]
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const where = process.argv[2];
if (where !== '--local' && where !== '--remote') { console.error('usage: node scripts/seed.mjs --local|--remote'); process.exit(2); }
const sql = readFileSync('sql/seed.sql', 'utf8');
const r = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'DB', where, ...process.argv.slice(3), `--command=${sql}`], {stdio: 'inherit'});
process.exit(r.status ?? 1);
