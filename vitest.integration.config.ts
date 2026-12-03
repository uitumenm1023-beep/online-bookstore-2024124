import {defineConfig} from 'vitest/config';
// fileParallelism: false — the files share local D1 databases with the running Workers. Running them one at a
// time stops the direct-SQL helper (wrangler d1 execute) from writing while another file's requests are writing,
// which caused intermittent SQLITE_BUSY in CI. Concurrency inside a test (Promise.all) is unchanged.
export default defineConfig({test:{environment:'node',include:['tests/integration/**/*.test.ts','tests/concurrency/**/*.test.ts','tests/regression/**/*.test.ts'],testTimeout:20000,fileParallelism:false}});
