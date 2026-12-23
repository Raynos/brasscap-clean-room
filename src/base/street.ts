// @ts-nocheck
// Main Street's own ground, drawn in the ground's shading (mat.ts `terrainNode`): one wagon's two ruts, bending
// from the south end past the bank to the green cart, a puddle in one of them, and straw at the street's edges.
// Nothing here is solid and nothing is a draw. Of the prints, only their line: they walk between these ruts.
import { Fn, If, abs, cos, dot, exp, float, floor, fract, length, max, mix, sign, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { N, fall, srgb } from './air';

/** The middle of the street (x), its two ends (z) and its height. */
const MID = 228;
/** Half of a wagon's gauge, m. */
const HALF = 0.7;
/** Depth of a rut, m, as the light takes it; the solid ground stays flat. */
const DEEP = 0.12;
/** The puddle's middle along the street, and its half length and half width, m. */
const POOL = { z: 49.7, long: 0.5, wide: 0.17 };

/** Where the wagon went: the middle between its ruts, by the way along the street. */
const track = (z: any) =>
  float(228.6)
    .sub(smoothstep(43, 53, z).mul(1.55))
    .sub(smoothstep(50, 80, z).mul(2.75))
    .sub(sin(z.mul(0.42)).mul(0.22));

/** 1 on Main Street's ground, 0 off it. */
export const onStreet = (wp: any) =>
  smoothstep(20, 27, wp.z)
    .mul(fall(112, 118, wp.z))
    .mul(fall(8.5, 10.5, abs(wp.x.sub(MID))))
    .mul(step(abs(wp.y.sub(250.5)), 3));

/** Metres across from the middle of the wagon's track, + to the east: what the ruts and the prints are laid by. */
export const acrossTrack = (wp: any) => wp.x.sub(track(wp.z));

/** x: metres from the middle of the nearer rut, + to the east; y: how much of a rut there is here. */
const inRut = (wp: any, d: any) => {
  // (its edges crumble: a hand's wander, and a finger's)
  const e = d.sub(sign(d).mul(HALF)).add(N(wp.xz.div(3.1).add(0.11)).g.sub(0.5).mul(0.12)).add(N(wp.xz.div(1.3).add(0.4)).b.sub(0.5).mul(0.07));
  const there = smoothstep(24, 31, wp.z).mul(fall(96.5, 98.5, wp.z)).mul(onStreet(wp));
  return vec2(e, there);
};

/** What the ruts do to the ground's normal: its two walls lean, and the sun finds one of them. */
export const rutLean = (wp: any, far: any) => {
  const r = inRut(wp, acrossTrack(wp));
  const e = r.x;
  const hole = exp(e.div(0.1).pow(2).negate()).mul(e).mul((2 * DEEP) / (0.1 * 0.1));
  const off = abs(e).sub(0.22);
  const berm = exp(off.div(0.06).pow(2).negate()).mul(off).mul(sign(e)).mul((-2 * 0.012) / (0.06 * 0.06));
  return vec3(hole.add(berm).negate(), 0, 0).mul(r.y).mul(fall(16, 45, far));
};

/**
 * The puddle, in the western rut (the right one, coming up the street). x: water here, y: the one gold glint in it,
 * z: how far out from its middle, 1 at the edge.
 */
const inPool = (wp: any, e: any) => {
  const p = vec2(e.div(POOL.wide), wp.z.sub(POOL.z).div(POOL.long));
  const edge = length(p).add(N(wp.xz.div(3.7).add(0.4)).g.sub(0.5).mul(1.1)).add(N(wp.xz.div(2.1)).b.sub(0.5).mul(0.22));
  const wet = fall(0.95, 1, edge).mul(step(acrossTrack(wp), 0));
  const glint = fall(0.75, 1, length(vec2(p.x.add(0.2).add(p.y.mul(0.6)).div(0.5), p.y.sub(0.3).div(0.13))).add(N(wp.xz.div(1.9)).b.sub(0.5).mul(0.9))).mul(wet);
  return vec3(wet, glint, edge);
};

/** The light of the puddle: the sky lying in it, the same in the shade, and so given as light and not as paint. */
export const poolSky = Fn(([wp]: any) => {
  const c = vec3(0).toVar();
  If(onStreet(wp).mul(fall(1.4, 1.5, abs(wp.z.sub(POOL.z)))).greaterThan(0.004), () => {
    const pool = inPool(wp, inRut(wp, acrossTrack(wp)).x);
    c.assign(mix(srgb(134, 104, 158).mul(1.15), vec3(1.75, 0.86, 0.26), pool.y).mul(pool.x));
  });
  return c;
});

/**
 * A chance, 0 to 1, for a cell of the street and one of its questions. Small numbers all the way, no sine of a great
 * one: every graphics chip gives the same answer, so the straw lies where it was looked at. SEED puts a pinch either
 * side of the drifter's first steps.
 */
const SEED = 930;
const dice = (id: any, k: number) => {
  const p = fract(vec3(id, k + SEED).mul(vec3(0.1031, 0.103, 0.0973))).toVar();
  const q = p.add(dot(p, p.yzx.add(33.33))).toVar();
  return fract(q.x.add(q.y).mul(q.z));
};

/** The street's marks over the ground's colour `alb0`. */
export const streetMarks = (wp: any, alb0: any, far: any) => {
  const alb = alb0.toVar();
  const st = onStreet(wp);
  const r = inRut(wp, acrossTrack(wp));
  const e = r.x;
  // a wheel does not bite the same all the way: here deep, there half filled again
  const worn = smoothstep(0.28, 0.5, N(wp.xz.div(7.1).add(0.23)).g).mul(0.45).add(0.55).mul(r.y);
  const hole = fall(0.05, 0.12, abs(e)).mul(worn);
  // The wall toward the sun is dark and the one across from it lit, in shade as in sun, for the bright sky
  // stands in the same quarter: this is what makes it a hollow and not a stain.
  const lit = fall(0.012, 0.045, abs(e.sub(0.145))).mul(worn);
  const dark = fall(0.02, 0.06, abs(e.add(0.085))).mul(worn);
  alb.mulAssign(float(1).sub(hole.mul(0.34)).sub(dark.mul(0.24)).add(lit.mul(0.24)));
  alb.assign(alb.mul(vec3(1).sub(vec3(0.02, 0.05, 0).mul(hole))));

  // ---- the puddle's bed, and the damp round it
  const pool = inPool(wp, e);
  alb.mulAssign(float(1).sub(fall(1, 1.5, pool.z).mul(step(acrossTrack(wp), 0)).mul(0.36)));
  alb.assign(alb.mul(float(1).sub(pool.x.mul(0.97))));

  // ---- straw: a pinch of it dropped here and there, more toward the porches
  const cell = wp.xz.div(1.9).toVar();
  const id = floor(cell).sub(vec2(100, 0));
  const out = abs(wp.x.sub(MID));
  const here = step(float(0.74).sub(smoothstep(2, 5, out).mul(0.24)), dice(id, 1)).mul(smoothstep(0.7, 0.95, out)).mul(fall(7, 18, far)).mul(st).toVar();
  If(here.greaterThan(0.004), () => {
    const q = fract(cell).sub(vec2(dice(id, 2), dice(id, 3)).mul(0.5).add(0.25)).mul(1.9).toVar();
    const lie = dice(id, 4).mul(6.283).toVar();
    // (no thinner than the eye can hold from here, or it crawls as one walks)
    const thin = far.mul(0.00035).add(0.0012).toVar();
    const straw = float(0).toVar();
    for (let i = 0; i < 6; i++) {
      const a = lie.add((i - 2.5) * 0.23).add(dice(id, 5 + i).sub(0.5).mul(0.5)).toVar();
      const o = q.sub(vec2(dice(id, 11 + i), dice(id, 17 + i)).sub(0.5).mul(0.11)).toVar();
      const run = o.x.mul(cos(a)).add(o.y.mul(sin(a)));
      const aside = o.y.mul(cos(a)).sub(o.x.mul(sin(a)));
      straw.assign(max(straw, fall(thin, thin.mul(2.6), abs(aside)).mul(fall(0.13, 0.15, abs(run)))));
    }
    straw.mulAssign(here);
    alb.assign(alb.mul(float(1).sub(straw)).add(srgb(226, 170, 92).mul(straw)));
  });
  return alb;
};
