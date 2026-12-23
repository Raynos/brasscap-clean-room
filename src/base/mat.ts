// @ts-nocheck
// The render base's surfaces: one physically based model for everything lit.
// `litNode` is what `makeLit` hands out (vertex colour is albedo, vertex alpha
// is gloss, facets are flat); `terrainNode` is the ground; `farGroundNode` the
// desert beyond the zone. All three take the same sun, shadow, ambient and
// lamps, because they are the same material class.
import * as THREE from 'three/webgpu';
import {
  Fn, If, abs, attribute, cameraPosition, clamp, dot, float, floor, max, min, mix, modelViewProjection, modelWorldMatrix, normalView, normalWorld,
  normalize, positionGeometry, positionLocal, reflect, positionViewDirection, positionWorld, pow, select, sin, smoothstep, sqrt, step, texture, uniform,
  uv, varying, vec2, vec3, vec4, vertexColor, cameraViewMatrix, cross, normalWorldGeometry, output, length, dFdx, dFdy, fract, Discard, mrt, normalFlat, screenCoordinate,
} from 'three/tsl';
import { hand } from '../render/lit';
import { APRON, RIVER_Y, ZONE } from '../world/layout';
import { strataTexture } from '../world/terrain';
import { N, air, fall, fogAmount, horizon, srgb, veiledNormal } from './air';
import { cloudTexture, detailTexture } from './detail';
import { skyVis } from './light';
import { hewn, lodeGlow, lodeRock } from './lode';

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
 * The cliff's blocks: a face breaks into upright columns some eleven metres across, each cut
 * into lengths of its own, every joint bent a little. x, y: two numbers of the
 * block's own, 0 to 1; z: how near this point is to the block's edge, 0 at the joint.
 */
const blockOf = (along: any, y: any) => {
  const h = (p: any) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
  const warp = N(vec2(along.div(190), y.div(150))).rg.sub(0.5);
  // columns first (the rock joints upright), each cut into lengths of its own
  const u = along.div(11).add(warp.x.mul(2.2));
  const col = floor(u);
  // (courses, not pillars: at 16 to 42 m a block was taller than a house and a butte was a row of
  // upright smears, where every painting lays its rock in beds a few metres deep)
  const tall = h(vec2(col, 9.1)).mul(8).add(5);
  const v = y.div(tall).add(warp.y.mul(0.8)).add(h(vec2(col, 3.7)).mul(5.3));
  const cell = vec2(col, floor(v));
  const fu = fract(u);
  const fv = fract(v);
  const edge = min(min(fu, float(1).sub(fu)).mul(11), min(fv, float(1).sub(fv)).mul(tall));
  return vec3(h(cell), h(cell.add(vec2(17.7, 5.1))), edge);
};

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
const built = (gloss: any) => {
  const c = cloudTexture();
  const d = detailTexture();
  const g4 = attribute('grain', 'vec4');
  const p = positionGeometry;
  const nG = normalize(cross(dFdx(p), dFdy(p)));
  const dull = float(1).sub(smoothstep(0.12, 0.4, gloss));
  // timber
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
  const timberK = max(g4.w, 0).mul(dull);
  const timber = float(1).add(streak.mul(0.62)).mul(float(1).sub(line.mul(0.32))).mul(float(1).sub(end.mul(0.22)));
  // masonry, and the weather on anything upright
  const flat = abs(nG.y).greaterThan(0.7);
  const q = select(flat, p.xz, vec2(select(abs(nG.x).greaterThan(abs(nG.z)), p.z, p.x), p.y));
  const D = texture(d, q.div(14));
  const where = smoothstep(0.54, 0.66, texture(c, q.div(7.3).add(0.63)).r);
  const stoneK = max(g4.w.negate(), 0);
  const stone = float(1).sub(D.r.mul(where).mul(0.3)).mul(float(1).add(D.g.sub(0.5).mul(0.22).mul(where.mul(0.8).add(0.2))));
  const runs = texture(c, vec2(q.x.mul(0.8), q.y.mul(0.06))).b.sub(0.5).mul(select(flat, float(0), float(0.2)));
  const other = float(1).add(runs.mul(dull));
  return mix(mix(other, timber, timberK), stone.mul(float(1).add(runs.mul(0.6))), stoneK);
};

/**
 * A post between the lens and the drifter. The ground's cells are each one draw, so a hitching
 * post or a telegraph pole in one cannot be faded as a plant is; instead the timbers (and only
 * those: a wall with a hole in it shows the nothing inside the house) are left out of the picture,
 * on a screen-door pattern, where they stand on the line from the lens to his chest or hard up
 * against the lens. Their shadows stay: this is the picture's mask, not the shadow's.
 */
