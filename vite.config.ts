import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { rapierAsset } from './tools/rapier-asset.ts';
import { rideGround } from './tools/ride-ground.ts';
import { rideGangAsset } from './tools/ride-gang.ts';
import { rideLocksAsset } from './tools/ride-locks.ts';
import { ridePacks } from './tools/ride-packs.ts';
import { checkFiles } from './tools/check-files.ts';
import { shareCard } from './tools/share-tags.ts';
import { voicedParts } from './tools/voiced-parts.ts';

export default defineConfig({
  plugins: [voicedParts(), rapierAsset(), ridePacks(), rideGround(), rideLocksAsset(), rideGangAsset(), shareCard(), {
    // Everything is drawn by three/webgpu. Plain `three` is its core and the old WebGL renderer besides, which nobody
    // here asks for: but `import * as THREE` is handed whole to the checks (`__bc.THREE`), and so all of it was shipped,
    // 90 KB for nothing. In a build the name means the core alone.
    name: 'three-is-its-core',
    apply: 'build',
    config: () => ({ resolve: { alias: [{ find: /^three$/, replacement: fileURLToPath(new URL('./node_modules/three/build/three.core.js', import.meta.url)) }] } }),
  }, {
    name: 'check-manifest-files',
    apply: 'build',
    configResolved(config) { checkFiles(config.publicDir); },
  }, {
    name: 'check-placement-split',
    apply: 'build',
    generateBundle(_, bundle) {
      // Import dimensions from place-data. Importing them via the builders
      // can move the synchronous fallback into the ordinary game download.
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk' || !chunk.moduleIds.some(id => id.endsWith('/src/game/game.ts'))) continue;
        const builders = chunk.moduleIds.filter(id => id.includes('/src/world/places/') && !id.endsWith('/spots.ts'));
        if (builders.length) this.error('Placement builders in game code: ' + builders.join(', '));
      }
    },
  }],
  // (a build in a worktree under tmp/ reloaded the page of whoever was playing)
  server: { host: true, port: 5173, watch: { ignored: ['**/tmp/**', '**/.shots/**'] } },
  // Served as it is, so that three, three/webgpu, three/tsl and the addons share one core. Packed ahead by the
  // dev server there were two, no shader could be built, and the game was black behind its screens.
  optimizeDeps: { exclude: ['three'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  // how long a test may hang, not how fast it must be: whole-world tests take
  // minutes when many builds share one machine
  test: { testTimeout: 300_000, hookTimeout: 900_000 },
});
