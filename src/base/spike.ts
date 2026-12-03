// @ts-nocheck
// Stage 0 spike (docs/REMASTER-MANUAL.md section 4.1): the world as the game
// builds it, on three's WebGPURenderer with node materials, cascaded sun
// shadows, occlusion on indirect light, stable anti-aliasing and bloom.
// It answers one question: does the newer renderer hold the room's picture and
// its frame time? Open with ?spike. Flags: cam=x,y,z at=x,y,z fov=55, gl
// (force the WebGL2 backend), noao, notraa, nopre, lamps=N, dpr=N.
import * as THREE from 'three/webgpu';
import {
  Fn, If, abs, attribute, builtinAOContext, cameraPosition, clamp, unpackRGBToNormal, packNormalToRGB, dot, exp, float, floor,
  fract, length, max, min, mix, mrt, normalView, normalWorld, normalWorldGeometry, normalize, output, pass, positionWorld, pow,
  sample, screenCoordinate, screenUV, select, sin, smoothstep, step, texture, texture3D, time, uniform, uv, varying, vec2, vec3,
  vec4, velocity, vertexColor,
} from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { Physics } from '../physics/physics';
import { SUN_DIR } from '../render/atmosphere';
import { lighting, litBase } from '../render/lit';
import { noiseTexture } from '../render/noiseTex';
import { APRON, RIVER_Y, ZONE } from '../world/layout';
import { Terrain, strataTexture, terrainBase } from '../world/terrain';
import { buildWorld } from '../world/world';

const q = new URLSearchParams(location.search);
const num = (k: string, d: number[]) => (q.get(k) ? q.get(k)!.split(',').map(Number) : d);

// ------------------------------------------------------------------ the air
const uSunDir = uniform(SUN_DIR.clone());
const uSunCol = uniform(new THREE.Color(5.4, 3.0, 1.25));
const uSkyCol = uniform(new THREE.Color(0.33, 0.35, 0.74));
const uGroundCol = uniform(new THREE.Color(0.7, 0.31, 0.23));
const uDust = uniform(0);
const uFogDensity = uniform(0.00046);
const noise = noiseTexture();
const N = (p: any) => texture(noise, p);
/** 1 below `a`, 0 above `b`, a < b (WGSL leaves smoothstep with reversed edges undefined) */
const fall = (a: any, b: any, x: any) => float(1).sub(smoothstep(a, b, x));
const srgb = (r: number, g: number, b: number) => vec3(Math.pow(r / 255, 2.2), Math.pow(g / 255, 2.2), Math.pow(b / 255, 2.2));

const sunAz = Fn(([d]: any) => clamp(dot(normalize(d.xz.add(1e-5)), normalize(uSunDir.xz)).mul(0.5).add(0.5), 0, 1));

const horizon = Fn(([d]: any) => {
  const az = sunAz(d);
  const c = mix(vec3(0.4, 0.25, 0.4), vec3(0.95, 0.44, 0.33), smoothstep(0.05, 0.62, az)).toVar();
  c.assign(mix(c, vec3(1.55, 0.72, 0.2), pow(az, 4)));
  const storm = vec3(0.95, 0.52, 0.26).mul(az.mul(az).mul(0.6).add(0.55));
  return mix(c, storm, uDust.mul(0.85));
});

const skyCol = Fn(([d]: any) => {
  const h = max(d.y, 0);
  const az = sunAz(d);
  const hor = horizon(d);
  const mid = mix(vec3(0.25, 0.19, 0.45), vec3(0.98, 0.36, 0.34), pow(az, 1.4));
  const zen = mix(vec3(0.048, 0.056, 0.215), vec3(0.085, 0.075, 0.25), az);
  const c = mix(hor, mid, smoothstep(0, 0.2, h)).toVar();
  c.assign(mix(c, zen, smoothstep(0.1, 0.72, h)));
  const sd = max(dot(d, uSunDir), 0);
  c.addAssign(vec3(1.6, 0.7, 0.2).mul(pow(sd, 7)).mul(0.32));
  c.addAssign(vec3(2.6, 1.3, 0.4).mul(pow(sd, 60)).mul(0.8));
  const storm = vec3(0.9, 0.5, 0.26).mul(pow(sd, 3).mul(0.7).add(0.5));
  return mix(c, storm, uDust.mul(0.8));
});