const lensMask = () => {
  const g4 = attribute('grain', 'vec4');
  const eye = air.lensAt.xyz;
  const to = air.lensTo.sub(eye);
  const len = max(length(to), 1e-3);
  const dir = to.div(len);
  const rel = positionWorld.sub(eye);
  const t = dot(rel, dir);
  const across = length(rel.sub(dir.mul(t)));
  const between = smoothstep(-0.2, 0.1, t).mul(float(1).sub(smoothstep(len.sub(0.9), len.sub(0.45), t)));
  const onLine = float(1).sub(smoothstep(0.45, 0.8, across)).mul(between);
  const atLens = float(1).sub(smoothstep(0.5, 1.0, length(rel)));
  // (and, when the camera director finds no better spot, anything built: a surface filling the lens, or a face hidden)
  const nearAny = float(1).sub(smoothstep(0.95, 1.3, length(rel))).mul(air.lensFade.x);
  const gone = max(max(onLine, atLens).mul(max(g4.w, 0)).mul(air.lensAt.w), max(nearAny, float(1).sub(smoothstep(air.lensFade.z.add(0.45), air.lensFade.z.add(0.8), across)).mul(between).mul(air.lensFade.y)));
  const door = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189));
  return gone.mul(1.02).lessThanEqual(door);
};

const handSun = uniform(1).onRenderUpdate(() => hand.sun.value);
const handKey = uniform(hand.key.value);

/** A lit, faceted surface (see LitOpts in render/lit.ts). */
export function litNode(opts: any = {}): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial();
  m.flatShading = !opts.smooth;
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
  if (opts.rim) {
    // a back-light rim from the low sun and the sky, so figures lift off the ground behind them
    const V = normalize(cameraPosition.sub(positionWorld));
    const rim = pow(float(1).sub(max(dot(normalView, positionViewDirection), 0)), 3);
    const toward = max(dot(V.negate(), air.sunDir), 0);
    glow = glow.add(air.sunCol.mul(toward.mul(toward).mul(0.5).add(0.06)).mul(0.6).add(air.skyCol.mul(0.25)).mul(rim).mul(u.uRim).mul(skyVis));
  }
  if (opts.wrap) {
    // Flesh, cloth and leaves are not stone: light gets round them. The sun reaches a little past the
    // terminator, and the side turned from it is filled by the sky and the bright ground, so a face
    // under a hat brim is in shade, not in a hole.
    const base = min(alb, vec3(1));
    const ndl = dot(normalWorld, air.sunDir);
    const round = clamp(ndl.add(u.uWrap).div(u.uWrap.add(1)), 0, 1).sub(max(ndl, 0));
    const open = max(skyVis, 0.15);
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
  m.side = opts.side ?? THREE.FrontSide;
  m.transparent = opts.transparent ?? false;
  if (m.transparent) m.opacityNode = u.uOpacity;
  m.depthWrite = opts.depthWrite ?? true;
  m.uniforms = u; // the handles the game pokes (tint, flash, opacity)
  return m;
}

