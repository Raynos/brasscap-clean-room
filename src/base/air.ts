// @ts-nocheck
// The render base's atmosphere: the one long sunset as node functions. Sky,
// fog, ambient and every lit material read these same values, so they always
// agree. The numbers are the room's own (src/render/atmosphere.ts); the game
// keeps writing to `atmo` there and `syncAir` carries them over each frame.
import * as THREE from 'three/webgpu';
import {
  Fn, If, abs, atan, clamp, dot, exp, float, floor, fract, length, max, min, mix, normalWorldGeometry, normalize, pow, select, sign, sin, smoothstep, sqrt, tanh,
  step, texture, vec2, vec3, vec4, cameraPosition, packNormalToRGB, positionWorld,
} from 'three/tsl';
import { atmo } from '../render/atmosphere';
import { noiseTexture } from '../render/noiseTex';
import { cloudTexture } from './detail';
import { lighting } from '../render/lit';
import { pickLayers } from '../world/haze';
import { wide } from './wide';

export const air = {
  sunDir: wide(atmo.uSunDir.value),
  sunCol: wide(atmo.uSunCol.value),
  skyCol: wide(atmo.uSkyCol.value),
  groundCol: wide(atmo.uGroundCol.value),
  dust: wide(0),
  /** The same between the eye and what it sees: none where the eye is under rock, for no wind blows there. */
  dustHere: wide(0),
  /** How far dust that no sun reaches is violet, and not the storm's amber (atmosphere.ts `uDustCool`). */
  dustCool: wide(0),
  fogDensity: wide(0.00046),
  /** The gust (atmosphere.ts `uGust`), and the same where the eye is. */
  gust: wide(0),
  gustHere: wide(0),
  /** game time, seconds */
  time: wide(0),
  /** the lens (w: 1 while it follows the drifter) and his chest: timbers on the line between them are not drawn */
  lensAt: wide(atmo.uLensAt.value),
  lensTo: wide(atmo.uLensTo.value),
  /** what the camera director wants out of the picture (atmosphere.ts `uLensFade`) */
  lensFade: wide(atmo.uLensFade.value),
  /** ...and what stays in it: the ground he stands on (`uLensFoot`) */
  lensFoot: wide(atmo.uLensFoot.value),
};

/** How many of the hand-placed layers of haze are drawn at once (gfx.ts sets it, before any material is built). */
export const haze = { layers: 5 };
/** Those layers: the heart and how thick (w), and one over the size with how much it counts (w). */
const beds = Array.from({ length: 5 }, () => ({ at: wide(new THREE.Vector4()), inv: wide(new THREE.Vector4(1, 1, 1, 0)), lit: wide(0) }));
/** r: the height the sun reaches down to over each column of the country, g: the ground there (world/haze.ts `sunLine`). */
const lineDummy = new THREE.DataTexture(new Float32Array([-1000, -1000, 0, 0]), 1, 1, THREE.RGFormat, THREE.HalfFloatType);
lineDummy.image.data = new Uint16Array([THREE.DataUtils.toHalfFloat(-1000), THREE.DataUtils.toHalfFloat(-1000)]);
lineDummy.needsUpdate = true;
const sunLineMap = texture(lineDummy);
const lineO = wide(new THREE.Vector2());
const lineInv = wide(new THREE.Vector2(1, 1));
const lineAt = (p: any) => sunLineMap.sample(p.xz.sub(lineO).mul(lineInv)).level(0).rg;
/** How high a place on a wall stands over the ground before it, metres; far more than any wall where there is no level ground seven metres out. */
export const overGround = (p: any, n: any) => {
  const g = lineAt(p.add(vec3(n.x, 0, n.z).div(max(length(n.xz), 0.05)).mul(7))).g;
  return p.y.sub(g);
};
/** Whether the air at a point has the sun in it: 1, or 0 where some mesa stands in the way. */
export const airLit = (p: any) => smoothstep(-7, 9, p.y.sub(lineAt(p).r));

