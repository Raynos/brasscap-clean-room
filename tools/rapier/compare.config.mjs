// Only used by the side-by-side check. Normal development uses the npm package.
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: process.env.PHYSICS_BUILD === 'trimmed'
      ? { '@dimforge/rapier3d-compat': resolve('vendor/rapier/rapier.mjs') } : {},
  },
  test: { setupFiles: [resolve('tools/rapier/trace.mjs')], hookTimeout: 300000, testTimeout: 300000 },
});