/** The ground: strata on the faces, sand on the flats, roads, the mines' rock and silver, the river bed. */
export function terrainNode(): THREE.Material {
  const m = new THREE.MeshPhysicalNodeMaterial();
  m.userData.ground = true; // the ambient gives the country and the things that stand on it different shares (light.ts)
  m.flatShading = true;
  const roads = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  roads.needsUpdate = true;
  const roadTex = texture(roads);
  const att = attribute('att', 'vec4');
  const vAo = varying(att.x);
  const vMat = varying(floor(att.z.mul(255).add(0.5))).setInterpolation('flat');
  const vEarth = varying(max(float(1).sub(abs(att.z.mul(255).sub(1))), 0));
  // The ground's rounded normal (terrain.ts): what tells ground from wall, and what loose sand is
  // lit by. Asked of the facet, each triangle of a slope answered for itself, and a bank of scree
  // came out a harlequin of sand and rock, lit and unlit.
  const vSn = varying(attribute('sn', 'vec4').xyz);
  const upOf = (n: any) => mix(n.y, normalize(vSn).y, 0.85);
  /** How much this point is ground a boot could stand on (sand, earth), 0 on a rock face. */
  const groundOf = (wp: any, n: any) => {
    // (all of it laid on the map. Two of these were laid by slanted projections, and a bank that
    // leaned along one's blind direction had its edge of sand and rock drawn out in long streaks:
    // rain down the pump house's cave wall, and smears on the canyon's near rock.)
    const nMid = N(wp.xz.div(46)).g;
    const nFine = N(wp.xz.div(5).add(0.31)).b;
    const nGrain = N(wp.xz.div(3.3).add(0.17)).b;
    return smoothstep(0.5, 0.9, upOf(n).add(nFine.sub(0.5).mul(0.16)).add(nGrain.sub(0.5).mul(0.3)).add(nMid.sub(0.5).mul(0.24)));
  };
  const strata = strataTexture();
  const detail = detailTexture();
  const D = (p: any) => texture(detail, p);
  const silverV = float(0).toVar('silver');
  const glossV = float(0).toVar('gloss');
  m.colorNode = Fn(() => {
    const wp = positionWorld;
    const n = normalWorldGeometry; // the true facet, not the tilted block normal below
    // The baked rock ends 110 m past the zone, and where a canyon runs out through that edge the
    // mesher shuts its mouth with a wall, unlit: a black tower in the gap behind the camp. A canyon's
    // mouth shows the country beyond, so that wall is not drawn.
    const rim = max(abs(wp.x.sub(ZONE / 2)), abs(wp.z.sub(ZONE / 2)));
    Discard(rim.greaterThan(ZONE / 2 + APRON - 0.6).and(abs(n.y).lessThan(0.5)));
    const nLow = N(wp.xz.div(310)).r;
    const nMid = N(wp.xz.div(46)).g;
    const cliffUv = vec2(wp.x.add(wp.z), wp.y);
    const nFace = N(cliffUv.mul(vec2(1 / 23, 1 / 90))).g;
    // The fine grain is laid the way the surface lies: on the map for ground, along the wall and up
    // it for a wall. Laid by one slanted projection for everything, any wall that leaned along that
    // projection's blind direction had its grain drawn out in long streaks, like rain down the
    // pump house's cave wall and the canyon's near rock.
    const sn = normalize(vSn);
    const grainUv = select(sn.y.greaterThan(0.65), wp.xz, vec2(select(abs(sn.x).greaterThan(abs(sn.z)), wp.z, wp.x), wp.y));
    const nFine = N(grainUv.div(5).add(0.31)).b;
    const nGrain = N(grainUv.div(3.3).add(0.17)).b;
    // rock faces: strata by height
    const yy = wp.y.add(nLow.sub(0.5).mul(16)).add(nMid.sub(0.5).mul(3)).add(nFine.sub(0.5).mul(0.9));
    const rock = texture(strata, vec2(0.5, yy.div(512))).rgb.toVar();
    // calmer than the raw strata: terracotta, not neon, and the pale caps do not bleach to white in the sun
    // (and dustier: measured against the paintings the lit mesa was a quarter too red and a third
    // short of blue, 203,81,47 where they have 158,80,67; a wax red, the critic said)
    // (the pale beds keep their cream: taken dustier with the red they went lilac-white, a cloth
    // hung on the cliff)
    rock.mulAssign(vec3(0.86, 0.65, 0.78));
    const pale = dot(rock, vec3(0.3, 0.5, 0.2));
    const paleK = smoothstep(0.2, 0.44, pale);
    // (and deeper still in the sun: at 0.74,0.66,0.6 less 0.44 a chasm wall of broad beds stood
    // cream, 206,108,67 where its painting has 157,66,60)
    rock.mulAssign(mix(vec3(0.5, 0.86, 1.36), vec3(0.74, 0.62, 0.54), paleK));
    rock.mulAssign(float(1).sub(paleK.mul(0.54)));
    rock.mulAssign(float(1).sub(smoothstep(0.56, 0.78, nFace).mul(0.42)));
    rock.mulAssign(nFine.mul(0.28).add(0.86));
    // the face is built of blocks: tall jointed columns, and within them ledgy courses, each block its
    // own tone with a dark joint round it; dark streaks of varnish run down from the rim
    // (which way a wall runs is asked of its rounded normal. Asked of each triangle, on a wall that
    // runs corner to corner of the map neighbours answered differently, each took its blocks from
    // another pattern, and a band of the cliff was torn into saw teeth of two tones.)
    const along = select(abs(sn.x).greaterThan(abs(sn.z)), wp.z, wp.x);
    const column = D(vec2(along.div(64), wp.y.div(110)));
    const course = D(vec2(along.div(22), wp.y.div(10)));
    rock.mulAssign(column.g.mul(0.3).add(0.85));
    rock.mulAssign(course.g.mul(0.2).add(0.9));
    // each slab's own turn to the sun shows in its colour too: gold where it faces the light, a
    // deeper red where it turns away, and a dark hair of a joint between
    const blk = blockOf(along, wp.y);
    const sideC = normalize(cross(vec3(0, 1, 0), sn).add(vec3(1e-4, 0, 0)));
    const toSun = dot(sideC, air.sunDir).mul(blk.x.sub(0.5)).mul(2).add(blk.y.sub(0.5).mul(air.sunDir.y).mul(2));
    const faceC = float(1).sub(smoothstep(0.58, 0.9, n.y));
    rock.mulAssign(mix(vec3(1), mix(vec3(0.84, 0.74, 0.8), vec3(1.12, 1.2, 1.02), smoothstep(-0.5, 0.5, toSun)), faceC));
    // (the joint is as wide as it has to be to show: a hand's width near, and never under a pixel
    // or so at any range, or a butte across the plain has tones and no blocks)
    const jointW = max(float(0.3), length(wp.sub(cameraPosition)).mul(0.0035));
    rock.mulAssign(float(1).sub(fall(0.0, jointW, blk.z).mul(0.4).mul(faceC)));
    // The wall is built of beds (the sibling study's recipe 2, from Signal Dunes): thin pale and dark
    // leaves about a metre apart in some beds and not others, and a dark parting a hand high between
    // one bed and the next. They run along the strata, so the eye reads laid rock, not paving.
    const sy = yy.add(dot(wp.xz, vec2(0.035, 0.022)));
    const b2 = N(vec2(0.37, sy.mul(0.071))).g;
    const b3 = N(vec2(0.71, sy.mul(0.29))).b;
    const nearBed = fall(70, 240, length(wp.sub(cameraPosition)));
    const lam = sin(sy.mul(5.5).add(b3.mul(9)));
    // (not within a few paces, and not on worked rock underground: a hand-width lamination seen
    // close on a sloping face read as rain running down it)
    const lamOn = smoothstep(12, 45, length(wp.sub(cameraPosition))).mul(step(vMat, 1.5));
    rock.mulAssign(float(1).add(lam.mul(0.2).mul(smoothstep(0.35, 0.6, b2)).mul(nearBed).mul(lamOn)));
    const parting = fract(sy.mul(0.42).add(b2.mul(1.5)));
    rock.mulAssign(float(1).sub(fall(0.0, 0.09, parting).mul(0.38).mul(nearBed.mul(0.7).add(0.3))));
    rock.mulAssign(float(1).sub(smoothstep(0.3, 0.7, column.r).mul(0.08)));
    rock.mulAssign(float(1).sub(course.r.mul(0.09)));
    // (varnish runs down a cliff that stands under the sky. Underground, and on any face that leans
    // well back, the same streaks ran down the slope like rain.)
    const varnished = step(vMat, 1.5).mul(smoothstep(0.05, 0.3, skyVis)).mul(float(1).sub(smoothstep(0.3, 0.6, sn.y)));
    rock.mulAssign(float(1).sub(smoothstep(0.58, 0.72, N(vec2(along.div(9), wp.y.div(210))).g).mul(0.14).mul(varnished)));
    // flats: sand by country
    const sand = mix(srgb(140, 104, 96), srgb(186, 118, 78), smoothstep(40, 105, wp.y)).toVar();
    sand.assign(mix(sand, srgb(186, 114, 80), smoothstep(170, 235, wp.y)));
    sand.assign(mix(sand, srgb(172, 131, 102), smoothstep(290, 350, wp.y)));
    // (every layer of the ground's tone fades out before it is finer than the screen can draw)
    const gd = length(wp.sub(cameraPosition));
    const swathe = N(wp.xz.div(120).add(0.37)).r;
    sand.assign(mix(sand, sand.mul(vec3(0.84, 0.62, 0.5)), smoothstep(0.42, 0.66, swathe).mul(0.45).mul(fall(2500, 8000, gd))));
    sand.assign(mix(sand, sand.mul(vec3(1.14, 1.1, 1.02)), fall(0.3, 0.55, nLow).mul(0.55)));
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
    const scrub = farScrub(wp, 4.3, smoothstep(110, 200, gd).mul(fall(900, 1900, gd)));
    sand.assign(mix(sand, sand.mul(vec3(0.5, 0.44, 0.62)), scrub.y.mul(0.75)));
    sand.assign(mix(sand, mix(srgb(80, 90, 62), srgb(112, 104, 66), scrub.z), scrub.x));
    // Where sand gives way to rock is ragged, by the grain of the ground and not by the triangle: a
    // slope's two triangles to the quad lean a little apart, and decided facet by facet they came out
    // one sand and one rock, a harlequin of diamonds down every bank.
    const up = upOf(n);
    const flatness = groundOf(wp, n);
    // (and sand on any slope is half the rock it lies on, so the two never part by much)
    // (most of the way to it, and on anything short of level: a ledge two metres deep on a canyon
    // wall, in grey sand at half the rock's colour, lay on the shaded wall like a smear of pale paint)
    sand.assign(mix(sand, mix(sand, rock, 0.85), float(1).sub(smoothstep(0.78, 0.97, up))));
    const alb = mix(rock, sand, flatness).toVar();
    // roads and trails
    const rd = roadTex.sample(wp.xz.div(500));
    const inZone = step(0, wp.x).mul(step(wp.x, 500)).mul(step(0, wp.z)).mul(step(wp.z, 500));
    const road = rd.r.mul(step(abs(wp.y.sub(rd.g.mul(512))), 8)).mul(flatness).mul(inZone);
    const scuff = N(wp.xz.div(1.9)).g;
    // a road is the same earth, packed and a little paler, with a soft ragged edge
    const dirt = srgb(190, 142, 110).mul(scuff.mul(0.34).add(0.8));
    const w = smoothstep(0.08, 0.8, road.add(nMid.sub(0.5).mul(0.5)).add(nGrain.sub(0.5).mul(0.2))).mul(step(0.01, road));
    alb.assign(mix(alb, dirt, w.mul(0.72)));
    const off = rd.b.sub(0.5).mul(12).add(N(wp.xz.div(29)).r.sub(0.5).mul(0.5));
    // wheel ruts: two thin worn lines a wheel's width, broken where the ground is hard (drawn half a
    // metre broad they were stains, not tracks)
    const worn = smoothstep(0.3, 0.62, N(wp.xz.div(6.1)).g.add(N(wp.xz.div(1.7)).b.mul(0.3)));
    const track = abs(abs(off).sub(0.74));
    // (a street broad enough for two wagons has a second pair either side, wandering by itself:
    // one pair down the middle of Main Street, at a fifth, was all a street 12 m wide had)
    const off2 = abs(off.add(N(wp.xz.div(17).add(0.4)).g.sub(0.5).mul(0.9))).sub(2.7);
    const track2 = abs(abs(off2).sub(0.74));
    const worn2 = smoothstep(0.36, 0.66, N(wp.xz.div(7.3).add(0.31)).g.add(N(wp.xz.div(1.7)).b.mul(0.3)));
    const rut = max(fall(0.04, 0.2, track).mul(worn), fall(0.04, 0.17, track2).mul(worn2).mul(0.8));
    // the earth a wheel pushes out stands as a pale ridge either side of its rut
    const berm = fall(0.06, 0.2, abs(track.sub(0.36))).mul(worn);
    const crown = float(1).sub(smoothstep(0.15, 0.5, abs(off))).mul(scuff);
    // The ramp across a wagon road falls to nothing in one texel at its edge, and on the way down it
    // passes through every value: read there, it drew a pair of hair-thin false ruts along one side
    // of every road. Only trust it where its neighbours are on the road too.
    const rb = (x: number, z: number) => roadTex.sample(wp.xz.add(vec2(x, z)).div(500)).b;
    const inside = step(0.03, min(min(rb(0.8, 0), rb(-0.8, 0)), min(rb(0, 0.8), rb(0, -0.8))));
    // and where the ramp runs true, a metre to the metre: at a bend one stretch's ramp is cut off
    // by the next, and the jump drew lines and zigzags
    const ramp = rd.b.mul(12);
    const span = max(length(dFdx(wp.xz)), length(dFdy(wp.xz)));
    const steady = fall(1.8, 3.2, max(abs(dFdx(ramp)), abs(dFdy(ramp))).div(max(span, 1e-4)));
    const onRoad = w.mul(step(0.03, rd.b)).mul(inside).mul(steady);
    alb.mulAssign(float(1).sub(onRoad.mul(rut.mul(0.36).add(crown.mul(0.1)))).add(onRoad.mul(berm).mul(0.12)));
    // hoof and boot prints down the middle of a road: small dark dents, thickest between the ruts
    const print = fall(0.34, 0.42, D(wp.xz.div(5.3).add(0.21)).b).mul(fall(0.2, 1.3, abs(off))).mul(onRoad);
    alb.mulAssign(float(1).sub(print.mul(0.5)));
    // (and all over a street or a yard, thinner: trodden earth is pocked wherever people walk)
    const trod = fall(0.37, 0.43, D(wp.xz.div(4.1).add(0.53)).b).mul(w).mul(fall(25, 70, length(wp.sub(cameraPosition))));
    alb.mulAssign(float(1).sub(trod.mul(0.3)));
    // authored materials: 1 packed earth, 2 mine rock, 3 worked rock, 4 silver-bearing rock
    // Packed earth is laid by how much of it each corner of a triangle has, and its edge is ragged
    // by the grain of the ground. Given whole to one triangle and not to the next, a yard of it
    // ended in a zigzag of saw teeth two metres long.
    // (less of it up a bank: there the rock's own facets come through the packed earth's edge)
    const earthK = smoothstep(0.32, 0.68, vEarth.add(nGrain.sub(0.5).mul(0.5)).add(N(wp.xz.div(9).add(0.17)).g.sub(0.5).mul(0.5)));
    alb.assign(mix(alb, srgb(176, 128, 92).mul(nGrain.mul(0.26).add(0.86)), earthK.mul(flatness.mul(smoothstep(0.7, 0.95, up).mul(0.7).add(0.3)))));
    If(vMat.greaterThan(1.5).and(vMat.lessThan(2.5)), () => {
        // (where a passage breaks out under the sky its rock is the mesa's own again: the stair's head
        // on Mission Butte lay as charcoal slabs across the courtyard)
        const under = max(float(1).sub(smoothstep(0.3, 0.7, skyVis)), float(1).sub(flatness).mul(0.92)); // a shaft's walls stay dark
        alb.assign(mix(alb, mix(rock.mul(vec3(0.8, 0.7, 0.7)), srgb(78, 63, 62).mul(nGrain.mul(0.3).add(0.8)), flatness), under));
      })
      .ElseIf(vMat.greaterThan(2.5).and(vMat.lessThan(3.5)), () => {
        const mrock = mix(rock, vec3(dot(rock, vec3(0.3, 0.5, 0.2))), 0.5).mul(vec3(0.6, 0.54, 0.52));
        alb.assign(mix(mrock, srgb(84, 68, 66).mul(nGrain.mul(0.35).add(0.75)), flatness));
        // a hewn wall is blocks and the fractures between them (lode.ts); only where no sky is seen
        alb.mulAssign(mix(float(1), hewn(vec2(along, wp.y), D), float(1).sub(flatness).mul(float(1).sub(smoothstep(0, 0.3, skyVis)))));
      })
      .ElseIf(vMat.greaterThan(3.5).and(vMat.lessThan(4.5)), () => {
        // the Mother Lode's rock, slabs and veins and the light the veins throw on it: lode.ts
        const lode = lodeRock({ wp, n, D });
        silverV.assign(lode.silver);
        alb.assign(lode.alb);
        glossV.assign(lode.gloss);
      });
    // (after the authored materials, so a mine floor has its rubble too; no wind underground)
    // Stones and grit on the flats, fewer where wheels and boots pass. Three sizes: cobbles a hand
    // across, pebbles, and a fine fleck; each stone is lit on its sunward edge and dark on the other,
    // which is what makes it stand on the ground instead of being a spot of paint.
    const sunXZ = normalize(air.sunDir.xz);
    const near = fall(14, 60, length(wp.sub(cameraPosition))); // the small sizes only shimmer far off
    const quiet = float(1).sub(w.mul(0.3));
    const patch = smoothstep(0.35, 0.6, N(wp.xz.div(17).add(0.63)).r); // stones lie in drifts, not evenly
    // x: a pale stone here, y: a dark one, z: its sunward edge, w: the shadow it throws on the ground
    const level = smoothstep(0.8, 0.93, up); // stones lie on ground, not up a wall or a bank
    // (and all of this is laid on the map, so it is asked of the triangle too: where a bank's rounded
    // normal called it ground and the triangle itself stood steep, the stones and clods were drawn
    // out down it in long streaks, like rain on a cave wall)
    const lie = smoothstep(0.55, 0.8, n.y);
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
    const mid2 = fall(50, 170, length(wp.sub(cameraPosition)));
    const clod = D(wp.xz.div(7).add(0.13));
    const plate = D(wp.xz.div(23).add(0.57));
    const clods = clod.g.sub(0.5).mul(0.1).add(plate.g.sub(0.5).mul(0.1)).sub(clod.r.mul(0.035)).mul(2.4).mul(mid2).mul(flatness).mul(lie).mul(step(vMat, 1.5));
    alb.mulAssign(clods.add(1));
    // cobbles: stones a hand or two across, lying in drifts, each with its lit edge and its shadow
    const cobble = stone(21, 0.63, 0.004).mul(patch.mul(0.85).add(0.15)).mul(mid2);
    const big = stone(8, 0, 0.005).mul(patch.mul(0.75).add(0.25)).add(cobble);
    const mid = stone(5.1, 0.27, 0.006).mul(patch);
    const small = stone(2.7, 0.41, 0.006).mul(near);
    const st = big.add(mid).add(small).mul(quiet).mul(flatness).mul(level).mul(lie).mul(step(vMat, 3.5)).mul(1.6);
    const grey = dot(alb, vec3(0.3, 0.5, 0.2));
    alb.assign(mix(alb, vec3(grey).mul(vec3(1.12, 1.04, 0.96)).add(0.03), clamp(st.x, 0, 1).mul(0.7)));
    alb.mulAssign(float(1).sub(clamp(st.y, 0, 1).mul(0.25)));
    alb.mulAssign(float(1).add(clamp(st.z, 0, 0.5).mul(0.9)).sub(clamp(st.w, 0, 0.5).mul(0.9)));
    const fleck = D(wp.xz.div(6)).a.sub(0.5).mul(0.2).mul(near);
    // wind ripples on open sand, in patches, square to the wind
    const rip = sin(dot(wp.xz, vec2(0.83, 0.56)).mul(16).add(N(wp.xz.div(9)).r.mul(22)));
    const ripple = rip.mul(0.07).mul(near).mul(smoothstep(0.52, 0.7, N(wp.xz.div(41).add(0.19)).g)).mul(float(1).sub(w)).mul(smoothstep(0.1, 0.4, skyVis));
    // (only on ground that lies level: carried up a slope by the map's own projection, the ripples
    // ran down a cave wall like rain)
    alb.mulAssign(mix(float(1), fleck.add(ripple).add(1), flatness.mul(smoothstep(0.82, 0.96, up)).mul(lie)));
    // the river bed, wet and dark near the waterline
    If(vMat.lessThan(1.5).or(vMat.greaterThan(4.5)), () => {
      const wet = fall(RIVER_Y + 0.3, RIVER_Y + 2.6, wp.y);
      const bed = mix(srgb(84, 66, 54), srgb(138, 116, 90), nGrain).mul(mix(0.55, 1.0, smoothstep(4, 9, wp.y)));
      alb.assign(mix(alb, bed, wet));
      glossV.assign(max(glossV, wet.mul(0.25)));
    });
    return vec4(alb, 1);
  })();
  // A cliff is not one smooth skin: it is blocks, each sitting a little off the plane of the face.
  // Every block of the joint pattern tilts its own way, so it takes the sun as its own facet and
  // the face breaks into ledges and slabs.
  const facet = 0.9;
  // Where a wall only grazes the sun, each small triangle of it falls one side or the other of the
  // light by its own slight turn, and the wall was strewn with hard dark triangles in bow-tie
  // pairs. There the wall is lit by its rounded normal, and the terminator is a grade.
  const grazed = (n: any) => {
    const sn = normalize(vSn);
    const a = dot(n, air.sunDir);
    const b = dot(sn, air.sunDir);
    const k = float(1).sub(smoothstep(0.1, 0.42, abs(b)));
    // (and anywhere, a triangle that disagrees with the slope it is part of about which side of the
    // sun it is on: one dark triangle on a lit bank, or one lit on a dark)
    const lone = float(1).sub(smoothstep(-0.08, 0.14, a)).mul(smoothstep(0.02, 0.24, b)).add(smoothstep(-0.14, 0.08, a).mul(float(1).sub(smoothstep(-0.24, -0.02, b))));
    return normalize(mix(n, sn, max(k, lone)));
  };
  if (surface.rich) {
    m.normalNode = Fn(() => {
      const wp = positionWorld;
      const n = grazed(normalWorldGeometry);
      const sn = normalize(vSn);
      const along = select(abs(sn.x).greaterThan(abs(sn.z)), wp.z, wp.x);
      // three sizes: the upright blocks (blockOf), the jointed columns of the colour above, and
      // (faintly, or the face turns to brickwork) its courses
      const column = D(vec2(along.div(64), wp.y.div(110))).g.sub(0.5);
      const course = D(vec2(along.div(22), wp.y.div(10))).g.sub(0.5);
      const face = float(1).sub(smoothstep(0.58, 0.9, n.y));
      const side = normalize(cross(vec3(0, 1, 0), n).add(vec3(1e-4, 0, 0)));
      const blk = blockOf(along, wp.y);
      const turn = blk.x.sub(0.5).mul(1.5).add(column.mul(0.35)).add(course.mul(0.2));
      const lean = blk.y.sub(0.5).mul(1.1).sub(column.mul(0.25)).add(course.mul(0.2));
      // (never past a half turn of the face, and less underground: a block turned right away from
      // a lamp three metres off was a black triangle on the pump house wall)
      const cap = 0.55;
      const tilt = side.mul(clamp(turn, -cap, cap)).add(vec3(0, clamp(lean, -cap, cap), 0));
      const nw = normalize(n.add(tilt.mul(face).mul(facet * 2).mul(smoothstep(0, 0.3, skyVis).mul(0.65).add(0.35))));
      // loose ground is not faceted: sand and scree take the rounded normal
      const soft = normalize(mix(nw, normalize(vSn), groundOf(wp, n).mul(0.85)));
      return normalize(cameraViewMatrix.mul(vec4(soft, 0)).xyz);
    })();
  } else {
    m.normalNode = Fn(() => {
      const n = grazed(normalWorldGeometry);
      const soft = normalize(mix(n, normalize(vSn), groundOf(positionWorld, n).mul(0.85)));
      return normalize(cameraViewMatrix.mul(vec4(soft, 0)).xyz);
    })();
  }
  m.roughnessNode = float(1).sub(glossV.mul(0.75));
  // Dry sand and rock have next to no mirror in them. Left at a standard surface's four per cent,
  // the low sun's glancing reflection burned the whole ground toward it out to white.
  m.specularIntensityNode = mix(float(0.03), float(1), glossV);
  m.metalnessNode = silverV.mul(0.6);
  m.emissiveNode = srgb(150, 175, 230).mul(silverV).mul(0.05).add(lodeGlow(vMat, D));
  m.aoNode = vAo;
  // The occlusion pass reads the true facet, not the tilted block above: fed the tilt, it found a
  // crease at the edge of every block and smeared soot over each cliff.
  // (only where the frame has that second target: a material that brings its own outputs to a frame
  // without them draws nothing at all, and the phone lost every rock)
  if (surface.targets) m.mrtNode = mrt({ normal: veiledNormal(normalFlat) });
  m.uniforms = { tRoads: roadTex };
  return m;
}

