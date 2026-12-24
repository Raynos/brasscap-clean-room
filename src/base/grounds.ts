// @ts-nocheck
// Seven grounds of their own. The Stage Road, Boot Hill, the Needles, the Lazy K, the Sorrow's banks, the country east of
// town and the High Rim lay on one floor of red earth and pebbles, and without a landmark in view nobody could say where
// they stood. Each has a soil now (its own
// colour, for the road and the packed earth on it too) and marks no other has. They are drawn from the two textures the
// ground reads already: nothing more to download. A place's marks are only worked out where it is.
//
//   the Stage Road   pale hardpan, wagon tracks that part and meet, windrows of grey gravel
//   Boot Hill        dark grave earth turned in plots, bone-pale grit
//   the Needles      bare slickrock: ribs of rose and cream that sweep and cut each other off, sand in the hollows
//   the Lazy K       brown corral earth, pocked by hooves, straw trodden in
//   east of town     red sand the wind has laid in ripples, dark crust between
//   the High Rim     pale caprock in broken flags, thin gold earth and needles in the joints
//   the Sorrow       grey river clay, cracked in plates where it dries, wet and dark by the water, blue pebbles
import { If, abs, cos, dot, float, floor, fract, length, max, mix, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { RIVER_Y } from '../world/layout';
import { N, air, fall, srgb } from './air';

const SOIL = {
  stage: srgb(196, 160, 112),
  graves: srgb(98, 80, 78),
  slick: srgb(196, 128, 100),
  corral: srgb(116, 76, 50),
  clay: srgb(134, 122, 112),
  sand: srgb(186, 98, 66),
  cap: srgb(182, 152, 124),
};
/** An oval on the mesa, 1 in it and 0 past its edge; the edge wanders by some metres, for no soil ends on a line. */
const oval = (wp: any, x: number, z: number, rx: number, rz: number, wander: any) =>
  fall(0.82, 1.0, length(vec2(wp.x.sub(x).div(rx), wp.z.sub(z).div(rz))).add(wander)).mul(step(200, wp.y));

/** How far each place has this point, 0 to 1. `sky`: how much sky is seen (the mines' floors are nobody's). */
export function groundsAt(wp: any, sky: any) {
  const wander = N(wp.xz.div(53).add(0.29)).g.sub(0.5).mul(0.36).add(N(wp.xz.div(11).add(0.61)).r.sub(0.5).mul(0.1)).toVar();
  return {
    stage: oval(wp, 268, 6, 104, 42, wander).toVar(),
    // (the rows go all the way round the butte, and the old dead lie on its west side)
    graves: max(oval(wp, 148, 228, 50, 46, wander), oval(wp, 92, 236, 80, 76, wander)).toVar(),
    slick: oval(wp, 442, 48, 84, 74, wander).toVar(),
    corral: oval(wp, 428, 250, 74, 52, wander).toVar(),
    sand: oval(wp, 338, 104, 82, 76, wander).mul(fall(290, 300, wp.y)).toVar(),
    // (a tableland: all that lies high in the south)
    cap: smoothstep(296, 312, wp.y).mul(smoothstep(330, 372, wp.z.add(wander.mul(90)))).toVar(),
    clay: fall(30, 38, wp.y).mul(smoothstep(0.12, 0.3, sky)).toVar(),
  };
}

/** The soil of a place in place of `c`; `k`: how much of it. */
export function soilOf(g: any, c: any, k: any) {
  let out = c;
  for (const id of Object.keys(SOIL)) out = mix(out, SOIL[id], g[id].mul(k));
  return out;
}
/** How many of the country's own stones lie there: none on bare rock, few in a corral. */
export const stonesOf = (g: any) =>
  float(1).sub(g.slick.mul(0.95)).sub(g.corral.mul(0.85)).sub(g.graves.mul(0.7)).sub(g.sand.mul(0.75)).sub(g.cap.mul(0.6)).max(0);

/** The marks of each place, on `alb`. `flat`: how level and loose it lies here; `road`: how much a road; `far`: metres off. */
export function groundMarks(g: any, wp: any, alb: any, gloss: any, D: any, flat: any, road: any, far: any) {
  const sun = air.sunDir.xz.normalize();
  const near = fall(12, 48, far).toVar();
  const mid = fall(60, 190, far).toVar();
  const on = (k: any, f: () => void) => If(k.mul(flat).greaterThan(0.01), f);

  on(g.stage, () => {
    const k = g.stage.mul(flat).toVar();
    // tracks: each wagon took its own way, so they part and meet all over the flat, along the road (it runs west to east)
    // (in long bends: a team pulls straight. By the noise they wriggled like worms, a bend to every two paces)
    const lane = wp.z.add(sin(wp.x.mul(0.047)).mul(2.4)).add(sin(wp.x.mul(0.019).add(1.1)).mul(4)).toVar();
    const cell = lane.div(4.6).add(sin(wp.x.mul(0.033).add(wp.z.mul(0.06))).mul(0.3)).toVar();
    const off = fract(cell).sub(0.5).mul(4.6);
    const track = abs(abs(off).sub(0.74));
    const some = smoothstep(0.3, 0.48, N(vec2(wp.x.div(47), floor(cell).mul(0.37))).g);
    const wide = far.mul(0.0016);
    const rut = fall(wide.add(0.02), wide.add(0.12), track).mul(some).mul(smoothstep(0.24, 0.5, N(wp.xz.div(5.3)).g)).mul(mid);
    const berm = fall(0.03, 0.12, abs(track.sub(0.21))).mul(some).mul(near);
    alb.mulAssign(mix(vec3(1), vec3(0.5, 0.42, 0.44), rut.mul(k).mul(0.9)));
    alb.mulAssign(berm.mul(k).mul(0.34).add(1));
    // gravel, thrown out of the tracks into rows
    const row = smoothstep(0.32, 0.5, abs(fract(cell).sub(0.5))).mul(0.8).add(0.2).mul(smoothstep(0.36, 0.6, N(wp.xz.div(19).add(0.4)).r));
    const s = D(wp.xz.div(3.4).add(0.19)).b.sub(0.5).toVar();
    const lit = abs(D(wp.xz.add(sun.mul(0.022)).div(3.4).add(0.19)).b.sub(0.5));
    const grit = smoothstep(0.06, 0.12, abs(s)).mul(row).mul(k).mul(near);
    alb.assign(mix(alb, mix(srgb(118, 112, 122), srgb(206, 192, 172), step(0, s)), grit.mul(0.85)));
    alb.mulAssign(float(1).sub(max(lit.sub(abs(s)), 0).mul(row).mul(k).mul(near).mul(1.5)));
  });

  on(g.graves, () => {
    const k = g.graves.mul(flat).toVar();
    // plots: earth turned at one time and at another, each plot its own dark
    const plot = D(wp.xz.div(41).add(0.33)).toVar();
    alb.mulAssign(plot.g.sub(0.5).mul(0.5).mul(k).mul(mid).add(1));
    // crumbs the spade left: dark lumps with a lit side, in no pattern (parted by lines they were paving)
    const lump = (p: any) => smoothstep(0.5, 0.62, N(p.div(1.1)).b.mul(0.6).add(N(p.div(2.7).add(0.4)).g.mul(0.4)));
    const here = lump(wp.xz).toVar();
    alb.mulAssign(mix(vec3(1), vec3(0.6, 0.55, 0.6), here.mul(k).mul(near)));
    alb.mulAssign(max(lump(wp.xz.sub(sun.mul(0.05))).sub(here), 0).mul(k).mul(near).mul(0.5).add(1));
    // bone-pale grit, in drifts
    const drift = smoothstep(0.4, 0.62, N(wp.xz.div(14).add(0.83)).g).mul(0.8).add(0.2).toVar();
    const s = smoothstep(0.05, 0.1, abs(D(wp.xz.div(2.1).add(0.27)).b.sub(0.5)));
    alb.assign(mix(alb, srgb(212, 198, 178), s.mul(drift).mul(k).mul(near).mul(0.8)));
    // (and from far, where the grains are finer than the screen, the paleness they add up to)
    alb.assign(mix(alb, srgb(168, 152, 142), drift.mul(k).mul(float(1).sub(near)).mul(0.22)));
  });

  on(g.slick, () => {
    const k = g.slick.mul(flat).mul(float(1).sub(road.mul(0.7))).toVar();
    // Old dunes turned to stone: sets of ribs a few paces wide, each swept its own way and cut off by the next.
    // (Swept by sines, not by the noise: that comes in 255 steps, and one step in the way a set runs, four hundred metres
    // from where the map begins, moved it by two whole ribs. They were rings in a sawn plank, with saw teeth on them.)
    const set = step(0.5, N(wp.xz.div(39).add(0.47)).g).toVar();
    const p = wp.xz.sub(vec2(442, 48)).toVar();
    const a = mix(float(0.5), float(1.25), set);
    const sweep = sin(p.x.mul(0.071).add(sin(p.y.mul(0.043)).mul(1.3))).mul(2.6).add(sin(p.y.mul(0.093).add(p.x.mul(0.031)).add(set.mul(2))).mul(1.5));
    const t = dot(p, vec2(cos(a), sin(a))).add(sweep).toVar();
    // broad beds of cream and rose
    const bed = sin(t.mul(0.62)).mul(0.6).add(sin(t.mul(0.23).add(1.3)).mul(0.4)).mul(0.5).add(0.5);
    alb.assign(mix(alb, mix(srgb(178, 104, 84), srgb(214, 160, 124), smoothstep(0.15, 0.85, bed)), k.mul(mid.mul(0.3).add(0.3))));
    // the ribs on them: a lit brow, a dark foot
    const rib = fract(t.mul(1.55).add(N(wp.xz.div(11)).g.mul(0.9))).toVar();
    // (and in places they are worn away)
    const left = smoothstep(0.34, 0.6, N(wp.xz.div(17).add(0.23)).r).mul(0.85).add(0.15).mul(near).toVar();
    const brow = fall(0.0, 0.16, rib).mul(left);
    const foot = smoothstep(0.7, 0.95, rib).mul(left);
    alb.mulAssign(float(1).add(brow.mul(0.24).mul(k)));
    alb.mulAssign(mix(vec3(1), vec3(0.72, 0.62, 0.68), foot.mul(k)));
    // sand lies in the hollows, smooth
    const hollow = smoothstep(0.62, 0.7, N(wp.xz.div(23).add(0.55)).g);
    alb.assign(mix(alb, srgb(206, 144, 100), hollow.mul(k).mul(0.85)));
  });

  on(g.corral, () => {
    const k = g.corral.mul(flat).toVar();
    // muck where the herd stands, dark and a little wet
    const muck = smoothstep(0.5, 0.64, N(wp.xz.div(21).add(0.77)).g).toVar();
    alb.mulAssign(mix(vec3(1), vec3(0.6, 0.55, 0.56), muck.mul(k)));
    gloss.assign(max(gloss, muck.mul(k).mul(0.12)));
    // hooves: the ground is pocked by them, each pock with its lit far lip
    // (cloven: two toes with a ridge between. Three beasts, each at a stride of its own and leaning its own way, or the
    // eye finds the grid they are counted in)
    const pock = (p: any) => {
      const out = float(0).toVar();
      for (const [size, ca, sa, seed] of [[0.47, 0.92, 0.39, 0], [0.71, 0.36, 0.93, 3], [0.59, -0.62, 0.78, 7]]) {
        const c = vec2(p.x.mul(ca).sub(p.y.mul(sa)), p.x.mul(sa).add(p.y.mul(ca))).div(size).add(seed * 1.31).toVar();
        const r = fract(sin(dot(floor(c), vec2(12.9898, 78.233))).mul(43758.5453)).toVar();
        const q = fract(c).sub(vec2(r, fract(r.mul(17.3))).mul(0.62).add(0.19)).mul(size).toVar();
        const b = fract(r.mul(5.3)).mul(6.283).toVar();
        const t = vec2(q.x.mul(cos(b)).add(q.y.mul(sin(b))), q.y.mul(cos(b)).sub(q.x.mul(sin(b)))).toVar();
        const toe = length(vec2(abs(t.x).sub(0.031), t.y.mul(0.52)));
        out.assign(max(out, fall(0.017, 0.034, toe).mul(step(0.45, fract(r.mul(7.7)))).mul(r.mul(0.5).add(0.5))));
      }
      return out;
    };
    const deep = pock(wp.xz).toVar();
    const lip = max(pock(wp.xz.add(sun.mul(0.02))).sub(deep), 0);
    alb.mulAssign(mix(vec3(1), vec3(0.55, 0.48, 0.52), deep.mul(k).mul(near)));
    alb.mulAssign(lip.mul(k).mul(near).mul(0.4).add(1));
    // straw, trodden in: stalks close by, a yellow cast further off
    const strewn = smoothstep(0.42, 0.62, N(wp.xz.div(13).add(0.05)).r).toVar();
    const hay = float(0).toVar();
    for (const [size, turn, seed] of [[0.17, 0.4, 0], [0.23, 1.7, 5], [0.29, 2.6, 9], [0.21, 3.4, 13]]) {
      const c = wp.xz.div(size).add(seed * 1.37).toVar();
      const r = fract(sin(dot(floor(c), vec2(39.346, 11.135))).mul(24634.634)).toVar();
      const q = fract(c).sub(fract(r.mul(3.7)).mul(0.3).add(0.35)).mul(size).toVar();
      const b = r.mul(1.5).add(turn);
      const run = abs(q.x.mul(cos(b)).add(q.y.mul(sin(b))));
      const aside = abs(q.y.mul(cos(b)).sub(q.x.mul(sin(b))).add(r.sub(0.5).mul(0.08)));
      const thin = far.mul(0.0006).add(0.0024);
      hay.assign(max(hay, fall(thin, thin.mul(2), aside).mul(fall(size * 0.26, size * 0.34, run)).mul(step(0.4, fract(r.mul(9.1))))));
    }
    const show = fall(7, 24, far);
    alb.assign(mix(alb, srgb(226, 180, 96), hay.mul(strewn).mul(k).mul(show).mul(0.9)));
    alb.assign(mix(alb, srgb(190, 142, 78), strewn.mul(k).mul(float(1).sub(show.mul(0.65))).mul(0.4)));
  });

  on(g.sand, () => {
    const k = g.sand.mul(flat).mul(float(1).sub(road.mul(0.8))).toVar();
    // the wind's ripples, a hand apart, square to it; they fork and lose themselves (bent more than this they closed into
    // rings like a map's height lines, and the noise's own steps cut teeth into them)
    const t = dot(wp.xz, vec2(0.83, 0.56)).add(N(wp.xz.div(31)).g.mul(0.45)).add(N(wp.xz.div(5.7).add(0.3)).r.mul(0.07)).toVar();
    const wave = fract(t.mul(5.2)).toVar();
    const laid = smoothstep(0.34, 0.52, N(wp.xz.div(29).add(0.66)).g).toVar();
    const fine = fall(9, 30, far);
    alb.mulAssign(fall(0.08, 0.45, wave).mul(smoothstep(0, 0.08, wave)).mul(0.12).mul(laid).mul(k).mul(fine).add(1));
    alb.mulAssign(mix(vec3(1), vec3(0.84, 0.76, 0.8), smoothstep(0.5, 0.88, wave).mul(fall(0.9, 1, wave)).mul(laid).mul(k).mul(fine)));
    // long low drifts, paler on their backs
    const drift = sin(t.mul(0.55).add(N(wp.xz.div(71)).r.mul(5))).mul(0.5).add(0.5);
    alb.assign(mix(alb, srgb(214, 134, 86), smoothstep(0.45, 0.95, drift).mul(k).mul(0.4)));
    // between them the old crust, dark and knobbed
    const crust = float(1).sub(laid).mul(smoothstep(0.42, 0.6, N(wp.xz.div(2.1)).b)).toVar();
    alb.mulAssign(mix(vec3(1), vec3(0.82, 0.74, 0.76), crust.mul(k).mul(mid)));
  });

  on(g.cap, () => {
    const k = g.cap.mul(flat).mul(float(1).sub(road.mul(0.7))).toVar();
    // flags of the cap bed, a metre or two across, each its own grey or cream
    const p = wp.xz.add(N(wp.xz.div(9)).rg.sub(0.5).mul(0.8)).div(25).toVar();
    const flag = D(p).toVar();
    const bare = smoothstep(0.4, 0.58, N(wp.xz.div(33).add(0.07)).g).toVar();
    alb.mulAssign(flag.g.sub(0.5).mul(0.3).mul(bare).mul(k).mul(mid).add(1));
    alb.mulAssign(mix(vec3(1), vec3(0.62, 0.55, 0.6), smoothstep(0.55, 0.95, flag.r).mul(bare).mul(k).mul(mid)));
    alb.mulAssign(max(D(p.add(sun.mul(0.0016))).r.sub(flag.r), 0).mul(bare).mul(k).mul(near).mul(0.3).add(1));
    // lichen on some of them, grey-green, in rosettes
    const moss = smoothstep(0.62, 0.72, N(wp.xz.div(1.7).add(0.4)).g).mul(smoothstep(0.5, 0.62, N(wp.xz.div(12)).r)).mul(bare);
    alb.assign(mix(alb, srgb(136, 142, 112), moss.mul(k).mul(mid).mul(0.6)));
    // where no flag lies bare, thin gold earth with the pines' needles on it
    const earth = float(1).sub(bare).toVar();
    alb.assign(mix(alb, srgb(168, 112, 66), earth.mul(k).mul(0.6)));
    const s = smoothstep(0.52, 0.7, N(vec2(wp.x.mul(0.8).add(wp.z.mul(0.6)).div(0.5), wp.z.mul(0.8).sub(wp.x.mul(0.6)).div(3.1))).b);
    alb.mulAssign(mix(vec3(1), vec3(0.72, 0.58, 0.54), s.mul(earth).mul(k).mul(near).mul(0.7)));
  });

  on(g.clay, () => {
    const k = g.clay.mul(flat).mul(float(1).sub(road.mul(0.6))).toVar();
    const wet = fall(RIVER_Y + 1.2, RIVER_Y + 5.5, wp.y.add(N(wp.xz.div(17)).r.sub(0.5).mul(3))).toVar();
    // plates of dried mud: a dark crack between two, each plate's rim curled up and pale
    const p = wp.xz.add(N(wp.xz.div(7)).rg.sub(0.5).mul(0.5)).div(13.5).toVar();
    const plate = D(p).toVar();
    const sunny = D(p.add(sun.mul(0.004))).r;
    const cracked = smoothstep(0.36, 0.52, N(wp.xz.div(31).add(0.21)).g).toVar();
    alb.mulAssign(plate.g.sub(0.5).mul(0.3).mul(k).mul(mid).add(1));
    alb.mulAssign(mix(vec3(1), vec3(0.34, 0.3, 0.36), smoothstep(0.25, 0.75, plate.r).mul(cracked).mul(k).mul(near)));
    alb.mulAssign(max(sunny.sub(plate.r), 0).mul(cracked).mul(k).mul(near).mul(0.35).add(1));
    // wet by the water
    alb.mulAssign(mix(vec3(1), vec3(0.5, 0.5, 0.58), wet.mul(k)));
    gloss.assign(max(gloss, wet.mul(k).mul(0.3)));
    // pebbles the river rolled: blue-grey and round, in bars
    const bar = smoothstep(0.5, 0.62, N(wp.xz.div(15).add(0.9)).r).toVar();
    const s = D(wp.xz.div(6.2).add(0.44)).b.sub(0.5).toVar();
    const body = smoothstep(0.05, 0.11, abs(s)).mul(bar).mul(k).mul(mid);
    alb.assign(mix(alb, mix(srgb(84, 92, 112), srgb(168, 172, 180), step(0, s)), body.mul(0.85)));
  });
}
