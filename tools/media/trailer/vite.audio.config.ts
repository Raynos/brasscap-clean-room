import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vite';

// The soundtrack page (tools/media/trailer/audio.html) on a dev server of its
// own: no HMR and its own cache (in the temp folder, so a render leaves the
// repo clean), so it never disturbs other dev servers. The
// root is the repo, so audio.ts can import the game's audio modules.
export default defineConfig({
  base: './',
  root: new URL('../../..', import.meta.url).pathname,
  cacheDir: join(tmpdir(), 'brasscap-media-vite-audio'),
  server: { host: '127.0.0.1', hmr: false },
});
