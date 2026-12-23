// What a shot comes back from at real places: asks the running game for the walls round them (space.ts on its own ground),
// and writes jobs for the bench that fire the four guns there with nothing else playing.
//   node tools/audio/places.mjs > .shots/audio/guns.json && node tools/audio/bench.mjs jobs .shots/audio/guns.json
//   then measure.py echo .shots/audio/wav/gun-*.wav
// Needs the dev server (npx vite --config tools/vite.nohmr.mjs on NOHMR_PORT=5309) and GROUND_URL.
import { open } from '../ground/page.mjs';

const PLACES = { street: 'brasscap', rim: 'telegraph_hill', highrim: 'high_rim', mission: 'mission', bridge: 'gulch_bridge', halt: 'brasscap_halt', camp: 'tin_camp_basin', gulch: 'gulch_mouth', river: 'houses_river' };
const p = await open({ screen: 'desktop', query: 'new', session: 'bc-sound' });
const got = JSON.parse(await p.eval(`(async () => {
  const { echoes, feel } = await import('/src/audio/space.ts');
  const { poi } = await import('/src/world/pois.ts');
  const g = __bc.game, town = poi('brasscap'), out = {};
  for (const [name, id] of Object.entries(${JSON.stringify(PLACES)})) {
    const at = poi(id), y = g.terrain.heightAt(at.x, at.z);
    const far = Math.hypot(at.x - town.x, at.z - town.z), k = Math.min(1, Math.max(0, (far - 30) / 30));
    out[name] = { y, space: echoes(feel((x, z) => g.terrain.heightAt(x, z), at.x, y, at.z), { street: 1 - k * k * (3 - 2 * k), under: 0 }) };
  }
  return JSON.stringify(out);
})()`));
await p.close();
for (const [name, { y, space }] of Object.entries(got)) {
  console.error(`${name.padEnd(8)} ${y.toFixed(0).padStart(4)} m  tail ${space.tail.toFixed(2)}  ` + space.taps.map((t) => `${t.time.toFixed(2)} s x${t.gain.toFixed(2)}`).join('  '));
}
const GUNS = ['shot_revolver', 'shot_lever', 'shot_coachgun', 'shot_buffalo'];
const job = (name, space) => ({
  name: `gun-${name}`, secs: 33,
  events: [[0, 'ear', [0, 0, 0], [0, 0, -1]], [0, 'call', 'setSpace', [space]],
    // (the recorded guns are here before the first shot, as they are in a fight)
    [0, 'call', 'readyPacks', [['guns']]], ...GUNS.map((g, i) => [2 + i * 8, 'play', g, { pos: [0.3, -0.3, -0.6] }])],
});
console.log(JSON.stringify([job('dry', { taps: [], tail: 0 }), ...Object.entries(got).map(([n, v]) => job(n, v.space))]));
process.exit(0);
