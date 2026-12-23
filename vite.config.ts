import { defineConfig } from 'vite';
import { rapierAsset } from './tools/rapier-asset.ts';
import { checkFiles } from './tools/check-files.ts';

export default defineConfig({
  plugins: [rapierAsset(), {
    name: 'check-manifest-files',
    apply: 'build',
    configResolved(config) { checkFiles(config.publicDir); },
  }],
  server: { host: true, port: 5173 },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
});
