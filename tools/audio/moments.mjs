// The game's main moments, staged for the offline bench: no game, no browser play, the same every time.
//   node tools/audio/moments.mjs [name,name] > .shots/audio/moments.json && node tools/audio/bench.mjs jobs .shots/audio/moments.json
// Each is a place (place.ts), its walls (space.ts), a train or none, and what happens there. `voice` ones say a line
// from public/ or docs/ (VOICE=/path/on/the/server.mp3).
const AMB = {
  rim: { wind: 0.86, canyon: 0, cave: 0, storm: 0, town: 0, river: 0, mission: 0, rain: 0, birds: 0.9, insects: 0.5 },
  mesa: { wind: 0.48, canyon: 0, cave: 0, storm: 0, town: 0, river: 0, mission: 0, rain: 0, birds: 1, insects: 1 },
  street: { wind: 0.3, canyon: 0, cave: 0, storm: 0, town: 1, river: 0, mission: 0, rain: 0, birds: 0.2, insects: 0.4 },
  canyon: { wind: 0.14, canyon: 1, cave: 0, storm: 0, town: 0, river: 0.8, mission: 0, rain: 0, birds: 0.45, insects: 0.8 },
  mine: { wind: 0.03, canyon: 0, cave: 1, storm: 0, town: 0, river: 0, mission: 0, rain: 0, birds: 0, insects: 0 },
  mission: { wind: 0.7, canyon: 0, cave: 0, storm: 0, town: 0, river: 0, mission: 1, rain: 0, birds: 0.6, insects: 0.2 },
  storm: { wind: 0.48, canyon: 0, cave: 0, storm: 1, town: 0, river: 0, mission: 0, rain: 0, birds: 0, insects: 0 },
  rain: { wind: 0.14, canyon: 0.6, cave: 0, storm: 0, town: 0, river: 0, mission: 0, rain: 1, birds: 0, insects: 0 },
};
const quiet = (a) => ({ ...a, birds: 0, insects: 0 });
/** On a train at speed: its own wind instead. */
const moving = (a) => ({ ...quiet(a), wind: a.wind * 0.3, canyon: a.canyon * 0.3, river: 0 });
const DEEP = { taps: [{ time: 0.22, gain: 0.34, a: 1.2 }, { time: 0.29, gain: 0.3, a: 4.4 }, { time: 0.5, gain: 0.24, a: 2.6 }, { time: 0.82, gain: 0.16, a: 5.8 }], tail: 0.9 };
const OPEN = { taps: [{ time: 1.1, gain: 0.08, a: 2 }], tail: 0.15 };
const ear = (y = 0) => [0, 'ear', [0, y, 0], [0, 0, -1]];
const VOICE = process.env.VOICE ?? '/docs/v3/build/choices/story/voice-sam-a.mp3';

/** Ten times a second, where the train is. `at(t)`: { x, v, riding, bore, hid }. The line runs along x, `z` in front. */
function train(secs, at, z = -9) {
  const out = [];
  for (let t = 0; t < secs; t += 0.1) {
    const s = at(t);
    const car = s.riding ? 0 : Math.max(s.x - 60, Math.min(0, s.x));
    out.push([t, 'call', 'setTrain', [{ loco: { x: s.x, y: 2.5, z: s.riding ? 0 : z }, car: { x: car, y: 0.6, z: s.riding ? 0 : z }, speed: s.v, riding: !!s.riding, bore: s.bore ?? 0, hid: s.hid ?? 0, open: 1, rail: s.riding ? 0 : Math.abs(z), trucks: 7 }]]);
  }
  return out;
}
const every = (from, to, gap, f) => {
  const out = [];
  let i = 0;
  for (let t = from; t < to; t += typeof gap === 'function' ? gap(i) : gap) out.push(f(t, i++));
  return out;
};
const play = (t, n, pos, o = {}) => [t, 'play', n, { pos, ...o }];
const walk = (from, to, what) => every(from, to, 0.52, (t, i) => play(t, what, [0, -1.6, 0], { vol: 0.75, pitch: i % 2 ? 0.96 : 1.04 }));

/** Four people shooting, as the recordings of quests 2 and 3 have it: about two shots a second, mine and theirs. */
function fight(from, to) {
  return [
    ...every(from, to, (i) => [0.45, 0.5, 0.42, 1.6][i % 4], (t) => play(t, 'shot_revolver', [0.3, -0.3, -0.6])),
    ...every(from + 0.2, to, (i) => [0.9, 1.3, 0.6][i % 3], (t, i) => play(t, i % 3 ? 'shot_lever' : 'shot_coachgun', [[-22, 0, -30], [18, 2, -34], [30, 6, -12]][i % 3])),
    ...every(from + 0.35, to, (i) => [0.7, 1.1, 1.9][i % 3], (t, i) => play(t, ['impact_rock', 'impact_flesh', 'ricochet', 'impact_wood'][i % 4], [(i % 5) - 2, 0, -8 - (i % 4) * 3])),
    ...every(from + 2, to, 4.3, (t) => play(t, 'reload_revolver', [0, -0.5, -0.4])),
    ...every(from + 3, to, 5.1, (t, i) => play(t, i % 2 ? 'shout' : 'pain', [i % 2 ? 20 : 0, 0, i % 2 ? -25 : 0])),
  ];
}
const base = (place, space, music, y) => [ear(y), [0, 'amb', AMB[place] ?? place], [0, 'call', 'setSpace', [space]], ...(music ? [[0, 'music', ...music]] : [])];

