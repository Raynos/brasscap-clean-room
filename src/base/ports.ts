// @ts-nocheck
// The game's small hand-written shaders (beams, rings, trails, warnings, the
// river), carried onto the render base without touching the files that own
// them. The renderer asks its library for a node material whenever it meets a
// `ShaderMaterial`; `ShaderPort` answers, recognises the shader by a phrase in
// its source and builds the same look from nodes. The original material stays
// on the mesh, so the game keeps poking its uniforms and its blend state as
// before. When the old renderer is deleted these move to where they are used.
import * as THREE from 'three/webgpu';
import { changedPrefix } from '../render/stream';
import {
  Fn, If, abs, atan, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, dot, float, floor, fract, instanceIndex, max, min, mix, mrt, normalView, normalize, positionGeometry,
  output, positionView, positionViewDirection, positionWorld, pow, reflect, screenSize, select, sin, smoothstep, step, texture, uniform, uv, varying, vec2, vec3, vec4, packNormalToRGB,
} from 'three/tsl';
import { N, air, fall, fogAmount, skyCol } from './air';
import { skyVis } from './light';
import { wide } from './wide';
import { drawWhole } from './whole';

/** A uniform that follows the old material's `{ value }` every frame (objects are shared, numbers copied). */
const follow = (u: any) => (typeof u.value === 'number' ? uniform(u.value).onRenderUpdate(() => u.value) : uniform(u.value));

type Port = (m: any, u: Record<string, any>) => void;

/** Set by the frame: true when the scene pass writes normal and velocity beside its colour. */
export const frame = { targets: false };
/** How much daylight reaches the camera (1 in the open, toward 0.3 deep underground): set each frame by the base. */
export const fxLight = wide(1);

/** An effect is its own light: no lamps, no haze, and nothing written to the scene's normal and velocity. */
function glowOnly(m: any): void {
  m.lights = false;
  m.fog = false;
  if (frame.targets) m.mrtNode = mrt({ normal: vec4(0), velocity: vec4(0) });
}

/** Additive glow from a vec4 vertex colour: sword trails, tracers. */
const vertexGlow: Port = (m) => {
  const c = attribute('color', 'vec4');
  // It thins out toward the lens: after a lunge the trail's tail lies where the drifter stood, which
  // is where the camera now is, and a blade-wide ribbon a hand from the lens was a white bar across the frame.
  const near = smoothstep(0.8, 2.6, positionView.z.negate());
  // And it is an edge of light, not a sheet: brightest along the blade's tip, gone a third of the way
  // down the blade (alpha squared), where the plain ramp filled the whole swept band with cream.
  m.outputNode = vec4(c.rgb.mul(c.a.mul(c.a)).mul(near), 0);
};

/**
 * Hard-edged facets (the blade's arc, the star of a blow, a muzzle flash, a bullet's streak:
 * game/vfx.ts `Facets`): the vertex colour as it is, premultiplied; alpha below zero is added light.
 */
const facets: Port = (m) => {
  const c = attribute('color', 'vec4');
  const dust = attribute('dust', 'vec4');
  m.outputNode = Fn(() => {
    const out = vec4(c.rgb.mul(abs(c.a)), max(c.a, 0)).toVar();
    If(dust.z.greaterThan(0), () => {
      // Two scales from a single tap of the ground's noise. Both stay
      // with this puff. Fade to zero inside the six sides of its fan.
      const p = dust.xy.mul(255).sub(128).div(127).toVar();
      const n = N(p.mul(0.18).add(vec2(dust.z, dust.z.mul(7)))).level(0).toVar();
      const patch = n.r.mul(0.62).add(n.g.mul(0.38)).toVar();
      const edge = fall(0.01, patch.mul(0.4).add(0.34), dot(p, p));
      const above = smoothstep(0.004, 0.095, dust.w.sub(128 / 255));
      const a = c.a.mul(edge).mul(above).mul(smoothstep(0.12, 0.64, patch)).toVar();
      // Sun projected into the plane of the puff: gold on the sunward
      // side, cooler in its own shade, dim below the mesa.
      const sun = cameraViewMatrix.mul(vec4(air.sunDir, 0)).xy;
      const warm = smoothstep(-0.54, 0.55, dot(p, sun).add(n.g.sub(0.5).mul(0.42)));
      const lit = mix(vec3(0.36, 0.37, 0.5), vec3(1.21, 0.97, 0.7), warm).mul(fxLight);
      out.assign(vec4(c.rgb.mul(lit).mul(a), a));
    });
    return out;
  })();
  // Only dust veils the ground's occlusion. Reuse the coverage already
  // written by the colour pass, leaving blades, shots and marks alone.
  if (frame.targets) m.mrtNode = mrt({ normal: vec4(0, 0, 0, select(dust.z.greaterThan(0), output.a, float(0))), velocity: vec4(0) });
};

