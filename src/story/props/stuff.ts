// @ts-nocheck
// What the things in a close-up are made of. The game's own lit material
// (base/mat.ts) is made for things at arm's length and beyond; at a hand's
// breadth skin wants pores, iron wants scale and a sheen, rope wants fibres.
// These take the same sun, ambient and lamps, because they are the same class
// of material. Vertex colour is the paint, vertex alpha the gloss.
//
// Metal has nothing to mirror (the game keeps no picture of its surroundings),
// so it mirrors two lights a scene names: `room.warm`, the way the fire is and
// its colour, and `room.cool`, the sky.
import * as THREE from 'three/webgpu';
import {
  Fn, abs, attribute, cameraPosition, clamp, cross, dFdx, dFdy, dot, float, fract, length, max, mix, mx_noise_float, normalView, normalWorld, normalize, positionGeometry,
  positionView, positionViewDirection, positionWorld, pow, reflect, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4, vertexColor,
} from 'three/tsl';
import { air } from '../../base/air';
import { skyVis } from '../../base/light';

/** What shines on polished things in the scene that is on. */
export const room = {
  warmDir: uniform(new THREE.Vector3(0, 0, 1)),
  warm: uniform(new THREE.Color(0, 0, 0)),
  coolDir: uniform(new THREE.Vector3(0, 1, 0)),
  cool: uniform(new THREE.Color(0.1, 0.1, 0.16)),
};

/** Relief from a height in metres, without a tangent: the way the height runs over the screen tilts the normal. */
const relief = (h: any, n = normalView) => {
  const dpx = dFdx(positionView);
  const dpy = dFdy(positionView);
  const r1 = cross(dpy, n);
  const r2 = cross(n, dpx);
  const det = dot(dpx, r1);
  const g = det.sign().mul(dFdx(h).mul(r1).add(dFdy(h).mul(r2)));
  return normalize(abs(det).mul(n).sub(g));
};
const near = smoothstep(2.2, 0.5, length(positionView));
const P = positionGeometry;
const noise = (k: any, o = 0) => mx_noise_float(P.mul(k).add(o));

const handles = () => ({ uTint: uniform(new THREE.Color(1, 1, 1)), uOpacity: uniform(1), uFlash: uniform(0), uFlashCol: uniform(new THREE.Color(3, 1.9, 1.1)), uEmissive: uniform(new THREE.Color(0, 0, 0)) });

const NONE = float(0);
function base(o: any = {}): any {
  const m = new THREE.MeshStandardNodeMaterial();
  m.side = o.side ?? THREE.FrontSide;
  m.metalnessNode = NONE;
  m.uniforms = handles();
  return m;
}
// What differs from one lamp, cup or card to the next is a handle and not a number written into the shader: each number
// written in was another program, and half a second at the cut to the scene that first showed it.
/** The fill every soft thing gets from sky and ground, as the game's bodies have it. */
const fill = (col: any, wrap: number) => {
  const f0 = air.skyCol.mul(0.55).add(air.groundCol.mul(0.6));
  const f = mix(f0, vec3(dot(f0, vec3(0.2126, 0.7152, 0.0722))), 0.5).mul(wrap * 1.5).mul(max(skyVis, 0.12));
  return mix(col, col.sqrt(), 0.4).mul(f);
};
const rim = (k: number) => pow(float(1).sub(max(dot(normalView, positionViewDirection), 0)), 3).mul(k);
/** What a polished face mirrors. */
const mirror = (rough: any) => {
  const R = reflect(normalize(positionWorld.sub(cameraPosition)), normalWorld);
  const tight = mix(float(26), float(3), rough);
  const w = pow(max(dot(R, room.warmDir), 0), tight);
  const c = pow(max(dot(R, room.coolDir), 0), tight.mul(0.4)).mul(0.9).add(0.1);
  return room.warm.mul(w).add(room.cool.mul(c));
};

let made: Record<string, any> = {};
/** One material of each kind: they share a program. (Kinds with their own handles are made afresh.) */
const once = (k: string, f: () => any) => {
  const m = made[k] ??= f();
  m.userData.kept = true;
  return m;
};

