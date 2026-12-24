// @ts-nocheck
// The Mother Lode's rock (terrain material 4, the one chamber that bears silver).
// A cave in the painting is ledges of blue-black stone with bright veins through
// them, and each vein lights the rock beside it. Drawn as one dark tone with
// hard white lines it was a void with lines.
import { Fn, If, abs, atan, clamp, dot, float, floor, fract, length, max, min, mix, normalWorldGeometry, positionWorld, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { N, fall, srgb } from './air';
import { wide } from './wide';

/** How brightly the veins burn: 1, but for the while Crowe has the hall dark (game/crowe-room.ts). */
export const lodeLight = wide(1);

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
export const lodeRock = (s: { wp: any; n: any; D: (p: any) => any }) => {
  const { wp, n, D } = s;
  // How far round the chamber a point of its wall is, in metres: the chamber is round, so its wall
  // is read by the angle about its middle (the seam is over the front door). (Read by x where the
  // wall faced north or south and by z where it faced east or west, a facet on the diagonal took
  // its beds from the other pattern, and one stood on the north-east wall as a black diamond.)
  const rel = wp.xz.sub(vec2(394, 422));
  const along = atan(rel.x, rel.y).mul(21);
  const wall = vec2(along, wp.y);
  const level = step(0.6, n.y);
  const grainUv = mix(wall, wp.xz, level);
  const nFine = N(grainUv.div(5).add(0.31)).b;
  const nGrain = N(grainUv.div(3.3).add(0.17)).b;
  // ---- a wall: great masses, the blocks they break into, and thin leaves within those. A block is
  // lighter along its lip, dark under the overhang of the one above and at its end joints, and
  // broken across by a slanting face of another tone, so the wall reads as stacked rock that
  // catches the light. (As even wavy beds of one height it was wood grain.)
  const mass = beds(wall.add(vec2(7.1, 3.3)), 13, 7.5, 10);
  const big = beds(wall, 4.6, 2.5, 5);
  const leaf = beds(wall.add(vec2(31.7, 11.3)), 2.2, 0.8, 4);
  const slant = step(big.along.add(big.own.sub(0.5).mul(0.7)), big.up.mul(0.7).add(0.15));
  const slantM = step(mass.along.add(mass.own.sub(0.5).mul(0.5)), mass.up.mul(0.6).add(0.2));
  const wallTone = mass.tone.mul(0.22).add(slantM.mul(0.13)).add(big.tone.mul(0.35)).add(slant.mul(0.2)).add(leaf.tone.mul(0.1));
  const lip = smoothstep(0.8, 0.97, big.up).mul(0.7).add(smoothstep(0.88, 0.98, mass.up).mul(0.5)).add(smoothstep(0.75, 0.95, leaf.up).mul(0.12));
  const under = fall(0.0, 0.22, big.up).mul(0.6).add(fall(0.0, 0.1, mass.up).mul(0.5)).add(fall(0.0, 0.2, leaf.up).mul(0.12));
  const ends = fall(0.0, 0.09, big.end).mul(0.6).add(fall(0.0, 0.14, mass.end).mul(0.6)).add(fall(0.0, 0.05, leaf.end).mul(0.12));
  // ---- a floor: great broken plates, lesser ones within them, and fine fractures within those,
  // their edges bent by the rock so no two plates are one shape (cut true from one mould they were paving)
  const fw = wp.xz.add(N(wp.xz.div(61).add(0.17)).rg.sub(0.5).mul(vec2(5, 2.4)));
  const plateB = D(fw.div(121).add(0.29));
  const plate = D(fw.div(47).add(0.61));
  const chip = D(fw.div(17).add(0.33));
  const floorTone = plateB.g.mul(0.45).add(plate.g.mul(0.35)).add(chip.g.mul(0.2)).mul(0.5).add(0.32);
  const floorJoint = max(max(plateB.r, plate.r.mul(0.85)), chip.r.mul(0.7));
  const fleck = D(wp.xz.div(6.3).add(0.47)).b.sub(0.5);
  const grit = clamp(fleck.mul(1.5), -0.35, 0.6).add(D(wp.xz.div(2.9).add(0.11)).b.sub(0.5).mul(0.5)).add(1);
  const tone = mix(wallTone, floorTone, level);
  const dark = mix(under.add(ends), floorJoint.mul(0.6), level);
  // (and the wall is not one evenness of beds: whole reaches of it stand lighter or lie in the dark)
  const reach = smoothstep(0.3, 0.7, N(wall.div(vec2(64, 41)).add(0.37)).g);
  const stone = mix(srgb(15, 13, 30), mix(srgb(158, 148, 206), srgb(126, 119, 168), level), tone.mul(mix(tone.mul(0.95).add(0.2), tone.mul(0.6).add(0.4), level)))
    .mul(mix(lip, float(0), level).add(1))
    .mul(float(1).sub(min(dark, 0.85)))
    .mul(mix(reach.mul(0.8).add(0.36), float(1.3), level))
    .mul(nGrain.mul(0.34).add(0.8))
    .mul(nFine.mul(0.2).add(0.9))
    // chips and grit lie on a floor: a pale fleck here, a dark one there
    .mul(mix(float(1), grit, level))
    ;
  // ---- the veins: long wandering lines where the rock bears silver, that come and go along their length
  // (on a floor or a roof they wander in plan; read by the wall's coordinates there they were smears)
  const plan = step(0.6, abs(n.y));
  // (up a wall the field is read by one slanted run of the map for every wall, so it does not jump
  // where a wall turns a corner)
  // (the field is read fine, a texel of it a hand's breadth: read broad, a texel half a metre, its
  // lines ran in stairs along the texture's own squares)
  const vuv = mix(vec2(wp.x.add(wp.z).mul(0.7), wp.y).div(75).add(wp.zx.div(165)), wp.xz.div(65).add(0.3), plan);
  const F = N(vuv).r.add(N(vuv.mul(5.3)).g.sub(0.5).mul(0.028)).mul(5);
  // How far this point is from the nearest line, in metres: the field's distance over its slope.
  // (Taken in the field's own units a vein was a hair where the field ran steep and a pale worm
  // a metre broad where it lay flat.) The slope is measured across three texels of the field. (Asked
  // of the screen, it was one number per texel and another in the next, and the light beside a vein
  // was combed into hatching.)
  const e = 1.5 / 256;
  const rise = vec2(N(vuv.add(vec2(e, 0))).r.sub(N(vuv.sub(vec2(e, 0))).r), N(vuv.add(vec2(0, e))).r.sub(N(vuv.sub(vec2(0, e))).r));
  const slope = length(rise).mul(5 / (2 * e)).div(mix(float(75), float(65), plan));
  const dist = abs(fract(F).sub(0.5)).div(max(slope, 0.05));
  const bears = smoothstep(0.26, 0.48, N(wp.xz.div(53).add(wp.y.div(31)).add(0.4)).r);
  const run = smoothstep(0.24, 0.46, N(vuv.mul(2.1).add(0.71)).g).mul(bears);
  // (no two stretches one width: a thread here, two fingers' breadth there)
  const wide = N(vuv.mul(5.5)).b.mul(0.09).add(0.02);
  const core = fall(wide.mul(0.35), wide, dist).mul(run);
  // (the light a vein throws reaches a stride and no further)
  const halo = fall(wide, 0.6, dist);
  // a floor's plates have parted, and light stands in the cracks: nearly all of the great ones,
  // most of the lesser, a fracture here and there
  const lit = smoothstep(0.18, 0.5, N(wp.xz.div(38).add(0.9)).g).mul(level);
  const litB = smoothstep(0.12, 0.4, N(wp.xz.div(57).add(0.43)).g).mul(level);
  // (a hair in one stretch and a hand's breadth in the next, and dying out where the light does)
  const gape = N(wp.xz.div(7).add(0.2)).g;
  const open = mix(float(0.92), float(0.5), smoothstep(0.3, 0.7, gape));
  const crack = max(
    max(smoothstep(open.sub(0.15), 0.97, plateB.r).mul(litB), smoothstep(open, 0.97, plate.r).mul(lit)),
    smoothstep(0.8, 0.98, chip.r).mul(lit).mul(smoothstep(0.55, 0.75, gape)).mul(0.6),
  );
  const crackHalo = max(D(fw.div(121).add(0.29)).bias(2.6).r.mul(litB), D(fw.div(47).add(0.61)).bias(2.6).r.mul(lit).mul(0.8));
  const silver = max(core, crack).mul(nFine.mul(0.5).add(0.75));
  const veinCol = vec3(0.34, 0.62, 1.5);
  const onStone = tone.mul(0.9).add(0.35).mul(nGrain.mul(0.5).add(0.6)).mul(float(1).sub(min(dark, 0.8).mul(0.6)));
  const thrown = halo.mul(halo).mul(run).mul(0.6).add(crackHalo.mul(crackHalo).mul(0.55));
  const glow = veinCol.mul(silver.mul(1.4).add(thrown.mul(onStone)));
  return {
    alb: mix(stone, srgb(184, 194, 220), silver),
    silver,
    gloss: silver.mul(0.75).add(min(tone, 0.5).mul(0.3)).add(0.08),
    glow: glow.mul(lodeLight),
  };
};

/**
 * The light of the lode's veins, for the ground material's own light: nothing but on the lode's
 * rock. (It is worked out again here from the start. Handed over from the colour in a variable it
 * arrived as nothing: the veins were white paint, and lit no rock.)
 */
export const lodeGlow = (mat: any, D: (p: any) => any) =>
  Fn(() => {
    const e = vec3(0).toVar();
    If(mat.greaterThan(3.5).and(mat.lessThan(4.5)), () => {
      e.assign(lodeRock({ wp: positionWorld, n: normalWorldGeometry, D }).glow);
    });
    return e;
  })();

/**
 * What a hewn wall of the mines is, as a tone to multiply its rock by: blocks the shots left, each
 * its own shade, parted by dark fractures, the great ones and the lesser ones within them. `wall`
 * is the point along the wall and up it, in metres. (As one mottled tone a cave wall behind the
 * pump house had half the detail of its painting however it was lit.)
 */
export const hewn = (wall: any, D: (p: any) => any) => {
  // (bent only a little: bent far, the fractures ran in curves and the wall was cracked mud)
  const w = wall.add(N(wall.div(vec2(53, 37)).add(0.23)).rg.sub(0.5).mul(vec2(1.6, 0.9)));
  const a = D(w.div(vec2(54, 25)).add(0.13));
  const b = D(w.div(vec2(17, 9)).add(0.57));
  const tone = a.g.sub(0.5).mul(0.55).add(b.g.sub(0.5).mul(0.3)).add(1.04);
  const joint = max(smoothstep(0.6, 0.95, a.r).mul(0.6), smoothstep(0.72, 0.97, b.r).mul(0.34));
  // (a block is a shade lighter along the edge above a fracture: the edge catches the lamps)
  const edge = D(w.div(vec2(54, 25)).add(vec2(0.13, 0.13 - 0.004))).r.sub(a.r).max(0).mul(0.5);
  return tone.mul(float(1).sub(joint)).add(edge);
};
