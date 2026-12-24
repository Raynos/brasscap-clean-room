// What the recordings say and how loud they are (src/story/voiced.json, 43 KB zipped) in two parts, so that nobody waits for
// the ending's lines before the train can be ridden: the first chapter's with the game's own code, and the rest
// (src/story/voiced-rest.ts) with the country. In a build only: on a desk and in the tests the file is whole.
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Lines are numbered by chapter: 1_04-2 is the first's. */
export const inFirst = (id: string): boolean => id.startsWith('1_');

export function part<T>(all: Record<string, T>, rest: boolean): Record<string, T> {
  return Object.fromEntries(Object.entries(all).filter(([id]) => inFirst(id) !== rest));
}

export function voicedParts(): Plugin {
  return {
    name: 'voiced-parts', apply: 'build', enforce: 'pre',
    load(id) {
      const [file, query] = id.split('?');
      if (!file!.endsWith('/src/story/voiced.json')) return null;
      const own = JSON.stringify(part(JSON.parse(readFileSync(file!, 'utf8')) as Record<string, unknown>, query === 'rest'));
      // (with a query it is no JSON to the bundler)
      return query === 'rest' ? { code: `export default ${own}`, moduleType: 'js' } : own;
    },
  };
}
