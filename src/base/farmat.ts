// @ts-nocheck
// The country beyond the zone (world/far.ts): its rock and its plain. Both are
// lit here, by hand, with the same sun and the same evening sky as everything
// else (light.ts `openLight`) and what the bake found of shadow: no shadow map
// reaches out there and no lamp does, so they cost a phone very little.
import * as THREE from 'three/webgpu';
import {
  Fn, If, abs, attribute, cameraPosition, cameraViewMatrix, clamp, dot, float, floor, fract, length, log, max, mix,
  modelViewProjection, mrt, normalFlat, normalize, normalWorldGeometry, positionWorld, sign, sin, smoothstep, step, texture, uniform, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { FAR_C, MAP } from '../world/far';
import { strataTexture } from '../world/terrain';
import { N, air, cloudShade, fall, fogAmount, horizon, skyCol, srgb, veiledNormal } from './air';
import { openLight } from './light';
import { ROCK_BANDS, surface } from './mat';
import { wide } from './wide';

/** A place on the plain, on its map (far.ts `mapU`). */
const mapUv = (p: any) => {
  const d = p.sub(FAR_C);
  return sign(d).mul(log(abs(d).div(MAP.a).add(1))).mul(0.5 / MAP.l).add(0.5);
};

/** The plain's own colour, before light: earth, washes, tracks and scrub. `m` is its map there. */
const plainColour = (wp: any, m: any, away: any) => {
  const sand = srgb(186, 114, 80).mul(vec3(0.66, 0.6, 0.62)).toVar();
  // stretches of redder and of paler earth, a few hundred metres across; each fades before the
  // screen is too coarse for it
  const a = N(wp.xz.div(1430).add(0.37)).r;
  const b = N(wp.xz.div(390).add(0.71)).g;
  sand.assign(mix(sand, sand.mul(vec3(0.76, 0.58, 0.52)), smoothstep(0.44, 0.66, a).mul(0.7)));
  sand.assign(mix(sand, sand.mul(vec3(1.2, 1.13, 1.02)), smoothstep(0.5, 0.72, b).mul(0.6).mul(fall(3000, 9000, away))));
  If(away.lessThan(1700), () => {
    sand.mulAssign(N(wp.xz.div(61)).g.sub(0.5).mul(0.3).mul(fall(500, 1700, away)).add(1));
  });
  // a dry wash is pale sand; a track is the same earth, packed and dusty (the map has either to a few
  // metres; the grain of the ground gives it an edge)
  const rag = N(wp.xz.div(83).add(0.19)).b.sub(0.5).mul(0.5).mul(fall(700, 2200, away));
  const edge = smoothstep(150, 3000, away).mul(0.3);
  sand.assign(mix(sand, srgb(196, 140, 104).mul(0.8), smoothstep(edge.negate().add(0.34), edge.add(0.62), m.g.add(rag)).mul(0.6)));
  sand.assign(mix(sand, srgb(218, 158, 118).mul(0.86), smoothstep(edge.negate().add(0.3), edge.add(0.6), m.a.add(rag.mul(0.6))).mul(0.75)));
  // Brush and juniper. Near the zone each clump stands there (tools/bake/far.ts); past that they are
  // groves painted on the ground, thick along the washes and in stretches between them (the map's
  // blue), each with the dark it throws away from the sun.
  const grove = (p: any) => N(p.div(431)).g.mul(0.5).add(N(p.div(167).add(0.4)).b.mul(0.5)).add(m.b.sub(0.5).mul(0.34));
  If(away.greaterThan(500), () => {
  const here = grove(wp.xz);
  const toSun = grove(wp.xz.add(normalize(air.sunDir.xz).mul(15)));
  const soft = smoothstep(800, 5000, away).mul(0.1).add(0.03);
  const g = smoothstep(float(0.56).sub(soft), soft.add(0.56), here).mul(smoothstep(500, 1100, away));
  const gs = smoothstep(float(0.56).sub(soft), soft.add(0.56), toSun).mul(smoothstep(500, 1100, away));
  sand.assign(mix(sand, sand.mul(vec3(0.42, 0.36, 0.52)), max(gs.sub(g), 0).mul(0.85)));
  sand.assign(mix(sand, mix(srgb(74, 78, 50), srgb(98, 90, 56), N(wp.xz.div(97)).r), g.mul(fall(5000, 14000, away)).mul(0.86)));
  });
  return sand;
};

export const horizonFade = wide(1);
const arrive = (col: any) => {
  const out = vec3(col).toVar();
  If(horizonFade.lessThan(1), () => {
    out.assign(mix(skyCol(normalize(positionWorld.sub(cameraPosition))), out, horizonFade));
  });
  return out;
};

/**
 * How violet the country goes with distance: `plain` and `rock` at the edge of sight, and the violet itself away from
 * the sun and toward it. The first is the High Rim's target (docs/v3/art/look-a-4-rim.jpg): a warm plain that turns
 * mauve toward the horizon. `?haze=violet` is sheet b03: lilac from the middle distance on.
 */
const VIOLETS = {
  now: { plain: 0.42, rock: 0.3, away: [0.47, 0.29, 0.58], sun: [0.98, 0.5, 0.42] },
  violet: { plain: 0.72, rock: 0.5, away: [0.5, 0.34, 0.66], sun: [0.95, 0.5, 0.56] },
};
const VIOLET = VIOLETS[(typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('haze')) as 'now'] ?? VIOLETS.now;

/**
 * The plain goes violet in steps, not evenly: low benches, one behind another, each with the dark of its own edge along
 * its foot. They stand in the world and not at a distance from the eye, or they would slide over the ground as one
 * rides: so far (m) from the middle of the zone, give or take a fifth. x: how violet, 0 to 1; y: the dark at an edge.
 */
const BENCHES = [950, 1500, 2300, 3600, 5600, 8800];
const benches = (wp: any) => {
  const r = length(wp.xz.sub(FAR_C)).mul(N(wp.xz.div(5300).add(0.13)).r.sub(0.5).mul(0.8).add(1)).toVar();
  const gone = float(0).toVar();
  const dark = float(0).toVar();
  for (const e of BENCHES) {
    gone.addAssign(smoothstep(e, e * 1.06, r).div(BENCHES.length));
    dark.addAssign(smoothstep(e * 0.985, e, r).mul(fall(e, e * 1.1, r)));
  }
  // (an edge is worn away in places)
  return vec2(gone, dark.mul(smoothstep(0.4, 0.62, N(wp.xz.div(1900).add(0.61)).g)));
};

/** The haze over a far thing. By the horizon the plain is the sky's own colour, so the world has no edge. */
const hazed = (col: any, away: any, plain: boolean) => {
  const f = fogAmount(positionWorld, cameraPosition);
  const hz = horizon(normalize(positionWorld.sub(cameraPosition))).mul(0.92);
  const toSun = dot(normalize(positionWorld.sub(cameraPosition).xz), normalize(air.sunDir.xz)).mul(0.5).add(0.5);
  const violet = mix(vec3(...VIOLET.away), vec3(...VIOLET.sun), toSun.mul(toSun)).toVar();
  const clear = float(1).sub(air.dust);
  if (plain) {
    const b = benches(positionWorld).toVar();
    const earth = mix(col, f.rgb, f.a).mul(b.y.mul(clear).mul(vec3(0.2, 0.26, 0.12)).oneMinus());
    return mix(mix(earth, violet.mul(0.8), b.x.mul(VIOLET.plain).mul(clear)), hz, smoothstep(6000, 22000, away));
  }
  // (rock standing up through it is seen against the sky, each rank a paler violet than the last)
  const rank = smoothstep(700, 5000, away).mul(clear).toVar();
  return mix(mix(col, mix(f.rgb, violet, rank.mul(0.7)), f.a), violet, rank.mul(VIOLET.rock));
};

/** The plain. Drawn first, at the far plane, with no depth: every real thing covers it. */
export function farPlainNode(map: THREE.Texture): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial();
  m.fog = false;
  m.colorNode = Fn(() => {
    const wp = positionWorld;
    const away = length(wp.sub(cameraPosition));
    const t = texture(map, mapUv(wp.xz));
    const alb = plainColour(wp, t, away);
    // the map has how squarely the sun strikes each stretch, and the shadows of the mesas
    // (told apart by asking the level plain's own share of it: more than that is a bank turned to the sun)
    const nl = max(t.r.mul(0.5), air.sunDir.y);
    const lit = alb.mul(openLight(vec3(0, 1, 0), nl.mul(cloudShade(wp)), t.r.mul(0.5).div(nl), 1));
    return vec4(arrive(hazed(lit, away, true)), 1);
  })();
  m.vertexNode = Fn(() => {
    const p = modelViewProjection;
    return vec4(p.xy, p.w.mul(0.999999), p.w);
  })();
  m.depthWrite = false;
  if (surface.targets) m.mrtNode = mrt({ normal: veiledNormal(normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz)) });
  return m;
}