const M = {
  rim: { secs: 60, events: [...base('rim', OPEN, ['explore', 0]), ...walk(6, 40, 'step_rock')] },
  ride: { secs: 60, events: [...base('mesa', OPEN, ['explore', 1]), ...every(4, 56, 0.52, (t) => t).flatMap((t) => [0, 0.09, 0.2, 0.3].map((d, i) => play(t + d, 'hoof', [0, -1.8, -0.4], { vol: 0.85, pitch: 1 + i * 0.02 })))] },
  street: { secs: 60, events: [...base('street', { taps: [{ time: 0.09, gain: 0.2, a: 1.5 }, { time: 0.13, gain: 0.16, a: 4.6 }], tail: 0.1 }, ['town', 0]), [0, 'loop', 1, 'saloon', { pos: [9, 0, -8] }], ...walk(5, 45, 'step_wood')] },
  canyon: { secs: 60, events: [...base('canyon', DEEP, ['canyon', 0]), [0, 'loop', 1, 'river', { pos: [18, -3, -12] }], ...walk(8, 40, 'step_sand')] },
  mine: { secs: 60, events: [...base('mine', { taps: [], tail: 0 }, ['mine', 0]), ...walk(6, 40, 'step_rock')] },
  mission: { secs: 60, events: [...base('mission', OPEN, ['graves', 0]), ...walk(6, 40, 'step_rock'), play(24, 'bell_toll', [20, 14, -20])] },
  theme: { secs: 75, events: [ear(0), [0, 'music', 'theme', 0]] },
  storm: { secs: 40, events: [...base('storm', OPEN, ['explore', 0]), ...walk(6, 30, 'step_sand')] },
  opening: { secs: 60, events: [...base(moving(AMB.rain), DEEP, ['train', 0.5], 4), ...train(60, (t) => ({ x: -40, v: 12.8, riding: true, bore: t > 38 && t < 48 ? 1 : 0, hid: t > 36 && t < 46 ? 1 : 0 }))] },
  fight: { secs: 60, events: [...base(quiet(AMB.canyon), DEEP, ['combat', 0.25]), [12, 'music', 'combat', 1], ...fight(4, 52)] },
  'fight-dry': { secs: 60, events: [...base(quiet(AMB.canyon), DEEP), ...fight(4, 52)] },
  'train-by': { secs: 60, events: [...base(quiet(AMB.canyon), DEEP), ...train(60, (t) => ({ x: -390 + 12.8 * t, v: 12.8, hid: t < 6 ? 1 : 0 }))] },
  'train-ride': { secs: 50, events: [...base(moving(AMB.canyon), DEEP, null, 4), ...train(50, (t) => ({ x: -30, v: Math.min(12.8, 2 + t * 0.9), riding: true, bore: t > 28 && t < 38 ? 1 : 0, hid: t > 27 && t < 37 ? 1 : 0 }))] },
  'train-halt': { secs: 50, events: [...base(quiet(AMB.canyon), DEEP), ...train(50, (t) => { const v = t < 12 ? 12.8 : Math.max(5.2, 12.8 - (t - 12) * 0.9); const x = t < 12 ? -190 + 12.8 * t : -36 + 12.8 * Math.min(t - 12, 8.44) - 0.45 * Math.min(t - 12, 8.44) ** 2 + 5.2 * Math.max(0, t - 20.44); return { x, v }; })] },
  // on the platform, 4 m from the rails, with somebody talking
  'train-near': { secs: 40, events: [...base(quiet(AMB.canyon), DEEP), ...train(40, (t) => ({ x: -110 + 5.5 * t, v: 5.5 }), 4), [18, 'call', 'speak', [VOICE, 1]]] },
  'talk-train': { secs: 24, events: [...base(moving(AMB.canyon), DEEP, ['train', 0.5], 4), ...train(24, () => ({ x: -30, v: 12.8, riding: true })), [6, 'call', 'speak', [VOICE, 1]]] },
  'talk-opening': { secs: 26, events: [...base(moving(AMB.rain), DEEP, ['train', 0.5], 4), ...train(26, (t) => ({ x: -40, v: 12.8, riding: true, bore: t > 13 ? 1 : 0, hid: t > 12 ? 1 : 0 })), [2, 'call', 'speak', [VOICE, 1]], [14.5, 'call', 'speak', [VOICE, 1]]] },
  'talk-street': { secs: 24, events: [...base('street', OPEN, ['town', 0]), [0, 'loop', 1, 'saloon', { pos: [9, 0, -8] }], [6, 'call', 'speak', [VOICE, 1]]] },
  'talk-fight': { secs: 24, events: [...base(quiet(AMB.canyon), DEEP, ['combat', 1]), ...fight(1, 22), [6, 'call', 'speak', [VOICE, 1]]] },
};
const only = process.argv[2]?.split(',');
const mute = process.argv[3]?.split(',');
console.log(JSON.stringify(Object.entries(M).filter(([k]) => !only || only.includes(k)).map(([name, j]) => ({ name: name + (process.env.TAG ?? '') + (mute ? `-no-${mute.join('-')}` : ''), mute, ...j }))));