/** Three knows a program by the nodes it was made of: with nodes of its own every lantern's glass was written out anew, half a
 *  second on a phone, in the frame that first showed it. Here all of a kind have the first one's nodes, and those read the numbers,
 *  colours and pictures (`uniforms`) of whichever is being drawn. */
const written = new Map<string, any>();
const PARTS = ['normalNode', 'colorNode', 'opacityNode', 'roughnessNode', 'emissiveNode'] as const;
const ofDrawn = (node: any, name: string): any => node.onObjectUpdate((f: any) => f.object?.material?.uniforms?.[name]?.value);
const alike = (kind: string, m: any, has: Record<string, any>, write: (m: any, u: any) => void): any => {
  let nodes = written.get(kind);
  if (!nodes) {
    const u: any = {};
    for (const [k, v] of Object.entries(has)) {
      if (v?.isTexture) (u[k] = ofDrawn(texture(v, uv()), k)).mergeable = false; // (two may have the same picture just now)
      else u[k] = ofDrawn(uniform(v?.clone ? v.clone() : v), k);
    }
    const first: any = {};
    write(first, u);
    written.set(kind, (nodes = first));
  }
  for (const n of PARTS) if (nodes[n]) m[n] = nodes[n];
  m.uniforms = { ...m.uniforms };
  for (const [k, value] of Object.entries(has)) m.uniforms[k] = { value };
  return m;
};

export const flesh = (): any =>
  once('flesh', () => {
    const m = base();
    const c = vertexColor();
    const pores = noise(620).mul(0.5).add(noise(1500, 7).mul(0.5));
    const lines = noise(210, 3);
    const blood = noise(70, 11);
    const h = pores.mul(0.00013).add(lines.mul(0.00026)).mul(near);
    m.normalNode = relief(h);
    const col = c.rgb.mul(float(1).add(pores.mul(0.12)).add(lines.mul(0.1))).mul(mix(vec3(1), vec3(1.12, 0.94, 0.9), blood.mul(0.5).add(0.5))).mul(m.uniforms.uTint);
    m.colorNode = vec4(col, 1);
    m.roughnessNode = clamp(float(0.62).sub(c.a.mul(0.35)).add(pores.mul(0.12)), 0.2, 1);
    m.emissiveNode = fill(col, 0.4).add(col.mul(vec3(1.2, 0.5, 0.35)).mul(room.warm).mul(0.02)).add(rim(0.05).mul(room.cool));
    return m;
  });

/** Leather. */
export const hide = (): any =>
  once('hide', () => {
    const m = base();
    const c = vertexColor();
    const grain = abs(noise(330)).mul(0.6).add(abs(noise(700, 5)).mul(0.4));
    m.normalNode = relief(grain.mul(-0.0004).mul(near));
    const col = c.rgb.mul(float(1.1).sub(grain.mul(0.5)));
    m.colorNode = vec4(col, 1);
    m.roughnessNode = clamp(float(0.7).sub(c.a.mul(0.7)).add(grain.mul(0.3)), 0.2, 1);
    m.emissiveNode = fill(col, 0.25);
    return m;
  });

export const cloth = (): any =>
  once('cloth', () => {
    const m = base({ side: THREE.DoubleSide });
    const c = vertexColor();
    const w = noise(900).mul(0.5).add(noise(2400, 3).mul(0.5));
    m.normalNode = relief(w.mul(0.0004).mul(near));
    const fuzz = rim(0.5);
    const col = c.rgb.mul(w.mul(0.2).add(1)).mul(noise(22, 2).mul(0.14).add(1));
    m.colorNode = vec4(col.mul(fuzz.add(1)), 1);
    m.roughnessNode = float(0.96);
    m.emissiveNode = fill(col, 0.3);
    return m;
  });

