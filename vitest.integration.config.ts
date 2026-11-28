import {defineConfig} from 'vitest/config';
export default defineConfig({test:{environment:'node',include:['tests/integration/**/*.test.ts','tests/concurrency/**/*.test.ts','tests/regression/**/*.test.ts'],testTimeout:20000}});
