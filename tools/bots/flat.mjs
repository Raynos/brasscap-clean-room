// Is what the page holds flat? Reads the counts of a long run (run.mjs --count: one line a minute).
//   node tools/bots/flat.mjs .shots/run/<tag>/counts.jsonl [--minutes=120]
// --minutes: how long it must have been played. A shorter run says nothing about that long, and fails.
// The first ten minutes are left out: everything is met for the first time there. What is left is cut into four; a
// count climbs if every quarter's lowest is higher than the one's before it (what is only visited comes and goes), and the last
// quarter's is more than a tenth above the first's. Ends 1 if anything climbs, was not counted, the page was not one and the
// same, or the game stood still between two counts: a game that does nothing holds nothing more.
import { readFileSync } from 'node:fs';

const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
export const LEAST = { heap: 12, dom: 150, hears: 40, sound: 12, bodies: 8, colliders: 20, things: 150, shapes: 60, looks: 30, geometries: 60, textures: 12, buffers: 200, bytes: 30, mobs: 12, systems: 1 };
const from = rows[0].minute + 10, kept = rows.filter((r) => r.minute >= from), span = kept.length / 4;
let bad = 0;
const long = rows.at(-1).minute - rows[0].minute, asked = Number(process.argv.find((a) => a.startsWith('--minutes='))?.slice(10) ?? 0);
if (long < asked) { bad++; console.log(`played ${long.toFixed(0)} minutes, asked for ${asked}: too short to say`); }
console.log(`${rows.length} counts over ${(rows.at(-1).minute - rows[0].minute).toFixed(0)} minutes; ${kept.length} used`);
if (kept.length < 16) { console.log('too few to say'); process.exit(1); }
console.log('| Count      |  1st |  2nd |  3rd |  4th | Most |      |');
console.log('|------------|------|------|------|------|------|------|');
for (const [k, least] of Object.entries(LEAST)) {
  if (kept.some((r) => typeof r[k] !== 'number')) {
    // (the bytes on the chip are not told by every browser: count.mjs)
    if (k !== 'bytes') bad++;
    console.log(`| ${k.padEnd(10)} | not counted${k === 'bytes' ? ' here' : ': nothing is known of it'}`);
    continue;
  }
  const q = [0, 1, 2, 3].map((i) => Math.min(...kept.slice(Math.floor(i * span), Math.floor((i + 1) * span)).map((r) => r[k])));
  const climbs = q[1] > q[0] && q[2] > q[1] && q[3] > q[2] && q[3] - q[0] > Math.max(least, q[0] * 0.1);
  if (climbs) bad++;
  const c = (x) => String(Math.round(x)).padStart(4);
  console.log(`| ${k.padEnd(10)} | ${q.map(c).join(' | ')} | ${c(Math.max(...kept.map((r) => r[k])))} | ${climbs ? 'UP' : 'flat'} |`);
}
const stood = kept.filter((r, i) => i && !(r.frames > kept[i - 1].frames)).length;
if (stood) { bad++; console.log(`the game stood still between ${stood} of the counts`); }
const pages = new Set(rows.map((r) => r.born)).size, last = rows.at(-1);
if (pages > 1) { bad++; console.log(`the page began again ${pages - 1} times`); }
console.log(`throws caught: ${last.caught}, set aside: ${last.aside.join(' ') || 'nothing'}, uploads that failed: ${last.unsent}`);
process.exit(bad ? 1 : 0);
