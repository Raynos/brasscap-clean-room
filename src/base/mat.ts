// @ts-nocheck
// The render base's surfaces: one physically based model for everything lit.
// `litNode` is what `makeLit` hands out (vertex colour is albedo, vertex alpha
// is gloss, facets are flat); `terrainNode` is the ground. Both take the same
// sun, shadow, ambient and lamps, because they are the same material class.
// (The country beyond the zone is farmat.ts.)
import * as THREE from 'three/webgpu';
import {
  Fn, If, abs, atan, attribute, cameraPosition, clamp, cos, dot, exp, float, floor, max, min, mix, modelViewProjection, modelWorldMatrix, normalView, normalWorld,
  normalize, positionGeometry, positionLocal, reflect, positionViewDirection, positionWorld, pow, select, sin, smoothstep, sqrt, step, texture, uniform,
  property, uv, varying, vec2, vec3, vec4, vertexColor, cameraViewMatrix, cross, normalWorldGeometry, output, length, dFdx, dFdy, fract, mrt, normalFlat, screenCoordinate,
} from 'three/tsl';
import { KNEE } from '../render/atmosphere';
import { ofPaint } from '../render/still';
import { hand } from '../render/lit';
import { RIVER_Y } from '../world/layout';
import { SEAMS } from '../world/beds';
import { strataTexture } from '../world/terrain';
import { N, air, fall, fogAmount, horizon, overGround, srgb, veiledNormal } from './air';
import { cloudTexture, detailTexture } from './detail';
import { groundMarks, groundsAt, soilOf, stonesOf } from './grounds';
import { boreAt, fromMouth, rockAtt, rockSn, roofed, skyVis } from './light';
import { hewn, lodeRock } from './lode';
import { keyRim } from './rim';
import { acrossTrack, hollowBed, layStraw, nearHollow, onStreet, poolSky, rutLean, streetMarks } from './street';
import { keyHandles } from '../render/key';
import { wide } from './wide';

/** Plants lean with the gusts: the old vertex wind, in the model's own space after instancing. */
const windPos = (amount: any) =>
  Fn(() => {
    const p = positionLocal;
    const wp = modelWorldMatrix.mul(vec4(p, 1)).xyz;
    const hgt = max(positionGeometry.y, 0);
    const ph = wp.x.mul(0.13).add(wp.z.mul(0.17));
    const t = air.time;
    const gust = sin(t.mul(1.3).add(ph)).mul(0.6).add(sin(t.mul(2.9).add(ph.mul(1.7))).mul(0.4));
    const flutter = sin(t.mul(7).add(wp.x.mul(2.1)).add(wp.z.mul(1.7))).mul(0.12);
    const amt = amount.mul(hgt).mul(hgt).mul(0.5);
    return p.add(vec3(gust.add(flutter).mul(amt).mul(0.8), 0, gust.mul(0.6).add(flutter).mul(amt).mul(-0.5)));
  })();

/**
 * Scrub seen from far, painted on the ground: x how much of this point is bush, y how much is in a
 * bush's long shadow (thrown away from the sun), z a number of the bush's own. One bush to a cell
 * `cell` metres across, in some cells and not others, thick in some stretches of country.
 */
const farScrub = (wp: any, cell: number, k: any) => {
  const sg = wp.xz.div(cell);
  const sc = floor(sg);
  const sf = fract(sg);
  const h1 = fract(sin(dot(sc, vec2(127.1, 311.7))).mul(43758.5453));
  const h2 = fract(sin(dot(sc, vec2(269.5, 183.3))).mul(43758.5453));
  const at = sf.sub(vec2(h2, fract(h1.mul(7.31))).mul(0.3).add(0.35));
  const thick = smoothstep(0.38, 0.62, N(wp.xz.div(cell * 14).add(0.53)).r);
  const has = step(float(0.86).sub(thick.mul(0.5)), h1).mul(k);
  const size = h2.mul(0.11).add(0.12);
  // A bush stands up; paint on the ground lies down, and seen from a rim a round dot was a hair
  // one pixel deep. So the dot is drawn out along the line of sight by as much as the ground is
  // foreshortened, and on the screen it is round again.
  const toEye = cameraPosition.sub(wp);
  const sinE = clamp(abs(toEye.y).div(max(length(toEye), 1e-3)), 0.55, 1);
  const view = normalize(toEye.xz.add(vec2(1e-4, 0)));
  const bush = float(1).sub(smoothstep(size.mul(0.7), size, length(vec2(dot(at, vec2(view.y.negate(), view.x)), dot(at, view).mul(sinE))))).mul(has);
  const sun = normalize(air.sunDir.xz);
  const away = dot(at, sun).negate();
  const across = dot(at, vec2(sun.y.negate(), sun.x));
  const shade = fall(size.mul(0.6), size.mul(0.95), abs(across)).mul(smoothstep(0, 0.04, away)).mul(fall(size.mul(2.2), size.mul(4), away)).mul(has);
  return vec3(bush, shade, h2);
};

/** Set by the frame's tier before any material is made: false on the phone, where a facet stays one flat colour. */
export const surface = { rich: true, targets: false };

/**
 * No painted thing is one flat colour. Within a facet the paint is a little
 * blotched (sun, dust, the hand that mixed it) and has a fine tooth. The field
 * is fixed to the model, not the world, so it rides along on anything that moves.
 */
const mottle = (amount: number) => {
  const c = cloudTexture();
  const p = positionGeometry;
  const blotch = texture(c, vec2(p.x.add(p.z.mul(0.37)), p.y.add(p.z.mul(0.61))).div(2.3)).r;
  const tooth = texture(c, vec2(p.z.add(p.x.mul(0.43)), p.y.sub(p.x.mul(0.29))).div(0.47)).b;
  return float(1).add(blotch.sub(0.55).mul(0.3 * amount)).add(tooth.sub(0.5).mul(0.2 * amount));
};

/**
 * What a built thing is made of, drawn on it. The builder says which way each piece's grain runs
 * and whether it is timber or masonry (the `grain` attribute); a face of one flat colour was the
 * critic's "timber one colour per face" and "masonry blank".
 *   timber: streaks along the piece, and the dark lines of the grain itself, which are the
 *           contours of a field drawn out thirty to one, so they run long and close on themselves
 *           the way flat-sawn grain does; the end of a piece is darker.
 *   masonry: a few cracks and the flat patches between them, here and there, not all over.
 *   anything else that stands upright: the faint run marks of weather down it.
 */
const built = Fn(([gloss]: any) => {
  const c = cloudTexture();
  const d = detailTexture();
  const g4 = attribute('grain', 'vec4');
  const p = positionGeometry;
  const nG = normalize(cross(dFdx(p), dFdy(p))).toVar();
  const dull = float(1).sub(smoothstep(0.12, 0.4, gloss));
  const flat = abs(nG.y).greaterThan(0.7);
  const q = select(flat, p.xz, vec2(select(abs(nG.x).greaterThan(abs(nG.z)), p.z, p.x), p.y)).toVar();
  const runs = texture(c, vec2(q.x.mul(0.8), q.y.mul(0.06))).b.sub(0.5).mul(select(flat, float(0), float(0.2))).toVar();
  const out = float(1).add(runs.mul(dull)).toVar();
  // (a piece is timber or masonry or neither, all of it: each looks up only its own)
  // timber
  const timberK = max(g4.w, 0).mul(dull).toVar();
  If(timberK.greaterThan(0.002), () => {
  const ax = normalize(g4.xyz.add(vec3(0, 1e-4, 0)));
  const along = dot(p, ax);
  const across = dot(p, cross(ax, nG));
  const end = smoothstep(0.75, 0.95, abs(dot(ax, nG)));
  // (the cloud's coarsest cell is a quarter of its tile: across a hand's breadth of timber the
  // tile has to pass several times, or a beam holds one soft blot and no grain at all)
  const streak = texture(c, vec2(along.mul(0.23), across.mul(6.1))).r.sub(0.5);
  const field = texture(c, vec2(along.mul(0.1).add(0.37), across.mul(3.3).add(0.21))).b;
  const f = fract(field.mul(6));
  const line = float(1).sub(smoothstep(0.04, 0.13, min(f, float(1).sub(f))));
  const timber = float(1).add(streak.mul(0.62)).mul(float(1).sub(line.mul(0.32))).mul(float(1).sub(end.mul(0.22)));
  out.assign(mix(out, timber, timberK));
  });
  // masonry, and the weather on anything upright
  const stoneK = max(g4.w.negate(), 0).toVar();
  If(stoneK.greaterThan(0.002), () => {
  const D = texture(d, q.div(14));
  const where = smoothstep(0.54, 0.66, texture(c, q.div(7.3).add(0.63)).r);
  const stone = float(1).sub(D.r.mul(where).mul(0.3)).mul(float(1).add(D.g.sub(0.5).mul(0.22).mul(where.mul(0.8).add(0.2))));
  out.assign(mix(out, stone.mul(float(1).add(runs.mul(0.6))), stoneK));
  // (a bed of broken stone, the railway's: three sizes of angular stones over one another, each a tone of its own with its
  // faces and its shadow. Bare, the stone between the ties was a sheet of felt; drawn as one net of cells, crazy paving)
  If(g4.y.greaterThan(0.75), () => {
    const sun = normalize(air.sunDir.xz);
    const near = fall(8, 20, length(positionWorld.sub(cameraPosition))).toVar();
    const far = texture(d, q.div(1.05)).g.sub(0.5).mul(0.45).add(0.92).toVar();
    const bed = far.mul(near.mul(-0.45).add(1)).toVar(); // (between them the dark grit under them)
    If(near.greaterThan(0.002), () => {
      for (const [cell, turn, seed] of [[0.1, 0.4, 3], [0.135, 1.3, 17], [0.18, 2.2, 29]] as const) {
        const st = stoneAt(p.xz, sun, cell, turn, seed, float(1));
        bed.mulAssign(st.dark.mul(near).mul(-0.45).add(1));
        bed.assign(mix(bed, st.tone.mul(0.55).add(0.72).mul(dot(st.lean, sun).mul(0.8).add(1)), st.cover.mul(near)));
      }
    });
    out.assign(bed);
  }).ElseIf(g4.y.greaterThan(0.25), () => {
    // (dust heaped by the wind: the ground's own tooth, a little finer)
    const lump = (p: any) => texture(c, p.div(1.1)).b.mul(0.6).add(texture(c, p.div(0.53).add(0.3)).g.mul(0.4));
    out.assign(lump(q).sub(lump(q.add(vec2(0.012, 0.01)))).mul(1.5).add(1));
  }).ElseIf(g4.x.greaterThan(0.5), () => {
    // (hay: straws lying three ways over one another, the top ones pale, and the dark of the heap between them. In one
    // flat colour a stack was a boulder)
    const lay = (turn: number, k: number) => {
      const [cs, sn] = [Math.cos(turn), Math.sin(turn)];
      return texture(c, vec2(q.x.mul(cs).add(q.y.mul(sn)).mul(0.6).add(k), q.y.mul(cs).sub(q.x.mul(sn)).mul(6.5))).g;
    };
    const top = smoothstep(0.46, 0.66, lay(0.35, 0.1));
    const mid = smoothstep(0.42, 0.62, lay(-0.6, 0.43));
    const low = smoothstep(0.36, 0.6, lay(1.5, 0.71));
    const wisp = texture(c, q.div(2.1)).r.sub(0.5).mul(0.5).add(1);
    out.assign(max(max(low.mul(0.8), mid.mul(1.0)), top.mul(1.22)).mul(0.46).add(0.66).mul(wisp));
  }).ElseIf(g4.x.lessThan(-0.5), () => {
    // (a loose rock is a piece of the cliff: beds a hand or two thick, tipped as it came to rest, each a tone of its own
    // with a dark parting; hairline cracks and the flakes between them. With one colour to a face it was a box)
    const v = p.y.add(dot(p.xz, vec2(0.23, -0.17))).add(texture(c, q.div(4.1)).r.sub(0.5).mul(0.14)).toVar();
    const bed = texture(c, vec2(0.37, v.mul(0.55))).g.sub(0.5);
    const f = fract(v.mul(3.1)).toVar();
    const part = smoothstep(0.0, 0.05, f).mul(float(1).sub(smoothstep(0.05, 0.16, f))).mul(smoothstep(0.42, 0.6, texture(c, q.div(2.7).add(0.3)).b));
    const flake = texture(d, q.div(5.3).add(0.19)).toVar();
    const steep = select(flat, float(0.35), float(1)); // (a top shows one bed, and dust)
    out.assign(bed.mul(1.3).mul(steep).add(1).mul(part.mul(steep).mul(-0.42).add(1)).mul(flake.r.mul(steep).mul(-0.14).add(1)).mul(flake.g.sub(0.5).mul(0.34).add(1.06)));
  });
  });
  return out;
});