const fogAmount = Fn(([wp, cam]: any) => {
  const v = wp.sub(cam);
  const dist = length(v);
  const d = v.div(max(dist, 1e-4));
  const far = max(dist.sub(12), 0);
  const od = uFogDensity.add(uDust.mul(0.02)).mul(far).toVar();
  const H = 46;
  const dy = d.y.mul(dist);
  const t = select(abs(dy).greaterThan(0.01), dy.div(H), float(1));
  const k = select(abs(dy).greaterThan(0.01), float(1).sub(exp(t.negate())).div(t), float(1));
  od.addAssign(uFogDensity.mul(4.6).mul(exp(max(cam.y.sub(8), -30).div(H).negate())).mul(far).mul(k));
  const f = float(1).sub(exp(od.negate()));
  const az = sunAz(d);
  const sd = max(dot(d, uSunDir), 0);
  const midY = cam.y.add(dy.mul(0.5));
  const lit = smoothstep(30, 240, midY).mul(0.8).add(0.2);
  const gold = mix(vec3(0.46, 0.27, 0.27), vec3(1.0, 0.54, 0.2), pow(az, 2.2));
  const col = mix(vec3(0.27, 0.2, 0.4), gold, lit.mul(az.mul(0.7).add(0.3))).toVar();
  col.addAssign(vec3(1.3, 0.65, 0.2).mul(pow(sd, 12)).mul(0.3).mul(lit));
  col.assign(mix(col, horizon(d).mul(0.92), smoothstep(350, 2600, dist)));
  col.assign(mix(col, vec3(0.9, 0.5, 0.25).mul(az.mul(0.6).add(0.5)), uDust.mul(0.8)));
  return vec4(col, clamp(f, 0, 1));
});

const mesaLine = (dxz: any, seed: number, freq: number) => {
  const c = dxz.mul(freq).add(seed);
  const n = N(c.mul(0.31)).r;
  const m = N(c.mul(1.37).add(0.4)).g;
  const b = N(c.mul(4.1).add(0.7)).g;
  const mesa = smoothstep(0.47, 0.515, n).mul(smoothstep(0.56, 0.6, n).mul(0.3).add(0.4));
  const butte = smoothstep(0.585, 0.63, m).mul(smoothstep(0.66, 0.69, m).mul(0.22).add(0.5));
  const spire = smoothstep(0.7, 0.715, b).mul(0.62).mul(step(0.5, n));
  return max(max(mesa, butte), spire);
};

