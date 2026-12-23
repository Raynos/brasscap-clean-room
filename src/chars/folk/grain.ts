// @ts-nocheck
// The fine surface of skin and cloth, made here when the first person is: small tiling pictures in one stack, shared
// by everybody. red, green: slopes; blue: height (0.5 is level).
import * as THREE from 'three/webgpu';
import { int, texture, vec2 } from 'three/tsl';

export const WEAVE = { pores: 0, linen: 1, wool: 2, leather: 3, felt: 4, canvas: 5, strands: 6, plain: 7 } as const;
const S = 256;

function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** soft noise that tiles: `n` by `m` cells over the picture */
function cloud(n: number, m: number, seed: number): (x: number, y: number) => number {
  const r = random(seed);
  const v = Float32Array.from({ length: n * m }, () => r() * 2 - 1);
  return (x, y) => {
    const a = (x / S) * n;
    const b = (y / S) * m;
    const i = Math.floor(a);
    const j = Math.floor(b);
    const f = a - i;
    const g = b - j;
    const u = f * f * (3 - 2 * f);
    const w = g * g * (3 - 2 * g);
    const at = (p: number, q: number) => v[(((q % m) + m) % m) * n + (((p % n) + n) % n)]!;
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
  };
}

/** cells: how far the nearest of n points is, and the next (both in pixels) */
function cells(n: number, seed: number): (x: number, y: number) => [number, number] {
  const r = random(seed);
  const p = Array.from({ length: n }, () => [r() * S, r() * S]);
  return (x, y) => {
    let a = 1e9;
    let b = 1e9;
    for (const [px, py] of p) {
      let dx = Math.abs(px! - x);
      let dy = Math.abs(py! - y);
      if (dx > S / 2) dx = S - dx;
      if (dy > S / 2) dy = S - dy;
      const d = dx * dx + dy * dy;
      if (d < a) {
        b = a;
        a = d;
      } else if (d < b) b = d;
    }
    return [Math.sqrt(a), Math.sqrt(b)];
  };
}

const TAU = Math.PI * 2;
function heights(kind: number): Float32Array {
  const h = new Float32Array(S * S);
  const put = (f: (x: number, y: number) => number) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = f(x, y);
  };
  const lines = (n: number, x: number) => Math.sin((x / S) * n * TAU);
  if (kind === 0) {
    const c = cells(300, 1);
    const n = cloud(40, 40, 2);
    const w = cloud(9, 9, 3);
    put((x, y) => {
      const [a, b] = c(x, y);
      return Math.min(1, (b - a) / 5) * 0.8 - 0.75 * Math.exp(-a * a * 0.28) + n(x, y) * 0.3 + w(x, y) * 0.3;
    });
  } else if (kind === 1 || kind === 5) {
    // over and under, with threads of uneven thickness
    const n = kind === 1 ? 40 : 28;
    const u = cloud(n, 6, 5);
    const v = cloud(6, n, 6);
    const c = cloud(14, 14, 7);
    put((x, y) => {
      const i = Math.floor((x / S) * n);
      const j = Math.floor((y / S) * n);
      const over = (i + j) & 1;
      const a = Math.abs(lines(n / 2, x));
      const b = Math.abs(lines(n / 2, y));
      return (over ? a * 0.75 + b * 0.25 : b * 0.75 + a * 0.25) + u(x, y) * 0.3 + v(x, y) * 0.3 + c(x, y) * 0.18 - 0.5;
    });
  } else if (kind === 2) {
    const n = cloud(60, 60, 8);
    const c = cloud(18, 18, 9);
    put((x, y) => Math.abs(Math.sin(((x + y) / S) * 26 * TAU * 0.5)) * 0.7 + n(x, y) * 0.4 + c(x, y) * 0.35 - 0.4);
  } else if (kind === 3) {
    const c = cells(420, 10);
    const n = cloud(11, 11, 11);
    const w = cloud(4, 13, 12);
    put((x, y) => {
      const [a, b] = c(x, y);
      return Math.min(1, (b - a) / 4) * 0.8 - 0.4 + n(x, y) * 0.35 + w(x, y) * 0.4;
    });
  } else if (kind === 4) {
    const a = cloud(90, 90, 13);
    const b = cloud(30, 30, 14);
    const c = cloud(8, 8, 15);
    put((x, y) => a(x, y) * 0.45 + b(x, y) * 0.4 + c(x, y) * 0.35);
  } else if (kind === 6) {
    const a = cloud(110, 3, 16);
    const b = cloud(46, 2, 17);
    const c = cloud(14, 2, 18);
    put((x, y) => a(x, y) * 0.5 + b(x, y) * 0.45 + c(x, y) * 0.4);
  }
  return h;
}

let stack: THREE.DataArrayTexture | null = null;
function made(): THREE.DataArrayTexture {
  if (stack) return stack;
  const n = 8;
  const px = new Uint8Array(S * S * 4 * n);
  for (let k = 0; k < n; k++) {
    const h = heights(k);
    const steep = [0.9, 1.0, 0.9, 1.2, 0.7, 1.2, 0.8, 0][k]!;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const at = (a: number, b: number) => h[((b + S) % S) * S + ((a + S) % S)]!;
        const i = (k * S * S + y * S + x) * 4;
        const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
        px[i] = c(0.5 + (at(x + 1, y) - at(x - 1, y)) * 0.5 * steep);
        px[i + 1] = c(0.5 + (at(x, y + 1) - at(x, y - 1)) * 0.5 * steep);
        px[i + 2] = c(0.5 + at(x, y) * 0.5);
        px[i + 3] = 255;
      }
  }
  stack = new THREE.DataArrayTexture(px, S, S, n);
  stack.format = THREE.RGBAFormat;
  stack.wrapS = stack.wrapT = THREE.RepeatWrapping;
  stack.minFilter = THREE.LinearMipmapLinearFilter;
  stack.magFilter = THREE.LinearFilter;
  stack.generateMipmaps = true;
  stack.anisotropy = 4;
  stack.needsUpdate = true;
  return stack;
}

/** bytes of texture memory the stack takes, mipmaps and all */
export const GRAIN_BYTES = Math.round((S * S * 4 * 8 * 4) / 3);

export const fabric = (at: any, layer: any) => texture(made(), at).depth(typeof layer === 'number' ? int(layer) : int(layer.add(0.5)));