/** Shock rings: one flat colour. */
const ring: Port = (m, u) => {
  const c = follow(u.uCol);
  m.outputNode = vec4(c.rgb.mul(c.a), 0);
};

/** A pillar of light over loot and quest posts; `foot` is the y the geometry starts at over its height. */
const pillar =
  (height: number, foot: number, power: number, lo: number, speed: number, freq: number, gain: number): Port =>
  (m, u) => {
    const col = follow(u.uCol);
    const t = follow(u.uT);
    const y = positionGeometry.y.div(height).add(foot);
    const a = pow(max(float(1).sub(y), 0), power).mul(sin(t.mul(speed).add(y.mul(freq))).mul(0.2).add(lo));
    m.outputNode = vec4(col.mul(a).mul(gain), 0);
  };

/** The locomotive's headlamp: a cone of lit dust. */
const headlamp: Port = (m, u) => {
  const k = follow(u.uK);
  const vT = positionGeometry.z.div(30);
  const edge = smoothstep(0, 0.7, abs(dot(normalView, positionViewDirection)));
  const a = pow(max(float(1).sub(vT), 0), 2).mul(smoothstep(0, 0.1, vT)).mul(edge).mul(k);
  m.outputNode = vec4(vec3(1, 0.78, 0.45).mul(a), 0);
};

/** The lariat's target ring: a turning dashed circle. */
const reticle: Port = (m, u) => {
  const t = follow(u.uT);
  const al = follow(u.uA);
  const p = uv().mul(2).sub(1);
  const r = p.length();
  const band = fall(0, 0.1, abs(r.sub(0.78)));
  const ang = atan(p.y, p.x).add(t.mul(1.4));
  const dash = smoothstep(0.1, 0.35, abs(sin(ang.mul(3))));
  const a = band.mul(dash).mul(al).mul(sin(t.mul(5)).mul(0.25).add(0.75));
  m.outputNode = vec4(vec3(1.9, 1.35, 0.5).mul(a), 0);
};

/** The red disc on the ground that says where a blow will land, filling as it comes. */
const warning: Port = (m, u) => {
  const t = follow(u.uT);
  const al = follow(u.uA);
  const p = positionGeometry.xz;
  const r = p.length();
  // where it can hurt and no further: on a roof it stops at the eaves (`uC`: across from, to; its radius, m)
  const c = follow(u.uC);
  const inside = min(float(1).sub(r), min(p.x.sub(c.x), c.y.sub(p.x))).mul(c.z);
  const line = max(c.z.mul(0.018), 0.045);
  // a thin bright line is where the danger ends; what is inside it only fills
  const edge = float(1).sub(smoothstep(line, line.mul(1.8), inside));
  const filled = float(1).sub(smoothstep(t.sub(0.03), t, r));
  const fill = filled.mul(r.mul(0.24).add(0.2));
  const spokes = step(0.86, fract(atan(p.y, p.x).mul(3.8197))).mul(filled).mul(0.18);
  const on = al.mul(step(0, inside));
  // (on a roof the line does the work: the boards stay to be seen, and what stands on them)
  const a = fill.add(spokes).add(0.05).mul(on).mul(select(c.x.lessThan(-8), float(1), float(0.33)));
  m.outputNode = vec4(vec3(2.6, 0.5, 0.16).mul(a).add(vec3(6, 1.25, 0.2).mul(edge).mul(on)), a.mul(0.5).add(edge.mul(on).mul(0.8)));
};

const h21 = (p0: any) => {
  const p = fract(p0.mul(vec2(123.34, 456.21))).toVar();
  p.addAssign(dot(p, p.add(45.32)));
  return fract(p.x.mul(p.y));
};
const vnoise = Fn(([p]: any) => {
  const i = floor(p);
  const f0 = fract(p);
  const f = f0.mul(f0).mul(f0.mul(-2).add(3));
  return mix(mix(h21(i), h21(i.add(vec2(1, 0))), f.x), mix(h21(i.add(vec2(0, 1))), h21(i.add(vec2(1, 1))), f.x), f.y);
});

