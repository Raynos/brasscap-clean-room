// @ts-nocheck
// The Mother Lode's rock (terrain material 4, the one chamber that bears silver).
// A cave in the painting is ledges of blue-black stone with bright veins through
// them, and each vein lights the rock beside it. Drawn as one dark tone with
// hard white lines it was a void with lines.
import { abs, dot, float, floor, fract, max, min, mix, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { N, dial, fall, srgb } from './air';

const k = (name: string, d: number) => dial('lode_' + name, d);
const hash = (p: any) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));

/**
 * A wall laid in beds: rows `tall` metres high, bent by the rock, each cut into lengths of its own
 * about `long` metres. x: the block's own tone; y: a second number of its own; z: how far up the
 * block this point is (0 at its foot, 1 at its top); w: how near its end joint (0 on the joint).
 */
const beds = (wall: any, long: number, tall: number, bend: number) => {
  const warp = N(wall.div(vec2(97, 61)).add(long * 0.013)).rg.sub(0.5);
  const v = wall.y.add(warp.x.mul(bend)).add(wall.x.mul(0.06)).div(tall);
  const row = floor(v);
  const len = hash(vec2(row, 7.7)).mul(0.9).add(0.55).mul(long);
  const u = wall.x.add(warp.y.mul(bend * 0.6)).div(len).add(hash(vec2(row, 3.1)).mul(9.7));
  const cell = vec2(floor(u), row);
  const fu = fract(u);
  return { tone: hash(cell), own: hash(cell.add(vec2(13.7, 5.3))), up: fract(v), end: min(fu, float(1).sub(fu)).mul(len), along: fu };
};

/**
 * The rock of the lode at the point being shaded. `alb` its colour, `silver`
 * how much of it is bare metal (0 to 1), `gloss`, and `glow` the light of the
 * veins on it (their own, and what they throw on the stone beside them).
 */
export const lodeRock = (s: { wp: any; n: any; along: any; flatness: any; nFine: any; nGrain: any; D: (p: any) => any }) => {
  const { wp, n, along, nFine, nGrain, D } = s;
  const wall = vec2(along, wp.y);
  const level = step(0.6, n.y);
  // ---- a wall: great ledges, and thinner leaves within them. A ledge is lighter along its lip,
  // dark under the overhang of the one above, and broken across by a slanting face of another tone,
  // so the wall reads as stacked rock that catches the light and not as paving.
  const big = beds(wall, 7.5, 2.7, 9);
  const leaf = beds(wall.add(vec2(31.7, 11.3)), 2.6, 0.85, 5);
  const slant = step(big.along.add(big.own.sub(0.5).mul(0.7)), big.up.mul(0.7).add(0.15));
  const wallTone = big.tone.mul(0.5).add(slant.mul(0.22)).add(leaf.tone.mul(0.28));
  const lip = smoothstep(0.8, 0.97, big.up).mul(0.5).add(smoothstep(0.75, 0.95, leaf.up).mul(0.2));
  const under = fall(0.0, 0.16, big.up).mul(0.55).add(fall(0.0, 0.2, leaf.up).mul(0.22));
  const ends = fall(0.0, 0.07, big.end).mul(0.45).add(fall(0.0, 0.05, leaf.end).mul(0.2));
  // ---- a floor: plates a couple of strides across, near one tone, with a dark hair between
  const plateB = D(wp.xz.div(118).add(0.29));
  const plate = D(wp.xz.div(41).add(0.61));
  const floorTone = plateB.g.mul(0.5).add(plate.g.mul(0.5)).mul(0.45).add(0.35);
  const floorJoint = max(plateB.r.mul(0.6), plate.r);
  const tone = mix(wallTone, floorTone, level);
  const dark = mix(under.add(ends), floorJoint.mul(0.6), level);
  const stone = mix(srgb(30, 27, 50), srgb(96, 90, 136), tone.mul(k('tone', 1)))
    .mul(mix(lip, float(0), level).add(1))
    .mul(float(1).sub(min(dark, 0.8)))
    .mul(nGrain.mul(0.34).add(0.8))
    .mul(nFine.mul(0.2).add(0.9))
    .mul(k('alb', 1));
  // ---- the veins: long wandering lines where the rock bears silver, that come and go along their length
  const vuv = mix(wall.div(150).add(wp.zx.div(330)), wp.xz.div(130).add(0.3), level);
  const f = N(vuv).r.add(N(vuv.mul(7.3)).g.sub(0.5).mul(0.035));
  const dist = abs(fract(f.mul(k('lines', 7))).sub(0.5));
  const bears = smoothstep(0.38, 0.6, N(wp.xz.div(53).add(wp.y.div(31)).add(0.4)).r);
  const run = smoothstep(0.3, 0.52, N(vuv.mul(4.3).add(0.71)).g).mul(bears);
  // (no two stretches one width: a thread here, a finger's breadth there)
  const wide = N(vuv.mul(11)).b.mul(0.05).add(0.014).mul(k('width', 1));
  const core = fall(wide.mul(0.4), wide, dist).mul(run);
  const halo = fall(0.0, k('halo', 0.13), dist);
  // a floor's plates part along some of their joints, and light stands in the crack
  const lit = smoothstep(0.42, 0.6, N(wp.xz.div(38).add(0.9)).g).mul(level);
  const crack = smoothstep(0.5, 0.9, plate.r).mul(lit);
  const crackHalo = D(wp.xz.div(41).add(0.61)).bias(k('bias', 2.6)).r.mul(lit);
  const silver = max(core, crack).mul(nFine.mul(0.5).add(0.75));
  const veinCol = vec3(0.34, 0.62, 1.5);
  const onStone = tone.mul(0.9).add(0.35).mul(nGrain.mul(0.5).add(0.6)).mul(float(1).sub(min(dark, 0.8).mul(0.6)));
  const thrown = halo.mul(halo).mul(run).mul(k('throw', 0.5)).add(crackHalo.mul(crackHalo).mul(k('cthrow', 0.6)));
  const glow = veinCol.mul(silver.mul(k('core', 1.6)).add(thrown.mul(onStone)));
  return {
    alb: mix(stone, srgb(184, 194, 220), silver),
    silver,
    gloss: silver.mul(0.75).add(min(tone, 0.5).mul(0.3)).add(0.08),
    glow,
  };
};
