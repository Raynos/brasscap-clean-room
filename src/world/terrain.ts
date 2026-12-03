// Loads the baked rock of the zone and dresses it: layered red strata on the
// faces, sand on the flats, soot in the tunnels, raw silver in the deep.
import * as THREE from 'three';
import { noise2 } from '../core/noise';
import { RIVER_Y } from './layout';
import { FOG_GLSL } from '../render/atmosphere';
import { LIGHT_GLSL, lighting } from '../render/lit';
import { noiseTexture } from '../render/noiseTex';
import { castsStatic } from '../render/shadows';
import { Blocks, piece } from './blocks';

export interface TerrainManifest {
  cell: number;
  origin: [number, number, number];
  dims: [number, number, number];
  verts: number;
  indices: number;
  chunks: { g: number; v: number; i: number; vo: number; io: number; min: number[]; max: number[] }[];
  height: { nx: number; nz: number; cell: number; x0: number; z0: number };
  probe: { nx: number; ny: number; nz: number; cell: number; x0: number; y0: number; z0: number };
}

export interface TerrainChunk {
  mesh: THREE.Mesh;
  interior: boolean;
  center: THREE.Vector3;
  radius: number;
  /** Views into the shared buffers, for building colliders. */
  positions: Float32Array;
  indices: Uint16Array;
}

// ---------------------------------------------------------------- strata palette