/** The same answer for one point on the CPU: well inside the shade of a mesa, however far off it stands. */
export function inMesaShade(x: number, y: number, z: number): boolean {
  const img: any = (lighting.uSunLine.value as any)?.image;
  if (!img) return false;
  const i = Math.floor((x - lighting.uSunLineO.value.x) * lighting.uSunLineInv.value.x * img.width);
  const j = Math.floor((z - lighting.uSunLineO.value.y) * lighting.uSunLineInv.value.y * img.height);
  if (i < 0 || j < 0 || i >= img.width || j >= img.height) return false;
  return THREE.DataUtils.fromHalfFloat(img.data[(j * img.width + i) * 2]) > y + 2;
}

const picked: any[] = [];
/** Choose the layers of haze that count from the eye. */
export function placeHaze(eye: THREE.Vector3): void {
  pickLayers(eye.x, eye.y, eye.z, haze.layers, picked);
  beds.forEach((b, i) => {
    const p = picked[i];
    if (!p) return void (b.inv.value.w = 0);
    const { at, r, thick } = p.layer;
    b.at.value.set(at[0], at[1], at[2], thick / (Math.sqrt(Math.PI) * Math.min(r[0], r[2])));
    b.inv.value.set(1 / r[0], 1 / r[1], 1 / r[2], p.k);
    b.lit.value = p.layer.lit ?? 0;
  });
}

/** Copy the numbers the game animates (vectors and colours are shared by reference). `open`: 0 with the eye under rock, 1 in the open. */
export function syncAir(open = 1): void {
  const line = lighting.uSunLine.value;
  if (line && sunLineMap.value !== line) {
    sunLineMap.value = line;
    lineO.value.copy(lighting.uSunLineO.value);
    lineInv.value.copy(lighting.uSunLineInv.value);
  }
  air.dust.value = atmo.uDust.value;
  air.dustHere.value = atmo.uDust.value * open;
  air.dustCool.value = atmo.uDustCool.value;
  air.gust.value = atmo.uGust.value;
  air.gustHere.value = atmo.uGust.value * open;
  air.fogDensity.value = atmo.uFogDensity.value;
  air.time.value = atmo.uTime.value;
}

const C = (p: any) => texture(cloudTexture(), p);
/** The room's tiling noise: r low, g mid, b fine, a white. */
export const N = (p: any) => texture(noiseTexture(), p);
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
// (`sun`: whether the sun gets to it. In a mesa's shade only the top of the sky does, and it is violet.)
const stormCol = (k: any, d: any, sun: any = null) => {
  const roll = C(d.xz.div(abs(d.y).add(0.7)).mul(0.3).add(vec2(air.time.mul(0.012), 0.3)));
  const lit = vec3(1.0, 0.5, 0.3).mul(k.mul(0.55).add(0.68));
  return (sun ? mix(vec3(0.36, 0.2, 0.33), lit, sun) : lit).mul(roll.r.mul(0.7).add(roll.g.mul(0.3)).mul(0.62).add(0.7));
};

/** `c` with the storm laid over it, and no look at the storm on a clear evening. */
const stormed = (c: any, k: any, d: any) => {
  const out = vec3(c).toVar();
  If(air.dust.greaterThan(0.001), () => {
    out.assign(mix(out, stormCol(k, d), max(air.dust.mul(0.85), air.gust.mul(0.98))));
  });
  return out;
};

/** Colour of the sky right at the horizon in direction d. */
export const horizon = Fn(([d]: any) => {
  const az = sunAz(d);
  const c = mix(vec3(0.4, 0.25, 0.4), vec3(0.95, 0.44, 0.33), smoothstep(0.05, 0.62, az)).toVar();
  // (the gold keeps close about the sun: spread a quarter of the way round it was a yellow strip)
  c.assign(mix(c, vec3(1.5, 0.74, 0.27), pow(az, 7)));
  return stormed(c, az.mul(az), d);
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
  const c = mix(hor, mid, smoothstep(0, 0.12, h)).toVar();
  c.assign(mix(c, zen, smoothstep(0.12, 0.7, h)));
  const sd = max(dot(d, air.sunDir), 0);
  // the glow round the sun stays orange: any brighter and the tone curve bleaches a quarter of the sky to cream
  c.addAssign(vec3(1.4, 0.52, 0.14).mul(pow(sd, 7)).mul(0.12));
  c.addAssign(vec3(2.4, 0.95, 0.24).mul(pow(sd, 60)).mul(0.3));
  return stormed(c, az.mul(az).add(pow(sd, 3).mul(0.4)), d);
});