const skyBackground = Fn(() => {
  const d = normalize(normalWorldGeometry);
  const az = sunAz(d);
  const col = skyCol(d).toVar();
  // stars
  const sp = d.mul(190);
  const cell = floor(sp);
  const rnd = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
  const star = step(0.9975, rnd).mul(fall(0.15, 0.5, length(fract(sp).sub(0.5))));
  const tw = sin(time.mul(2).add(rnd.mul(90))).mul(0.3).add(0.7);
  col.addAssign(vec3(1.2, 1.15, 1.4).mul(star).mul(tw).mul(smoothstep(0.3, 0.8, d.y)).mul(float(1).sub(az)).mul(0.9));
  // the sun
  const sd = dot(d, uSunDir);
  const disc = smoothstep(0.99905, 0.99945, sd);
  col.addAssign(vec3(34, 20, 7).mul(disc));
  col.addAssign(vec3(5, 2.4, 0.7).mul(pow(max(sd, 0), 900)));
  // streaked evening cloud
  const p = d.xz.div(max(d.y, 0.0).add(0.11));
  const s = normalize(uSunDir.xz);
  const qq = vec2(dot(p, s), dot(p, vec2(s.y.negate(), s.x)));
  const t = time.mul(0.0035);
  const a = N(qq.mul(vec2(0.035, 0.11)).add(vec2(t, 0))).r;
  const b = N(qq.mul(vec2(0.09, 0.26)).add(vec2(t.mul(1.7), 0.3))).g;
  const c = N(qq.mul(vec2(0.3, 0.6)).sub(vec2(t.mul(2), 0))).g;
  const den = a.mul(0.62).add(b.mul(0.3)).add(c.mul(0.14));
  const cover = smoothstep(0.5, 0.74, den);
  const thick = smoothstep(0.52, 0.86, den);
  const sdp = max(sd, 0);
  const litC = mix(vec3(1.25, 0.5, 0.42), vec3(3.2, 1.55, 0.5), pow(az, 1.7));
  const darkC = mix(vec3(0.24, 0.17, 0.36), vec3(0.62, 0.26, 0.3), pow(az, 1.2));
  const cl = mix(litC, darkC, thick.mul(0.92)).add(vec3(2.8, 1.5, 0.5).mul(pow(sdp, 10)).mul(float(1).sub(thick)).mul(0.8));
  const clA = cover.mul(smoothstep(0.012, 0.13, d.y)).mul(0.92);
  col.assign(mix(col, cl, clA.mul(float(1).sub(disc.mul(0.6)))));
  // far country
  const dxz = normalize(d.xz.add(1e-5));
  const hz = horizon(d);
  const el = d.y;
  for (let i = 0; i < 3; i++) {
    const h = mesaLine(dxz, 3.7 + i * 11.3, 0.8 - i * 0.2);
    const top = h.mul(0.07).mul(0.5 + i * 0.25).sub(0.001);
    const m = fall(top.sub(0.0012), top.add(0.0012), el).mul(step(0.0005, h));
    const rock = mix(vec3(0.2, 0.09, 0.13), vec3(0.42, 0.16, 0.1), az);
    const mc = mix(rock, hz, 0.86 - i * 0.2).add(vec3(1.3, 0.6, 0.2).mul(pow(az, 6)).mul(smoothstep(top.sub(0.012), top, el)).mul(0.22));
    col.assign(mix(col, mc, m));
  }
  const floorCol = mix(hz.mul(vec3(0.62, 0.5, 0.56)), hz.mul(vec3(0.3, 0.22, 0.34)), fall(-0.4, 0.0, el));
  col.assign(mix(col, floorCol, fall(-0.002, 0.002, el)));
  return col;
});

// ------------------------------------------------------------------ light
const probeTex = uniform(0); // placeholder so the name reads; the texture node is made in boot
let skyVis: any = float(1);

/** The room's painted ambient: violet sky above, warm rock bounce below and from the sunlit walls. */
class MesaAmbient extends THREE.Light {
  constructor() {
    super();
    this.type = 'MesaAmbient';
  }
}
class MesaAmbientNode extends THREE.AnalyticLightNode {
  setup(builder: any) {
    const n = normalWorld;
    const sky = skyVis;
    const up = n.y.mul(0.5).add(0.5);
    const a = mix(uGroundCol, uSkyCol, up.mul(up).mul(up.mul(-2).add(3))).toVar();
    const back = max(dot(n.xz, normalize(uSunDir.xz)).negate(), 0);
    a.addAssign(uGroundCol.mul(back).mul(0.35));
    a.addAssign(uGroundCol.mul(float(1).sub(abs(n.y))).mul(0.42));
    const open = smoothstep(0, 0.1, sky);
    const skyEff = sky.add(open.mul(0.74).mul(float(1).sub(sky)));
    a.addAssign(uGroundCol.mul(0.92).add(uSkyCol.mul(0.3)).mul(open).mul(float(1).sub(sky)).mul(1.1));
    builder.context.irradiance.addAssign(a.mul(skyEff).add(vec3(0.01, 0.009, 0.016)).mul(Math.PI));
  }
}
MesaAmbient.registerNode(MesaAmbientNode);

