// What keeps `npm test` from being green about something it never looked at.
//  - On GitHub (CI) the world is baked before the tests, so a missing one ends the run here, instead of 50 files stepping aside.
//  - On GitHub no test may be skipped, but for the ones below, which print a table for whoever asks for it.
//  - Everywhere, a test that ends without one `expect` has failed (vite.config.ts: requireAssertions).
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Reporter, TestModule } from 'vitest/node';

const NEEDS = ['world/manifest.json', 'world/height.bin', 'world/terrain.pos.bin', 'world/terrain.idx.bin', 'map/routes.bin'];
/** Tests that check nothing: they print, when asked to by a variable. */
export const PRINTERS = ['prints the tables (BALANCE=1, or BALANCE=kinds for every kind)', 'prints the table (PACING=1)', 'times an active speaker (MOTION=1)'];

/** What the tests stand on and is not there. */
export const missing = (pub: string): string[] => NEEDS.filter((f) => !existsSync(pub + f) || !statSync(pub + f).size);

/** vitest's globalSetup: once, before all of them. */
export default function setup(): void {
  const gone = process.env.CI ? missing(fileURLToPath(new URL('../public/', import.meta.url))) : [];
  if (gone.length) throw new Error(`the tests would pass without looking: not in public/: ${gone.join(', ')} (npm run bake)`);
}

/** Names what stepped aside, and on GitHub fails for it. */
export class Honest implements Reporter {
  onTestRunEnd(modules: readonly TestModule[]): void {
    const aside: string[] = [];
    for (const m of modules) for (const t of m.children.allTests('skipped')) if (!PRINTERS.includes(t.name)) aside.push(`${m.relativeModuleId}: ${t.fullName}`);
    if (!aside.length) return;
    console.log(`\n${aside.length} tests looked at nothing:\n  ${aside.join('\n  ')}`);
    if (process.env.CI) process.exitCode = 1;
  }
}