/**
 * A post between the lens and the drifter. The ground's cells are each one draw, so a hitching
 * post or a telegraph pole in one cannot be faded as a plant is; instead the timbers (and only
 * those: a wall with a hole in it shows the nothing inside the house) are left out of the picture,
 * on a screen-door pattern, where they stand on the line from the lens to his chest or hard up
 * against the lens. Their shadows stay: this is the picture's mask, not the shadow's.
 */
const lensMask = (timbers = true) => {
  const timber = timbers ? max(attribute('grain', 'vec4').w, 0) : float(0);
  const eye = air.lensAt.xyz;
  const to = air.lensTo.sub(eye);
  const len = max(length(to), 1e-3);
  const dir = to.div(len);
  const rel = positionWorld.sub(eye);
  const t = dot(rel, dir);
  const across = length(rel.sub(dir.mul(t)));
  const between = smoothstep(-0.2, 0.1, t).mul(float(1).sub(smoothstep(len.sub(0.9), len.sub(0.45), t)));
  const onLine = float(1).sub(smoothstep(0.45, 0.8, across)).mul(between);
  // (with the arm through a wall, that wall may be the one at his back: cut up to a hand from the middle of him)
  const upTo = smoothstep(-0.2, 0.1, t).mul(float(1).sub(smoothstep(len.sub(mix(0.9, 0.3, air.lensFade.w)), len.sub(mix(0.45, 0.1, air.lensFade.w)), t)));
  const atLens = float(1).sub(smoothstep(0.5, 1.0, length(rel)));
  // (and, when the camera director finds no better spot, anything built: a surface filling the lens, or a face hidden)
  const nearAny = float(1).sub(smoothstep(0.95, 1.3, length(rel))).mul(air.lensFade.x);
  const gone = max(max(onLine, atLens).mul(timber).mul(air.lensAt.w), max(nearAny, float(1).sub(smoothstep(air.lensFade.z.add(0.45), air.lensFade.z.add(0.8), across)).mul(upTo).mul(air.lensFade.y)));
  // (never what is under his knees: that is what he stands on)
  const over = positionWorld.y.sub(dot(positionWorld.xz, air.lensFoot.xy)).sub(air.lensFoot.z);
  return gone.mul(smoothstep(KNEE, KNEE + 0.15, over)).mul(1.02).lessThanEqual(door());
};
/** The screen door: an even scatter of 0..1 over the pixels. */
const door = () => fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189));

/**
 * Somebody near the lens drawn thinner (`uniforms.uOpacity`, 0..1), as the timbers are: some of his pixels left
 * out and the rest solid. Blended, half of him was a glass man, with the back of his own coat and head in him.
 */
const thinned = new WeakMap<any, { was: any; mask: any }>();
/** The masks themselves, one to a handle and one to a mask it is laid over: with a node of its own each body had a program of its own to make, in play. */
const thins = new WeakMap<any, any>();
const thinAnd = new WeakMap<any, WeakMap<any, any>>();
export function thinNode(m: any, on: boolean): void {
  let t = thinned.get(m);
  if (!t) {
    const much = m.uniforms.uOpacity.node ?? m.uniforms.uOpacity;
    if (!thins.has(bodyOpacity)) thins.set(bodyOpacity, bodyThin);
    let some = thins.get(much);
    if (!some) thins.set(much, (some = door().lessThan(much)));
    const was = m.maskNode ?? null;
    let mask = some;
    if (was) {
      let by = thinAnd.get(was);
      if (!by) thinAnd.set(was, (by = new WeakMap()));
      mask = by.get(some);
      if (!mask) by.set(some, (mask = was.and(some)));
    }
    thinned.set(m, (t = { was, mask }));
  }
  m.maskNode = on ? t.mask : t.was;
  m.needsUpdate = true;
}

const handSun = uniform(1).onRenderUpdate(() => hand.sun.value);
const handKey = wide(hand.key.value);

/**
 * Bodies share their nodes. Three knows a program by the nodes it was made of, so with nodes of its
 * own every newcomer in the street had the same shader written out for them again: some 10 ms each
 * on a desktop, a dropped frame each, and 1.6 MB thrown away. Here people have one set between them
 * and beasts another; each still has its own handles (`uniforms`), read as it is drawn.
 */
const bodies = new Map<string, Pick<THREE.MeshStandardNodeMaterial, 'colorNode' | 'roughnessNode' | 'metalnessNode' | 'emissiveNode'>>();
/** A handle of whichever body is being drawn. */
const ofBody = (name: string, start: any): any => ofPaint(uniform(start).onObjectUpdate((f: any) => f.object?.material?.uniforms?.[name]?.value), name);
const bodyOpacity = ofBody('uOpacity', 1);
const bodyThin = door().lessThan(bodyOpacity);

/** A lit, faceted surface (see LitOpts in render/lit.ts). */
export function litNode(opts: any = {}): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial();
  m.flatShading = !opts.smooth;
  const body = opts.rim && !opts.map && !opts.grain && !opts.hand && !opts.wind && !opts.transparent ? `${!!opts.smooth} ${!!opts.wrap}` : null;
  if (body !== null) {
    const h = {
      uTint: { value: new THREE.Color(opts.color ?? 0xffffff) },
      uGloss: { value: opts.gloss ?? 0 },
      uEmissive: { value: new THREE.Color(opts.emissive ?? 0x000000).multiplyScalar(opts.emissiveStrength ?? 1) },
      uFlashCol: { value: new THREE.Color(3, 1.9, 1.1) },
      uFlash: { value: 0 },
      uOpacity: { value: 1, node: bodyOpacity },
      uWrap: { value: opts.wrap ?? 0 },
      uRim: { value: opts.rim },
      uWind: { value: 0 },
      ...keyHandles(),
    };
    let nodes = bodies.get(body);
    if (!nodes) {
      const u: any = {};
      for (const [k, v] of Object.entries(h)) u[k] = ofBody(k, v.value?.clone ? v.value.clone() : v.value);
      const first = new THREE.MeshStandardNodeMaterial();
      litNodes(first, opts, u);
      const { colorNode, roughnessNode, metalnessNode, emissiveNode } = first;
      bodies.set(body, (nodes = { colorNode, roughnessNode, metalnessNode, emissiveNode }));
    }
    Object.assign(m, nodes);
    if (opts.lens) m.maskNode = lensMask(false);
    m.side = opts.side ?? THREE.FrontSide;
    m.depthWrite = opts.depthWrite ?? true;
    m.uniforms = h;
    return m;
  }
  // (a plant fading at the lens has a stuff of its own, and with nodes of its own each was a program or two more to write in play)
  if (opts.transparent && !opts.map && !opts.grain && !opts.hand && !opts.lens) {
    const h = {
      uTint: { value: new THREE.Color(opts.color ?? 0xffffff) },
      uGloss: { value: opts.gloss ?? 0 },
      uEmissive: { value: new THREE.Color(opts.emissive ?? 0x000000).multiplyScalar(opts.emissiveStrength ?? 1) },
      uFlashCol: { value: new THREE.Color(3, 1.9, 1.1) },
      uFlash: { value: 0 },
      uOpacity: { value: 1, node: bodyOpacity },
      uWrap: { value: opts.wrap ?? 0 },
      uRim: { value: opts.rim ?? 0 },
      uWind: { value: opts.wind ?? 0 },
    };
    const kind = `clear ${!!opts.smooth} ${!!opts.wrap} ${!!opts.rim} ${!!opts.wind}`;
    let nodes: any = bodies.get(kind);
    if (!nodes) {
      const u: any = {};
      for (const [k, v] of Object.entries(h)) u[k] = k === 'uOpacity' ? bodyOpacity : ofBody(k, (v.value as THREE.Color).clone ? (v.value as THREE.Color).clone() : v.value);
      const first: any = new THREE.MeshStandardNodeMaterial();
      litNodes(first, opts, u);
      const { colorNode, roughnessNode, metalnessNode, emissiveNode, positionNode } = first;
      bodies.set(kind, (nodes = { colorNode, roughnessNode, metalnessNode, emissiveNode, positionNode }));
    }
    Object.assign(m, nodes);
    m.side = opts.side ?? THREE.FrontSide;
    m.transparent = true;
    m.opacityNode = bodyOpacity;
    m.depthWrite = opts.depthWrite ?? true;
    m.uniforms = h;
    return m;
  }
  const u = {
    uTint: uniform(new THREE.Color(opts.color ?? 0xffffff)),
    uGloss: uniform(opts.gloss ?? 0),
    uEmissive: uniform(new THREE.Color(opts.emissive ?? 0x000000).multiplyScalar(opts.emissiveStrength ?? 1)),
    uFlashCol: uniform(new THREE.Color(3, 1.9, 1.1)),
    uFlash: uniform(0),
    uOpacity: uniform(1),
    uWrap: uniform(opts.wrap ?? 0),
    uRim: uniform(opts.rim ?? 0),
    uWind: uniform(opts.wind ?? 0),
  };
  litNodes(m, opts, u);
  if (opts.grain) m.userData.built = true; // (its walls and undersides have less of the sky's fill: light.ts)
  m.side = opts.side ?? THREE.FrontSide;
  m.transparent = opts.transparent ?? false;
  if (m.transparent) m.opacityNode = u.uOpacity;
  m.depthWrite = opts.depthWrite ?? true;
  m.uniforms = u; // the handles the game pokes (tint, flash, opacity)
  return m;
}

