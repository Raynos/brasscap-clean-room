// @ts-nocheck
// The render base's atmosphere: the one long sunset as node functions. Sky,
// fog, ambient and every lit material read these same values, so they always
// agree. The numbers are the room's own (src/render/atmosphere.ts); the game
// keeps writing to `atmo` there and `syncAir` carries them over each frame.
import * as THREE from 'three/webgpu';
import {
  Fn, abs, atan, clamp, dot, exp, float, floor, fract, length, max, min, mix, normalWorldGeometry, normalize, pow, select, sign, sin, smoothstep, sqrt,
  step, texture, uniform, vec2, vec3, vec4, cameraPosition, packNormalToRGB, positionWorld,
} from 'three/tsl';
import { atmo } from '../render/atmosphere';
import { noiseTexture } from '../render/noiseTex';
import { cloudTexture } from './detail';

/**
 * A look dial read from the URL while tuning (?k=exposure:0.8,fog:0.7), else
 * its default. A dial that has found its value is baked in and deleted.
 */
const dials = new Map((new URLSearchParams(location.search).get('k') ?? '').split(',').filter(Boolean).map((p) => p.split(':') as [string, string]));
export const dial = (name: string, d: number): number => (dials.has(name) ? Number(dials.get(name)) : d);

export const air = {
  sunDir: uniform(atmo.uSunDir.value),
  sunCol: uniform(atmo.uSunCol.value),
  skyCol: uniform(atmo.uSkyCol.value),
  groundCol: uniform(atmo.uGroundCol.value),
  dust: uniform(0),
  fogDensity: uniform(0.00046),
  /** game time, seconds */
  time: uniform(0),
  /** the lens (w: 1 while it follows the drifter) and his chest: timbers on the line between them are not drawn */
  lensAt: uniform(atmo.uLensAt.value),
  lensTo: uniform(atmo.uLensTo.value),
};

/** Copy the numbers the game animates (vectors and colours are shared by reference). */
export function syncAir(): void {
  air.dust.value = atmo.uDust.value;
  air.fogDensity.value = atmo.uFogDensity.value;
  air.time.value = atmo.uTime.value;
}

const noise = noiseTexture();
const cloudTex = cloudTexture();
const C = (p: any) => texture(cloudTex, p);
/** The room's tiling noise: r low, g mid, b fine, a white. */
export const N = (p: any) => texture(noise, p);
/** 1 below `a`, 0 above `b`, a < b (WGSL leaves smoothstep with reversed edges undefined). */
export const fall = (a: any, b: any, x: any) => float(1).sub(smoothstep(a, b, x));
/** An sRGB byte colour as a linear constant. */
export const srgb = (r: number, g: number, b: number) => vec3(Math.pow(r / 255, 2.2), Math.pow(g / 255, 2.2), Math.pow(b / 255, 2.2));

/** 1 toward the sun's compass bearing, 0 directly away. */
export const sunAz = Fn(([d]: any) => clamp(dot(normalize(d.xz.add(1e-5)), normalize(air.sunDir.xz)).mul(0.5).add(0.5), 0, 1));

/**
 * The air in a dust storm: peach dust with the low sun in it, brighter toward the sun. One colour
 * for sky, haze and cloud. (As three near-alike tans it came out olive, and the clouds kept their
 * clear-evening purple, so a gap in a wall showed a different day.)
 */
// (and it rolls: great soft masses of it, lighter and darker, drift across; one even tone was a wall)
const stormCol = (k: any, d: any) => {
  const roll = C(d.xz.div(abs(d.y).add(0.7)).mul(0.3).add(vec2(air.time.mul(0.012), 0.3)));
  return vec3(1.0, 0.5, 0.3).mul(k.mul(0.55).add(0.68)).mul(roll.r.mul(0.7).add(roll.g.mul(0.3)).mul(0.62).add(0.7));
};