/** The Sorrow. Lit by hand as before (it is its own surface), with the base's sky and probe. */
const river: Port = (m, u) => {
  const bedTex = texture(u.tBed.value);
  const bedBox = uniform(u.uBed.value);
  const flow = attribute('flow', 'vec2');
  // The water is the surface the screen passes should see, not the bed under
  // it (occlusion worked out on the hidden trench of the bed blackened the
  // river): it writes its depth, and a full veil over the bed's normal (see the frame).
  m.depthWrite = true;
  if (frame.targets) m.mrtNode = mrt({ normal: vec4(packNormalToRGB(normalView), 1), velocity: vec4(0) });
  m.outputNode = Fn(() => {
    const wp = positionWorld;
    const fl = normalize(flow.add(1e-4));
    const t = air.time;
    const ripple = (p: any) => {
      const q = p.sub(fl.mul(t).mul(1.6));
      const a = vnoise(q.mul(0.55).add(vec2(0, t.mul(0.12))));
      const b = vnoise(q.mul(1.7).sub(fl.mul(t).mul(0.9)).add(7.3));
      const c = vnoise(q.mul(4.3).add(vec2(t.mul(0.5), t.mul(-0.4))));
      return a.mul(0.55).add(b.mul(0.3)).add(c.mul(0.15));
    };
    // depth of water over the ground, smooth across the mesh so the shoreline has no teeth
    const bed = bedTex.sample(wp.xz.sub(bedBox.xy).mul(bedBox.zw)).r;
    const dRaw = float(6.5).sub(bed.mul(8));
    const d = max(dRaw, 0);
    const e = 0.35;
    const h0 = ripple(wp.xz);
    const hx = ripple(wp.xz.add(vec2(e, 0)));
    const hz = ripple(wp.xz.add(vec2(0, e)));
    const amp = smoothstep(0, 1.2, d).mul(0.55);
    const n = normalize(vec3(hx.sub(h0).div(e).mul(amp).negate(), 1, hz.sub(h0).div(e).mul(amp).negate()));
    const V = normalize(cameraPosition.sub(wp));
    const fres = pow(float(1).sub(max(dot(n, V), 0)), 5).mul(0.97).add(0.03);
    // the canyon floor is in the mesa's shadow almost everywhere the river runs; the probe says how open it is
    const sh = smoothstep(0.55, 0.9, skyVis);
    // snowmelt green: pale jade over the sand of the shallows, deep teal in the channel
    const body = mix(vec3(0.34, 0.56, 0.36), vec3(0.02, 0.25, 0.2), smoothstep(0.2, 3.2, d)).toVar();
    // the current is not one colour: slow dark boils drift down it
    body.mulAssign(vnoise(wp.xz.mul(0.21).sub(fl.mul(t).mul(0.25))).mul(0.34).add(0.8).mul(vnoise(wp.xz.mul(0.06).sub(fl.mul(t).mul(0.1))).mul(0.5).add(0.72)));
    const open = smoothstep(0, 0.1, skyVis);
    const amb0 = air.skyCol.add(air.groundCol.mul(0.92).add(air.skyCol.mul(0.3)).mul(open).mul(float(1).sub(skyVis)).mul(1.1)).mul(skyVis.add(open.mul(0.74).mul(float(1).sub(skyVis))));
    // the water glows with the strip of sky over the canyon, however deep in shade it runs
    const amb = mix(amb0, vec3(dot(amb0, vec3(0.3, 0.5, 0.2))), 0.6).mul(1.25).add(vec3(0.56, 0.56, 0.5).mul(0.27).mul(open.mul(0.45).add(0.55)));
    const lit = air.sunCol.mul(max(air.sunDir.y, 0)).mul(sh).mul(0.5).add(amb);
    const col = body.mul(lit).mul(0.9).toVar();
    // the sky and the lit walls, thrown back from a calmer surface than the highlights use
    const nr = normalize(mix(vec3(0, 1, 0), n, 0.45));
    const R0 = reflect(V.negate(), nr);
    const R = vec3(R0.x, abs(R0.y), R0.z);
    const deepIn = float(1).sub(smoothstep(0.25, 0.75, skyVis));
    const wall = mix(vec3(0.3, 0.15, 0.22), vec3(0.72, 0.3, 0.16), smoothstep(0.03, 0.3, R.y));
    const refl = mix(skyCol(R), wall, fall(0.3, 0.66, R.y).mul(deepIn));
    col.assign(mix(col, refl, clamp(fres.mul(1.1).add(0.03), 0, 1).mul(0.8)));
    // the sun on the water, and glitter
    const H = normalize(V.add(air.sunDir));
    const nh = max(dot(n, H), 0);
    col.addAssign(air.sunCol.mul(pow(nh, 220)).mul(sh).mul(2.2));
    col.addAssign(air.sunCol.mul(step(0.985, vnoise(wp.xz.mul(9).sub(fl.mul(t).mul(3)))).mul(pow(nh, 24))).mul(sh).mul(1.5));
    // foam where the water runs thin over the bank, and streaks in the current
    const edge = fall(0.05, 0.9, d);
    const lace = vnoise(wp.xz.mul(2.6).sub(fl.mul(t).mul(1.3))).mul(0.7).add(vnoise(wp.xz.mul(7).add(t.mul(0.4))).mul(0.3));
    const foam = edge.mul(smoothstep(0.42, 0.8, lace.add(edge.mul(0.45))));
    const across = dot(wp.xz, vec2(fl.y.negate(), fl.x));
    const streak = smoothstep(0.72, 0.9, vnoise(vec2(across.mul(0.7), dot(wp.xz, fl).mul(0.09).sub(t.mul(0.45))))).mul(smoothstep(0.5, 1.6, d)).mul(0.22);
    // crests: thin bright lines where the current breaks, in drifting patches
    const cq = vec2(across.mul(0.55), dot(wp.xz, fl).mul(0.2).sub(t.mul(0.5)));
    // (the field the crests are cut from is bent by a slower one first: cut straight from value
    // noise they followed its square lattice, and seen low across the water they were white lines
    // turning at right angles, boxes and square spirals)
    const bent = cq.mul(2.2).add(vec2(vnoise(cq.mul(1.3).add(7.7)), vnoise(cq.yx.mul(1.1).add(2.3))).sub(0.5).mul(1.6));
    const ridge = float(1).sub(abs(vnoise(bent).mul(2).sub(1)));
    const patch = smoothstep(0.42, 0.7, vnoise(cq.mul(0.6).add(3.1)));
    const crest = smoothstep(0.9, 0.97, ridge).mul(patch).mul(smoothstep(0.4, 1.4, d)).mul(0.55);
    // At grazing angles the white lines collapse to bars across the river.
    const facing = smoothstep(0.12, 0.54, abs(V.y));
    col.assign(mix(col, vec3(0.9, 0.88, 0.82).mul(lit.mul(0.9).add(0.05)), clamp(foam.mul(0.85).add(streak.add(crest).mul(facing)), 0, 1)));
    // it writes no depth, so it hazes itself
    const f = fogAmount(wp, cameraPosition);
    col.assign(mix(col, f.rgb, f.a));
    const alpha = clamp(smoothstep(0, 1.5, d).mul(smoothstep(0.6, 2.4, d).mul(0.3).add(0.7)).add(fres.mul(0.5)).add(foam.mul(0.8)), 0, 1).mul(smoothstep(0, 0.5, dRaw));
    return vec4(col, alpha);
  })();
};