/** The nodes of a lit surface, reading `u`, put on `m`. */
function litNodes(m: any, opts: any, u: any): void {
  const vc = vertexColor();
  let alb: any = vc.rgb.mul(u.uTint);
  if (opts.map) alb = alb.mul(pow(texture(opts.map, uv()).rgb, vec3(2.2)));
  // Nothing painted is as white as its paint pot. Whitewash, canvas and a signal post took four or
  // five times the light the red rock round them did, so in a cliff's shade they stood out as if
  // lit from inside. Pale colours are drawn in: a white is under half of itself, a mid tone is left.
  // (Over 1 is a light source and keeps its glow, below.)
  const pale = dot(min(alb, vec3(1)), vec3(0.2126, 0.7152, 0.0722));
  const drawn = float(1).div(max(pale.sub(0.3), 0).mul(2).add(1));
  const k = opts.rim ? 0.55 : 1.4;
  const made = opts.grain && surface.rich && !opts.transparent ? built(vc.a) : float(1);
  if (opts.grain && !opts.transparent) m.maskNode = lensMask();
  else if (opts.lens) m.maskNode = lensMask(false);
  m.colorNode = surface.rich && k > 0 && !opts.transparent ? vec4(min(alb, vec3(1)).mul(drawn).mul(mottle(k)).mul(made), 1) : vec4(min(alb, vec3(1)).mul(drawn), 1);
  const gloss = clamp(vc.a.add(u.uGloss), 0, 1);
  m.roughnessNode = float(1).sub(gloss.mul(0.72));
  m.metalnessNode = float(0);
  // colour over 1 is a light source (lamp glass, windows), as it always was here
  let glow: any = max(alb.sub(1), 0).mul(5).add(u.uEmissive);
  if (!opts.transparent && !opts.rim) {
    // Underground a bright thing (native silver, brass, wet iron) shows the dark round it face on and
    // the lights of the cave along its edges: a face turned nearly edge-on to the eye glows in its own
    // colour, and one seen square stays deep. Without it a stand of silver columns was matte pastel,
    // every face one flat tone.
    // (and each face mirrors a different part of the cave: a few lit patches in a dark vault, so one
    // facet is bright and its neighbour deep, and they trade as the eye moves)
    const edge = pow(float(1).sub(max(dot(normalView, positionViewDirection), 0)), 2.5);
    const under = float(1).sub(smoothstep(0.02, 0.3, skyVis));
    const R = reflect(normalize(positionWorld.sub(cameraPosition)), normalWorld);
    const vault = max(sin(R.x.mul(3.1).add(R.y.mul(2.3))).mul(sin(R.z.mul(2.7).sub(R.y.mul(1.9)))), 0);
    glow = glow.add(min(alb, vec3(1)).mul(3).add(0.12).mul(edge.add(vault.mul(vault))).mul(gloss).mul(under).mul(6));
  }
  if (opts.rim && u.uKeyDir) {
    // the edge the sun or the nearest lamp draws, on its own side, so a figure lifts off what is behind it
    // (twice: half is what people and beasts ask for)
    glow = glow.add(keyRim(u.uKeyDir, u.uKeyCol, min(alb, vec3(1)).mul(drawn)).mul(u.uRim).mul(2));
  } else if (opts.rim) {
    // plants, crates and the hand at the lens: a back-light from the low sun and the sky
    const V = normalize(cameraPosition.sub(positionWorld));
    const rim = pow(float(1).sub(max(dot(normalView, positionViewDirection), 0)), 3);
    const toward = max(dot(V.negate(), air.sunDir), 0);
    glow = glow.add(air.sunCol.mul(toward.mul(toward).mul(0.5).add(0.06)).mul(0.6).add(air.skyCol.mul(0.25)).mul(rim).mul(u.uRim).mul(skyVis).mul(roofed));
  }
  if (opts.wrap) {
    // Flesh, cloth and leaves are not stone: light gets round them. The sun reaches a little past the
    // terminator, and the side turned from it is filled by the sky and the bright ground, so a face
    // under a hat brim is in shade, not in a hole.
    const base = min(alb, vec3(1));
    const ndl = dot(normalWorld, air.sunDir);
    const round = clamp(ndl.add(u.uWrap).div(u.uWrap.add(1)), 0, 1).sub(max(ndl, 0));
    const open = max(skyVis, 0.15).mul(roofed);
    // (The fill is half grey, and a dark leaf takes more of it than its colour alone would: under a
    // violet sky and off red ground a dark green had nothing to answer with, and the shaded side of
    // a saguaro was black, 44,29,31 in full daylight. And less of it over all: at 2.6 a pale tuft
    // in a cast shadow stood half again brighter than the ground it grew from.)
    const fill0 = air.skyCol.mul(0.55).add(air.groundCol.mul(0.6));
    const fill = mix(fill0, vec3(dot(fill0, vec3(0.2126, 0.7152, 0.0722))), 0.5).mul(u.uWrap).mul(1.7);
    const lift = mix(base, sqrt(base), 0.5);
    glow = glow.add(base.mul(air.sunCol.mul(round).mul(0.35).mul(smoothstep(0.5, 0.9, skyVis))).add(lift.mul(fill).mul(open)));
  }
  if (opts.hand) {
    // held at the eye: lit as the head is lit, never by its own tiny shadow, with a soft key over the shoulder
    m.receivedShadowNode = () => handSun;
    const key = max(dot(normalWorld, handKey), 0);
    glow = glow.add(min(alb, vec3(1)).mul(vec3(1, 0.86, 0.7).mul(key).mul(0.55).add(air.skyCol.mul(0.25))).mul(max(skyVis, 0.35)));
  }
  // A blow lights the struck body from its edge inward: white-hot at the silhouette, a warm lift
  // across the middle. Flashed whole it was a white paper cut-out for a frame.
  // (a hot amber rim and next to nothing across the middle: near white with a lift all over, a pale
  // coat still went to paper, having so little room left above its own colour)
  const edge = pow(float(1).sub(max(dot(normalView, positionViewDirection), 0)), 2.6);
  m.emissiveNode = mix(glow, u.uFlashCol.mul(edge.mul(0.9).add(0.015)), u.uFlash);
  if (opts.wind) m.positionNode = windPos(u.uWind);
}

/**
 * The rock's look. The owner chose `rich` (docs/v3/build/choices/world/rock-rich-phone.jpg): more between block and
 * block, and here and there a bed of ochre between two of mauve (docs/v3/art/packs/b03-horizon.jpg). `?rock=calm`, whole
 * walls of one red with the marks held down, and `?rock=plain` are still there to look at. `tone`: how far apart the blocks are; `mark`: leaves, lips and stains; `hue`: some
 * blocks to ochre, some to plum; `bands`: the mauve and ochre beds; `even`: all toward one red.
 */
const ROCK_LOOKS = {
  plain: { tone: 1, mark: 1, hue: 0, bands: 0, even: 0 },
  calm: { tone: 0.5, mark: 0.45, hue: 0, bands: 0, even: 0.4 },
  rich: { tone: 1.35, mark: 1.1, hue: 0.75, bands: 0.62, even: 0 },
};
const LOOK = ROCK_LOOKS[(typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('rock')) as 'rich'] ?? ROCK_LOOKS.rich;
/** How strong the bands are: the far mesas (farmat.ts) wear the same. */
export const ROCK_BANDS = LOOK.bands;

/** How far off the stones and pebbles of the flats are drawn, m: past half of it they are finer than the screen can show. */
const STONES = 420;

/** A die thrown for two whole numbers, 0 to 1; `k`: which throw. */
const die = (a: any, b: any, k: number) => fract(sin(a.mul(12.9898).add(b.mul(78.233)).add(k * 37.719)).mul(43758.5453));
/**
 * One layer of loose angular stones on the plane `p` (m), one at most to a cell of `cell` m: how much of the point a stone
 * covers, which way its face leans there, its tone, and the dark it throws away from the sun. All sums, no texture. A stone
 * stays inside its own cell, shadow and all, so no neighbour is asked; the rows are shifted and turned to hide the squares.
 */
const stoneAt = (p: any, toSun: any, cell: number, turn: number, k: number, fill: any) => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const round = (v: any) => vec2(v.x.mul(c).sub(v.y.mul(s)), v.x.mul(s).add(v.y.mul(c)));
  const q = round(p).div(cell).toVar();
  const row = floor(q.y).toVar();
  const x = q.x.add(die(row, float(0), k + 5)).toVar();
  const id = floor(x).toVar();
  const [a, b, e] = [die(id, row, k).toVar(), die(id, row, k + 1).toVar(), die(id, row, k + 2).toVar()];
  const size = a.mul(0.24).add(0.2).toVar();
  const at = vec2(x.sub(id), q.y.sub(row)).sub(0.5).sub(vec2(b, e).sub(0.5).mul(float(0.96).sub(size.mul(2)))).toVar();
  // its own turn, and five sides, each its own way out from the middle
  const [ca, sa] = [cos(b.mul(6.283)).toVar(), sin(b.mul(6.283)).toVar()];
  const own = (v: any) => vec2(v.x.mul(ca).add(v.y.mul(sa)), v.y.mul(ca).sub(v.x.mul(sa)));
  const o = own(at).toVar();
  const o2 = own(at.add(round(toSun).mul(0.11))).toVar();
  const best = vec3(-9, 0, 0).toVar();
  const far = float(-9).toVar();
  for (let j = 0; j < 5; j++) {
    const t = j * 1.2566 + [0.2, -0.3, 0.1, 0.35, -0.25][j]!;
    const dir = vec2(Math.cos(t), Math.sin(t));
    const r = size.mul(fract(e.mul(3.7 + j * 2.3).add(a.mul(5))).mul(0.42).add(0.58)).toVar();
    const d = dot(o, dir).div(r).toVar();
    best.assign(select(d.greaterThan(best.x), vec3(d, dir), best));
    far.assign(max(far, dot(o2, dir).div(r)));
  }
  const on = step(fract(a.mul(7.3)), fill).toVar();
  const cover = on.mul(fall(0.96, 1.03, best.x)).toVar();
  // (where its top ends: a flat slab with a rim, or all sides and hardly a top. All with the one rim they were cut gems)
  const edge = fract(e.mul(5.3).add(b)).mul(0.56).add(0.3).toVar();
  const side = smoothstep(edge.sub(0.03), edge.add(0.03), best.x).toVar();
  const slope = vec2(best.y.mul(ca).sub(best.z.mul(sa)), best.y.mul(sa).add(best.z.mul(ca)));
  const l = mix(vec2(a, e).sub(0.5).mul(0.6), slope.mul(edge.mul(0.55).add(0.25)), side).toVar();
  return { cover, tone: b, lean: vec2(l.x.mul(c).add(l.y.mul(s)), l.y.mul(c).sub(l.x.mul(s))), dark: on.mul(fall(0.85, 1.15, far)).mul(cover.oneMinus()) };
};