/** Colour of the sky right at the horizon in direction d. */
export const horizon = Fn(([d]: any) => {
  const az = sunAz(d);
  const c = mix(vec3(0.4, 0.25, 0.4), vec3(0.95, 0.44, 0.33), smoothstep(0.05, 0.62, az)).toVar();
  c.assign(mix(c, vec3(1.55, 0.72, 0.2), pow(az, 4)));
  return mix(c, stormCol(az.mul(az), d), air.dust.mul(0.85));
});

/** Sky radiance for a direction (no sun disc, clouds or far country). */
export const skyCol = Fn(([d]: any) => {
  const h = max(d.y, 0);
  const az = sunAz(d);
  const hor = horizon(d);
  // The top of the sky is dusk lavender, not night indigo: all twelve outdoor targets paint it a warm
  // pink-violet about as light as the rock, and a deep blue lid made every frame heavier than its target.
  const mid = mix(vec3(0.4, 0.26, 0.5), vec3(0.98, 0.38, 0.36), pow(az, 1.4));
  const zen = mix(vec3(0.15, 0.115, 0.34), vec3(0.27, 0.15, 0.36), az).mul(1.3);
  const c = mix(hor, mid, smoothstep(0, dial('skymid', 0.12), h)).toVar();
  c.assign(mix(c, zen, smoothstep(0.12, dial('skyzen', 0.7), h)));
  const sd = max(dot(d, air.sunDir), 0);
  // the glow round the sun stays orange: any brighter and the tone curve bleaches a quarter of the sky to cream
  c.addAssign(vec3(1.4, 0.52, 0.14).mul(pow(sd, 7)).mul(0.12));
  c.addAssign(vec3(2.4, 0.95, 0.24).mul(pow(sd, 60)).mul(0.3));
  return mix(c, stormCol(az.mul(az).add(pow(sd, 3).mul(0.4)), d), air.dust.mul(0.85));
});

/**
 * Aerial perspective: rgb is the haze colour, a how much of it lies between
 * the eye and the point. A thin evening haze everywhere plus dust that hangs
 * low in the canyon; gold where the sun reaches it, violet in shadow.
 */
export const fogAmount = Fn(([wp, cam]: any) => {
  const v = wp.sub(cam);
  const dist = length(v);
  const d = v.div(max(dist, 1e-4));
  const far = max(dist.sub(12), 0);
  const od = air.fogDensity.mul(dial('fog', 0.45)).add(air.dust.mul(dial('dustfog', 0.007))).mul(far).toVar();
  const H = 46;
  const dy = d.y.mul(dist);
  const t = select(abs(dy).greaterThan(0.01), dy.div(H), float(1));
  const k = select(abs(dy).greaterThan(0.01), float(1).sub(exp(t.negate())).div(t), float(1));
  od.addAssign(air.fogDensity.mul(3.3 * dial('fog', 0.45)).mul(exp(max(cam.y.sub(8), -30).div(H).negate())).mul(far).mul(k));
  const f = float(1).sub(exp(od.negate()));
  const az = sunAz(d);
  const sd = max(dot(d, air.sunDir), 0);
  const midY = cam.y.add(dy.mul(0.5));
  const lit = smoothstep(30, 240, midY).mul(0.8).add(0.2);
  // away from the sun the haze is warm dust, not violet mist: the targets keep a far mesa orange
  const gold = mix(vec3(0.7, 0.4, 0.25), vec3(1.0, 0.54, 0.2), pow(az, 2.2));
  const col = mix(vec3(0.44, 0.27, 0.32), gold, lit.mul(az.mul(0.7).add(0.3))).toVar();
  col.addAssign(vec3(1.3, 0.65, 0.2).mul(pow(sd, 12)).mul(0.3).mul(lit));
  col.assign(mix(col, horizon(d).mul(0.92), smoothstep(350, 2600, dist)));
  col.assign(mix(col, stormCol(az.mul(az), d), air.dust.mul(0.85)));
  // (never whole: the far side of a chasm or a mesa on the skyline keeps a little of its own red and
  // its beds, where fogged to the full it was a flat card of one tone)
  return vec4(col, clamp(f, 0, 0.86));
});