// ------------------------------------------------------------------ materials
function litNode(opts: any = {}) {
  const m = new THREE.MeshStandardNodeMaterial();
  m.flatShading = !opts.smooth;
  const u = {
    uTint: uniform(new THREE.Color(opts.color ?? 0xffffff)),
    uGloss: uniform(opts.gloss ?? 0),
    uEmissive: uniform(new THREE.Color(opts.emissive ?? 0x000000).multiplyScalar(opts.emissiveStrength ?? 1)),
    uFlashCol: uniform(new THREE.Color(3, 2.6, 2.2)),
    uFlash: uniform(0),
    uOpacity: uniform(1),
    uWrap: uniform(opts.wrap ?? 0),
    uRim: uniform(opts.rim ?? 0),
    uWind: uniform(opts.wind ?? 0),
  };
  const vc = vertexColor();
  let alb: any = vc.rgb.mul(u.uTint);
  if (opts.map) alb = alb.mul(pow(texture(opts.map, uv()).rgb, vec3(2.2)));
  m.colorNode = vec4(min(alb, vec3(1)), 1);
  m.emissiveNode = max(alb.sub(1), 0).mul(5).add(u.uEmissive).add(u.uFlashCol.mul(u.uFlash));
  m.roughnessNode = float(1).sub(clamp(vc.a.add(u.uGloss), 0, 1).mul(0.72));
  m.metalnessNode = float(0);
  m.side = opts.side ?? THREE.FrontSide;
  m.transparent = opts.transparent ?? false;
  if (m.transparent) m.opacityNode = u.uOpacity;
  m.depthWrite = opts.depthWrite ?? true;
  m.uniforms = u; // the old material's handles, for the callers that poke them
  return m;
}

const roadTex = texture(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1));
roadTex.value.needsUpdate = true;