/** The ground: strata on the faces, sand on the flats, roads, the mines' rock and silver, the river bed. */
export function terrainNode(): THREE.Material {
  const m = new THREE.MeshPhysicalNodeMaterial();
  m.userData.ground = true; // the ambient gives the country and the things that stand on it different shares (light.ts)
  m.flatShading = true;
  const roads = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  roads.needsUpdate = true;
  const roadTex = texture(roads);
  const att = attribute('att', 'vec4');
  const vAo = rockAtt.x;
  const vTone = rockAtt.w;
  // (with it, in the fraction, a triangle's share of its block's tone in five steps: the same all over the triangle)
  const vWhat = varying(floor(att.z.mul(255).add(0.5)).add(floor(att.w.mul(4.99)).div(6))).setInterpolation('flat');
  const vMat = floor(vWhat.add(0.01));
  const vCut = fract(vWhat.add(0.01));
  const vEarth = varying(max(float(1).sub(abs(att.z.mul(255).sub(1))), 0));
  // The ground's rounded normal (terrain.ts): what tells ground from wall, and what loose sand is
  // lit by. Asked of the facet, each triangle of a slope answered for itself, and a bank of scree
  // came out a harlequin of sand and rock, lit and unlit.
  const vSn = rockSn.xyz;
  const upOf = (n: any) => mix(n.y, normalize(vSn).y, 0.85);
  /** How much this point is ground a boot could stand on (sand, earth), 0 on a rock face: worked out in the colour, read again by the normal. */
  const flatness = property('float', 'GroundFlat');
  /** The light of the Mother Lode's veins, by the same way. */
  const veins = property('vec3', 'LodeGlow');
  /** How far the broken rock of a slope leans here from the slope's own way, along it and up it: each block has its own face. */
  const lean = property('vec2', 'GroundLean');
  const strata = strataTexture();
  const detail = detailTexture();
  const D = (p: any) => texture(detail, p);
  const silverV = float(0).toVar('silver');
  const glossV = float(0).toVar('gloss');
  m.colorNode = Fn(() => {
    const wp = positionWorld;
    const n = normalWorldGeometry;
    lean.assign(vec2(0));
    // Rock and sand are each worked out only where some of it shows, and what is drawn close by only close by: with
    // all of it asked of every pixel the ground read a hundred and forty textures, and half the frame went on it.
    // (A value that is read outside the branch it was made in has to be a `toVar`.)
    const gd = length(wp.sub(cameraPosition)).toVar();
    skyVis.toVar(); // (looked up here once, for every branch below)
    // The country's own rock and earth: 0 and 1, and the river's channel, 5. (All that is drawn close by was asked of the
    // first two alone, and every bank of the Sorrow was one smear of grain from the water to its rim.)
    const channel = step(4.5, vMat).mul(step(vMat, 5.5)).toVar();
    const wild = step(vMat, 1.5).add(channel).toVar();
    const riverBed = () => mix(srgb(84, 66, 54), srgb(138, 116, 90), nGrain.mul(0.4).add(0.34)).mul(mix(0.55, 1.0, smoothstep(4, 9, wp.y)));
    const nMid = N(wp.xz.div(46)).g.toVar();
    const cliffUv = vec2(wp.x.add(wp.z), wp.y);
    // The fine grain is laid the way the surface lies: on the map for ground, along the wall and up
    // it for a wall. Laid by one slanted projection for everything, any wall that leaned along that
    // projection's blind direction had its grain drawn out in long streaks, like rain down the
    // pump house's cave wall and the canyon's near rock.
    const sn = normalize(vSn).toVar();
    const along = select(abs(sn.x).greaterThan(abs(sn.z)), wp.z, wp.x).toVar();
    const grainUv = select(n.y.greaterThan(0.6), wp.xz, vec2(along, wp.y)).toVar();
    const nFine = N(grainUv.div(5).add(0.31)).b.toVar();
    const nGrain = N(grainUv.div(3.3).add(0.17)).b.toVar();
    // How much of this point is ground. All of it is laid on the map. Two of these were laid by slanted projections, and a
    // bank that leaned along one's blind direction had its edge of sand and rock drawn out in long streaks: rain down the
    // pump house's cave wall, and smears on the canyon's near rock. But a map says nothing of up and down: where the ground
    // turns over a rim the edge hung in square teeth down the wall, so there it is laid along the wall and up it. By the
    // facet: the rounded normal still says ground on the upper half of an upright one.
    const up = upOf(n).toVar();
    const edgeF = nFine.toVar();
    const edgeG = nGrain.toVar();
    const lieOn = smoothstep(0.4, 0.75, n.y);
    If(n.y.lessThan(0.75), () => {
      const wall = N(vec2(along, wp.y).div(3.3).add(0.17));
      edgeF.assign(mix(wall.g, N(wp.xz.div(5).add(0.31)).b, lieOn));
      edgeG.assign(mix(wall.b, N(wp.xz.div(3.3).add(0.17)).b, lieOn));
    });
    flatness.assign(smoothstep(0.5, 0.9, up.add(edgeF.sub(0.5).mul(0.16)).add(edgeG.sub(0.5).mul(0.3)).add(nMid.sub(0.5).mul(0.24))));
    const loose = flatness.greaterThan(0.001).toVar();
    // Rock faces: the beds by their height in the rock, the same table and the same roll the ledges
    // are carved by (world/beds.ts), so a change of colour is a change of shape. (The colour used to
    // wander sixteen metres off the level by a noise of its own, over a wall that was not laid that
    // way, and painted blocks and columns stood in for the ones the wall had not got.)
    const roll = sin(wp.x.mul(0.042).add(wp.z.mul(0.024))).mul(1.9).add(sin(wp.z.mul(0.055).sub(wp.x.mul(0.028))).mul(1.15));
    const yy = wp.y.sub(roll).add(nFine.sub(0.5).mul(0.5)).toVar();
    const rock = vec3(0).toVar();
    If(flatness.lessThan(0.999).or(up.lessThan(0.97)).or(vMat.greaterThan(1.5)), () => {
    const nFace = N(cliffUv.mul(vec2(1 / 23, 1 / 90))).g;
    const row = texture(strata, vec2(0.5, yy.div(512))).toVar();
    rock.assign(row.rgb);
    // The pale beds. Each is a string of lenses laid end to end: metres thick in one buttress, a hand
    // in the next, gone where a fracture has shifted it. (As a row of the table it was one white
    // stripe at one width round every rock in the country, ruled on, and it led the eye to nothing.)
    const swell = N(vec2(along.div(74), roll.mul(0.2).add(wp.x.add(wp.z).div(610)))).g;
    const step1 = vTone.sub(0.5).mul(2.6);
    for (const q of SEAMS) {
      const thick = smoothstep(0.36, 0.66, swell).mul(vTone.mul(0.5).add(0.75)).mul(q.t);
      const off = abs(yy.sub(q.y).add(step1));
      const lens = float(1).sub(smoothstep(thick.mul(0.5).sub(0.5), thick.mul(0.5).add(0.12), off)).mul(smoothstep(0.35, 1.3, thick));
      rock.assign(mix(rock, srgb(178, 134, 104), lens.mul(0.72)));
    }
    // The pale cap over each mouth of the train's bore (world/ledges.ts), and the bed it grows out of,
    // which runs back into the cliff on either side and is lost within a stone's throw.
    // (it begins where the ledge ends: nearer, it lay across the red buttress. And its edge is a block's
    // edge, moved by the tone of each: broken up by the fine noise it was a fringe of fur)
    const capBed = fall(18, 46, fromMouth(wp)).mul(smoothstep(14.5, 17.5, fromMouth(wp))).mul(fall(0.8, 1.15, abs(wp.y.sub(35).add(vTone.sub(0.5).mul(2.4))))).mul(0.45);
    rock.assign(mix(rock, srgb(208, 150, 92), max(capBed, step(6.5, vMat).mul(0.92))));
    // each block weathers to a tone of its own (baked with it), and broad stains lie over many
    if (LOOK.even) rock.assign(mix(rock, srgb(166, 84, 56).mul(dot(rock, vec3(0.3, 0.6, 0.1)).div(0.172)), LOOK.even));
    // (behind a street or an arena people stand before the rock: there its lowest six metres are held calm)
    const loud = LOOK.bands || LOOK.hue ? smoothstep(5, 9, overGround(wp, n)).mul(0.75).add(0.25).toVar() : float(1);
    if (LOOK.bands) {
      // three beds together, mauve, ochre, mauve, that rise and dip and are broken at each joint; then plain red again
      const bed = fract(yy.add(sin(along.div(23)).mul(1.3)).add(N(vec2(along.div(210), 0.43)).g.sub(0.5).mul(9)).add(vTone.sub(0.5).mul(1.1)).div(47));
      const mauve = smoothstep(0.3, 0.306, bed).mul(fall(0.5, 0.506, bed));
      // (hardly any of it low in the canyon where the wall looks west: under that gold mauve is salmon pink, and it lay in a
      // patch on the cliff's foot by the track at the Halt)
      const gilt = smoothstep(0.45, 0.75, sn.x.negate()).mul(fall(60, 110, wp.y)).mul(-0.9).add(1);
      const ochre = smoothstep(0.36, 0.366, bed).mul(fall(0.43, 0.436, bed));
      rock.assign(mix(rock, mix(srgb(132, 82, 86), srgb(190, 118, 62), ochre), mauve.mul(LOOK.bands).mul(loud).mul(step(vMat, 1.5)).mul(gilt)));
    }
    if (LOOK.hue) rock.mulAssign(mix(vec3(1), mix(vec3(1.14, 1.12, 0.84), vec3(0.84, 0.74, 1.12), smoothstep(0.2, 0.8, vTone)), loud.mul(LOOK.hue)));
    rock.mulAssign(vTone.sub(0.5).mul(0.3 * LOOK.tone).add(1));
    rock.mulAssign(float(1).sub(smoothstep(0.56, 0.78, nFace).mul(0.2 * LOOK.mark)));
    rock.mulAssign(nFine.mul(0.28).add(0.86));
    // Within a few paces a wall has a grain: chips and hairline cracks in patches, lying the way the beds lie. (On the
    // road under a bank there was nothing in the picture but a blur.)
    // (and it is broken: slabs as long as an arm and flakes the size of a hand, each with a lean of its own that the light
    // finds, a lit upper edge and the dark of the one above. With tone alone the wall was a print of a wall)
    const faces = vec2(0).toVar();
    If(gd.lessThan(26).and(wild.greaterThan(0.5)).and(flatness.lessThan(0.97)), () => { // (not under earth)
      const k = fall(9, 26, gd).toVar();
      // (by the tone each block of the wall was given in the bake, a turn and a size of its own: laid one way and at one size
      // over everything they were tiles)
      const turn = vCut.sub(0.33).mul(1.7).toVar();
      const size = fract(vCut.mul(3.7)).mul(0.9).add(0.6).toVar();
      const laid = vec2(grainUv.x.mul(cos(turn)).add(grainUv.y.mul(sin(turn))), grainUv.y.mul(cos(turn)).sub(grainUv.x.mul(sin(turn)))).toVar();
      const q = laid.mul(select(n.y.greaterThan(0.6), vec2(1), vec2(1, 2.2))).div(size).add(N(grainUv.div(1.9)).rg.sub(0.5).mul(0.3)).toVar();
      const chips = D(q.div(6.1).add(0.37)).toVar();
      const grit = D(q.div(1.7).add(0.11)).toVar();
      const some = smoothstep(0.42, 0.6, N(grainUv.div(6.3).add(0.2)).g).toVar();
      // (how squarely the wall's own two ways, along and up, lie on this triangle: on one that leans and turns away from both
      // the flakes were drawn out into streaks)
      const square = select(n.y.greaterThan(0.6), float(1), smoothstep(0.42, 0.68, max(abs(n.x), abs(n.z)))).toVar();
      const slab = some.mul(0.5).add(0.5).mul(k).mul(square).toVar();
      rock.mulAssign(chips.g.sub(0.5).mul(0.34).mul(slab).add(1));
      const under = chips.g.sub(D(q.add(vec2(0.02, 0.055)).div(6.1).add(0.37)).g).toVar();
      rock.mulAssign(under.mul(0.95).mul(slab).add(1).clamp(0.5, 1.45));
      faces.assign(vec2(chips.g.sub(0.5), sin(chips.g.mul(23)).mul(0.5)).mul(0.62).mul(slab));
      // (not on rock that leans back: over its slabs, below, the net of cracks was dried mud)
      const leansBack = smoothstep(0, 0.18, up).mul(fall(0.6, 0.76, up));
      rock.mulAssign(mix(vec3(1), vec3(0.55, 0.45, 0.52), chips.r.mul(some).mul(k).mul(0.7).mul(leansBack.mul(-0.8).add(1))));
      rock.mulAssign(grit.g.sub(0.5).mul(0.16).add(grit.a.sub(0.5).mul(0.22)).mul(k).add(1));
      // (and at arm's length: flakes the size of a hand, each a little higher or lower than the next, so that one edge of it
      // takes the light and the other is dark; hairlines; and the stone's own grit. There was nothing here but blur)
      If(gd.lessThan(9), () => {
        const kk = fall(3.5, 9, gd).toVar();
        const h = vec2(laid.x.add(laid.y.mul(0.35)), laid.y.mul(1.6).sub(laid.x.mul(0.3))).div(size.mul(1.3).add(0.15)).add(chips.b.sub(0.5).mul(0.1)).toVar();
        const a = D(h.div(1.7)).toVar();
        const step2 = a.g.sub(D(h.add(vec2(0.011, 0.02)).div(1.7)).g);
        const sand = N(grainUv.div(0.31)).b.sub(N(grainUv.add(vec2(0.004, 0.006)).div(0.31)).b);
        const bareHere = some.mul(0.65).add(0.35).mul(kk).mul(square).toVar();
        rock.mulAssign(step2.mul(0.8).add(a.g.sub(0.5).mul(0.24)).mul(bareHere).add(sand.mul(smoothstep(0.4, 0.62, chips.b).mul(0.5).add(0.12)).mul(kk)).add(1).clamp(0.55, 1.5));
        rock.mulAssign(mix(vec3(1), vec3(0.58, 0.48, 0.54), a.r.mul(bareHere).mul(0.55)));
        faces.addAssign(vec2(sin(a.g.mul(17)).mul(0.5), a.g.sub(0.5)).mul(0.5).mul(bareHere));
      });
    });
    // The wall is built of beds (the sibling study's recipe 2, from Signal Dunes): thin pale and dark
    // leaves about a metre apart in some beds and not others. They run along the strata, so the eye reads laid rock, not paving.
    // (not within a few paces, and not on worked rock underground: a hand-width lamination seen
    // close on a sloping face read as rain running down it)
    If(gd.greaterThan(12).and(gd.lessThan(240)).and(vMat.lessThan(1.5)), () => {
      const b2 = N(vec2(0.37, yy.mul(0.071))).g;
      const b3 = N(vec2(0.71, yy.mul(0.29))).b;
      const lam = sin(yy.mul(5.5).add(b3.mul(9)));
      rock.mulAssign(float(1).add(lam.mul(0.12 * LOOK.mark).mul(smoothstep(0.42, 0.66, b2)).mul(fall(70, 240, gd)).mul(smoothstep(12, 45, gd))));
    });
    // Here and there a course stands a hand out over its parting: a lip that takes the light, and the
    // hollow under it. It runs a few blocks and stops, and every fracture shifts it by a hand, for
    // a line that goes round the whole tower is a ruler's.
    // (chipped every few hands, and not by the fine grain that frays the beds' colours: a lip is stone, that was fur)
    const chip = N(vec2(along.div(11), yy.div(47))).g.sub(0.5).mul(0.5).toVar();
    If(gd.lessThan(420).and(vMat.lessThan(1.5)).and(sn.y.lessThan(0.6)), () => {
    const brow = row.a.sub(0.5).mul(4).sub(nFine.sub(0.5).mul(0.5)).sub(0.4).sub(vTone.sub(0.5).mul(0.4)).add(chip).toVar();
    const lipOn = smoothstep(0.47, 0.53, N(vec2(along.div(33), yy.div(19))).g).mul(step(vMat, 1.5)).mul(fall(0.35, 0.6, sn.y)).mul(fall(170, 420, gd)).mul(Math.min(1, LOOK.mark));
    rock.mulAssign(mix(vec3(1), vec3(1.9, 2.2, 1.25), smoothstep(-0.02, 0.03, brow).mul(fall(0.13, 0.22, brow)).mul(lipOn)));
    const deepLip = smoothstep(0.3, 0.7, N(vec2(along.div(19), yy.div(23).add(0.37))).r).mul(0.85).add(0.15);
    rock.mulAssign(mix(vec3(1), vec3(0.52, 0.42, 0.62), smoothstep(-0.5, -0.06, brow).mul(fall(-0.03, 0.01, brow)).mul(lipOn).mul(deepLip)));
    });
    // (varnish runs down a cliff that stands under the sky. Underground, and on any face that leans
    // well back, the same streaks ran down the slope like rain.)
    const varnished = step(vMat, 1.5).mul(smoothstep(0.05, 0.3, skyVis)).mul(float(1).sub(smoothstep(0.3, 0.6, sn.y)));
    const drip = N(vec2(along.div(9), wp.y.div(210))).toVar();
    rock.mulAssign(float(1).sub(smoothstep(0.58, 0.72, drip.g).mul(0.14).mul(varnished)));
    // A plain wall still has joints: the flared foot of a buttress is smooth for thirty metres (the walls behind the
    // Lazy K's barn), and it was one sheet of orange. Storeys of ten metres or so, each parted into blocks by clefts of
    // its own, dark plum with the far lip in the sun; each block a shade of its own; and water has run down some of
    // them from the parting above.
    const plain = step(vMat, 1.5).mul(smoothstep(0.05, 0.3, skyVis)).mul(fall(0.62, 0.85, n.y)).mul(fall(260, 560, gd)).mul(LOOK.mark).toVar();
    If(plain.greaterThan(0.01), () => {
      // (by the height itself, without the fine grain that frays the beds' colours: these are edges)
      const y = wp.y.sub(roll).toVar();
      const v = y.add(sin(y.mul(0.23)).mul(2)).div(10).toVar();
      const k = floor(v).toVar();
      const up = fract(v).toVar();
      const u = along.div(8.5).add(die(k, float(0), 1).mul(7)).toVar();
      const id = floor(u).toVar();
      // Close by it must break as rock does, or it is laid stone: from nothing to its full width along the way, a third of
      // them gone. Only that goes by how near one is, never where the cleft runs, or it would slide as one walks up to it.
      const near = fall(22, 75, gd).toVar();
      // (straight, as rock parts, a few degrees off the plumb, and with a kink on its way up)
      const kink = max(up.sub(die(id, k, 11).mul(0.5).add(0.25)), 0).mul(die(id, k, 12).sub(0.5)).mul(0.3);
      const d = fract(u).sub(die(id, k, 2).mul(0.6).add(0.2)).add(chip.mul(0.05)).add(up.sub(0.5).mul(die(id, k, 3).sub(0.5)).mul(0.17)).add(kink).mul(8.5).toVar();
      // (none where the rock leans well back: drawn down a flared foot they were long scratches in clay)
      const open = step(0.3, die(id, k, 4)).mul(fall(0.24, 0.4, sn.y)).mul(mix(float(1), step(0.34, die(id, k, 13)), near)).toVar();
      const way = select(die(id, k, 14).greaterThan(0.5), up, float(1).sub(up));
      const wide = die(id, k, 5).mul(0.17).add(0.07).mul(mix(up.mul(-0.6).add(1.15), smoothstep(0.04, 0.8, way).mul(fall(0.86, 0.99, way)).mul(1.25), near)).add(0.004).toVar();
      // (each its own weight: all alike, a mesa in full sun was barrels in black hoops)
      const cleft = fall(wide.mul(0.45), wide, abs(d)).mul(open).mul(die(id, k, 18).mul(0.75).add(0.25));
      const e = d.mul(select(select(abs(sn.x).greaterThan(abs(sn.z)), air.sunDir.z, air.sunDir.x).greaterThan(0), float(-1), float(1)));
      const lip = smoothstep(wide.mul(0.7), wide, e).mul(fall(wide.add(0.1), wide.add(0.42), e)).mul(open).mul(smoothstep(0.01, 0.07, wide));
      // (and there a block has no sides to part it from the next, so it has no shade of its own either)
      const block = die(id.add(step(0, d)), k, 6).sub(0.5).mul(fall(0.24, 0.4, sn.y)).mul(near.mul(-0.45).add(1));
      // (each block's parting lies at a height of its own, up to half a metre from the next one's: corners that miss)
      const rise = up.sub(die(id.add(step(0, d)), k, 15).mul(0.05)).toVar();
      // (from nothing to full along the block, one way or the other)
      const over = fract(u);
      const far = select(die(id, k, 16).greaterThan(0.5), over, float(1).sub(over));
      const thin = mix(float(1), smoothstep(0.1, 0.75, far).mul(fall(0.8, 0.98, far)).mul(chip.mul(1.2).add(0.95)), near).mul(0.011).toVar();
      const part = fall(thin, thin.mul(1.9).add(0.0004), abs(rise.sub(0.011))).mul(step(0.24, die(id.add(step(0, d)), k, 7))).mul(fall(0.24, 0.4, sn.y)).mul(die(id.add(step(0, d)), k, 17).mul(0.85).add(0.1));
      // the stain: a head at the parting, a ragged tail, and here and there a pale one, of lime
      const s = along.div(5.4).toVar();
      const sid = floor(s);
      const run = float(1).sub(fract(v.div(3))).mul(30);
      const reach = die(sid, floor(v.div(3)), 8).mul(20).add(8);
      const wet = step(0.52, die(sid, floor(v.div(3)), 9)).mul(smoothstep(0, 0.22, fract(s))).mul(fall(0.72, 1, fract(s)))
        .mul(smoothstep(0.3, 0.7, drip.b.add(drip.r).mul(0.5))).mul(smoothstep(0, 1.2, run)).mul(fall(reach.mul(0.35), reach, run));
      const lime = step(0.78, die(sid, floor(v.div(3)), 10));
      const look = vec3(block.mul(0.36).add(1)).toVar();
      look.mulAssign(mix(vec3(1), mix(vec3(0.56, 0.46, 0.62), vec3(1.22, 1.28, 1.36), lime), wet.mul(0.75)));
      look.mulAssign(mix(vec3(1), vec3(0.52, 0.4, 0.5), part));
      look.mulAssign(mix(vec3(1), vec3(1.34, 1.36, 1.2), lip.mul(0.8)));
      look.mulAssign(mix(vec3(1), vec3(0.42, 0.3, 0.42), cleft));
      rock.mulAssign(mix(vec3(1), look, plain));
    });
    // Rock that leans back: the flared feet of the buttes, the banks by the line, the slope behind a camp. Too steep for
    // scree and too flat for the clefts above, it was one smooth sheet of a colour at arm's length. It is the same beds,
    // broken small and stepped: each slab has a face to the front, a back that lies flatter and holds the dust, and the
    // dark of its own foot on the slab below. (Drawn as patches with wandering edges it was marble.)
    const broken = smoothstep(0, 0.18, up).mul(fall(0.6, 0.76, up)).mul(wild).mul(smoothstep(0.05, 0.3, skyVis)).mul(fall(60, 150, gd)).mul(fall(0.8, 0.97, flatness)).toVar();
    If(broken.greaterThan(0.004), () => {
      const soft = gd.mul(0.0014).add(0.012).toVar();
      const bit = D(vec2(along.div(6.1), wp.y.div(4.7)).add(0.61)).toVar();
      // (all but level: let wander by two metres the steps hung in swags, like cloth)
      const y = wp.y.add(N(vec2(along.div(97), wp.y.div(131))).g.sub(0.5).mul(0.9)).toVar();
      // (in reaches a few metres tall and a dozen long, each broken fine, in middling slabs or in great ones, and their
      // ends shift from reach to reach: with one height of course all over, a butte's foot was laid brick)
      const tier = floor(y.div(3.84)).toVar();
      const reach = floor(along.div(11.5).add(die(tier, float(5), 31).mul(6)).add(bit.g.sub(0.5).mul(0.06))).toVar();
      const kind = die(tier, reach, 32).toVar();
      const tall = select(kind.lessThan(0.3), float(0.48), select(kind.lessThan(0.68), float(0.96), float(1.28))).toVar();
      const v = y.div(tall).add(sin(y.mul(2.7).add(reach)).mul(0.13)).add(bit.g.sub(0.5).mul(0.07)).toVar();
      const k = floor(v).toVar();
      const f = fract(v).toVar();
      const u = along.div(tall.mul(1.5).add(0.9)).add(die(k, reach, 21).mul(9)).add(f.sub(0.5).mul(die(k, float(3), 22).sub(0.5)).mul(0.5)).add(bit.g.sub(0.5).mul(0.03)).toVar();
      const id = floor(u).toVar();
      const g = fract(u).toVar();
      const r = die(id, k, 23).toVar();
      // (some slabs are in two)
      const cut = die(id, k, 24).mul(0.4).add(0.3).toVar();
      const two = step(0.4, r).toVar();
      const mine = die(id.mul(2).add(step(cut, g).mul(two)), k, 25).toVar();
      const crack = min(min(g, g.oneMinus()), mix(float(1), abs(g.sub(cut)), two)).mul(1.7);
      const back = float(0.5).add(mine.mul(0.36)).toVar();
      const tread = smoothstep(back.sub(soft), back.add(soft), f).toVar();
      const foot = fall(0.0, mine.mul(0.16).add(0.09), f).toVar();
      const bare = smoothstep(0.3, 0.52, N(vec2(along.div(27), wp.y.div(31)).add(0.4)).g).mul(0.45).add(0.55).mul(broken).toVar(); // here and there it is a little worn (at a third, the foot of the cliff by the Halt's track was a smooth bulge with cracks drawn on)
      const look = vec3(mine.sub(0.5).mul(0.42).add(1)).toVar();
      look.mulAssign(bit.g.sub(0.5).mul(0.24).add(1));
      look.mulAssign(mix(vec3(0.9, 0.87, 0.92), vec3(1.24, 1.26, 1.2), tread));
      look.mulAssign(mix(vec3(1), vec3(0.42, 0.32, 0.42), foot.mul(0.85)));
      look.mulAssign(mix(vec3(1), vec3(0.48, 0.36, 0.44), fall(soft.mul(0.6), soft.mul(1.6).add(0.02), crack).mul(tread.mul(-0.5).add(1)).mul(0.85)));
      // (the thick ones show the thin beds they are made of, no two alike)
      const leaf = fract(f.mul(tall.mul(3.2)).add(mine.mul(0.8)).add(bit.g.mul(0.3))).toVar();
      look.mulAssign(leaf.sub(0.5).mul(0.3).mul(step(0.9, tall)).mul(fall(20, 45, gd)).add(1));
      look.mulAssign(mix(vec3(1), vec3(0.72, 0.62, 0.68), bit.r.mul(fall(9, 26, gd)).mul(0.6)));
      rock.mulAssign(mix(vec3(1), look, bare));
      lean.assign(vec2(mine.sub(0.5).mul(0.7).add(bit.g.sub(0.5).mul(0.3)), mix(float(-0.34), float(0.42), tread).add(bit.b.sub(0.5).mul(0.3))).mul(bare));
    });
    lean.addAssign(faces.mul(float(1).sub(flatness)));
    });
    const alb = rock.toVar();
    // what the road asks of the ground round it, for the marks that lie on both
    const w = float(0).toVar();
    const street = onStreet(wp).toVar();
    let own: any;
    /** How far the ground here is broken rock on a slope: no mud cracks and no river pebbles lie on that. */
    const scree = float(0).toVar();
    If(loose, () => {
    // flats: sand by country
    const sand = mix(srgb(140, 104, 96), srgb(186, 118, 78), smoothstep(40, 105, wp.y)).toVar();
    sand.assign(mix(sand, srgb(186, 114, 80), smoothstep(170, 235, wp.y)));
    sand.assign(mix(sand, srgb(172, 131, 102), smoothstep(290, 350, wp.y)));
    // (five places have a soil of their own: grounds.ts)
    own = groundsAt(wp, skyVis);
    sand.assign(soilOf(own, sand, 0.9));
    // (every layer of the ground's tone fades out before it is finer than the screen can draw)
    const swathe = N(wp.xz.div(120).add(0.37)).r;
    sand.assign(mix(sand, sand.mul(vec3(0.84, 0.62, 0.5)), smoothstep(0.42, 0.66, swathe).mul(0.45).mul(fall(2500, 8000, gd))));
    sand.assign(mix(sand, sand.mul(vec3(1.14, 1.1, 1.02)), fall(0.3, 0.55, N(wp.xz.div(310)).r).mul(0.55)));
    // a deeper, redder earth than the old flat sand: under this sun the pale one bleached to cream
    sand.mulAssign(vec3(0.97, 0.94, 0.97).mul(0.8));
    sand.mulAssign(mix(float(0.5), nMid, fall(900, 3000, gd)).mul(0.16).add(mix(float(0.5), nGrain, fall(90, 360, gd)).mul(0.14)).add(0.86));
    // drifts of darker, redder earth, a few paces to a few dozen across: where the dust lies thin
    // and the hardpan shows (one even tone from wall to wall was a sheet of card)
    const drift = smoothstep(0.42, 0.68, N(wp.xz.div(37).add(0.71)).g).mul(0.6).mul(fall(800, 2600, gd)).add(smoothstep(0.46, 0.64, N(wp.xz.div(12.5).add(0.23)).r).mul(0.4).mul(fall(280, 900, gd)));
    sand.mulAssign(mix(vec3(1), vec3(0.72, 0.62, 0.58), drift));
    // clods: patches a couple of metres across, each its own tone
    sand.mulAssign(mix(float(0.5), D(wp.xz.div(38)).g, fall(700, 2400, gd)).mul(0.12).add(0.94));
    // Scrub seen from far: past where the real bushes are drawn, the flats still carry them, as a
    // grey-green dot and the long shadow it throws away from the sun, thick in some stretches and
    // none in others. (Without them a plain a few hundred metres off was bare card: the critic
    // measured a quarter of the painting's detail there.)
    If(gd.greaterThan(110).and(gd.lessThan(1900)), () => {
      const scrub = farScrub(wp, 4.3, smoothstep(110, 200, gd).mul(fall(900, 1900, gd))).toVar();
      sand.assign(mix(sand, sand.mul(vec3(0.5, 0.44, 0.62)), scrub.y.mul(0.75)));
      sand.assign(mix(sand, mix(srgb(80, 90, 62), srgb(112, 104, 66), scrub.z), scrub.x));
    });
    // Where sand gives way to rock is ragged, by the grain of the ground and not by the triangle: a
    // slope's two triangles to the quad lean a little apart, and decided facet by facet they came out
    // one sand and one rock, a harlequin of diamonds down every bank.
    // (and sand on any slope is half the rock it lies on, so the two never part by much)
    // (most of the way to it, and on anything short of level: a ledge two metres deep on a canyon
    // wall, in grey sand at half the rock's colour, lay on the shaded wall like a smear of pale paint)
    sand.assign(mix(sand, mix(sand, rock, 0.85), float(1).sub(smoothstep(0.78, 0.97, up))));
    alb.assign(mix(rock, sand, flatness));
    // roads and trails
    const rd = roadTex.sample(wp.xz.div(500));
    const inZone = step(0, wp.x).mul(step(wp.x, 500)).mul(step(0, wp.z)).mul(step(wp.z, 500));
    const road = rd.r.mul(step(abs(wp.y.sub(rd.g.mul(512))), 8)).mul(flatness).mul(inZone);
    w.assign(smoothstep(0.08, 0.8, road.add(nMid.sub(0.5).mul(0.5)).add(nGrain.sub(0.5).mul(0.2))).mul(step(0.01, road)));
    const onRoad = float(0).toVar();
    const off = float(0).toVar();
    const over = vec2(0).toVar();
    If(w.greaterThan(0.001), () => {
    const scuff = N(wp.xz.div(1.9)).g.toVar();
    // a road is the same earth, packed and a little paler, with a soft ragged edge
    const dirt = soilOf(own, srgb(190, 142, 110), 0.7).mul(scuff.mul(0.34).add(0.8));
    alb.assign(mix(alb, dirt, w.mul(0.72)));
    // (and at the town well every wagon goes round by the same side: straight on, the ruts ran under it)
    const atWell = wp.xz.sub(vec2(228, 88));
    const round = exp(atWell.y.mul(atWell.y).div(-90)).mul(step(abs(atWell.x), 14));
    off.assign(rd.b.sub(0.5).mul(12).add(N(wp.xz.div(29)).r.sub(0.5).mul(0.5)).add(round.mul(2.5)));
    // The ramp across a wagon road falls to nothing in one texel at its edge, and on the way down it
    // passes through every value: read there, it drew a pair of hair-thin false ruts along one side
    // of every road. Only trust it where its neighbours are on the road too.
    const rb = (x: number, z: number) => roadTex.sample(wp.xz.add(vec2(x, z)).div(500)).b;
    const inside = step(0.03, min(min(rb(0.8, 0), rb(-0.8, 0)), min(rb(0, 0.8), rb(0, -0.8))));
    // and where the ramp runs true, a metre to the metre: at a bend one stretch's ramp is cut off
    // by the next, and the jump drew lines and zigzags
    // (over the same 1.6 m, never from one pixel to the next: close by, the map's 256 steps are wider
    // than a pixel, and the ruts and prints under the lens came out in dots and stripes)
    over.assign(vec2(rb(0.8, 0).sub(rb(-0.8, 0)), rb(0, 0.8).sub(rb(0, -0.8))));
    const steady = fall(1.5, 2.4, length(over).mul(12 / 1.6));
    onRoad.assign(w.mul(step(0.03, rd.b)).mul(inside).mul(steady));
    // Main Street has one wagon's ruts of its own in street.ts.
    const rutted = onRoad.mul(float(1).sub(street)).toVar();
    If(rutted.greaterThan(0.001), () => {
    // wheel ruts: two thin worn lines a wheel's width, broken where the ground is hard (drawn half a
    // metre broad they were stains, not tracks)
    // (and drifts of loose dirt lie over them and eat their edges: whole and even, from the phone's
    // camera, they were a pair of dark rails)
    const drifted = smoothstep(0.42, 0.6, N(wp.xz.div(2.3).add(0.71)).r.mul(0.7).add(scuff.mul(0.3)));
    const worn = smoothstep(0.3, 0.62, N(wp.xz.div(6.1)).g.add(N(wp.xz.div(1.7)).b.mul(0.3))).mul(float(1).sub(drifted.mul(0.85)));
    const track = abs(abs(off).sub(0.74));
    // (a street broad enough for two wagons has a second pair either side, wandering by itself:
    // one pair down the middle of Main Street, at a fifth, was all a street 12 m wide had)
    const off2 = abs(off.add(N(wp.xz.div(17).add(0.4)).g.sub(0.5).mul(0.9))).sub(2.7);
    const track2 = abs(abs(off2).sub(0.74));
    const worn2 = smoothstep(0.36, 0.66, N(wp.xz.div(7.3).add(0.31)).g.add(N(wp.xz.div(1.7)).b.mul(0.3)));
    const rut = max(fall(0.04, 0.2, track).mul(worn), fall(0.04, 0.17, track2).mul(worn2).mul(0.8).mul(float(1).sub(round)));
    // the earth a wheel pushes out stands as a pale ridge either side of its rut
    const berm = fall(0.06, 0.2, abs(track.sub(0.36))).mul(worn);
    const crown = float(1).sub(smoothstep(0.15, 0.5, abs(off))).mul(scuff);
    alb.mulAssign(float(1).sub(rutted.mul(rut.mul(0.36).add(crown.mul(0.1)))).add(rutted.mul(berm).mul(0.12)));
    });
    // (and all over a street or a yard, thinner: trodden earth is pocked wherever people walk)
    If(gd.lessThan(70), () => {
      const trod = fall(0.37, 0.43, D(wp.xz.div(4.1).add(0.53)).b).mul(w).mul(fall(25, 70, gd));
      alb.mulAssign(float(1).sub(trod.mul(0.3)));
    });
    });
    // Hoof prints down a road between its ruts: a horseshoe a hand across, open at the heel, one foot
    // then the other at a walk's stride. They come in runs, where the earth is soft, and each is half
    // blown away: the toe bites deepest and is darkest, and a scrap of the lip away from the sun is
    // lit. Close by only: past a few strides they are part of the scuffed ground. They lie along the
    // road, whose way is the slope of its ramp, taken to the nearest of sixteen so that a line of them
    // does not shear as the road bends.
    // (up Main Street they go between the wagon's ruts)
    const inTown = step(0.5, street);
    // whole under the lens, gone in a dozen strides: a trail leads the eye in, it does not pave the street
    const nearby = max(onRoad.mul(float(1).sub(inTown)), street.mul(inTown)).mul(fall(3, 13, gd)).toVar();
    If(nearby.greaterThan(0.001), () => {
    const turn = atan(over.y, over.x.add(1e-5)).mul(8 / Math.PI).add(0.5).floor().mul(Math.PI / 8).mul(float(1).sub(inTown));
    const offHere = mix(off, acrossTrack(wp), inTown);
    const side = vec2(cos(turn), sin(turn));
    const way = vec2(sin(turn).negate(), cos(turn));
    const sunG = normalize(air.sunDir.xz);
    const bit = float(0).toVar();
    const lip = float(0).toVar();
    const crumb = smoothstep(0.38, 0.6, N(wp.xz.div(0.37)).g);
    for (const [lane, stride, seed, dir] of [[0.18, 0.92, 0, 1], [-1.45, 1.05, 7.3, -1]]) {
      // (two riders came by: one down the middle, one wide of the ruts, the other way)
      const across = offHere.sub(lane).add(N(wp.xz.div(13).add(seed)).r.sub(0.5).mul(0.7));
      const hand = step(0, across);
      const along2 = dot(wp.xz, way).div(stride).add(hand.mul(0.5));
      const rnd = fract(sin(floor(along2).add(hand.mul(57)).add(seed).mul(12.9898)).mul(43758.5453));
      // A rider changing line in the street: heels splay at different
      // angles and miss one another by a few fingers on the turn.
      const pitch = rnd.sub(0.5).mul(inTown);
      const heelAt = fract(along2).sub(0.5).mul(stride).add(rnd.sub(0.5).mul(0.2)).mul(dir);
      const foot = vec2(abs(across).sub(0.15).add(pitch.mul(heelAt.mul(0.56).add(0.105))), heelAt);
      const r = length(foot.mul(vec2(1.12, 1)));
      const toe = smoothstep(-0.03, 0.045, foot.y);
      const heel = float(1).sub(smoothstep(0.012, 0.03, foot.y.negate().sub(abs(foot.x).mul(0.4))).mul(fall(0.018, 0.036, abs(foot.x))));
      const take = smoothstep(0.34, 0.48, N(wp.xz.div(12).add(seed * 0.13 + 0.37)).g);
      // The damp earth between the wheels holds a better impression.
      const damp = lane > 0 ? inTown : float(0);
      const soft = mix(take, float(1), damp.mul(0.46)).mul(step(float(0.24).sub(damp.mul(0.14)), rnd)).mul(heel).mul(rnd.mul(0.4).add(0.65));
      bit.addAssign(fall(0.008, 0.024, abs(r.sub(0.064))).mul(soft).mul(mix(crumb.mul(0.7), float(1), toe)));
      // (the way to the sun, in the print's own frame)
      const toSun = vec2(dot(sunG, side).mul(hand.mul(2).sub(1)), dot(sunG, way).mul(dir));
      // (the earth the toe threw up: broad enough to see, and only on the side the sun strikes)
      lip.addAssign(fall(0.008, 0.028, abs(r.sub(0.095))).mul(soft).mul(crumb.mul(0.5).add(0.5)).mul(smoothstep(-0.1, 0.6, dot(foot, toSun).div(max(r, 1e-3)).negate())));
      // and the sole's own hollow, a shade under the ground round it
      bit.addAssign(fall(0.03, 0.062, r).mul(soft).mul(0.3));
    }
    alb.mulAssign(float(1).sub(bit.min(1).mul(nearby).mul(0.72)).add(lip.min(1).mul(nearby).mul(0.62)));
    });
    // authored materials: 1 packed earth, 2 mine rock, 3 worked rock, 4 silver-bearing rock
    // Packed earth is laid by how much of it each corner of a triangle has, and its edge is ragged
    // by the grain of the ground. Given whole to one triangle and not to the next, a yard of it
    // ended in a zigzag of saw teeth two metres long.
    // (less of it up a bank: there the rock's own facets come through the packed earth's edge)
    const packed = vEarth.add(nGrain.sub(0.5).mul(0.5)).toVar();
    If(packed.greaterThan(0.07), () => {
    const earthK = smoothstep(0.32, 0.68, packed.add(N(wp.xz.div(9).add(0.17)).g.sub(0.5).mul(0.5)));
    alb.assign(mix(alb, soilOf(own, srgb(176, 128, 92), 0.75).mul(nGrain.mul(0.26).add(0.86)), earthK.mul(flatness.mul(smoothstep(0.7, 0.95, up).mul(0.7).add(0.3)))));
    });
    // (laid last of all it covered every stone and grain of the bank with one blot of colour)
    If(wp.y.lessThan(RIVER_Y + 2.6).and(wild.greaterThan(0.5)), () => {
      alb.assign(mix(alb, riverBed(), fall(RIVER_Y + 0.3, RIVER_Y + 2.6, wp.y).mul(flatness)));
    });
    // Scree: what lies on a slope no sand would stay on is the wall's own rubble. Blocks a metre across and hand-sized
    // ones between, the big ones low down; chutes where it still runs, darker, and pale tongues of what came last.
    // (Painted as earth, the cone behind the Halt was one flat sheet, paler than any wall round it.)
    // (by the facet more than by the rounded slope: where a cone meets the flat that one says level half way up it)
    const leans = mix(up, n.y, 0.65).toVar();
    // (and by the rounded one too, off the roads: a level triangle at a wall's foot lay there bare and pale among the
    // stones of its neighbours, like a sheet of glass)
    const byFacet = smoothstep(0.36, 0.5, leans).mul(fall(0.86, 0.955, leans));
    const byLand = smoothstep(0.36, 0.5, up).mul(fall(0.85, 0.94, up)).mul(smoothstep(0.55, 0.7, n.y)).mul(float(1).sub(w.min(1))).mul(0.9);
    const rubble = max(byFacet, byLand).mul(smoothstep(0.02, 0.2, flatness)).mul(wild).mul(smoothstep(0.05, 0.3, skyVis)).toVar();
    scree.assign(rubble);
    If(rubble.greaterThan(0.01), () => {
      const from = texture(strata, vec2(0.5, yy.add(16).div(512))).level(6).rgb.toVar();
      const wide = fall(120, 420, gd).toVar();
      const close = fall(18, 60, gd).toVar();
      const chute = N(vec2(atan(sn.z, sn.x).mul(0.9).add(along.div(47)), wp.y.div(170))).g.toVar();
      const run = smoothstep(0.52, 0.66, chute).toVar();
      // far off, the tone of whole blocks; under the stones by one's feet, what they lie on, broken small
      const big = D(grainUv.add(N(grainUv.div(2.7)).rg.sub(0.5).mul(0.38)).div(17).add(0.29)).toVar();
      const little = D(grainUv.div(3.7).add(0.53)).toVar();
      const look = vec3(big.g.sub(0.5).mul(mix(float(0.55), float(0.16), close)).mul(wide).mul(float(1).sub(run.mul(0.7))).add(1)).toVar();
      look.mulAssign(little.g.sub(0.5).mul(0.42).mul(close).add(1));
      look.mulAssign(mix(vec3(1), vec3(0.72, 0.62, 0.7), little.r.mul(close).mul(0.4)));
      const tilt = vec2(little.g.sub(0.5), sin(little.g.mul(19)).mul(0.5)).mul(0.4).mul(close).toVar();
      // The stones themselves, each apart from the next, with sides, a top and the dark it throws on what it lies on. (One
      // sheet of blocks that all met at their edges was a tiled floor, and with its edges torn by a noise the hide of a beast.)
      If(close.greaterThan(0.01), () => {
        const flat = n.y.greaterThan(0.6);
        const lineX = select(abs(sn.x).greaterThan(abs(sn.z)), vec3(0, 0, 1), vec3(1, 0, 0));
        const toSun = select(flat, air.sunDir.xz, vec2(dot(lineX, air.sunDir), air.sunDir.y));
        const lay = (cell: number, turn: number, k: number, fill: any, seen: any) => {
          const st = stoneAt(grainUv, toSun, cell, turn, k, fill);
          const cover = st.cover.mul(seen).toVar();
          look.mulAssign(st.dark.mul(seen).mul(-0.55).add(1));
          look.assign(mix(look, mix(vec3(0.7, 0.63, 0.7), vec3(1.32, 1.28, 1.2), st.tone), cover));
          tilt.assign(mix(tilt, st.lean, cover));
        };
        If(gd.lessThan(9), () => lay(0.17, 1.4, 71, float(0.5), fall(4.5, 9, gd)));
        lay(0.4, 0.7, 31, float(0.78).sub(channel.mul(0.34)), fall(12, 30, gd)); // (a river's bank is earth with stones in it)
        If(channel.lessThan(0.5), () => lay(1.05, 2.25, 51, mix(float(0.62), float(0.12), run), close));
        const w = select(flat, vec3(tilt.x, 0, tilt.y), lineX.mul(tilt.x).add(vec3(0, tilt.y, 0))).toVar();
        const side = normalize(vec3(sn.z, 0, sn.x.negate()).add(vec3(1e-4, 0, 0)));
        lean.addAssign(vec2(dot(w, side), dot(w, cross(sn, side))).mul(rubble));
      });
      look.mulAssign(mix(vec3(1), vec3(0.74, 0.66, 0.74), run));
      look.mulAssign(mix(vec3(1), vec3(1.22, 1.14, 1.04), fall(0.3, 0.42, chute)));
      alb.assign(mix(alb, mix(from.mul(1.12), alb.mul(1.08), max(channel.mul(0.85), byLand.sub(byFacet).clamp(0, 1).mul(0.85))).mul(look), rubble.mul(0.92)));
    });
    });
    const worked = float(0).toVar();
    If(vMat.greaterThan(1.5).and(vMat.lessThan(2.5)), () => {
        // (where a passage breaks out under the sky its rock is the mesa's own again: the stair's head
        // on Mission Butte lay as charcoal slabs across the courtyard)
        const under = max(float(1).sub(smoothstep(0.3, 0.7, skyVis)), float(1).sub(flatness).mul(0.92)); // a shaft's walls stay dark
        // The train's bore is cold: slate blue rock, its beds told by light and dark alone. So blue that
        // the orange of a lamp only brings it round to violet, and what is warm in there is a timber, a
        // face, a warning on a roof. (As the country's red rock under those lamps it was all one orange,
        // the Queen's teeth and her mark with it. The halls in Mission Butte, far above, keep theirs.)
        const bore = boreAt(vMat, wp);
        const wall = mix(rock.mul(vec3(0.8, 0.7, 0.7)), vec3(0.4, 0.46, 0.92).mul(dot(rock, vec3(0.3, 0.5, 0.2))).mul(vTone.mul(0.7).add(0.65)), bore);
        const bed = mix(srgb(78, 63, 62), srgb(50, 56, 84), bore).mul(nGrain.mul(0.3).add(0.8));
        alb.assign(mix(alb, mix(wall, bed, flatness), under));
        // The bore and Underhalt share a wall, and it is one rock: the same blocks (density.ts `hewnBlock`), joints
        // and colour from the mouth to the cavern and on, whichever of the two each triangle was given to.
        worked.assign(bore.mul(under));
      })
      .ElseIf(vMat.greaterThan(2.5).and(vMat.lessThan(3.5)), () => {
        worked.assign(1);
      })
      .ElseIf(vMat.greaterThan(3.5).and(vMat.lessThan(4.5)), () => {
        // the Mother Lode's rock, slabs and veins and the light the veins throw on it: lode.ts
        const lode = lodeRock({ wp, n, D });
        silverV.assign(lode.silver);
        alb.assign(lode.alb);
        glossV.assign(lode.gloss);
        veins.assign(lode.glow);
      });
    If(worked.greaterThan(0), () => {
      const cold = boreAt(vMat, wp);
      const grey = dot(rock, vec3(0.3, 0.5, 0.2));
      const mrock = mix(mix(rock, vec3(grey), 0.5).mul(vec3(0.6, 0.54, 0.52)), vec3(0.38, 0.34, 0.94).mul(grey).mul(vTone.mul(1.0).add(0.52)), cold);
      const face = mix(mrock, mix(srgb(84, 68, 66), srgb(66, 60, 82), cold).mul(nGrain.mul(0.35).add(0.75)), flatness);
      // a hewn wall is blocks and the fractures between them (lode.ts); only where no sky is seen
      // (under the cold rock's real planes and clefts the drawn ones are only its grain)
      const joints = mix(float(1), hewn(vec2(along, wp.y), D), mix(float(1), float(0.42), cold).mul(float(1).sub(flatness)).mul(float(1).sub(smoothstep(0, 0.3, skyVis))));
      alb.assign(mix(alb, face.mul(joints), worked));
    });
    // (after the authored materials, so a mine floor has its rubble too; no wind underground)
    // Stones and grit on the flats, fewer where wheels and boots pass. Three sizes: cobbles a hand
    // across, pebbles, and a fine fleck; each stone is lit on its sunward edge and dark on the other,
    // which is what makes it stand on the ground instead of being a spot of paint.
    If(loose, () => {
    // (and all of this is laid on the map, so it is asked of the triangle too: where a bank's rounded
    // normal called it ground and the triangle itself stood steep, the stones and clods were drawn
    // out down it in long streaks, like rain on a cave wall)
    const lie = smoothstep(0.55, 0.8, n.y);
    If(n.y.greaterThan(0.55), () => {
    const sunXZ = normalize(air.sunDir.xz);
    const near = fall(14, 60, gd).toVar(); // the small sizes only shimmer far off
    // (where wheels and boots pass most are kicked aside: pale flecks all over a street outshone the
    // hoof trail that runs up it)
    const quiet = float(1).sub(w.mul(0.62)).toVar();
    const patch = smoothstep(0.35, 0.6, N(wp.xz.div(17).add(0.63)).r).toVar(); // stones lie in drifts, not evenly
    // x: a pale stone here, y: a dark one, z: its sunward edge, w: the shadow it throws on the ground
    const level = smoothstep(0.8, 0.93, up); // stones lie on ground, not up a wall or a bank
    const stone = (scale: number, shift: number, reach: number) => {
      const uv = wp.xz.div(scale).add(shift);
      const here = D(uv).b.sub(0.5);
      const toSun = abs(D(uv.add(sunXZ.mul(reach))).b.sub(0.5));
      const body = abs(here);
      return vec4(smoothstep(0.06, 0.12, here), smoothstep(0.06, 0.12, here.negate()), max(body.sub(toSun), 0), max(toSun.sub(body), 0));
    };
    // The earth is not one colour: trodden plates a stride across and patches a few paces across,
    // each its own tone, with only a hair of a crack between (drawn with a dark joint they were
    // crazy paving). Seen from a rooftop, a street of plain colour was a sheet of card.
    const mid2 = fall(50, 170, gd).toVar();
    const cobble = vec4(0).toVar();
    If(gd.lessThan(170), () => {
      const clod = D(wp.xz.div(7).add(0.13)).toVar();
      const plate = D(wp.xz.div(23).add(0.57));
      const clods = clod.g.sub(0.5).mul(0.1).add(plate.g.sub(0.5).mul(0.1)).sub(clod.r.mul(0.035)).mul(2.4).mul(mid2).mul(flatness).mul(lie).mul(wild);
      alb.mulAssign(clods.add(1));
      // cobbles: stones a hand or two across, lying in drifts, each with its lit edge and its shadow
      cobble.assign(stone(21, 0.63, 0.004).mul(patch.mul(0.85).add(0.15)).mul(mid2));
    });
    If(up.greaterThan(0.8).and(gd.lessThan(STONES)).and(vMat.lessThan(3.5).or(channel.greaterThan(0.5))), () => {
      const st = stone(8, 0, 0.005).mul(patch.mul(0.75).add(0.25)).add(cobble).add(stone(5.1, 0.27, 0.006).mul(patch)).toVar();
      // (the smallest, till the grit under one's boots takes over from them)
      const small = near.mul(smoothstep(6, 11, gd)).toVar();
      If(small.greaterThan(0.001), () => {
        st.addAssign(stone(2.7, 0.41, 0.006).mul(small));
      });
      st.mulAssign(quiet.mul(float(1).sub(scree.mul(0.85))).mul(flatness).mul(level).mul(lie).mul(stonesOf(own)).mul(1.6).mul(fall(STONES * 0.6, STONES, gd)));
      const grey = dot(alb, vec3(0.3, 0.5, 0.2));
      // (a stone in the road wears the road's own dust: grey, the evening's violet made it a lilac spot)
      const pale = mix(vec3(grey).mul(vec3(1.12, 1.04, 0.96)).add(0.03), alb.mul(1.22), w.mul(0.75));
      alb.assign(mix(alb, pale, clamp(st.x, 0, 1).mul(0.7)));
      alb.mulAssign(float(1).sub(clamp(st.y, 0, 1).mul(0.25)));
      alb.mulAssign(float(1).add(clamp(st.z, 0, 0.5).mul(0.9)).sub(clamp(st.w, 0, 0.5).mul(0.9)));
    });
    // Under one's boots the earth has a tooth: lumps with a lit side, and here and there a run of broken grit, each piece
    // with its faces and its shadow. (Where people stop to talk there was a blur with flat spots on it.)
    If(gd.lessThan(11).and(up.greaterThan(0.6)).and(vMat.lessThan(3.5).or(channel.greaterThan(0.5))), () => {
      // (up a bank too: the lumps stopped at its foot, and the bank stood over them like a sheet of glass. Its stones are its own, above)
      const k = fall(6, 11, gd).mul(flatness).mul(lie).toVar();
      const lump = (p: any) => dot(N(p.div(0.95)).gb, vec2(0.4, 0.6));
      const run = patch.mul(w.mul(-0.45).add(1)).mul(level).mul(float(1).sub(scree)).toVar();
      // (rough where the grit lies, trodden smoother between: all of one roughness it was orange peel)
      alb.mulAssign(lump(wp.xz).sub(lump(wp.xz.add(sunXZ.mul(0.016)))).mul(run.mul(1.1).add(0.45)).mul(k).add(1));
      If(run.greaterThan(0.02), () => {
        const st = stoneAt(wp.xz, sunXZ, 0.12, 0.5, 71, run.mul(0.6));
        const on = st.cover.mul(k).toVar();
        alb.mulAssign(st.dark.mul(k).mul(-0.42).add(1));
        alb.assign(mix(alb, alb.mul(mix(vec3(0.72, 0.68, 0.74), vec3(1.26, 1.24, 1.2), st.tone)).mul(dot(st.lean, sunXZ).mul(0.9).add(1)), on));
      });
    });
    If(near.greaterThan(0.001).and(up.greaterThan(0.82)), () => {
      const fleck = D(wp.xz.div(6)).a.sub(0.5).mul(0.2).mul(near);
      // wind ripples on open sand, in patches, square to the wind
      const rip = sin(dot(wp.xz, vec2(0.83, 0.56)).mul(16).add(N(wp.xz.div(9)).r.mul(22)));
      const ripple = rip.mul(0.07).mul(near).mul(smoothstep(0.52, 0.7, N(wp.xz.div(41).add(0.19)).g)).mul(float(1).sub(w)).mul(smoothstep(0.1, 0.4, skyVis));
      // (only on ground that lies level: carried up a slope by the map's own projection, the ripples
      // ran down a cave wall like rain)
      alb.mulAssign(mix(float(1), fleck.add(ripple).add(1), flatness.mul(smoothstep(0.82, 0.96, up)).mul(lie)));
    });
    });
    // (by the rounded slope: asked of the facet, a triangle that leans over a rim had half of them and its neighbour all,
    // and lay on the slickrock like a sheet of glass. Only where the facet itself is a wall are there none)
    const lies = smoothstep(0.62, 0.86, sn.y).mul(smoothstep(0.3, 0.5, n.y));
    groundMarks(own, wp, alb, glossV, D, flatness.mul(lies).mul(float(1).sub(street)).mul(float(1).sub(scree)).toVar(), w, gd);
    });
    If(street.greaterThan(0.004), () => {
      alb.assign(streetMarks(wp, alb));
    });
    layStraw(wp, alb, gd);
    If(nearHollow(wp), () => {
      alb.mulAssign(hollowBed(wp));
    });
    // the river bed, wet and dark near the waterline (its earth is laid above, under the stones)
    If(wp.y.lessThan(RIVER_Y + 2.6).and(vMat.lessThan(1.5).or(vMat.greaterThan(4.5))), () => {
      const wet = fall(RIVER_Y + 0.3, RIVER_Y + 2.6, wp.y);
      alb.assign(mix(alb, riverBed(), wet.mul(float(1).sub(flatness))));
      glossV.assign(max(glossV, wet.mul(0.25)));
    });
    return vec4(alb, 1);
  })();
  // The wall is lit by its true facets: they are the faces of its blocks (scarp.ts), and flat. Loose
  // ground is not faceted: sand and scree take the rounded normal.
  m.normalNode = Fn(() => {
    const n = normalWorldGeometry;
    const soft = normalize(mix(n, normalize(vSn), flatness.mul(0.85))).toVar();
    If(abs(lean.x).add(abs(lean.y)).greaterThan(0.002), () => {
      const side = normalize(vec3(soft.z, 0, soft.x.negate()).add(vec3(1e-4, 0, 0)));
      soft.assign(normalize(soft.add(side.mul(lean.x)).add(cross(soft, side).mul(lean.y))));
    });
    If(onStreet(positionWorld).greaterThan(0.004), () => {
      soft.assign(normalize(soft.add(rutLean(positionWorld, length(positionWorld.sub(cameraPosition))))));
    });
    return normalize(cameraViewMatrix.mul(vec4(soft, 0)).xyz);
  })();
  m.roughnessNode = float(1).sub(glossV.mul(0.75));
  // Dry sand and rock have next to no mirror in them. Left at a standard surface's four per cent,
  // the low sun's glancing reflection burned the whole ground toward it out to white.
  m.specularIntensityNode = mix(float(0.03), float(1), glossV);
  m.metalnessNode = silverV.mul(0.6);
  m.emissiveNode = srgb(150, 175, 230).mul(silverV).mul(0.05).add(veins).add(poolSky(positionWorld));
  m.aoNode = vAo;
  // (only where the frame has that second target: a material that brings its own outputs to a frame
  // without them draws nothing at all, and the phone lost every rock)
  if (surface.targets) m.mrtNode = mrt({ normal: veiledNormal(normalFlat) });
  m.uniforms = { tRoads: roadTex };
  return m;
}