/**
 * What a solid surface writes for the occlusion pass: its normal, veiled by the haze in front of
 * it (the alpha; see the frame in gfx.ts). Occlusion is laid over the finished picture, and it drew
 * its creases at full strength on rock that the haze or a dust storm had all but hidden.
 */
export const veiledNormal = (n: any) => {
  const veil = fogAmount(positionWorld, cameraPosition).a.min(0.98);
  return vec4(packNormalToRGB(n).mul(float(1).sub(veil)), veil);
};

/**
 * One rank of far country: x how high the skyline stands in direction dxz (0 to 1), y a number of
 * that mesa's own, z where across the mesa this is (-1 one edge, 1 the other). Each of `cells`
 * bearings round the horizon holds a mesa, a butte or nothing: its own breadth and height, cliffs
 * on a talus skirt, one shoulder a step lower. (Cut from one band of noise at one level, a rank
 * was the same long slab in every view, a wall of one tone standing on the horizon.)
 */
const mesaRank = (dxz: any, cells: number, seed: number) => {
  const u = atan(dxz.y, dxz.x).mul(cells / (2 * Math.PI));
  const c = floor(u);
  const cw = c.sub(floor(c.div(cells)).mul(cells));
  const r = (o: number) => fract(sin(cw.mul(12.9898).add(seed * 7.13 + o)).mul(43758.5453));
  const r1 = r(0.3);
  const r2 = r(3.1);
  const r3 = r(7.7);
  const r4 = r(11.9);
  const butte = step(0.6, r2);
  const wd = mix(mix(float(0.1), float(0.3), r3), mix(float(0.03), float(0.07), r3), butte);
  const H = mix(mix(float(0.42), float(0.8), r4), mix(float(0.5), float(1), r4), butte);
  const x = fract(u).sub(0.5).sub(r(5.3).sub(0.5).mul(0.14));
  const ax = abs(x);
  const cliff = clamp(wd.sub(ax).div(mix(float(0.012), float(0.02), butte)), 0, 1);
  const step1 = float(1).sub(step(wd.mul(0.5), x.mul(sign(r1.sub(0.5)))).mul(r4.mul(0.25).add(0.08)));
  const skirt = clamp(wd.mul(1.35).add(0.03).sub(ax).div(wd.mul(0.35).add(0.03)), 0, 1).mul(0.2);
  const h = max(cliff.mul(step1), skirt).mul(H).mul(step(0.38, r1));
  return vec3(h, r3, x.div(wd));
};

/** The whole sky as a background node: sun, streaked cloud, stars, three ranks of far mesas. */
/**
 * Cloud shadow on the ground: 1 in the open, less under a cloud. One read of the same field the sky's
 * low deck is drawn from, laid out as a sheet 700 m up and drifting with it, so patches of shade a
 * hundred metres or so across cross the mesa with the wind.
 */
export const cloudShade = Fn(([wp]: any) => {
  const s = normalize(air.sunDir.xz);
  const p = wp.xz.add(air.sunDir.xz.div(max(air.sunDir.y, 0.05)).mul(float(700).sub(wp.y))).div(260);
  const q = vec2(dot(p, s), dot(p, vec2(s.y.negate(), s.x)));
  const den = C(q.mul(vec2(0.42, 0.6)).add(vec2(air.time.mul(0.006), 0.31))).r;
  // (only as far as the screen can draw it: a few kilometres out a pixel of the plain covers the
  // whole map)
  const near = fall(1200, 4200, length(wp.sub(cameraPosition)));
  return float(1).sub(mix(float(0.22), smoothstep(0.52, 0.68, den), near).mul(dial('cshade', 0.5)));
});