function terrainNode() {
  const m = new THREE.MeshStandardNodeMaterial();
  m.flatShading = true;
  const att = attribute('att', 'vec4');
  const vAo = varying(att.x);
  const vMat = varying(floor(att.z.mul(255).add(0.5))).setInterpolation('flat');
  const strata = strataTexture();
  const silverV = float(0).toVar('silver');
  const glossV = float(0).toVar('gloss');
  m.colorNode = Fn(() => {
    const wp = positionWorld;
    const n = normalWorld;
    const nLow = N(wp.xz.div(310)).r;
    const nMid = N(wp.xz.div(46)).g;
    const cliffUv = vec2(wp.x.add(wp.z), wp.y);
    const nFace = N(cliffUv.mul(vec2(1 / 23, 1 / 90))).g;
    const nFine = N(cliffUv.div(5).add(wp.zx.div(7))).b;
    const nGrain = N(wp.xz.div(3.3).add(wp.y.div(4.1))).b;
    // rock faces: strata by height
    const yy = wp.y.add(nLow.sub(0.5).mul(16)).add(nMid.sub(0.5).mul(3)).add(nFine.sub(0.5).mul(0.9));
    const rock = texture(strata, vec2(0.5, yy.div(512))).rgb.toVar();
    rock.mulAssign(float(1).sub(smoothstep(0.56, 0.78, nFace).mul(0.42)));
    rock.mulAssign(nFine.mul(0.28).add(0.86));
    // flats: sand by country
    const sand = mix(srgb(214, 178, 136), srgb(186, 118, 78), smoothstep(40, 105, wp.y)).toVar();
    sand.assign(mix(sand, srgb(203, 140, 92), smoothstep(170, 235, wp.y)));
    sand.assign(mix(sand, srgb(216, 168, 124), smoothstep(290, 350, wp.y)));
    const swathe = N(wp.xz.div(120).add(0.37)).r;
    sand.assign(mix(sand, sand.mul(vec3(0.84, 0.62, 0.5)), smoothstep(0.42, 0.66, swathe).mul(0.7)));
    sand.assign(mix(sand, sand.mul(vec3(1.14, 1.1, 1.02)), fall(0.3, 0.55, nLow).mul(0.55)));
    sand.mulAssign(nMid.mul(0.16).add(nGrain.mul(0.14)).add(0.86));
    const flatness = smoothstep(0.5, 0.9, n.y.add(nFine.sub(0.5).mul(0.16)));
    sand.assign(mix(sand, mix(sand, rock, 0.55), float(1).sub(smoothstep(0.82, 0.97, n.y)).mul(step(wp.y, 60))));
    const alb = mix(rock, sand, flatness).toVar();
    // roads and trails
    const rd = roadTex.sample(wp.xz.div(500));
    const inZone = step(0, wp.x).mul(step(wp.x, 500)).mul(step(0, wp.z)).mul(step(wp.z, 500));
    const road = rd.r.mul(step(abs(wp.y.sub(rd.g.mul(512))), 8)).mul(flatness).mul(inZone);
    const scuff = N(wp.xz.div(1.9)).g;
    const dirt = srgb(216, 174, 128).mul(scuff.mul(0.42).add(0.74));
    const w = smoothstep(0.12, 0.62, road.add(nGrain.sub(0.5).mul(0.35))).mul(step(0.01, road));
    alb.assign(mix(alb, dirt, w.mul(0.9)));
    const off = rd.b.sub(0.5).mul(12).add(N(wp.xz.div(29)).r.sub(0.5).mul(0.5));
    const rut = float(1).sub(smoothstep(0.13, 0.36, abs(abs(off).sub(0.74)))).mul(smoothstep(0.2, 0.5, N(wp.xz.div(8.3)).g.add(0.2)));
    const crown = float(1).sub(smoothstep(0.15, 0.5, abs(off))).mul(scuff);
    alb.mulAssign(float(1).sub(w.mul(step(0.03, rd.b)).mul(rut.mul(0.42).add(crown.mul(0.14)))));
    // authored materials
    If(vMat.greaterThan(0.5).and(vMat.lessThan(1.5)), () => {
      alb.assign(mix(alb, srgb(176, 128, 92).mul(nGrain.mul(0.26).add(0.86)), flatness));
    })
      .ElseIf(vMat.greaterThan(1.5).and(vMat.lessThan(2.5)), () => {
        alb.assign(mix(rock.mul(vec3(0.42, 0.4, 0.42)), srgb(92, 74, 62).mul(nGrain.mul(0.3).add(0.8)), flatness));
      })
      .ElseIf(vMat.greaterThan(2.5).and(vMat.lessThan(3.5)), () => {
        const mrock = mix(rock, vec3(dot(rock, vec3(0.3, 0.5, 0.2))), 0.5).mul(vec3(0.6, 0.54, 0.52));
        alb.assign(mix(mrock, srgb(104, 86, 72).mul(nGrain.mul(0.35).add(0.75)), flatness));
      })
      .ElseIf(vMat.greaterThan(3.5).and(vMat.lessThan(4.5)), () => {
        const v1 = N(cliffUv.div(13).add(wp.zx.div(31))).g;
        const v2 = N(wp.xz.div(9).add(wp.y.div(6))).r;
        silverV.assign(max(fall(0.012, 0.05, abs(v1.sub(0.5))), smoothstep(0.7, 0.8, v2).mul(0.85)).mul(nFine.mul(0.5).add(0.75)));
        alb.assign(mix(srgb(62, 58, 72).mul(nGrain.mul(0.3).add(0.8)), srgb(208, 216, 236), silverV));
        glossV.assign(silverV.mul(0.75).add(0.2));
      });
    If(vMat.lessThan(1.5).or(vMat.greaterThan(4.5)), () => {
      const wet = fall(RIVER_Y + 0.3, RIVER_Y + 2.6, wp.y);
      const bed = mix(srgb(84, 66, 54), srgb(138, 116, 90), nGrain).mul(mix(0.55, 1.0, smoothstep(4, 9, wp.y)));
      alb.assign(mix(alb, bed, wet));
      glossV.assign(max(glossV, wet.mul(0.25)));
    });
    return vec4(alb, 1);
  })();
  m.roughnessNode = float(1).sub(glossV.mul(0.75));
  m.metalnessNode = silverV.mul(0.6);
  m.emissiveNode = srgb(150, 175, 230).mul(silverV).mul(0.05);
  m.aoNode = vAo;
  m.uniforms = { tRoads: roadTex };
  return m;
}

