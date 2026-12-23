// @ts-nocheck
// Main Street's own ground: a single pair of ruts up to the green cart,
// a puddle in the right one, and straw by the boardwalks.
// Nothing here is solid and nothing is a draw. Of the prints, only their line: they walk between these ruts.
import { Fn, If, abs, cameraPosition, clamp, cos, dot, exp, float, floor, fract, length, max, mix, normalize, sin, sqrt, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { N, fall, srgb } from './air';

/** The middle of the street (x), its two ends (z) and its height. */
const MID = 228;
/** Half of a wagon's gauge, m. */
const HALF = 0.7;
/** The puddle's middle along the street, and its half length and half width, m. */
const POOL = { z: 49.14, long: 0.45, wide: 0.152, inset: 0.08 };

// The centre line bends past the bank, then turns short of the well.
// Each segment gives start and end z and the lateral shift in metres.
const bends = [[46.64, 54.4, -3.3], [54.4, 66, 1.7], [66, 88, -2.65]];
const track = (z: any) => {
  let x = float(228.53);
  for (const [a, b, shift] of bends) x = x.add(smoothstep(a, b, z).mul(shift));
  return x;
};
// Measure across the axle, perpendicular to the path. Otherwise both
// wheel marks and the gauge narrow as the wagon turns. The slope of a
// smoothstep is 6t(1-t) divided by the length of the bend.
const axle = (z: any) => {
  let slope = float(0);
  for (const [a, b, shift] of bends) {
    const t = clamp(z.sub(a).div(b - a), 0, 1);
    slope = slope.add(t.mul(float(1).sub(t)).mul(6 * shift / (b - a)));
  }
  return sqrt(slope.mul(slope).add(1));
};

/** 1 on Main Street's ground, 0 off it. */
export const onStreet = (wp: any) =>
  smoothstep(20, 27, wp.z)
    .mul(fall(112, 118, wp.z))
    .mul(fall(8.5, 10.5, abs(wp.x.sub(MID))))
    .mul(step(abs(wp.y.sub(250.5)), 3));

/** Metres across from the middle of the wagon's track, + to the east: what the ruts and the prints are laid by. */
export const acrossTrack = (wp: any) => wp.x.sub(track(wp.z));

/** Both wheels take the same bend. The earth changes how dark the
 * impressions are, with only a finger of variation along the edges. */
const ruts = (wp: any) => {
  const d = acrossTrack(wp).div(axle(wp.z)).toVar();
  const crumb = N(wp.xz.div(3.7).add(0.31)).g.sub(0.5).mul(0.075);
  const e = d.sub(mix(-HALF, HALF, step(0, d))).add(crumb).toVar();
  const soft = N(vec2(wp.z.div(37), float(0.13))).r;
  const here = smoothstep(0.36, 0.57, soft).mul(0.34).add(0.66)
    .mul(smoothstep(24, 31, wp.z)).mul(fall(95, 97, wp.z)).mul(onStreet(wp));
  const hole = fall(0.035, 0.093, abs(e));
  const lip = fall(0.009, 0.055, abs(e.sub(0.105))).add(fall(0, 0.043, abs(e.add(0.125))).mul(0.28));
  const k = e.div(0.097);
  const lean = k.mul(exp(k.mul(k).negate())).negate();
  return vec3(hole, lip, lean).mul(here);
};

/** What the ruts do to the ground's normal: its two walls lean, and the sun finds one of them. */
export const rutLean = (wp: any, far: any) => vec3(ruts(wp).z.mul(0.42), 0, 0).mul(fall(16, 45, far));

/**
 * The puddle, in the western rut of the last wagon (the right one, coming up the street). x: water here, y: how far out
 * from its middle, 1 at the edge, z: the wet ground round it, two hands wide. Its edge goes in slow lobes.
 */
const inPool = (e: any, z: any, { wide, long }: { wide: number; long: number }) => {
  const p = vec2(e.div(wide), z.div(long));
  const lobes = sin(p.y.mul(3.3).add(p.x.mul(1.4)).add(0.5)).mul(0.22).add(sin(p.x.mul(2.9).sub(p.y.mul(5.6)).add(2.2)).mul(0.17)).add(sin(p.y.mul(11).add(p.x.mul(3))).mul(0.05));
  const edge = length(p).add(lobes);
  const damp = length(vec2(e.div(wide + 0.2), z.div(long + 0.2))).add(lobes.mul(0.5));
  return vec3(fall(0.96, 1, edge), edge, fall(0.66, 1.04, damp));
};

/**
 * The light of the puddle: the sky lying in it, the same in the shade, and so given as light and not as paint. Violet
 * at the near side and rose toward the far one, where the eye meets the lower sky; one small glint of gold cloud, and
 * a hair of light on the rim.
 */
const skyIn = (wp: any, mid: any, long: number, pool: any) => {
  const from = wp.xz.sub(mid);
  const view = normalize(mid.sub(cameraPosition.xz).add(vec2(0.00001, 0)));
  const away = dot(from, view).div(long).toVar();
  const side = dot(from, vec2(view.y.negate(), view.x)).div(long).toVar();
  const t = smoothstep(-0.9, 1, away.add(sin(side.mul(5).add(away.mul(2))).mul(0.16)));
  const sky = mix(srgb(146, 112, 158), srgb(196, 138, 162), t);
  const glint = fall(0.35, 1, length(vec2(side.sub(0.08).div(0.17), away.sub(0.26).sub(side.mul(0.25)).div(0.06))));
  const rim = smoothstep(0.88, 0.96, pool.y).mul(fall(-0.3, 0.3, away)).mul(0.3);
  return mix(mix(sky, vec3(0.85, 0.42, 0.24), rim), vec3(1.5, 0.78, 0.27), glint);
};

// Water settles against the inner wall of the wheel mark.
const wetWheel = axle(float(POOL.z)).mul(HALF - POOL.inset);
const wagonPool = (wp: any) => inPool(acrossTrack(wp).add(wetWheel), wp.z.sub(POOL.z), POOL);
const wetBed = (pool: any) => float(1).sub(pool.z.mul(0.5)).mul(float(1).sub(pool.x.mul(0.97)));

// The narrow flat between the two grades, 3.34 m across and 7.54 m
// along the Halt frame. Take the heavy work only inside its small box.
const HOLLOW = { x: 263.863, z: 216.56, wide: 0.54, long: 1.26 };
export const nearHollow = (wp: any) => abs(wp.x.sub(HOLLOW.x)).lessThan(2.2)
  .and(abs(wp.z.sub(HOLLOW.z)).lessThan(2.2)).and(abs(wp.y.sub(20.18)).lessThan(0.24));
const hollowOffset = (wp: any) => {
  const d = wp.xz.sub(vec2(HOLLOW.x, HOLLOW.z));
  return vec2(dot(d, vec2(0.718947, 0.695065)), dot(d, vec2(-0.695065, 0.718947)));
};
// A soft transition from water to wet grit. Leave the sand texture
// showing through the shallows, with no bright line round the perimeter.
const hollow = (q: any) => {
  const p = inPool(q.x, q.y, HOLLOW);
  return vec3(fall(0.69, 1.03, p.y), p.y, max(p.z, fall(0.83, 1.22, p.y)));
};
export const hollowBed = (wp: any) => {
  const pool = hollow(hollowOffset(wp));
  return float(1).sub(pool.z.mul(0.67)).mul(float(1).sub(pool.x.mul(0.94)));
};

// A painted reflection for the low view across the rails. The underside
// of the platform lies at the far bank, then the dark doorway, the lit
// glass and finally the eave at our feet. The post crosses all four.
// Keep the ripples thin and let them deflect the picture sideways.
const stationInWater = (wp: any, q: any) => {
  const eye = normalize(cameraPosition.xz.sub(wp.xz).add(vec2(0, 0.0001)));
  const toward = dot(eye, vec2(0.178, 0.984));
  const turn = dot(eye, vec2(-0.984, 0.178));
  const v = dot(q, vec2(0.812, 0.584)).toVar();
  const u0 = dot(q, vec2(-0.584, 0.812)).sub(turn.mul(0.24)).toVar();
  const line = v.add(u0.mul(0.051)).add(sin(u0.mul(13)).mul(0.008));
  const folds = fall(0.002, 0.017, abs(line.add(0.29)))
    .add(fall(0.002, 0.012, abs(line.sub(0.055))))
    .add(fall(0.001, 0.011, abs(line.sub(0.213).add(u0.mul(0.04))))).toVar();
  const u = u0.add(folds.mul(0.052)).add(sin(v.mul(17)).mul(0.009)).toVar();
  const wall = smoothstep(-0.58, -0.38, v).mul(fall(0.28, 0.42, v.add(u.mul(0.08))));
  const post = fall(0.038, 0.079, abs(u.add(0.31)));
  const door = fall(0.16, 0.23, abs(u));
  const timber = mix(vec3(0.049, 0.028, 0.033), vec3(0.24, 0.143, 0.099), wall)
    .mul(float(1).sub(door.mul(0.64))).mul(float(1).sub(post.mul(0.87)));
  const shaft = fall(0.037, 0.125, abs(u)).add(fall(0.05, 0.235, abs(u)).mul(0.26));
  const glass = shaft.mul(smoothstep(-0.56, -0.07, v)).mul(fall(0.23, 0.48, v))
    .mul(float(1).sub(folds.mul(0.68)));
  const dusk = vec3(0.13, 0.096, 0.117).add(v.mul(0.032));
  return mix(dusk, timber.add(vec3(1.08, 0.49, 0.12).mul(glass)), smoothstep(0.19, 0.82, toward));
};

export const poolSky = Fn(([wp]: any) => {
  const c = vec3(0).toVar();
  If(onStreet(wp).mul(fall(1.4, 1.5, abs(wp.z.sub(POOL.z)))).mul(fall(1, 1.1, abs(acrossTrack(wp).add(wetWheel)))).greaterThan(0.004), () => {
    const pool = wagonPool(wp);
    const mid = vec2(track(float(POOL.z)).sub(wetWheel), POOL.z);
    c.assign(skyIn(wp, mid, POOL.long, pool).mul(pool.x));
  });
  If(nearHollow(wp), () => {
    const q = hollowOffset(wp).toVar();
    const pool = hollow(q);
    c.assign(stationInWater(wp, q).mul(pool.x));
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
  // Red dust caught in the street. Fade back to the mesa on all four
  // sides, before laying down the straw and the puddle's wet margin.
  alb.mulAssign(mix(vec3(1), vec3(1.4, 1.06, 0.76), st));
  const r = ruts(wp);
  // (dusky inside and never black: the sky looks down into so shallow a channel)
  alb.mulAssign(float(1).sub(r.x.mul(0.36)).add(r.y.mul(0.37)));
  alb.assign(alb.mul(vec3(1).sub(vec3(0.02, 0.06, 0).mul(r.x))));

  // ---- the puddle's bed, and the wet ground round it
  alb.mulAssign(wetBed(wagonPool(wp)));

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
