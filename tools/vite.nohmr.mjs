// A second dev server for long play tests: no hot reload, so another agent
// saving a file does not restart the page half way through a fight.
//   npx vite --config tools/vite.nohmr.mjs      (http://127.0.0.1:5199/)
// Two lanes testing at once each take their own port (and their own cache):
//   NOHMR_PORT=5201 npx vite --config tools/vite.nohmr.mjs
// It serves the code as it was when it started: stop and start it again
// after an edit, then point the look tools at it with LOOK_BASE.
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.NOHMR_PORT) || 5199;

export default {
  root,
  cacheDir: `${root}node_modules/.vite-nohmr${port === 5199 ? '' : `-${port}`}`,
  server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null },
  optimizeDeps: { exclude: ['three'] }, // (one copy of three: vite.config.ts)
  build: { target: 'es2022' },
};
