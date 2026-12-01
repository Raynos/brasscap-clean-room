// A second dev server for long play tests: no hot reload, so another agent
// saving a file does not restart the page half way through a fight.
//   npx vite --config tools/vite.nohmr.mjs      (http://127.0.0.1:5199/)
// It serves the code as it was when it started: stop and start it again
// after an edit, then point the look tools at it with LOOK_BASE.
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export default {
  root,
  cacheDir: `${root}node_modules/.vite-nohmr`,
  server: { host: '127.0.0.1', port: 5199, strictPort: true, hmr: false, watch: null },
  build: { target: 'es2022' },
};
