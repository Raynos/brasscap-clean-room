// The twenty two-ink prints of docs/v3/art/game/print-*.png, half size on one sheet: public/cuts.webp.
//   node tools/packs/cuts.mjs
// Where each goes is src/world/props/cuts.json, which the game reads too (props/jobs.ts sets the words on them).
// Every point is put to the nearest of that print's own inks: paper, black, its spot, and one
// tone between paper and each: that and a pass over the speckle of the originals is what brings it under the limit.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = `${ROOT}public/cuts.webp`;
const MOST = 120 * 1024;
const { w, h, cuts } = JSON.parse(readFileSync(`${ROOT}src/world/props/cuts.json`, 'utf8'));
const magick = (...a) => execFileSync('magick', a, { stdio: ['ignore', 'pipe', 'inherit'] });

const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const half = (a, b) => a.map((v, i) => Math.round((v + b[i]) / 2));
const dir = mkdtempSync(`${tmpdir()}/cuts-`);
try {
  const on = [];
  for (const [name, c] of Object.entries(cuts)) {
    const [paper, black, spot] = [[255, 255, 255], [0, 0, 0], rgb(c.spot)];
    const inks = [paper, black, spot, half(paper, black), half(paper, spot)];
    magick('-size', '1x1', ...inks.map((q) => `xc:rgb(${q})`), '+append', `${dir}/inks.png`);
    magick(`${ROOT}docs/v3/art/game/print-${name}.png`, '-statistic', 'Median', '3x3', '-filter', 'Lanczos', '-resize', `${c.size[0]}x${c.size[1]}!`, '+dither', '-remap', `${dir}/inks.png`, `${dir}/${name}.png`);
    on.push(`${dir}/${name}.png`, '-geometry', `+${c.at[0]}+${c.at[1]}`, '-composite');
  }
  magick('-size', `${w}x${h}`, 'xc:white', ...on, '-strip', '-define', 'webp:lossless=true', '-define', 'webp:method=6', OUT);
} finally {
  rmSync(dir, { recursive: true });
}
const size = statSync(OUT).size;
console.log(`cuts.webp ${w} x ${h}, ${(size / 1024).toFixed(0)} KB`);
if (size > MOST) {
  console.error(`over ${MOST / 1024} KB`);
  process.exitCode = 1;
}