export function strataTexture(): THREE.DataTexture {
  const N = 2048;
  const H = 512;
  const beds: [number, number][] = [
    [0, 0x33202b],
    [14, 0x4d2a30],
    [40, 0x62302f],
    [60, 0x7c382c],
    [92, 0x93402b],
    [116, 0xa24a2e],
    [119, 0xdcb08a],
    [127, 0xd3a27a],
    [130, 0xae4a2a],
    [165, 0xb8552f],
    [182, 0xc46236],
    [200, 0xc96c3e],
    [218, 0xd4875a],
    [234, 0xcf7a4a],
    [237, 0x6f2e22],
    [251, 0x7c3524],
    [254, 0xb5522e],
    [300, 0xc4663a],
    // (the top sixty metres of the town's mesas stay red rock under one thin cream bed: run pale from
    // 334 up, half of every mesa over Main Street was a pink sheet where the targets paint orange)
    [334, 0xc96e3e],
    [358, 0xcf7c48],
    [361, 0xdfae86],
    [366, 0xdcaa80],
    [370, 0x74321f],
    [378, 0x80391f],
    [382, 0xc05c36],
    [436, 0xcc7748],
    [440, 0x8a3823],
    [470, 0xa8432a],
    [512, 0x9a3d28],
  ];
  const data = new Uint8Array(N * 4);
  const c0 = new THREE.Color();
  const c1 = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const y = (i / N) * H;
    let b = 0;
    while (b < beds.length - 2 && beds[b + 1]![0] <= y) b++;
    const [ya, ca] = beds[b]!;
    const [yb, cb] = beds[b + 1]!;
    const t = Math.min(1, Math.max(0, (y - ya) / (yb - ya)));
    c0.setHex(ca, THREE.SRGBColorSpace);
    c1.setHex(cb, THREE.SRGBColorSpace);
    c0.lerp(c1, t);
    // fine bedding: thin darker and paler seams
    const fine = noise2(y / 1.3, 4.2);
    const mid = noise2(y / 4.7, 9.1);
    let k = 1 + 0.1 * fine + 0.1 * mid;
    const seam = noise2(y / 0.55, 17.7);
    if (seam > 0.62) k *= 0.8;
    const pale = noise2(y / 2.1, 31.3);
    if (pale > 0.7) c0.lerp(c1.setHex(0xe6c3a0, THREE.SRGBColorSpace), 0.5);
    c0.multiplyScalar(k);
    // store sRGB-encoded so the sampler decodes back to linear
    c0.convertLinearToSRGB();
    data[i * 4] = Math.round(Math.min(1, c0.r) * 255);
    data[i * 4 + 1] = Math.round(Math.min(1, c0.g) * 255);
    data[i * 4 + 2] = Math.round(Math.min(1, c0.b) * 255);
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, 1, N, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- material

const VERT = /* glsl */ `
attribute vec4 att;
varying vec3 vWp;
varying float vAo;
varying float vSky;
flat varying float vMat;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWp = wp.xyz;
  vAo = att.x;
  vSky = att.y;
  vMat = floor(att.z * 255.0 + 0.5);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
precision highp sampler2DShadow;
${LIGHT_GLSL}
uniform sampler2D tStrata;
uniform sampler2D tNoise;
uniform sampler2D tRoads;
varying vec3 vWp;
varying float vAo;
varying float vSky;
flat varying float vMat;

vec3 srgb(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }

void main() {
  vec3 N = normalize(cross(dFdx(vWp), dFdy(vWp)));
  vec3 wp = vWp;
  float dist = length(cameraPosition - wp);

  // noise fields
  float nLow = texture2D(tNoise, wp.xz / 310.0).r;
  float nMid = texture2D(tNoise, wp.xz / 46.0).g;
  vec2 cliffUv = vec2(wp.x + wp.z, wp.y);
  float nFace = texture2D(tNoise, cliffUv * vec2(1.0 / 23.0, 1.0 / 90.0)).g;   // tall streaks
  float nFine = texture2D(tNoise, cliffUv / 5.0 + wp.zx / 7.0).b;
  float nGrain = texture2D(tNoise, wp.xz / 3.3 + wp.y / 4.1).b;

  // --- rock faces: strata by height, beds tilting and wobbling a little
  float yy = wp.y + (nLow - 0.5) * 16.0 + (nMid - 0.5) * 3.0 + (nFine - 0.5) * 0.9;
  vec3 rock = texture2D(tStrata, vec2(0.5, yy / 512.0)).rgb;
  // desert varnish: dark runs down the walls
  float varnish = smoothstep(0.56, 0.78, nFace) * 0.42;
  rock *= 1.0 - varnish;
  rock *= 0.86 + 0.28 * nFine;

  // --- flats: sand and dust, by country
  vec3 sandFloor = srgb(214.0, 178.0, 136.0);
  vec3 sandBench = srgb(186.0, 118.0, 78.0);
  vec3 sandMesa = srgb(203.0, 140.0, 92.0);
  vec3 sandHigh = srgb(216.0, 168.0, 124.0);
  vec3 sand = mix(sandFloor, sandBench, smoothstep(40.0, 105.0, wp.y));
  sand = mix(sand, sandMesa, smoothstep(170.0, 235.0, wp.y));
  sand = mix(sand, sandHigh, smoothstep(290.0, 350.0, wp.y));
  // patches of redder earth and paler hardpan
  float swathe = texture2D(tNoise, wp.xz / 120.0 + 0.37).r;
  sand = mix(sand, sand * vec3(0.84, 0.62, 0.5), smoothstep(0.42, 0.66, swathe) * 0.7);
  sand = mix(sand, sand * vec3(1.14, 1.1, 1.02), smoothstep(0.55, 0.3, nLow) * 0.55);
  sand *= 0.86 + 0.16 * nMid + 0.14 * nGrain;

  float flatness = smoothstep(0.5, 0.9, N.y + (nFine - 0.5) * 0.16);
  // scree at the foot of the walls: sand that has taken the colour of the rock above it
  sand = mix(sand, mix(sand, rock, 0.55) , (1.0 - smoothstep(0.82, 0.97, N.y)) * step(wp.y, 60.0));
  vec3 alb = mix(rock, sand, flatness);
  float gloss = 0.0;
  float silver = 0.0;

  // --- roads and trails: packed, paler, scuffed by wheels and hooves
  vec4 rd = texture2D(tRoads, wp.xz / 500.0);
  float road = rd.r * step(abs(wp.y - rd.g * 512.0), 8.0) * flatness * step(0.0, wp.x) * step(wp.x, 500.0) * step(0.0, wp.z) * step(wp.z, 500.0);
  if (road > 0.01) {
    float scuff = texture2D(tNoise, wp.xz / 1.9).g;
    vec3 dirt = srgb(216.0, 174.0, 128.0) * (0.74 + 0.42 * scuff);
    float w = smoothstep(0.12, 0.62, road + (nGrain - 0.5) * 0.35);
    alb = mix(alb, dirt, w * 0.9);
    if (rd.b > 0.03) {
      // a wagon road: two wheel ruts cut dark either side of a hoof-pocked crown (rd.b is the place across the road)
      float off = (rd.b - 0.5) * 12.0 + (texture2D(tNoise, wp.xz / 29.0).r - 0.5) * 0.5;
      float rut = 1.0 - smoothstep(0.13, 0.36, abs(abs(off) - 0.74));
      rut *= smoothstep(0.2, 0.5, texture2D(tNoise, wp.xz / 8.3).g + 0.2);
      float crown = (1.0 - smoothstep(0.15, 0.5, abs(off))) * scuff;
      alb *= 1.0 - w * (0.42 * rut + 0.14 * crown);
    }
  }

  // --- authored materials
  if (vMat > 0.5 && vMat < 1.5) {            // packed dirt: roads, the rail bed
    vec3 dirt = srgb(176.0, 128.0, 92.0) * (0.86 + 0.26 * nGrain);
    alb = mix(alb, dirt, flatness);
  } else if (vMat < 2.5 && vMat > 1.5) {     // railroad tunnel: sooty rock
    alb = mix(rock * vec3(0.42, 0.4, 0.42), srgb(92.0, 74.0, 62.0) * (0.8 + 0.3 * nGrain), flatness);
  } else if (vMat < 3.5 && vMat > 2.5) {     // mine workings
    // country rock gone grey-brown away from the sun, so lamplight reads warm on it
    vec3 mrock = mix(rock, vec3(dot(rock, vec3(0.3, 0.5, 0.2))), 0.5) * vec3(0.6, 0.54, 0.52);
    alb = mix(mrock, srgb(104.0, 86.0, 72.0) * (0.75 + 0.35 * nGrain), flatness);
  } else if (vMat < 4.5 && vMat > 3.5) {     // raw silver
    // thin veins that wander through dark rock, and here and there a boss of it
    float v1 = texture2D(tNoise, cliffUv / 13.0 + wp.zx / 31.0).g;
    float v2 = texture2D(tNoise, wp.xz / 9.0 + wp.y / 6.0).r;
    silver = max(smoothstep(0.05, 0.012, abs(v1 - 0.5)), smoothstep(0.7, 0.8, v2) * 0.85);
    silver *= 0.75 + 0.5 * nFine;
    alb = mix(srgb(62.0, 58.0, 72.0) * (0.8 + 0.3 * nGrain), srgb(208.0, 216.0, 236.0), silver);
    gloss = 0.2 + 0.75 * silver;
  }
  // --- the river: wet silt and stones below the waterline, damp banks above it
  if (vMat < 1.5 || vMat > 4.5) {
    float wet = smoothstep(${(RIVER_Y + 2.6).toFixed(1)}, ${(RIVER_Y + 0.3).toFixed(1)}, wp.y);
    vec3 bed = mix(srgb(84.0, 66.0, 54.0), srgb(138.0, 116.0, 90.0), nGrain) * mix(0.55, 1.0, smoothstep(4.0, 9.0, wp.y));
    alb = mix(alb, bed, wet);
    gloss = max(gloss, wet * 0.25);
  }

  // --- light
  float ndl = max(dot(N, uSunDir), 0.0);
  float sh = bcShadow(wp, N);
  // no sun underground, whatever the shadow maps think (it comes back at the adit mouths)
  if (vMat > 1.5 && vMat < 4.5) sh *= smoothstep(0.0, 0.06, vSky);
  float ao = vAo;
  vec3 col = alb * (uSunCol * ndl * sh * (0.55 + 0.45 * ao) + bcAmbient(N, vSky, ao) + bcPointLights(wp, N));

  if (gloss > 0.0) {
    vec3 V = normalize(cameraPosition - wp);
    vec3 H = normalize(V + uSunDir);
    float sp = pow(max(dot(N, H), 0.0), 60.0) * sh;
    col += uSunCol * sp * gloss;
    // glints under lamplight
    float tw = step(0.93, texture2D(tNoise, cliffUv / 1.7 + V.xy * 0.6).a);
    col += bcPointLights(wp, N) * tw * gloss * 3.0;
    col += bcSky(reflect(-V, N)) * gloss * 0.18 * vSky;
  }
  // raw silver holds a little cold light of its own: the lode is never black
  col += srgb(150.0, 175.0, 230.0) * silver * 0.05;
  gl_FragColor = vec4(col, 1.0);
}`;

function blackTexture(): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}

