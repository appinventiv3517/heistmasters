import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@heist/shared': path.resolve(__dirname, '../shared/src/index.ts') } },
  test: { environment: 'node', testTimeout: 20000, include: ['test/**/*.test.ts'] },
});
