// The game is not always served from the top of a site: the showcase has it
// under /brasscap/. A file asked for as '/bugle/news-train.png' was there on
// everybody's own machine and a broken picture on the site, in the Bugle, on the
// wanted posters and on the job board. Vite puts the base before what stands in
// CSS and HTML; code has to say import.meta.env.BASE_URL itself.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { BUGLE, cutUrl } from '../game/extras/editions';

afterEach(() => { vi.unstubAllEnvs(); });

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? files(join(dir, e.name)) : /\.ts$/.test(e.name) && !/\.test\.ts$/.test(e.name) ? [join(dir, e.name)] : []);

/** A string that begins at the root of the site with something out of public/. */
const top = readdirSync('public').map((n) => n.replace(/[.]/g, '\\.')).join('|');
const rooted = new RegExp(`(['"\`])/(?:${top})(?:/|\\1)`);

it('knows a path from the root when it sees one', () => {
  expect(rooted.test("image.src = '/wanted.png';")).toBe(true);
  expect(rooted.test("'/bugle/news-' + cut")).toBe(true);
  expect(rooted.test("import.meta.env.BASE_URL + 'wanted.png'")).toBe(false);
});

it('no file of the game is asked for from the root of the site', () => {
  // (the harness pages are only ever served by the dev server)
  const bad = files('src').filter((f) => !/harness/.test(f)).flatMap((f) =>
    readFileSync(f, 'utf8').split('\n').flatMap((line, i) => (rooted.test(line) ? [`${f}:${i + 1} ${line.trim()}`] : [])));
  expect(bad).toEqual([]);
});

it("the Bugle's pictures are under the game's own address", () => {
  vi.stubEnv('BASE_URL', '/brasscap/');
  for (const e of BUGLE) expect(cutUrl(e)).toMatch(/^\/brasscap\/bugle\/news-[a-z-]+\.png$/);
});