/**
 * The render base takes over here (src/base): when set, `make` makes the rock's material, and
 * `far` (on the phone) gives each far block's whole a coarser body: the error allowed, in metres,
 * by how near the block may be drawn whole (blocks-logic.ts LEVELS).
 */
export const terrainBase: { make: (() => THREE.Material) | null; far: Record<number, number> | null } = { make: null, far: null };

/**
 * A coarser body for each far block of the rock: its triangles simplified (meshoptimizer) to within
 * `err` metres of the full one, with the block's edge held where it is, so it meets its neighbours,
 * whole or in pieces, without a crack. The pieces stay full: only what is drawn from afar changes.
 * The baked chunks repeat a vertex where two meet; welded first, so a seam inside a block is free to go.
 */
async function coarsen(wholes: THREE.Object3D[], far: Record<number, number>): Promise<number> {
  // @ts-expect-error three ships the simplifier without types
  const { MeshoptSimplifier: S } = await import('three/addons/libs/meshopt_simplifier.module.js');
  await S.ready;
  const welds = new Map<ArrayLike<number>, Uint32Array>();
  const weld = (pos: Float32Array): Uint32Array => {
    let w = welds.get(pos);
    if (w) return w;
    w = new Uint32Array(pos.length / 3);
    const seen = new Map<string, number>();
    for (let i = 0; i < w.length; i++) {
      const k = `${pos[i * 3]},${pos[i * 3 + 1]},${pos[i * 3 + 2]}`;
      const j = seen.get(k);
      if (j === undefined) seen.set(k, (w[i] = i));
      else w[i] = j;
    }
    welds.set(pos, w);
    return w;
  };
  let saved = 0;
  for (const o of wholes) {
    const err = far[o.userData.block as number];
    if (!err) continue;
    const geo = (o as THREE.Mesh).geometry;
    const pos = geo.attributes.position!.array as Float32Array;
    const w = weld(pos);
    const src = geo.index!.array;
    const { start, count } = geo.drawRange;
    const idx = new Uint32Array(count);
    for (let i = 0; i < count; i++) idx[i] = w[src[start + i]!]!;
    const [out] = S.simplify(idx, pos, 3, 0, err, ['LockBorder', 'ErrorAbsolute']);
    saved += (count - out.length) / 3;
    geo.setIndex(new THREE.BufferAttribute(out, 1));
    geo.setDrawRange(0, Infinity);
  }
  return saved;
}

