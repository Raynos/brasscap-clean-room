// @ts-nocheck
// Main Street's own ground: a single pair of ruts up to the green cart,
// a puddle in the right one, and straw where horses stand.
// Nothing here is solid and nothing is a draw. Of the prints, only their line: they walk between these ruts.
import { Fn, If, abs, cameraPosition, clamp, cos, dot, exp, float, floor, fract, length, max, min, mix, normalize, sin, sqrt, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { N, air, fall, srgb } from './air';

/** The middle of the street (x), its two ends (z) and its height. */
const MID = 228;
/** Half of a wagon's gauge, m. */
const HALF = 0.7;
/** The puddle's middle along the street, and its half length and half width, m. */
const POOL = { z: 49.14, long: 0.46, wide: 0.126, inset: 0.032 };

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

// The broad pool at the Halt. Its edge goes in slow lobes.
const inPool = (e: any, z: any, { wide, long }: { wide: number; long: number }) => {
  const p = vec2(e.div(wide), z.div(long));
  const lobes = sin(p.y.mul(3.3).add(p.x.mul(1.4)).add(0.5)).mul(0.22).add(sin(p.x.mul(2.9).sub(p.y.mul(5.6)).add(2.2)).mul(0.17)).add(sin(p.y.mul(11).add(p.x.mul(3))).mul(0.05));
  const edge = length(p).add(lobes);
  const damp = length(vec2(e.div(wide + 0.2), z.div(long + 0.2))).add(lobes.mul(0.5));
  return vec3(fall(0.96, 1, edge), edge, fall(0.66, 1.04, damp));
};

// Main Street. Follow the wheel's bend, width and small sideways
// displacement. Two scales of clods interrupt the waterline. The wet
// earth runs further along the rut than it does up the sides.
const nearWheel = (wp: any) => abs(wp.z.sub(POOL.z)).lessThan(1)
  .and(abs(wp.x.sub(MID - 1)).lessThan(1.5));
const wagonPool = (wp: any) => {
  const crumb = N(wp.xz.div(3.7).add(0.31)).level(0).g.sub(0.5).mul(0.075);
  const e = acrossTrack(wp).div(axle(wp.z)).add(HALF - POOL.inset).add(crumb);
  const z = wp.z.sub(POOL.z);
  const dirt = N(wp.xz.div(1.48)).level(0).toVar();
  const clod = dirt.g.sub(0.5).mul(0.084).add(dirt.b.sub(0.5).mul(0.054));
  const neck = fall(0.01, 0.095, abs(z.add(0.185))).mul(0.048);
  const edge = length(vec2(e, z.mul(POOL.wide / POOL.long))).sub(POOL.wide).add(clod).add(neck).toVar();
  const water = fall(-0.023, 0.006, edge);
  const damp = fall(0.008, 0.085, edge.add(clod.mul(0.42)));
  return vec3(water, edge, damp).toVar();
};

// Looking down, see the bottom. At a low angle the far half catches
// rose sky above the roofs, with a broken glint on the little ripples.
const skyIn = (wp: any, mid: any, long: number, pool: any) => {
  const from = wp.xz.sub(mid);
  const view = normalize(mid.sub(cameraPosition.xz).add(vec2(0.00001, 0)));
  const away = dot(from, view).div(long).toVar();
  const side = dot(from, vec2(view.y.negate(), view.x)).div(long).toVar();
  const fold = away.add(side.mul(0.28)).add(sin(side.mul(19).add(away.mul(5))).mul(0.026)).toVar();
  const sky = mix(srgb(96, 73, 104), srgb(202, 149, 157), smoothstep(-0.55, 0.62, fold));
  const glint = fall(0, 0.047, abs(fold.sub(0.25))).add(fall(0, 0.022, abs(fold.sub(0.15))).mul(0.45))
    .mul(fall(0.025, 0.22, abs(side.add(0.08))));
  const height = abs(normalize(cameraPosition.sub(wp)).y);
  const reflect = mix(0.12, 1, fall(0.16, 0.94, height)).mul(fall(-0.07, 0.008, pool.y).mul(0.63).add(0.37));
  return sky.add(vec3(1.38, 0.71, 0.24).mul(glint)).mul(reflect);
};

// The narrow flat between the two grades, 3.34 m across and 7.54 m
// along the Halt frame. Take the heavy work only inside its small box.
const HOLLOW = { x: 263.863, z: 216.56, wide: 0.54, long: 1.26 };
export const nearHollow = (wp: any) => abs(wp.x.sub(HOLLOW.x)).lessThan(2.2)
  .and(abs(wp.z.sub(HOLLOW.z)).lessThan(2.2)).and(abs(wp.y.sub(20.18)).lessThan(0.24));
const hollowOffset = (wp: any) => {
  const d = wp.xz.sub(vec2(HOLLOW.x, HOLLOW.z));
  return vec2(dot(d, vec2(0.718947, 0.695065)), dot(d, vec2(-0.695065, 0.718947)));
};
// Measure the shore in metres so the wet margin stays a finger wide
// even at the long ends. Only the last centimetre of water goes clear.
const hollow = (q: any) => {
  const p = inPool(q.x, q.y, HOLLOW);
  const shore = p.y.sub(1).mul(max(0.45, length(q)));
  return vec3(fall(-0.008, 0.009, shore), p.y, fall(0.018, 0.064, shore));
};
export const hollowBed = (wp: any) => {
  const pool = hollow(hollowOffset(wp));
  return float(1).sub(pool.z.mul(0.56)).mul(float(1).sub(pool.x.mul(0.94)));
};

// From the opposite bank the violet sky clears the lip of the canyon.
// The door lies lengthwise in the plum of the shaded wall. Three narrow
// ripples break the streak without scalloping the whole reflection.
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
  const skyline = v.add(u.mul(0.13)).add(folds.mul(0.021));
  const sky = fall(-0.43, -0.37, skyline.add(smoothstep(0.12, 0.16, u).mul(0.105)));
  const shade = smoothstep(-0.035, 0.015, u.add(v.mul(0.07))).mul(0.35)
    .add(smoothstep(0.21, 0.28, v.sub(u.mul(0.22))).mul(0.48));
  const wall = mix(srgb(148, 100, 130), srgb(93, 65, 101), shade);
  const water = mix(wall, srgb(184, 166, 213), sky);
  const shaft = fall(0.028, 0.11, abs(u)).add(fall(0.055, 0.202, abs(u)).mul(0.2));
  const glass = shaft.mul(smoothstep(-0.47, -0.11, v)).mul(fall(0.23, 0.51, v))
    .mul(float(1).sub(folds.mul(0.83))).mul(smoothstep(0.19, 0.82, toward));
  return water.add(vec3(1.27, 0.62, 0.096).mul(glass));
};