/** Nothing: what a shader with no port is drawn as. */
const nothing: Port = (m) => {
  m.outputNode = vec4(0, 0, 0, 0);
  m.colorWrite = false;
  m.depthWrite = false;
};

/** A phrase that occurs in exactly one shader's source, and the port for it. First match wins. */
const PORTS: [string, Port][] = [
  ['tBed', river],
  ['vC.rgb * vC.a', vertexGlow],
  ['vF.rgb * abs(vF.a)', facets],
  ['uCol.rgb * uCol.a', ring],
  ['position.y / 5.0 + 0.5', pillar(5, 0.5, 1.6, 0.55, 3.0, 9.0, 2.2)],
  ['position.y / 4.0 + 0.5', pillar(4, 0.5, 1.8, 0.5, 2.6, 8.0, 1.8)],
  ['vY = position.y / 4.0;', pillar(4, 0, 1.8, 0.5, 2.6, 8.0, 1.8)],
  ['position.z / 30.0', headlamp],
  ['abs(r - 0.78)', reticle],
  ['vec3(2.6, 0.5, 0.16)', warning],
];

export const unported = new Set<string>();

class ShaderPort extends THREE.NodeMaterial {
  static get type() {
    return 'ShaderPort';
  }
  setup(builder: any) {
    const src = (this.fragmentShader ?? '') + (this.vertexShader ?? '');
    const hit = PORTS.find(([k]) => src.includes(k));
    glowOnly(this);
    if (hit) hit[1](this, this.uniforms ?? {});
    else {
      const key = src.replace(/\s+/g, ' ').slice(0, 90);
      if (!unported.has(key)) {
        unported.add(key);
        console.warn('base: no port for a ShaderMaterial, drawn as nothing:', key);
      }
      nothing(this, {});
    }
    return super.setup(builder);
  }
}