function terrainMaterial(): THREE.ShaderMaterial {
  if (terrainBase.make) return terrainBase.make() as unknown as THREE.ShaderMaterial;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...lighting,
      tStrata: { value: strataTexture() },
      tNoise: { value: noiseTexture() },
      tRoads: { value: blackTexture() },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
}

// ---------------------------------------------------------------- loading

export class Terrain {
  readonly group = new THREE.Group();
  readonly chunks: TerrainChunk[] = [];
  manifest!: TerrainManifest;
  private heights!: Float32Array;
  /** The outside chunks gathered by far block, each drawn whole when all far (blocks.ts). */
  readonly blocks = new Blocks(false);
  /** The baked sky visibility, 0..254 a probe (kept for culling: `skyAt`). */
  private sky: Uint8Array | null = null;
  material!: THREE.ShaderMaterial;

  /** Paint roads onto the ground (see world/roads.ts). */
  setRoadMask(tex: THREE.Texture): void {
    this.material.uniforms.tRoads!.value = tex;
  }

  async load(onProgress?: (f: number) => void): Promise<void> {
    const base = `${import.meta.env.BASE_URL}world/`;
    const bin = async (name: string) => (await fetch(base + name)).arrayBuffer();
    this.manifest = (await (await fetch(base + 'manifest.json')).json()) as TerrainManifest;
    onProgress?.(0.1);
    const [posBuf, attBuf, idxBuf, hBuf, probeBuf] = await Promise.all([
      bin('terrain.pos.bin'),
      bin('terrain.att.bin'),
      bin('terrain.idx.bin'),
      bin('height.bin'),
      bin('probe.bin'),
    ]);
    onProgress?.(0.6);
    const m = this.manifest;
    this.heights = new Float32Array(hBuf);

    // sky-visibility probes
    const p = m.probe;
    this.sky = new Uint8Array(probeBuf);
    const probe = new THREE.Data3DTexture(this.sky, p.nx, p.ny, p.nz);
    probe.format = THREE.RedFormat;
    probe.type = THREE.UnsignedByteType;
    probe.minFilter = THREE.LinearFilter;
    probe.magFilter = THREE.LinearFilter;
    probe.wrapS = probe.wrapT = probe.wrapR = THREE.ClampToEdgeWrapping;
    probe.unpackAlignment = 1;
    probe.needsUpdate = true;
    lighting.uProbe.value = probe;
    lighting.uProbeO.value.set(p.x0 - p.cell / 2, p.y0 - p.cell / 2, p.z0 - p.cell / 2);
    lighting.uProbeInv.value.set(1 / (p.nx * p.cell), 1 / (p.ny * p.cell), 1 / (p.nz * p.cell));

    this.material = terrainMaterial();
    const pos = new Float32Array(posBuf);
    const att = new Uint8Array(attBuf);
    const idx = new Uint16Array(idxBuf);
    for (const c of m.chunks) {
      const positions = pos.subarray(c.vo * 3, (c.vo + c.v) * 3);
      const indices = idx.subarray(c.io, c.io + c.i);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('att', new THREE.BufferAttribute(att.subarray(c.vo * 4, (c.vo + c.v) * 4), 4, true));
      geo.setIndex(new THREE.BufferAttribute(indices, 1));
      const min = new THREE.Vector3().fromArray(c.min);
      const max = new THREE.Vector3().fromArray(c.max);
      geo.boundingBox = new THREE.Box3(min, max);
      const center = min.clone().add(max).multiplyScalar(0.5);
      const radius = min.distanceTo(max) / 2;
      geo.boundingSphere = new THREE.Sphere(center, radius);
      const mesh = new THREE.Mesh(geo, this.material);
      mesh.matrixAutoUpdate = false;
      mesh.userData.cost = c.g === 0 ? 'terrain' : 'terrain inside';
      // the rock outside casts in both ranges, and the near pass may skip a chunk whose shadow
      // cannot be seen (shadows.ts); the inside of the mines casts nothing: its walls see no sky,
      // and with no sky there is no sun to shadow (lit.ts), while from outside the rock over them
      // is nearer the sun
      if (c.g === 0) castsStatic(mesh, geo.boundingSphere);
      if (c.g === 0) this.blocks.add('ground', piece(mesh, geo.boundingBox));
      this.group.add(mesh);
      this.chunks.push({ mesh, interior: c.g === 1, center, radius, positions, indices });
    }
    const wholes = this.blocks.build(() => ({ type: 'mesh', made: (o) => castsStatic(o, (o as THREE.Mesh).geometry.boundingSphere!) }));
    for (const whole of wholes) {
      whole.userData.cost = 'terrain';
      this.group.add(whole);
    }
    if (terrainBase.far) {
      const t0 = performance.now();
      const saved = await coarsen(wholes, terrainBase.far);
      console.info(`terrain: far blocks coarsened by ${Math.round(saved / 1000)}k triangles in ${Math.round(performance.now() - t0)} ms`);
    }
    onProgress?.(1);
  }