export const skyBackground = Fn(() => {
  const d = normalize(normalWorldGeometry);
  const az = sunAz(d);
  const col = skyCol(d).toVar();
  // stars, only high and away from the sun
  const sp = d.mul(190);
  const cell = floor(sp);
  const rnd = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
  const star = step(0.9975, rnd).mul(fall(0.15, 0.5, length(fract(sp).sub(0.5))));
  const tw = sin(air.time.mul(2).add(rnd.mul(90))).mul(0.3).add(0.7);
  col.addAssign(vec3(1.2, 1.15, 1.4).mul(star).mul(tw).mul(smoothstep(0.3, 0.8, d.y)).mul(float(1).sub(az)).mul(0.9));
  // the sun
  const sd = dot(d, air.sunDir);
  // (a small hot disc: at 2.5 degrees across it was a pale plate in the haze, the targets paint a point)
  const disc = smoothstep(0.99966, 0.9998, sd);
  col.addAssign(vec3(34, 20, 7).mul(disc));
  col.addAssign(vec3(5, 2.4, 0.7).mul(pow(max(sd, 0), 900)));
  // Evening cloud in two decks. The low deck is separate puffs with hard, torn edges, a little
  // longer along the wind; the sun, almost level, lights the side of each puff that faces it and
  // its thin fringe, and leaves the body mauve. The high deck is thin fibres that only catch colour.
  const s = normalize(air.sunDir.xz);
  const t = air.time.mul(0.0022);
  const deck = (lift: number, sx: number, sy: number, speed: number, off: number) => {
    const p = d.xz.div(max(d.y, 0.0).add(lift));
    const q = vec2(dot(p, s), dot(p, vec2(s.y.negate(), s.x)));
    const warp = C(q.mul(vec2(sx * 0.31, sy * 0.27)).add(vec2(t.mul(speed * 0.4), off))).b.sub(0.5);
    return q.mul(vec2(sx, sy)).add(vec2(t.mul(speed), warp.mul(0.22).add(off)));
  };
  const field = (uv: any) => {
    const a = C(uv).r;
    const w = C(uv.mul(vec2(2.6, 3.4)).add(vec2(0.31, 0.17))).g;
    const f = C(uv.mul(vec2(7.3, 9.1)).add(vec2(0.11, 0.53))).r;
    return a.mul(0.56).add(w.mul(0.3)).add(f.mul(0.14));
  };
  // (drawn out across the line to the sun, four times as long as deep: evening cloud lies in thin
  // bars, and as round puffs with dark hearts it read as blots)
  const uv = deck(0.4, 0.8, 0.33, 1, 0);
  const den = field(uv);
  const th = dial('cloud', 0.5) - 0.02;
  const cover = smoothstep(th, th + 0.09, den);
  const body = smoothstep(th + 0.02, th + 0.22, den);
  // how much cloud lies between this point and the sun: two more looks at the field, nearer the
  // sun. The side toward it is thin that way and takes the gold; the heart and the far side are
  // behind the whole mass and stay mauve. (Lit by a single step it was all one cream, a paper shape.)
  const thick = max(field(uv.add(vec2(0.03, 0.0))).sub(th), 0).add(max(field(uv.add(vec2(0.085, 0.006))).sub(th), 0));
  const light = exp(thick.mul(-22)).mul(float(1).sub(body.mul(0.35)));
  const glow = pow(max(sd, 0), 6);
  // (the paintings' clouds average 241,168,132; ours, all rose, 196,123,139)
  const litC = mix(vec3(1.15, 0.6, 0.52), vec3(1.75, 0.95, 0.46), pow(az, 1.2));
  const darkC = mix(mix(vec3(0.3, 0.2, 0.42), vec3(0.62, 0.29, 0.38), pow(az, 1.2)), skyCol(d), 0.3);
  const cl = mix(darkC, litC, light).add(vec3(2.4, 1.1, 0.35).mul(glow).mul(float(1).sub(body)));
  // high fibres
  // (short and broken: drawn ten times longer than wide they ran ruler-straight across a phone's tall
  // sky and read as searchlight beams)
  const hi = C(deck(0.22, 0.11, 0.24, 0.6, 0.4)).g.mul(0.55).add(C(deck(0.22, 0.3, 0.66, 0.8, 0.7)).g.mul(0.45));
  const hiA = smoothstep(0.52, 0.84, hi).mul(smoothstep(0.03, 0.25, d.y)).mul(0.46);
  col.assign(mix(col, mix(vec3(0.8, 0.34, 0.5), vec3(1.7, 0.75, 0.36), pow(az, 2)), hiA));
  // Evening cumulus in three ranks toward the horizon. Each cloud is a heap of round lobes standing
  // on one level base: a lobe's crown takes the low sun as cream and gold, its underside and the
  // base stay mauve. The paintings' skies are built of these; with only the torn puffs overhead
  // ours was a flat pink with a few slanted wisps. (Laid by compass bearing in a whole number of
  // cells round the sky, so no seam. Drawn first as a height line over the base they were mountain
  // ranges, whatever the noise: a cloud's outline is circles, and a height line has none.)
  const brg = atan(d.z, d.x).mul(1 / (2 * Math.PI));
  const C0 = (p: any) => texture(cloudTex, p, float(0));
  const lobeRnd = (x: any, o: number) => fract(sin(x.mul(12.9898).add(o)).mul(43758.5453));
  const heapTh = dial('heap', 0.46);
  for (let k = 0; k < 3; k++) {
    const N = [120, 80, 48][k];
    const w = (2 * Math.PI) / N;
    const y0 = [0.05, 0.105, 0.2][k];
    const u = brg.mul(N).add(t.mul(N * 0.02 * (1 + k * 0.5))).add(k * 13.7);
    const c0 = floor(u);
    const best = float(-1).toVar();
    for (let jj = -1; jj <= 1; jj++) {
      const cell = c0.add(jj);
      const cw = cell.sub(floor(cell.div(N)).mul(N));
      const m = smoothstep(heapTh, heapTh + 0.16, C0(vec2(cw.add(0.5).div(N), 0.13 + k * 0.31)).r);
      const r = m.mul(lobeRnd(cw, k * 7.1 + 1.3).mul(0.75).add(0.45)).mul(w);
      const cx = cell.add(0.5).add(lobeRnd(cw, k * 3.7 + 5.1).sub(0.5).mul(0.5));
      for (let l = 0; l < 2; l++) {
        // (the second lobe is smaller and rides the first one's shoulder)
        const rr = l ? r.mul(0.62) : r;
        const lx = l ? cx.add(lobeRnd(cw, k * 5.3 + 9.7).sub(0.5).mul(0.8)) : cx;
        const ly = l ? r.mul(0.95).add(y0) : r.mul(0.3).add(y0);
        const dx = u.sub(lx).mul(w);
        const dy = d.y.sub(ly);
        const sj = float(1).sub(length(vec2(dx, dy)).div(max(rr, 1e-4)));
        best.assign(max(best, sj));
      }
    }
    // (a little noise on the edge, so a heap is lumpy and not a row of clean circles; and no bright
    // line round each lobe: outlined, they were soap bubbles)
    const lump = C0(vec2(brg.mul(24).add(t.mul(0.5)), d.y.mul(4).add(k * 0.37))).r.sub(0.5).mul(0.6)
      .add(C0(vec2(brg.mul(72).add(t.mul(0.9)), d.y.mul(12).add(k * 0.61))).r.sub(0.5).mul(0.3));
    const inside = smoothstep(0, 0.1, best.add(lump.mul(smoothstep(-0.45, 0.05, best)))).mul(smoothstep(0, 0.004 + k * 0.002, d.y.sub(y0)));
    // (lit by height in the heap and by the noise, never by which lobe this is: shaded lobe by lobe,
    // every lobe's lower arc was drawn across the cloud, and it was a pile of discs)
    const bill = C0(vec2(brg.mul(40).add(t.mul(0.7)), d.y.mul(7).add(k * 0.23))).r.sub(0.5);
    const lightK = clamp(clamp(d.y.sub(y0).div(w * 1.3), 0, 1).mul(0.95).add(lump.mul(0.7)).add(bill.mul(0.5)).sub(0.02), 0, 1);
    const warm = pow(az, 1.2);
    const under = mix(vec3(0.4, 0.24, 0.47), vec3(0.78, 0.36, 0.4), warm);
    const mid = mix(vec3(0.98, 0.47, 0.46), vec3(1.3, 0.6, 0.4), warm);
    const top = mix(vec3(1.48, 0.8, 0.46), vec3(1.9, 1.0, 0.42), warm);
    const heap = mix(mix(under, mid, smoothstep(0, 0.5, lightK)), top, smoothstep(0.45, 1, lightK));
    col.assign(mix(col, mix(heap, stormCol(az.mul(az), d), air.dust.mul(0.85)), inside.mul(0.95).mul(float(1).sub(disc.mul(0.6)))));
  }
  const clA = cover.mul(smoothstep(0.008, 0.1, d.y)).mul(0.96);
  // (in a storm a cloud is a paler or darker patch of the same dust)
  const clS = mix(cl, stormCol(az.mul(az), d).mul(light.mul(0.3).add(0.85)), air.dust.mul(0.85));
  col.assign(mix(col, clS, clA.mul(float(1).sub(disc.mul(0.6)))));
  // far country
  const dxz = normalize(d.xz.add(1e-5));
  const hz = horizon(d);
  const el = d.y;
  const sunSide = sign(dxz.x.mul(air.sunDir.z).sub(dxz.y.mul(air.sunDir.x)));
  for (let i = 0; i < 3; i++) {
    const mr = mesaRank(dxz, [41, 29, 19][i], 3.7 + i * 11.3);
    const h = mr.x;
    const top = h.mul(0.11).mul(0.5 + i * 0.25).sub(0.001);
    const m = fall(top.sub(0.0012), top.add(0.0012), el).mul(step(0.0005, h));
    // A far mesa has faces and beds like a near one: the end of it that is toward the sun is lit
    // and the other in shade, upright faces break each, and two pale beds run across at heights
    // of that mesa's own. (As one flat tone each rank was a paper cut-out; with the same two
    // stripes on every one they were all from one mould. The haze still thins it with distance.)
    const hN = el.div(0.11 * (0.5 + i * 0.25));
    const face = smoothstep(0.1, 0.9, sin(dxz.x.mul(83 + i * 17).add(dxz.y.mul(47)).add(i * 2.1)).mul(sin(dxz.y.mul(31 + i * 9).sub(dxz.x.mul(19)))).mul(0.5).add(0.5));
    const lit = clamp(smoothstep(-0.7, 0.7, mr.z.mul(sunSide)).mul(0.7).add(face.mul(0.3)), 0, 1);
    const bedAt = mr.y.sub(0.5).mul(0.16);
    const bed = float(1).sub(smoothstep(0.012, 0.03, abs(hN.sub(bedAt.add(0.3))))).mul(0.55)
      .add(float(1).sub(smoothstep(0.008, 0.022, abs(hN.sub(bedAt.mul(-1.4).add(0.5))))).mul(0.4))
      .mul(step(top.mul(0.24), el));
    const rock0 = mix(vec3(0.2, 0.09, 0.13), vec3(0.42, 0.16, 0.1), az).mul(mr.y.mul(0.24).add(0.88));
    const rock = mix(rock0.mul(mix(vec3(0.66, 0.62, 0.88), vec3(1.45, 1.24, 1.02), lit)), vec3(0.95, 0.7, 0.6), bed);
    const mc = mix(rock, hz, 0.86 - i * 0.2).add(vec3(1.3, 0.6, 0.2).mul(pow(az, 6)).mul(smoothstep(top.sub(0.012), top, el)).mul(0.22));
    col.assign(mix(col, mc, m));
  }
  // below the horizon: the desert floor lost in dust
  const floorCol = mix(hz.mul(vec3(0.62, 0.5, 0.56)), hz.mul(vec3(0.3, 0.22, 0.34)), fall(-0.4, 0.0, el));
  // just under the horizon the floor is the far desert's own hazed colour: the desert's sheet stops
  // 30 km out, a hair short of the horizon, and a darker floor showed there as a hard line
  const lip = mix(floorCol, hz.mul(0.92), smoothstep(-0.03, -0.004, el));
  col.assign(mix(col, lip, fall(-0.002, 0.002, el)));
  return col;
});

export { THREE };