/** The way the storm goes over the ground (the game's puffs and smoke drift the same way), and across it. */
const GALE = vec2(0.944, 0.33);
const ACROSS = vec2(-0.33, 0.944);
/**
 * The storm's dust between the eye and `dist` metres along `d`: rgb the light of it, a what still gets
 * through. Four sheets of billows, one behind another at 12, 27, 60 and 135 m, each let in only where
 * the view goes past it, so what stands fifteen metres off has dust blowing across it and what stands
 * forty off is a shape. A billow is pale on the side toward the sun and brown at its heart. (It was one
 * even veil that thickened with distance: at fifteen metres nothing, at a hundred an orange wall.)
 */
const SHEETS = [[12, 0.42, 11], [27, 0.62, 19], [60, 0.8, 34], [135, 1.0, 66]];
const billows = (cam: any, d: any, dist: any, dust: any = air.dust) => {
  const light = vec3(0).toVar();
  const left = float(1).toVar();
  const k = sunAz(d);
  const pale = mix(vec3(0.98, 0.5, 0.29), vec3(1.6, 0.86, 0.42), k.mul(k));
  const deep = mix(vec3(0.42, 0.2, 0.17), vec3(0.66, 0.29, 0.16), k);
  // low dust is thick, and overhead it thins to the sky
  const low = fall(0.05, 0.85, d.y).mul(0.75).add(0.25);
  SHEETS.forEach(([at, much, size], i) => {
    const p = cam.add(d.mul(at));
    const q = vec2(dot(p.xz, GALE).sub(air.time.mul(9 - i)), p.y.mul(1.35).add(dot(p.xz, ACROSS).mul(0.5))).div(size * 3.2).add(i * 0.37);
    const n = C(q).level(0).r.mul(0.58).add(C(q.mul(vec2(2.1, 3.1)).add(0.21)).level(0).g.mul(0.42));
    const up = C(q.add(vec2(-0.045, 0.06))).level(0).r;
    const mass = smoothstep(0.4, 0.66, n);
    const lit = clamp(n.sub(up).mul(3).add(0.6).sub(mass.mul(0.3)), 0, 1);
    const a = float(1).sub(exp(mass.mul(much * 1.5).add(much * 0.16).mul(low).mul(dust).mul(smoothstep(at * 0.7, at * 1.25, dist)).negate()));
    const sun = mix(float(1), airLit(p), air.dustCool);
    light.addAssign(mix(mix(vec3(0.17, 0.095, 0.17), deep, sun), mix(vec3(0.46, 0.26, 0.4), pale, sun), lit).mul(a).mul(left));
    left.mulAssign(float(1).sub(a));
  });
  return vec4(light, left);
};

/**
 * Aerial perspective: rgb is the haze colour, a how much of it lies between
 * the eye and the point. A thin evening haze everywhere, dust that hangs low in the canyon, and the
 * layers placed by hand (world/haze.ts); gold where the sun reaches it, violet where a mesa stands
 * between it and the sun, so the great shadows are seen in the air as well as on the ground.
 */