  /** Height of the highest surface at x, z (bilinear over the baked map). */
  heightAt(x: number, z: number): number {
    const h = this.manifest.height;
    const fx = Math.min(h.nx - 1.001, Math.max(0, (x - h.x0) / h.cell));
    const fz = Math.min(h.nz - 1.001, Math.max(0, (z - h.z0) / h.cell));
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const H = this.heights;
    const a = H[iz * h.nx + ix]!;
    const b = H[iz * h.nx + ix + 1]!;
    const c = H[(iz + 1) * h.nx + ix]!;
    const d = H[(iz + 1) * h.nx + ix + 1]!;
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
  }

  /**
   * How much sky a point sees, 0..1, from the baked probes (as the shaders
   * read it: trilinear between probes 10 m apart). 1 before the world loads.
   */
  skyAt(x: number, y: number, z: number): number {
    const S = this.sky;
    if (!S) return 1;
    const p = this.manifest.probe;
    const fx = Math.min(p.nx - 1.001, Math.max(0, (x - p.x0) / p.cell));
    const fy = Math.min(p.ny - 1.001, Math.max(0, (y - p.y0) / p.cell));
    const fz = Math.min(p.nz - 1.001, Math.max(0, (z - p.z0) / p.cell));
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const k = Math.floor(fz);
    const tx = fx - i;
    const ty = fy - j;
    const tz = fz - k;
    const at = (a: number, b: number, c: number) => S[((k + c) * p.ny + (j + b)) * p.nx + (i + a)]!;
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const v = lerp(
      lerp(lerp(at(0, 0, 0), at(1, 0, 0), tx), lerp(at(0, 1, 0), at(1, 1, 0), tx), ty),
      lerp(lerp(at(0, 0, 1), at(1, 0, 1), tx), lerp(at(0, 1, 1), at(1, 1, 1), tx), ty),
      tz,
    );
    return v / 255;
  }

