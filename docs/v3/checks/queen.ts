import { loadHeightField, BAKE_DIR } from '../../../src/world/heightfield.node.ts';
import { trackPath, RAIL_Y } from '../../../src/world/layout.ts';
import { HUNT, spans, standSpeed } from '../../../src/game/queen-logic.ts';
const hf = loadHeightField(BAKE_DIR)!;
const path = trackPath();
const L = path.length;
const p: any = [0, 0, 0];
const t: any = [0, 0, 0];
const under = (s: number) => { path.at(s, p); return hf.heightAt(p[0], p[2]); };
const trest = spans(L, 4, (s) => under(s) < RAIL_Y - HUNT.drop).filter((x) => x.s1 - x.s0 > 24);
const tun = spans(L, 4, (s) => under(s) > RAIL_Y + HUNT.wall);
const inS = (a: any[], s: number) => a.some((x) => (s >= x.s0 && s <= x.s1) || (s + L >= x.s0 && s + L <= x.s1));
const side = (s: number, sd: number) => {
  path.at(s, p); path.tangent(s, t);
  const y = Math.atan2(t[0], t[2]);
  return hf.heightAt(p[0] + Math.cos(y) * 19 * sd, p[2] - Math.sin(y) * 19 * sd) > RAIL_Y + HUNT.wall;
};
console.log('lap', L.toFixed(0), 'tunnels', JSON.stringify(tun.map((x) => [x.s0, +x.s1.toFixed(0)])), 'trestles', JSON.stringify(trest.map((x) => [x.s0, +x.s1.toFixed(0)])));
for (const sd of [1, -1]) {
  let bl = 0, time = 0, bt = 0;
  const segs: any[] = [];
  let s0 = 0; let b0: any = null;
  for (let s = 0; s < L; s++) {
    const T = inS(tun, s); const b = T || side(s, sd); const v = T ? 24 : 12.8;
    time += 1 / v; if (b) { bl++; bt += 1 / v; }
    if (b !== b0) { if (b0 !== null) segs.push([b0 ? 'under' : 'OPEN', s0, s]); b0 = b; s0 = s; }
  }
  segs.push([b0 ? 'under' : 'OPEN', s0, Math.round(L)]);
  console.log('side', sd, 'blocked m', bl, (bl / L * 100).toFixed(1) + '%', 'time', time.toFixed(0), 'blocked s', bt.toFixed(0), (bt / time * 100).toFixed(1) + '%');
  console.log(segs.map((x) => `${x[0]}:${x[1]}-${x[2]}(${x[2] - x[1]}m)`).join(' '));
}
let tb = 0;
for (let s = 0; s < L; s++) if (inS(tun, s)) tb++;
console.log('tunnel only m', tb, (tb / L * 100).toFixed(1) + '%');
for (const sd0 of [1, -1]) {
  let s = 0, v = 12.8, T = 0, open = 0, longest = 0, cur = 0, lap = 0;
  while (lap < L) {
    const dt = 1 / 30; const tn = inS(tun, s); const want = tn ? 24 : 12.8; const a = want > v ? 1.6 : 2.6;
    v += Math.max(-a * dt, Math.min(a * dt, want - v));
    const b = tn || side(s, sd0); s = (s + v * dt) % L; lap += v * dt; T += dt;
    if (b) { cur += dt; longest = Math.max(longest, cur); } else { cur = 0; open += dt; }
  }
  console.log('sim side', sd0, 'lap s', T.toFixed(0), 'open s', open.toFixed(0), (100 - open / T * 100).toFixed(1) + '% shut', 'longest shut s', longest.toFixed(1));
}
let worst = 0, sum = 0, n = 0;
for (let st = 0; st < L; st += 40) {
  let s = st, v = 24, T = 0;
  while (T < 400) {
    const dt = 1 / 30; const r = standSpeed(s, trest, L, 24);
    if (r.on && v < 0.6) break;
    const a = r.speed > v ? 1.6 : 2.6;
    v += Math.max(-a * dt, Math.min(a * dt, r.speed - v)); s = (s + v * dt) % L; T += dt;
  }
  worst = Math.max(worst, T); sum += T; n++;
}
console.log('last stand wait: mean', (sum / n).toFixed(0), 'worst', worst.toFixed(0));