const fogOf = Fn(([wp, cam]: any) => {
  const v = wp.sub(cam);
  const dist = length(v).toVar();
  const d = v.div(max(dist, 1e-4)).toVar();
  const far = max(dist.sub(12), 0);
  const od = air.fogDensity.mul(0.45).add(air.dustHere.mul(0.005)).mul(far).toVar();
  const H = 46;
  const dy = d.y.mul(dist);
  const t = select(abs(dy).greaterThan(0.01), dy.div(H), float(1));
  const k = select(abs(dy).greaterThan(0.01), float(1).sub(exp(t.negate())).div(t), float(1));
  // two looks along the way for the shadow of a mesa in the air
  const way = min(dist, 640);
  const sun = airLit(cam.add(d.mul(way.mul(0.36)))).add(airLit(cam.add(d.mul(way.mul(0.78))))).mul(0.5).toVar();
  // (air with no sun in it is dark, and hides less: at one thickness everywhere the shaded floor of
  // the canyon was a grey wash with no red left in the rock)
  od.addAssign(air.fogDensity.mul(1.485).mul(exp(max(cam.y.sub(8), -30).div(H).negate())).mul(far).mul(k).mul(sun.mul(0.5).add(0.5)));
  const az = sunAz(d);
  const sd = max(dot(d, air.sunDir), 0);
  const midY = cam.y.add(dy.mul(0.5));
  const lit = smoothstep(30, 240, midY).mul(0.8).add(0.2).mul(sun.mul(0.6).add(0.4));
  // away from the sun the haze is warm dust, not violet mist: the targets keep a far mesa orange
  const gold = mix(vec3(0.7, 0.4, 0.25), vec3(1.0, 0.54, 0.2), pow(az, 2.2)).toVar();
  const col = mix(mix(vec3(0.34, 0.165, 0.215), vec3(0.44, 0.27, 0.32), sun), gold, lit.mul(az.mul(0.7).add(0.3))).toVar();
  col.addAssign(vec3(1.3, 0.65, 0.2).mul(pow(sd, 12)).mul(0.3).mul(lit));
  If(dist.greaterThan(350), () => {
    col.assign(mix(col, horizon(d).mul(0.92).mul(mix(vec3(0.86, 0.62, 0.72), vec3(1), sun)), smoothstep(350, 2600, dist)));
  });
  // The layers laid by hand. Each is a flattened round heap, and what of it lies along the way has an
  // exact answer: no marching. (`tanh` stands in for the error function, two parts in a hundred off.)
  const thick = od.toVar();
  const sum = col.mul(od).toVar();
  for (let i = 0; i < haze.layers; i++) {
    const { at, inv, lit: held } = beds[i];
    const o = cam.sub(at.xyz).mul(inv.xyz);
    const e = d.mul(inv.xyz);
    const a = max(dot(e, e), 1e-7);
    const b = dot(o, e).div(a);
    const s = sqrt(a);
    // (held to 4: past that the answer is 1, and some GPUs' own `tanh` of a big number is not a number)
    const upTo = (x: any) => tanh(clamp(x.mul(s).mul(1.2), -4, 4));
    const runs = max(upTo(dist.add(b)).sub(upTo(b)), 0);
    const much = exp(max(dot(o, o).sub(b.mul(b).mul(a)), 0).negate()).mul(runs).mul(Math.sqrt(Math.PI) / 2).div(s).mul(at.w).mul(inv.w).toVar();
    // (most of the picture has only one or two of the layers before it: the rest are not looked up)
    If(much.greaterThan(0.0004), () => {
      const heart = cam.add(d.mul(clamp(b.negate(), 0, dist)));
      const drift = C(heart.xz.div(170).add(vec2(air.time.mul(0.0016), i * 0.23))).level(0).r.mul(1.5).add(0.25);
      const tau = much.mul(drift);
      thick.addAssign(tau);
      sum.addAssign(mix(vec3(0.34, 0.17, 0.25), mix(vec3(1.0, 0.44, 0.24), vec3(1.4, 0.6, 0.25), az.mul(az)), max(airLit(heart), held)).mul(tau));
    });
  }
  col.assign(sum.div(max(thick, 1e-5)));
  // (never whole: the far side of a chasm or a mesa on the skyline keeps a little of its own red and
  // its beds, where fogged to the full it was a flat card of one tone)
  const f = clamp(float(1).sub(exp(thick.negate())), 0, 0.86).toVar();
  If(air.dustHere.greaterThan(0.004), () => {
    // sand streams over the ground in long low ribbons, faster than the dust above it
    const g = dot(wp.xz, GALE);
    const c = dot(wp.xz, ACROSS);
    const off = max(wp.y.sub(lineAt(wp).g), 0);
    const snake = smoothstep(0.5, 0.74, C(vec2(g.sub(air.time.mul(13)).div(26), c.div(3.4).add(C(wp.xz.div(40)).level(0).g))).level(0).r);
    const sand = snake.mul(exp(off.mul(-2.4))).mul(smoothstep(2, 9, dist)).mul(air.dustHere).mul(0.5);
    const base = stormCol(az.mul(az), d, mix(float(1), sun, air.dustCool));
    col.assign(mix(col, base, air.dustHere.mul(0.85)));
    col.assign(mix(col, base.mul(1.18), sand.div(max(sand.add(f), 1e-4))));
    f.assign(float(1).sub(float(1).sub(f).mul(float(1).sub(sand))));
    // (the gust: past forty metres it is a wall, of the sky's own colour there)
    const wall = float(1).sub(exp(max(dist.sub(9), 0).mul(-0.11).mul(air.gustHere)));
    col.assign(mix(col, base, wall));
    f.assign(max(f, wall));
    const b = billows(cam, d, dist, air.dustHere);
    const all = float(1).sub(b.a.mul(float(1).sub(f)));
    col.assign(b.rgb.add(col.mul(f).mul(b.a)).div(max(all, 1e-4)));
    f.assign(min(all, 0.985));
  });
  return vec4(col, f);
});