  /** Hide underground chunks that the camera cannot be seeing; draw far blocks of the outside whole. */
  cull(cam: THREE.Vector3): void {
    for (const c of this.chunks) {
      if (!c.interior) continue;
      c.mesh.visible = c.center.distanceTo(cam) < c.radius + 150;
    }
    this.blocks.update(cam);
  }
}

/**
 * The desert beyond the baked apron: one great sheet of mesa-top sand running
 * out to the horizon so the zone never looks like an island.
 */
export function createFarGround(apronMin: number, apronMax: number): THREE.Mesh {
  const R = 30000;
  const y = 248.5;
  const xs = [-R, apronMin + 6, apronMax - 6, R];
  const pos: number[] = [];
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) {
      if (i === 1 && k === 1) continue;
      const x0 = xs[i]!;
      const x1 = xs[i + 1]!;
      const z0 = xs[k]!;
      const z1 = xs[k + 1]!;
      pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...lighting, tNoise: { value: noiseTexture() } },
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWp;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWp = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
        gl_Position.z = gl_Position.w; // drawn at the far plane, behind all real rock
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      precision highp sampler3D;
      precision highp sampler2DShadow;
      ${LIGHT_GLSL}
      ${FOG_GLSL}
      uniform sampler2D tNoise;
      varying vec3 vWp;
      void main() {
        vec3 N = vec3(0.0, 1.0, 0.0);
        float nLow = texture2D(tNoise, vWp.xz / 310.0).r;
        float swathe = texture2D(tNoise, vWp.xz / 120.0 + 0.37).r;
        vec3 sand = pow(vec3(203.0, 140.0, 92.0) / 255.0, vec3(2.2));
        sand = mix(sand, sand * vec3(0.84, 0.62, 0.5), smoothstep(0.42, 0.66, swathe) * 0.7);
        sand = mix(sand, sand * vec3(1.14, 1.1, 1.02), smoothstep(0.55, 0.3, nLow) * 0.55);
        // long shadows of country we never see
        float far = texture2D(tNoise, vWp.xz / 900.0 + 0.11).r;
        float shade = smoothstep(0.46, 0.6, far);
        vec3 col = sand * (uSunCol * max(uSunDir.y, 0.0) * (1.0 - 0.8 * shade) + bcAmbient(N, 1.0, 1.0));
        // sits at sky depth, so it fogs itself
        vec4 f = bcFogAmount(vWp, cameraPosition);
        col = mix(col, f.rgb, f.a);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -900;
  return mesh;
}