export const hemp = (): any =>
  once('hemp', () => {
    const m = base();
    const c = vertexColor();
    // the fibres run along the strand: the mesh gives how far across it is in uv.x and along in uv.y
    const f = mx_noise_float(vec3(uv().x.mul(46), uv().y.mul(9), 0)).mul(0.6).add(mx_noise_float(vec3(uv().x.mul(110), uv().y.mul(22), 4)).mul(0.4));
    m.normalNode = relief(f.mul(0.0007).mul(near));
    const col = c.rgb.mul(f.mul(0.55).add(1));
    m.colorNode = vec4(col, 1);
    m.roughnessNode = float(0.95);
    m.emissiveNode = fill(col, 0.25).add(rim(0.2).mul(room.warm).mul(c.rgb).mul(0.6));
    return m;
  });

/** Iron, steel, silver and brass by their paint and gloss: dark in themselves, and what they mirror on top. */
export const metal = (o: { scale?: number; own?: boolean; /** What else shines on it, and the name of the kind that makes. */ lit?: { kind: string; by: () => any } } = {}): any => {
  const write = (m: any, u: any) => {
    const c = vertexColor();
    const k = u.uScale;
    const pit = noise(k.mul(260)).mul(0.6).add(noise(k.mul(640), 9).mul(0.4));
    const stain = smoothstep(0.05, 0.6, noise(k.mul(48), 5).add(pit.mul(0.3)));
    m.normalNode = relief(pit.mul(float(0.00035).div(k)).mul(near).mul(float(1.15).sub(c.a)));
    const rough = clamp(float(0.78).sub(c.a.mul(0.6)).add(stain.mul(0.2)).add(pit.mul(0.1)), 0.12, 1);
    const col = c.rgb.mul(float(1).sub(stain.mul(0.35)));
    m.colorNode = vec4(col.mul(0.62), 1);
    m.roughnessNode = rough;
    const spec = mix(c.rgb, vec3(0.6), 0.25).mul(2.1);
    m.emissiveNode = mirror(rough).mul(spec).mul(c.a.mul(0.9).add(0.25)).add(u.uEmissive);
    if (o.lit) m.emissiveNode = m.emissiveNode.add(o.lit.by());
  };
  const has = { uScale: o.scale ?? 1, uEmissive: new THREE.Color(0, 0, 0) };
  if (o.own) {
    const m = base();
    m.uniforms.uScale = uniform(has.uScale);
    write(m, m.uniforms);
    return m;
  }
  const kind = `metal${o.lit?.kind ?? ''}`;
  return once(`${kind}${o.scale ?? 1}`, () => alike(kind, base(), has, write));
};

/** Hard glazed things: enamel, china, ivory, a card's face; gloss from alpha. */
export const glaze = (): any =>
  once('glaze', () => {
    const m = base();
    const c = vertexColor();
    const spot = smoothstep(0.42, 0.62, noise(190, 3));
    const col = c.rgb.mul(noise(26, 1).mul(0.1).add(1)).mul(float(1).add(spot.mul(0.12)));
    m.colorNode = vec4(col, 1);
    const rough = clamp(float(0.65).sub(c.a.mul(0.5)), 0.1, 1);
    m.roughnessNode = rough;
    m.emissiveNode = mirror(rough).mul(c.a.mul(0.35)).add(fill(col, 0.2));
    return m;
  });

/** Paper with something written on it (a canvas the scene draws). */
export const paper = (map: THREE.Texture, o: { rough?: number; /** How white: a card in the low sun is not a lamp. */ white?: number } = {}): any => {
  return alike(`paper ${map.colorSpace}`, base({ side: THREE.DoubleSide }), { uSheet: map, uWhite: o.white ?? 1, uRough: o.rough ?? 0.93 }, (m, u) => {
  const ink = pow(u.uSheet.rgb, vec3(2.2)).mul(u.uWhite);
  const fib = noise(300).mul(0.5).add(noise(900, 3).mul(0.5));
  m.normalNode = relief(fib.mul(0.00022).mul(near));
  const col = ink.mul(fib.mul(0.08).add(1));
  m.colorNode = vec4(col, 1);
  m.roughnessNode = u.uRough;
  m.emissiveNode = fill(col, 0.12);
  });
};