/** Depth and no colour: the ground of the plain beside the canyon (world/far-lid.ts), for the rock behind it. */
export function farLidNode(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial();
  m.fog = false;
  m.colorWrite = false;
  if (surface.targets) m.mrtNode = mrt({ normal: veiledNormal(normalFlat) });
  return m;
}

/** The mesas and the canyon's further reaches. */
export function farRockNode(map: THREE.Texture): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial();
  m.fog = false;
  const att = attribute('att', 'vec4');
  const vAtt = varying(att);
  const vBed = varying(attribute('bed', 'float'));
  const strata = strataTexture();
  m.colorNode = Fn(() => {
    const wp = positionWorld;
    const n = normalWorldGeometry;
    const away = length(wp.sub(cameraPosition));
    const roll = sin(wp.x.mul(0.012).add(wp.z.mul(0.007))).mul(1.6);
    const rock = texture(strata, vec2(0.5, vBed.add(roll).div(512))).rgb.toVar();
    rock.mulAssign(vAtt.w.sub(0.5).mul(0.24).add(1));
    const along = wp.x.mul(0.8).add(wp.z.mul(0.6));
    // the beds of ochre between two of mauve, as in the near rock (mat.ts `LOOK.bands`)
    const band = fract(vBed.add(roll).add(N(vec2(along.div(700), 0.43)).g.sub(0.5).mul(9)).add(vAtt.w.sub(0.5).mul(1.1)).div(47));
    const mauve = smoothstep(0.3, 0.32, band).mul(fall(0.48, 0.5, band));
    const ochre = smoothstep(0.36, 0.375, band).mul(fall(0.42, 0.436, band));
    rock.assign(mix(rock, mix(srgb(132, 82, 86), srgb(190, 118, 62), ochre), mauve.mul(ROCK_BANDS)));
    // stains down the face, where the screen can still draw them
    rock.mulAssign(float(1).sub(smoothstep(0.52, 0.7, N(vec2(along.div(170), wp.y.div(900))).g).mul(0.24)));
    // scree is the cliff's own rubble, paler, and lower down it is the plain's earth
    const scree = mix(srgb(150, 88, 62), srgb(176, 108, 76), N(wp.xz.div(140)).g).mul(0.82);
    const t = texture(map, mapUv(wp.xz));
    const ground = plainColour(wp, t, away);
    const k = vAtt.z;
    const alb = mix(mix(rock, scree, smoothstep(0.08, 0.4, k)), ground, smoothstep(0.5, 0.95, k)).toVar();
    // (a bush, and the river in the canyon's further reaches: marked by a bed below the first)
    const leaf = mix(srgb(66, 74, 44), srgb(112, 106, 62), vAtt.w).mul(vAtt.x.mul(0.5).add(0.5));
    const bush = step(vBed, -0.5);
    alb.assign(mix(alb, leaf, bush));
    alb.assign(mix(alb, vec3(0.05, 0.22, 0.22), step(vBed, -1.5)));
    const nl = max(dot(n, air.sunDir), 0);
    const lit = alb.mul(openLight(n, nl.mul(cloudShade(wp)), vAtt.y, vAtt.x));
    return vec4(arrive(hazed(lit, away, false)), 1);
  })();
  if (surface.targets) m.mrtNode = mrt({ normal: veiledNormal(normalFlat) });
  return m;
}
