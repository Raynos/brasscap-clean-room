// The trailer's edit, read from trailer/cuts.json, with everything the tools
// work out from it: which shots and cards to record, the second each cut
// falls on, where the title card starts, and the file names. shoot.mjs and
// trailer/make.mjs use it, so no cut time is ever written down twice.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The clock of an edit: seconds of a beat, fractions included. An edit cut to
 * a recorded track lists its beats' own seconds in `beatAt` (a band drifts,
 * and a fixed tempo would walk off it); any other runs at `bpm`.
 */
export function beatClock(e, cuts) {
  const B = e.beatAt, beat = 60 / (e.bpm || cuts.bpm);
  if (!B) return (b) => b * beat;
  if (B.length !== e.beats + 1) throw new Error(`beatAt holds ${B.length} times, want ${e.beats + 1}: every beat, and the end`);
  return (b) => { const i = Math.min(Math.max(0, Math.floor(b)), B.length - 2); return B[i] + (B[i + 1] - B[i]) * (b - i); };
}

/**
 * The edit `id` of cuts.json in `here` (tools/media/trailer), or the first
 * one (the room's main trailer) when no id is given.
 *   takes       what to record, in order, once each: shot names, then cards
 *   shots, cards  the two halves of takes
 *   cuts        seconds of every cut, the card's included, as cut.mjs lands them
 *   card, cardFrame  where the title card starts, in seconds and in frames
 *   cardFrames  how many frames of the card the edit shows
 *   secs        the length
 *   secAt       seconds of a beat
 *   file        the name of its files: <file>.mp4, -poster.jpg, -web.mp4, -loop.mp4
 *   design      its sound-design file, in `here`
 */
export function loadEdit(here, id) {
  const cuts = JSON.parse(readFileSync(join(here, 'cuts.json'), 'utf8'));
  const ids = Object.keys(cuts.edits || {});
  id ??= ids[0];
  const e = cuts.edits[id];
  if (!e) throw new Error(`no edit ${id} in cuts.json (${ids.join(', ')})`);
  const fps = cuts.fps || 30, secAt = beatClock(e, cuts), frameAt = (b) => Math.round(secAt(b) * fps), total = frameAt(e.beats), perBeat = (fps * 60) / (e.bpm || cuts.bpm);
  // a card's frames folder: card, or card-<variant> (cuts.cardPrefix when a room spells it another way)
  const cardName = (c) => (c === true ? 'card' : (cuts.cardPrefix ?? 'card-') + c);
  const shots = [], cards = [], starts = [], blasts = [];
  // the same rounding as cut.mjs: on the beats with `beatAt` or `grid`, else shot by shot
  let frame = 0, at = 0, cardFrame = -1, cardFrames = 0;
  for (const s of e.shots) {
    const n = s.beats === 'rest' ? total - frame
      : e.beatAt || e.grid ? frameAt(at + s.beats) - frameAt(at) : Math.round(s.beats * perBeat);
    starts.push(frame);
    if (s.blast !== undefined) blasts.push(frame + s.blast - (s.in || 0));
    if (s.card) { cards.push(cardName(s.card)); cardFrame = frame; cardFrames = Math.max(cardFrames, n + (s.in || 0)); } else if (s.shot) shots.push(s.shot);
    frame += n;
    if (s.beats !== 'rest') at += s.beats;
  }
  if (frame !== total) throw new Error(`${id}: its shots fill ${frame} frames, want ${total}`);
  if (!e.shots.at(-1).card) throw new Error(`${id}: the last shot must be the title card`);
  const uniq = (a) => [...new Set(a)], sec = (f) => +(f / fps).toFixed(3);
  return {
    id, edit: e, fps, total, secs: total / fps, secAt,
    shots: uniq(shots), cards: uniq(cards), takes: uniq([...shots, ...cards]),
    cuts: starts.slice(1).map(sec), card: sec(cardFrame), cardFrame, cardFrames,
    // seconds of the explosions inside shots (a shot's `blast`: the frame of its take), which the review must not take for cuts
    blasts: blasts.map(sec),
    file: e.file || `${cuts.name || 'trailer'}-${id}s`, design: join(here, e.design || 'design-30.json'),
  };
}