export function installPorts(renderer: THREE.WebGPURenderer): void {
  renderer.library.addMaterial(ShaderPort, 'ShaderMaterial');
  drawWhole(renderer);
}

// ------------------------------------------------------------ particles
/**
 * The effects' point sprites. WebGPU draws a point one pixel wide, so the
 * game's `Points` cloud is drawn instead as camera-facing quads, one instance
 * a particle, reading the very buffers the game writes.
 */
export function particleTwin(points: THREE.Points): THREE.Mesh {
  const src = points.geometry;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const mk = (name: string, size: number) => {
    const a = new THREE.InstancedBufferAttribute(src.attributes[name].array, size);
    a.setUsage(THREE.StreamDrawUsage);
    g.setAttribute('i' + name, a);
    return { a, source: src.attributes[name], seen: -1 };
  };
  const attrs = [mk('position', 3), mk('aCol', 4), mk('aSize', 1)];
  const old: any = points.material;
  const scale = follow(old.uniforms.uScale);
  const m = new THREE.NodeMaterial();
  glowOnly(m);
  const iPos = attribute('iposition', 'vec3');
  const iCol = attribute('iaCol', 'vec4');
  const iSize = attribute('iaSize', 'float');
  const corner = positionGeometry.xy;
  m.vertexNode = Fn(() => {
    const mv = cameraViewMatrix.mul(vec4(iPos, 1));
    const px = iSize.mul(scale).div(max(mv.z.negate(), 0.05)).min(420);
    const clip = cameraProjectionMatrix.mul(mv);
    return vec4(clip.xy.add(corner.mul(px).div(screenSize).mul(clip.w)), clip.z, clip.w);
  })();
  const vCol = varying(iCol);
  const vNear = varying(smoothstep(0.5, 1.6, cameraViewMatrix.mul(vec4(iPos, 1)).z.negate()));
  // A puff is a cut stone of dust, not a coin: five to seven sides, each turned its own way, lit from
  // above. (A flat pale disc at a walker's heels on a shaded street read as a lens fault.) A glow stays round.
  const glow = vCol.a.lessThan(0);
  const seed = varying(fract(float(instanceIndex).mul(0.731)));
  const seg = float(Math.PI * 2).div(floor(seed.mul(3)).add(5));
  const ang = atan(corner.y, corner.x).add(seed.mul(40)).add(Math.PI * 8);
  const reach = cos(seg.mul(0.5)).div(cos(ang.sub(floor(ang.div(seg)).add(0.5).mul(seg))));
  const r2 = select(glow, dot(corner, corner), dot(corner, corner).div(reach.mul(reach)));
  // a glow is a hot core that falls away (a flat disc of it hid the coyote a blow landed on); dust is
  // a body with a soft rim. Both thin out within an arm's length of the lens.
  const core = float(1).sub(r2.min(1));
  const shape = select(glow, core.mul(core).mul(core), fall(0.55, 1, r2));
  const cover = abs(vCol.a).mul(shape).mul(vNear);
  // premultiplied: alpha is coverage, negative alpha marks additive glow
  const veil = select(glow, float(0), cover);
  // Dust and smoke are lit by where they hang: full in the open, dim under a roof of rock, and never
  // brighter than sunlit sand, or a puff at a runner's heels glows like a lamp. Glows are their own light.
  // (and it hangs in the same light the ground lies in: at sunset a tan puff left its own colour went
  // olive against the red street)
  const hue = air.groundCol.div(max(max(air.groundCol.r, air.groundCol.g), max(air.groundCol.b, 0.001)));
  const lit = select(glow, vec3(1), mix(vec3(1), hue, 0.75).mul(fxLight.mul(0.7)).mul(mix(0.62, 1.06, corner.y.mul(0.5).add(0.5))));
  m.outputNode = Fn(() => {
    r2.greaterThan(1).discard();
    return vec4(vCol.rgb.mul(lit).mul(cover), veil);
  })();
  // dust and smoke veil the ground under them from the screen's occlusion (see the frame)
  if (frame.targets) m.mrtNode = mrt({ normal: vec4(0, 0, 0, veil), velocity: vec4(0) });
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.OneFactor;
  m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = points.renderOrder;
  mesh.onBeforeRender = () => {
    const n = Math.min(src.drawRange.count, src.attributes.aSize.count);
    g.instanceCount = Number.isFinite(n) ? n : 0;
    for (const item of attrs) {
      if (item.seen === item.source.version) continue;
      changedPrefix(item.a, g.instanceCount);
      item.seen = item.source.version;
    }
  };
  return mesh;
}