function farGround() {
  const R = 30000;
  const y = 248.5;
  const xs = [-R, -APRON + 6, ZONE + APRON - 6, R];
  const pos: number[] = [];
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 3; k++) {
      if (i === 1 && k === 1) continue;
      const [x0, x1, z0, z1] = [xs[i], xs[i + 1], xs[k], xs[k + 1]];
      pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  const m = new THREE.MeshStandardNodeMaterial();
  m.flatShading = true;
  m.colorNode = Fn(() => {
    const wp = positionWorld;
    const sand = srgb(203, 140, 92).toVar();
    sand.assign(mix(sand, sand.mul(vec3(0.84, 0.62, 0.5)), smoothstep(0.42, 0.66, N(wp.xz.div(120).add(0.37)).r).mul(0.7)));
    sand.assign(mix(sand, sand.mul(vec3(1.14, 1.1, 1.02)), fall(0.3, 0.55, N(wp.xz.div(310)).r).mul(0.55)));
    // long shadows of country we never see
    return vec4(sand.mul(float(1).sub(smoothstep(0.46, 0.6, N(wp.xz.div(900).add(0.11)).r).mul(0.6))), 1);
  })();
  m.roughnessNode = float(1);
  const mesh = new THREE.Mesh(geo, m);
  mesh.frustumCulled = false;
  return mesh;
}

// ------------------------------------------------------------------ the grade
const filmic = (x: any) => clamp(x.mul(x.mul(2.51).add(0.03)).div(x.mul(x.mul(2.43).add(0.59)).add(0.14)), 0, 1);
const uExposure = uniform(1);
const grade = Fn(([hdr]: any) => {
  const col = hdr.rgb.mul(uExposure).toVar();
  const peak = max(col.r, max(col.g, col.b));
  const hueKeep = col.mul(filmic(peak).div(max(peak, 1e-4)));
  col.assign(mix(filmic(col), hueKeep, 0.55));
  const l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col.assign(mix(vec3(l), col, 1.14));
  col.addAssign(vec3(0.022, 0, 0.05).mul(float(1).sub(smoothstep(0, 0.35, l))));
  col.mulAssign(mix(vec3(1), vec3(1.05, 1, 0.92), smoothstep(0.4, 1, l)));
  col.assign(mix(col, col.mul(col).mul(col.mul(-2).add(3)), 0.22));
  const qv = screenUV.sub(0.5);
  col.mulAssign(float(1).sub(dot(qv, qv).mul(0.75)));
  const g = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453));
  col.addAssign(g.sub(0.5).mul(0.018));
  return vec4(max(col, 0), 1);
});

