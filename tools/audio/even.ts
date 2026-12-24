// Jobs for the bench: every place of the game with its music, its beds and somebody speaking, and a walk through them all.
//   npx tsx tools/audio/even.ts > .shots/audio/even.json && node tools/audio/bench.mjs jobs .shots/audio/even.json
//   then measure.py even
// Each place is drawn four times with the same dice: whole, and with only its music, only its world, only its voice.
import { soundscape, type Where } from '../../src/audio/place';
import type { MusicState } from '../../src/audio/types';

const OUT: Where = { y: 250, overhead: 0, under: false, town: Infinity, river: Infinity, mission: Infinity, dust: 0, rain: 0, train: 0, hush: 0 };
const PLACES: Record<string, { music: MusicState; at: Partial<Where>; push?: number }> = {
  street: { music: 'town', at: { town: 10 } },
  mesa: { music: 'explore', at: {} },
  rim: { music: 'explore', at: { y: 420 } },
  canyon: { music: 'canyon', at: { y: 25, river: 60 } },
  graves: { music: 'graves', at: { y: 300, mission: 15 } },
  mine: { music: 'mine', at: { y: 120, overhead: 60, under: true } },
  count: { music: 'count', at: { y: 60 } },
  ending: { music: 'theme', at: { y: 60 }, push: 0 },
};
// (two people who speak low, and one who speaks high)
const SAY = ['/voice/2_27.mp3', '/voice/12_31.mp3', '/voice/3_03.mp3'];
const SECS = 44;
const ALL = ['music', 'sfx', 'amb', 'voice'];
const only = process.argv.slice(2);

const jobs: unknown[] = [];
for (const [name, p] of Object.entries(PLACES)) {
  if (only.length && !only.includes(name)) continue;
  const events = [
    [0, 'ear', [0, 0, 0], [0, 0, -1]], [0, 'amb', soundscape({ ...OUT, ...p.at })], [0, 'music', p.music, p.push ?? 0],
    ...SAY.map((u, i) => [20 + 8 * i, 'call', 'speak', [u]]),
  ];
  for (const solo of ['', 'music', 'amb', 'voice']) jobs.push({ name: `even-${name}${solo && `-${solo}`}`, secs: SECS, mute: solo ? ALL.filter((b) => b !== solo && !(solo === 'amb' && b === 'sfx')) : [], events });
}
if (!only.length || only.includes('walk')) {
  const way = ['mesa', 'street', 'mesa', 'graves', 'mesa', 'canyon', 'mine', 'canyon', 'rim', 'count', 'ending'];
  jobs.push({
    name: 'even-walk', secs: way.length * 24,
    events: [[0, 'ear', [0, 0, 0], [0, 0, -1]], ...way.flatMap((w, i) => [[i * 24, 'amb', soundscape({ ...OUT, ...PLACES[w]!.at })], [i * 24, 'music', PLACES[w]!.music, PLACES[w]!.push ?? 0]])],
  });
}
console.log(JSON.stringify(jobs));
