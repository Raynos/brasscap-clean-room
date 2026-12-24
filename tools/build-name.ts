// Says in the built folder which commit it was made from, and when: dist/build.txt, one line. The checks print it with their
// numbers (docs/v3/checks/lib/chrome.mjs), so that nobody measures one build and quotes it for another.
import { execFileSync } from 'node:child_process';
import type { Plugin } from 'vite';

const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

export function buildName(now = new Date()): string {
  try {
    return `${git('rev-parse', '--short=8', 'HEAD')}${git('status', '--porcelain', '--untracked-files=no') ? ' with changes' : ''}, built ${now.toISOString().slice(0, 16)}Z`;
  } catch {
    return `no commit known, built ${now.toISOString().slice(0, 16)}Z`;
  }
}

export const sayBuild = (): Plugin => ({
  name: 'say-build',
  apply: 'build',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'build.txt', source: buildName() + '\n' }); },
});