/** The haze before the surface being drawn, worked out once a pixel: the colour and the occlusion pass's veil both ask for it. */
const fogHere = fogOf(positionWorld, cameraPosition).toVar('fogHere');
export const fogAmount = (wp: any, cam: any) => (wp === positionWorld && cam === cameraPosition ? fogHere : fogOf(wp, cam));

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
  return float(1).sub(mix(float(0.22), smoothstep(0.52, 0.68, den), near).mul(0.5));
});

/** The whole sky as a background node: sun, streaked cloud, stars. (The far mesas are real: farmat.ts.) */
export const skyBackground = Fn(() => {
  const d = normalize(normalWorldGeometry);
  const az = sunAz(d).toVar();
  const clear = skyCol(d).toVar();
  const col = clear.toVar();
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
  const den = float(0).toVar();
  const light = float(1).toVar();
  const th = 0.48;
  const cover = smoothstep(th, th + 0.09, den);
  const body = smoothstep(th + 0.02, th + 0.22, den);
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
  // (each kind of cloud is looked up only where in the sky it can stand, and lit only where there is some)
  If(d.y.greaterThan(0.008), () => {
  const uv = deck(0.4, 0.8, 0.33, 1, 0).toVar();
  den.assign(field(uv));
  // how much cloud lies between this point and the sun: two more looks at the field, nearer the
  // sun. The side toward it is thin that way and takes the gold; the heart and the far side are
  // behind the whole mass and stay mauve. (Lit by a single step it was all one cream, a paper shape.)
  If(den.greaterThan(th), () => {
  const thick = max(field(uv.add(vec2(0.03, 0.0))).sub(th), 0).add(max(field(uv.add(vec2(0.085, 0.006))).sub(th), 0));
  light.assign(exp(thick.mul(-22)).mul(float(1).sub(body.mul(0.35))));
  });
  });
  const glow = pow(max(sd, 0), 6);
  // (the paintings' clouds average 241,168,132; ours, all rose, 196,123,139)
  const litC = mix(vec3(1.15, 0.6, 0.52), vec3(1.75, 0.95, 0.46), pow(az, 1.2));
  const darkC = mix(mix(vec3(0.3, 0.2, 0.42), vec3(0.62, 0.29, 0.38), pow(az, 1.2)), clear, 0.3);
  const cl = mix(darkC, litC, light).add(vec3(2.4, 1.1, 0.35).mul(glow).mul(float(1).sub(body)));
  // high fibres
  // (short and broken: drawn ten times longer than wide they ran ruler-straight across a phone's tall
  // sky and read as searchlight beams)
  If(d.y.greaterThan(0.03), () => {
  const hi = C(deck(0.22, 0.11, 0.24, 0.6, 0.4)).g.mul(0.55).add(C(deck(0.22, 0.3, 0.66, 0.8, 0.7)).g.mul(0.45));
  const hiA = smoothstep(0.52, 0.84, hi).mul(smoothstep(0.03, 0.25, d.y)).mul(0.46);
  col.assign(mix(col, mix(vec3(0.8, 0.34, 0.5), vec3(1.7, 0.75, 0.36), pow(az, 2)), hiA));
  });
  // Evening cumulus in three ranks toward the horizon. Each cloud is a heap of round lobes standing
  // on one level base: a lobe's crown takes the low sun as cream and gold, its underside and the
  // base stay mauve. The paintings' skies are built of these; with only the torn puffs overhead
  // ours was a flat pink with a few slanted wisps. (Laid by compass bearing in a whole number of
  // cells round the sky, so no seam. Drawn first as a height line over the base they were mountain
  // ranges, whatever the noise: a cloud's outline is circles, and a height line has none.)
  const brg = atan(d.z, d.x).mul(1 / (2 * Math.PI));
  const C0 = (p: any) => texture(cloudTexture(), p, float(0));
  const lobeRnd = (x: any, o: number) => fract(sin(x.mul(12.9898).add(o)).mul(43758.5453));
  const heapTh = 0.46;
  for (let k = 0; k < 3; k++) {
    const N = [120, 80, 48][k];
    const w = (2 * Math.PI) / N;
    const y0 = [0.05, 0.105, 0.2][k];
    // (no heap of this rank reaches higher)
    If(d.y.lessThan([0.14, 0.31, 0.55][k]).and(d.y.greaterThan(-0.002)), () => {
    const u = brg.mul(N).add(t.mul(N * 0.02 * (1 + k * 0.5))).add(k * 13.7);
    const c0 = floor(u);
    const best = float(-1).toVar();
    const full = float(1).toVar(); // how full a heap the nearest one is
    for (let jj = -1; jj <= 1; jj++) {
      const cell = c0.add(jj);
      const cw = cell.sub(floor(cell.div(N)).mul(N));
      // (a heap that is hardly there is no cloud: one small lobe was a clean disc with its foot cut off, a soap bubble
      // on the sky. The least are left out, and a small one lies wide and low, and is torn more)
      const got = smoothstep(heapTh, heapTh + 0.16, C0(vec2(cw.add(0.5).div(N), 0.13 + k * 0.31)).r).toVar();
      const m = got.mul(step(0.3, got));
      const low = smoothstep(0.3, 0.85, got).mul(0.5).add(0.5);
      const r = m.mul(lobeRnd(cw, k * 7.1 + 1.3).mul(0.75).add(0.45)).mul(k ? w : w * 0.65);
      const cx = cell.add(0.5).add(lobeRnd(cw, k * 3.7 + 5.1).sub(0.5).mul(0.5));
      for (let l = 0; l < 2; l++) {
        // (the second lobe is smaller and rides the first one's shoulder)
        const rr = l ? r.mul(0.62) : r;
        const lx = l ? cx.add(lobeRnd(cw, k * 5.3 + 9.7).sub(0.5).mul(0.8)) : cx;
        const ly = l ? r.mul(0.95).add(y0) : r.mul(0.3).add(y0);
        const dx = u.sub(lx).mul(w).mul(low).mul(k ? 1 : 0.6);
        const dy = d.y.sub(ly);
        // (each cloud lies on a base of its own height. On one shared level the heaps of a rank ran
        // together toward the sun, and their foot was a ruled line across the whole sky.)
        const foot = lobeRnd(cw, k * 2.3 + 4.4).sub(0.5).mul(y0 * 0.42);
        const sj = min(float(1).sub(length(vec2(dx, dy.sub(foot))).div(max(rr, 1e-4))), d.y.sub(foot).sub(y0).div(max(rr.mul(0.4), 1e-4)));
        full.assign(select(sj.greaterThan(best), got, full));
        best.assign(max(best, sj));
      }
    }
    // (a little noise on the edge, so a heap is lumpy and not a row of clean circles; and no bright
    // line round each lobe: outlined, they were soap bubbles)
    // (and the noise as much finer as the rank is smaller: at one grain for all, the far heaps kept their clean domes)
    If(best.greaterThan(-0.45), () => {
    const fine = [3, 1.5, 1][k];
    const lump = C0(vec2(brg.mul(24 * fine).add(t.mul(0.5)), d.y.mul(4 * fine).add(k * 0.37))).r.sub(0.5).mul(0.6)
      .add(C0(vec2(brg.mul(72 * fine).add(t.mul(0.9)), d.y.mul(12 * fine).add(k * 0.61))).r.sub(0.5).mul(mix(float(0.85), float(0.3), smoothstep(0.3, 0.85, full))));
    // (the far ones melt into the haze)
    const inside = smoothstep(0, [0.5, 0.2, 0.1][k], best.add(lump.mul(smoothstep(-0.45, 0.05, best))));
    // (lit by height in the heap and by the noise, never by which lobe this is: shaded lobe by lobe,
    // every lobe's lower arc was drawn across the cloud, and it was a pile of discs)
    const bill = C0(vec2(brg.mul(40).add(t.mul(0.7)), d.y.mul(7).add(k * 0.23))).r.sub(0.5);
    const lightK = clamp(clamp(d.y.sub(y0).div(w * 1.3), 0, 1).mul(0.95).add(lump.mul(0.7)).add(bill.mul(0.5)).sub(0.02), 0, 1);
    const warm = pow(az, 1.2);
    const under = mix(vec3(0.4, 0.24, 0.47), vec3(0.78, 0.36, 0.4), warm);
    const mid = mix(vec3(0.98, 0.47, 0.46), vec3(1.3, 0.6, 0.4), warm);
    const top = mix(vec3(1.48, 0.8, 0.46), vec3(1.9, 1.0, 0.42), warm);
    const heap = mix(mix(under, mid, smoothstep(0, 0.5, lightK)), top, smoothstep(0.45, 1, lightK));
    col.assign(mix(col, stormed(heap, az.mul(az), d), inside.mul(0.95).mul(float(1).sub(disc.mul(0.6)))));
    });
    });
  }
  const clA = cover.mul(smoothstep(0.008, 0.1, d.y)).mul(0.96);
  // (in a storm a cloud is a paler or darker patch of the same dust)
  const clS = vec3(cl).toVar();
  If(air.dust.greaterThan(0.001), () => {
    clS.assign(mix(cl, stormCol(az.mul(az), d).mul(light.mul(0.3).add(0.85)), air.dust.mul(0.85)));
  });
  col.assign(mix(col, clS, clA.mul(float(1).sub(disc.mul(0.6)))));
  const hz = horizon(d).toVar();
  const el = d.y;
  // below the horizon: the desert floor lost in dust
  const floorCol = mix(hz.mul(vec3(0.62, 0.5, 0.56)), hz.mul(vec3(0.3, 0.22, 0.34)), fall(-0.4, 0.0, el));
  // just under the horizon the floor is the far plain's own hazed colour: the plain's sheet stops
  // 30 km out, a hair short of the horizon, and a darker floor showed there as a hard line
  const lip = mix(floorCol, hz.mul(0.92), smoothstep(-0.03, -0.004, el));
  col.assign(mix(col, lip, fall(-0.002, 0.002, el)));
  If(air.dust.greaterThan(0.004), () => {
    const b = billows(cameraPosition, d, float(1e4));
    col.assign(b.rgb.add(col.mul(b.a)));
  });
  return col;
});

export { THREE };