export const poolSky = Fn(([wp]: any) => {
  const c = vec3(0).toVar();
  If(nearWheel(wp).and(onStreet(wp).greaterThan(0.004)), () => {
    const pool = wagonPool(wp);
    const mid = vec2(track(float(POOL.z)).sub(axle(float(POOL.z)).mul(HALF - POOL.inset)), POOL.z);
    c.assign(skyIn(wp, mid, POOL.long, pool).mul(pool.x));
  });
  If(nearHollow(wp), () => {
    const q = hollowOffset(wp).toVar();
    const pool = hollow(q);
    c.assign(stationInWater(wp, q).mul(pool.x));
  });
  return c;
});

/** The street's marks over the ground's colour `alb0`. */
export const streetMarks = (wp: any, alb0: any) => {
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
  If(nearWheel(wp), () => {
    const pool = wagonPool(wp);
    alb.mulAssign(mix(vec3(1), vec3(0.36, 0.31, 0.33), pool.z));
    alb.mulAssign(float(1).sub(pool.x.mul(0.22)));
  });
  return alb;
};

// Stable cell noise keeps each handful in the same spot on every device.
const SEED = 930;
const dice = (id: any, k: number) => {
  const p = fract(vec3(id, k + SEED).mul(vec3(0.1031, 0.103, 0.0973))).toVar();
  const q = p.add(dot(p, p.yzx.add(33.33))).toVar();
  return fract(q.x.add(q.y).mul(q.z));
};

// Loose feed on level ground beside the rails and troughs, at the
// livery doors and in the corral. All coordinates follow brasscap.ts.
export const layStraw = (wp: any, alb: any, far: any) => {
  If(far.lessThan(13).and(abs(wp.y.sub(250.4)).lessThan(0.6))
    .and(abs(wp.x.sub(214)).lessThan(23)).and(abs(wp.z.sub(90)).lessThan(38)), () => {
    const line = (z: number, half = 1.6) => max(abs(wp.z.sub(z)).sub(half), 0);
    // The saloon and Fitch's have a trough next to the hitching post.
    const west = min(line(56), min(line(81.5, 4.1), line(107)));
    const east = min(line(70.5, 3.2), min(line(78.5), line(97)));
    const rail = min(length(vec2(wp.x.sub(221.7), west)), length(vec2(wp.x.sub(234.3), east)));
    const yard = min(length(wp.xz.sub(vec2(205.8, 112)).mul(0.42)), length(wp.xz.sub(vec2(193, 124)).mul(0.56)));
    const local = fall(0.5, 1.13, min(rail, yard)).mul(fall(6, 13, far)).toVar();
    If(local.greaterThan(0.004), () => {
      const cell = wp.xz.div(0.86).toVar();
      const id = floor(cell).sub(vec2(220, 60));
      const q = fract(cell).sub(vec2(dice(id, 2), dice(id, 3)).mul(0.54).add(0.23)).mul(0.86).toVar();
      If(length(q).lessThan(0.18).and(dice(id, 1).greaterThan(0.36)), () => {
        // One handful of short, broken stalks. A soft shadow offset
        // away from the low sun sits under the knot of stems.
        const lie = dice(id, 4).mul(6.283).toVar();
        const thin = far.mul(0.00038).add(0.0022).toVar();
        const hay = float(0).toVar();
        for (let i = 0; i < 6; i++) {
          const r = dice(id, 5 + i).toVar();
          const a = lie.add((i - 2.5) * 0.21).add(r.sub(0.5).mul(0.78)).toVar();
          const o = q.sub(vec2(dice(id, 11 + i), dice(id, 17 + i)).sub(0.5).mul(0.095)).toVar();
          const run = abs(o.x.mul(cos(a)).add(o.y.mul(sin(a))));
          const aside = abs(o.y.mul(cos(a)).sub(o.x.mul(sin(a))));
          const half = r.mul(0.043).add(0.032);
          const blade = fall(thin, thin.mul(2.1), aside).mul(fall(half.mul(0.72), half, run));
          hay.assign(max(hay, blade.mul(r.mul(0.35).add(0.65))));
        }
        const shade = fall(0.01, 0.12, length(q.add(air.sunDir.xz.mul(0.017))));
        alb.mulAssign(float(1).sub(shade.mul(local).mul(0.23)));
        alb.assign(mix(alb, srgb(172, 133, 83), hay.mul(local).mul(0.78)));
      });
    });
  });
};