/** The desert beyond the zone's apron, out to the horizon. */
export function farGroundNode(): THREE.Material {
  const m = new THREE.MeshStandardNodeMaterial();
  m.flatShading = true;
  m.colorNode = Fn(() => {
    const wp = positionWorld;
    const sand = srgb(197, 128, 86).toVar();
    // Rolling waves, not the noise map: stretched over a plain this size the map's own texels
    // showed, a net of ruled lines crossing the desert.
    const roll = (p: any) =>
      sin(p.x.mul(6.283).add(sin(p.y.mul(4.1).add(0.7)).mul(2.1)))
        .add(sin(p.y.mul(8.23).add(sin(p.x.mul(5.3).add(2.9)).mul(1.7))))
        .mul(0.25)
        .add(0.5);
    // (each wave fades out before it is finer than the screen can draw)
    const away = length(wp.sub(cameraPosition));
    sand.assign(mix(sand, sand.mul(vec3(0.84, 0.62, 0.5)), smoothstep(0.42, 0.66, roll(wp.xz.div(120).add(0.37))).mul(0.45).mul(fall(900, 2600, away))));
    sand.assign(mix(sand, sand.mul(vec3(1.14, 1.1, 1.02)), fall(0.3, 0.55, roll(wp.xz.div(310))).mul(0.55).mul(fall(2400, 7000, away))));
    // long shadows of country we never see
    sand.mulAssign(vec3(0.97, 0.9, 0.905).mul(0.8));
    // brush and juniper, by the clump: near ones a few metres apart, far ones the size of a grove,
    // each with its shadow (a plain with nothing growing on it was bare card to the horizon)
    for (const [cell, n0, n1, f0, f1] of [[11, 160, 320, 1300, 2600], [34, 900, 1800, 4500, 9000]] as const) {
      const scrub = farScrub(wp, cell, smoothstep(n0, n1, away).mul(fall(f0, f1, away)));
      sand.assign(mix(sand, sand.mul(vec3(0.5, 0.44, 0.62)), scrub.y.mul(0.7)));
      sand.assign(mix(sand, mix(srgb(80, 90, 62), srgb(112, 104, 66), scrub.z), scrub.x));
    }
    // (soft and faint: hard-edged and dark, seen edge-on from a rim, they were smeared bands)
    return vec4(sand.mul(float(1).sub(smoothstep(0.38, 0.74, roll(wp.xz.div(900).add(0.11))).mul(0.34).mul(fall(7000, 20000, away)))), 1);
  })();
  m.roughnessNode = float(1);
  m.metalnessNode = float(0);
  // hazed here (the scene's haze does not reach a surface drawn at the far plane): by the horizon
  // the plain is the sky's own colour, so the world has no edge
  m.fog = false;
  m.outputNode = Fn(() => {
    const f = fogAmount(positionWorld, cameraPosition);
    const dist = length(positionWorld.sub(cameraPosition));
    const far = smoothstep(900, 7000, dist);
    // (and by its edge it is the horizon's colour exactly: hazed only to the fog's own red it met
    // the sky in a hard line, a pale band between the plain and the far mesas)
    const hz = horizon(normalize(positionWorld.sub(cameraPosition))).mul(0.92);
    const hazed = mix(output.rgb, mix(f.rgb, hz, 0.6), max(f.a, far));
    return vec4(mix(hazed, hz, smoothstep(5000, 24000, dist)), 1);
  })();
  // The plain is level, and says so itself. Left to find its facet from the screen's own slopes,
  // 30 km out, the normal broke into blocks on the phone tier and the low sun on them drew a grid
  // of dashes to the horizon.
  m.flatShading = false;
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  // drawn at the far plane, behind all real rock (it runs 30 km out, past the camera's reach)
  m.vertexNode = Fn(() => {
    const p = modelViewProjection;
    return vec4(p.xy, p.w.mul(0.99999), p.w);
  })();
  m.depthWrite = false;
  return m;
}