// ------------------------------------------------------------------ boot
async function boot() {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: q.has('gl'), trackTimestamp: true });
  await renderer.init();
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  const dpr = Number(q.get('dpr') ?? Math.min(devicePixelRatio || 1, 2));
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  const lampCount = Number(q.get('lamps') ?? 64);
  if (!q.has('noclust')) renderer.lighting = new ClusteredLighting(256, 32, 24, 32);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(Number(q.get('fov') ?? 55), innerWidth / innerHeight, 0.12, 1600);
  const from = num('cam', [228, 257, 28]);
  const at = num('at', [228, 250, 100]);
  camera.position.set(from[0], from[1], from[2]);
  camera.lookAt(at[0], at[1], at[2]);

  litBase.make = litNode;
  terrainBase.make = terrainNode;
  const t0 = performance.now();
  const terrain = new Terrain();
  await terrain.load();
  const p = lighting.uProbe.value;
  const probeNode = texture3D(p);
  const pO = uniform(lighting.uProbeO.value);
  const pInv = uniform(lighting.uProbeInv.value);
  skyVis = probeNode.sample(positionWorld.sub(pO).mul(pInv)).r;
  scene.add(terrain.group);
  scene.add(farGround());
  const physics = await Physics.create();
  const world = buildWorld(terrain, physics, () => {});
  scene.add(world.group);
  const tBuild = performance.now() - t0;

  // what is still a hand-written shader: hide it and count it
  let unported = 0;
  scene.traverse((o: any) => {
    if (!o.isMesh) return;
    if (o.material && o.material.isShaderMaterial) {
      unported++;
      if (o.material.transparent || /water|river/i.test(o.name)) {
        const w = new THREE.MeshStandardNodeMaterial({ color: 0x2f8f93, roughness: 0.12, transparent: true, opacity: 0.82 });
        o.material = w;
      } else o.visible = false;
    }
    o.castShadow = o.layers.isEnabled(1) && !o.material.transparent;
    o.receiveShadow = true;
  });

  scene.backgroundNode = skyBackground();
  scene.fogNode = Fn(() => {
    const f = fogAmount(positionWorld, cameraPosition);
    return vec4(mix(output.rgb, f.rgb, f.a), output.a);
  })();

  // sun, with cascades
  const sun = new THREE.DirectionalLight(new THREE.Color(5.4, 3.0, 1.25), Math.PI);
  sun.position.copy(SUN_DIR).multiplyScalar(600).add(new THREE.Vector3(250, 250, 250));
  sun.target.position.set(250, 250, 250);
  sun.castShadow = !q.has('noshadow');
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 1600;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  const csm = new CSMShadowNode(sun, { cascades: Number(q.get('casc') ?? 4), maxFar: Number(q.get('sfar') ?? 420), mode: 'practical', lightMargin: 500 });
  csm.fade = true;
  sun.shadow.shadowNode = csm;
  scene.add(sun, sun.target);
  scene.add(new MesaAmbient());

  // lamps: the nearest N to the lens, as real lights
  const lamps = [...world.dresser.lamps].sort((a, b) => a.pos.distanceToSquared(camera.position) - b.pos.distanceToSquared(camera.position)).slice(0, lampCount);
  for (const l of lamps) {
    const pl = new THREE.PointLight(l.color, 0.44 * (l.radius / 3) ** 2 * Math.PI * 2.2, l.radius, 2);
    pl.position.copy(l.pos);
    scene.add(pl);
  }

  // the frame
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera);
  let hdr: any = scenePass;
  if (!q.has('nopre')) {
    const prePass = pass(scene, camera);
    prePass.setMRT(mrt({ output: packNormalToRGB(normalView), velocity }));
    const preNormal = sample((uvn: any) => unpackRGBToNormal(prePass.getTextureNode().sample(uvn)));
    const preDepth = prePass.getTextureNode('depth');
    const preVel = prePass.getTextureNode('velocity');
    if (!q.has('noao')) {
      const aoPass = ao(preDepth, preNormal, camera);
      aoPass.resolutionScale = 0.5;
      aoPass.useTemporalFiltering = !q.has('notraa');
      aoPass.radius.value = 1.2;
      aoPass.thickness.value = 1.5;
      scenePass.contextNode = builtinAOContext(aoPass.getTextureNode().sample(screenUV).r);
    }
    if (!q.has('notraa')) hdr = traa(scenePass, preDepth, preVel, camera);
  }
  const glow = bloom(hdr, 0.22, 0.7, 1.15);
  pipeline.outputNode = grade(hdr.add(glow));

  const stat = { calls: 0, tris: 0, cpu: 0, gpu: 0, frames: 0, unported, lamps: lamps.length, build: Math.round(tBuild), backend: renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2', w: 0, h: 0, err: '' };
  (window as any).__spike = stat;
  const cpu: number[] = [];
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  });
  renderer.setAnimationLoop(async () => {
    world.update(1 / 60, camera.position);
    terrain.cull(camera.position);
    const a = performance.now();
    pipeline.render();
    cpu.push(performance.now() - a);
    if (cpu.length > 120) cpu.shift();
    const info = renderer.info.render as any;
    stat.calls = info.drawCalls ?? info.calls;
    stat.tris = info.triangles;
    stat.frames++;
    // the sun never moves: with the lens still, the far cascades need drawing once (a moving game redraws one when its snapped centre shifts)
    if (stat.frames === 20 && q.has('scache')) csm.lights.forEach((l: any, i: number) => { if (i > 0) l.shadow.autoUpdate = false; });
    stat.cpu = [...cpu].sort((x, y) => x - y)[cpu.length >> 1];
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
    stat.w = sz.x;
    stat.h = sz.y;
    if (stat.frames % 30 === 0) {
      try {
        await renderer.resolveTimestampsAsync('render');
        stat.gpu = info.timestamp ?? 0;
      } catch (e) {
        stat.err = String(e);
      }
    }
  });
}

boot().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;position:fixed;top:0;left:0;z-index:99;white-space:pre-wrap;font:11px monospace">${e.stack ?? e}</pre>`);
  (window as any).__spike = { err: String(e.stack ?? e) };
});
