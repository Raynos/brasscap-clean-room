// @ts-nocheck
// Detail the ground and the rock read up close, made once in code as one
// tiling texture. Style A wants crisp shapes inside each facet, not soft
// noise, so the channels are hard-edged:
//   r  joints: 1 on the line between two blocks of rock (or two clods of earth)
//   g  the block's own tone, flat across it, 0..1
//   b  stones: scattered pebbles, each a flat disc; 0.5 is bare ground, above
//      it a pale stone, below it a dark one
//   a  grain: fine speckle
import * as THREE from 'three/webgpu';

const SIZE = 512;
const CELLS = 16;

function hash(i: number, j: number, k: number): number {
  let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

let tex: THREE.DataTexture | null = null;

export function detailTexture(): THREE.DataTexture {
  if (tex) return tex;
  const d = new Uint8Array(SIZE * SIZE * 4);
  const wrap = (i: number) => ((i % CELLS) + CELLS) % CELLS;
  // stones: a few to a cell, on a finer grid
  const SC = 32;
  const swrap = (i: number) => ((i % SC) + SC) % SC;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      // blocks: nearest and second-nearest feature points of a wrapped jittered grid
      const u = (x / SIZE) * CELLS;
      const v = (y / SIZE) * CELLS;
      const ci = Math.floor(u);
      const cj = Math.floor(v);
      let f1 = 9;
      let f2 = 9;
      let tone = 0;
      for (let b = -1; b <= 1; b++) {
        for (let a = -1; a <= 1; a++) {
          const wi = wrap(ci + a);
          const wj = wrap(cj + b);
          const px = ci + a + 0.15 + 0.7 * hash(wi, wj, 1);
          const py = cj + b + 0.15 + 0.7 * hash(wi, wj, 2);
          const dist = Math.hypot(px - u, py - v);
          if (dist < f1) {
            f2 = f1;
            f1 = dist;
            tone = hash(wi, wj, 3);
          } else if (dist < f2) f2 = dist;
        }
      }
      const edge = f2 - f1; // 0 on a joint
      const joint = 1 - Math.min(1, Math.max(0, (edge - 0.015) / 0.05));
      // stones
      const su = (x / SIZE) * SC;
      const sv = (y / SIZE) * SC;
      const si = Math.floor(su);
      const sj = Math.floor(sv);
      let stone = 0.5;
      for (let b = -1; b <= 1; b++) {
        for (let a = -1; a <= 1; a++) {
          const wi = swrap(si + a);
          const wj = swrap(sj + b);
          if (hash(wi, wj, 4) > 0.42) continue; // most cells are bare
          const px = si + a + hash(wi, wj, 5);
          const py = sj + b + hash(wi, wj, 6);
          const r = 0.1 + 0.26 * hash(wi, wj, 7) ** 2;
          // a little squashed and turned, so they are not coins
          const ang = hash(wi, wj, 8) * Math.PI;
          const dx = (px - su) * Math.cos(ang) + (py - sv) * Math.sin(ang);
          const dy = (-(px - su) * Math.sin(ang) + (py - sv) * Math.cos(ang)) * 1.5;
          if (dx * dx + dy * dy < r * r) stone = hash(wi, wj, 9) > 0.45 ? 0.62 + 0.38 * hash(wi, wj, 10) : 0.38 * hash(wi, wj, 10);
        }
      }
      const o = (y * SIZE + x) * 4;
      d[o] = Math.round(joint * 255);
      d[o + 1] = Math.round(tone * 255);
      d[o + 2] = Math.round(stone * 255);
      d[o + 3] = Math.round(hash(x, y, 11) * 255);
    }
  }
  tex = new THREE.DataTexture(d, SIZE, SIZE, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