/** Glass: thin, with the room in it. Drawn over what is behind. */
export const glass = (tint = 0xbfd0c8, k = 1): any => {
  const m = new THREE.MeshBasicNodeMaterial();
  m.transparent = true;
  m.depthWrite = false;
  m.side = THREE.DoubleSide;
  return alike('glass', m, { uGlass: new THREE.Color(tint), uMuch: k }, (m, u) => {
  const c = u.uGlass;
  const edge = pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 2.2);
  m.colorNode = vec4(c.mul(0.16).add(mirror(float(0.12)).mul(1.6)).add(room.warm.mul(edge).mul(0.18)).add(room.cool.mul(edge).mul(0.5)), 1);
  m.opacityNode = clamp(edge.mul(0.62).add(0.07).add(dot(mirror(float(0.12)), vec3(0.4))), 0, 0.92).mul(u.uMuch);
  });
};

/** Something that burns: `heat` over 1 blooms. */
export const ember = (color: number, heat = 3): any => {
  const m = new THREE.MeshBasicNodeMaterial();
  return alike('ember', m, { uGlow: new THREE.Color(color).multiplyScalar(heat), uHeat: 1 }, (m, u) => {
    m.colorNode = vec4(u.uGlow.mul(u.uHeat), 1);
  });
};

/** A bed of coals and the flames over it, on a plane whose uv runs 0..1 up it. */
export const fire = (heat = 3): any => {
  return alike('fire', new THREE.MeshBasicNodeMaterial(), { uHot: heat, uHeat: 1 }, (m, u) => {
  const p = uv();
  const t = air.time;
  const n1 = mx_noise_float(vec3(p.x.mul(5), p.y.mul(3).sub(t.mul(2.6)), t.mul(0.7)));
  const n2 = mx_noise_float(vec3(p.x.mul(12), p.y.mul(7).sub(t.mul(4.4)), t.mul(1.1).add(5)));
  const tongue = n1.mul(0.6).add(n2.mul(0.4)).mul(0.5).add(0.5);
  const h = clamp(float(1.12).sub(p.y).add(tongue.sub(0.5).mul(1.1)), 0, 1.4);
  const col = mix(mix(vec3(0.35, 0.03, 0.005), vec3(1.0, 0.26, 0.03), smoothstep(0.25, 0.65, h)), vec3(1.0, 0.66, 0.24), smoothstep(0.68, 1.15, h));
  m.colorNode = vec4(col.mul(u.uHot).mul(u.uHeat).mul(tongue.mul(0.5).add(0.75)), 1);
  });
};

/** One flame: a teardrop of light, standing on its own billboard. `lean` bends it sideways (uniform on the material). */
export const flame = (heat = 4): any => {
  const m = new THREE.MeshBasicNodeMaterial();
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.AdditiveBlending;
  m.side = THREE.DoubleSide;
  return alike('flame', m, { uLean: 0, uHeat: 1, uSeed: 0, uHot: heat }, (m, u) => {
  const p = uv();
  const t = air.time.add(u.uSeed);
  const sway = u.uLean.mul(p.y).mul(p.y).add(mx_noise_float(vec3(p.y.mul(2.4).sub(t.mul(2.2)), t.mul(0.8), 1)).mul(0.07).mul(p.y));
  const x = p.x.sub(0.5).sub(sway).mul(2);
  const w = p.y.mul(3.6).clamp(0, 1).sqrt().mul(float(1).sub(p.y).clamp(0, 1).pow(0.8)).mul(0.42).add(0.001);
  const d = abs(x).div(w);
  const body = smoothstep(1, 0.25, d);
  const core = smoothstep(0.75, 0, d).mul(smoothstep(0.75, 0.1, p.y));
  const col = mix(vec3(1.0, 0.36, 0.06), vec3(1.0, 0.8, 0.42), core);
  m.colorNode = vec4(col.mul(u.uHot).mul(u.uHeat).mul(body), 1);
  m.opacityNode = body;
  });
};
