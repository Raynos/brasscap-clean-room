// Amos's hat, as it lies in the street with the wind at its brim: brown felt
// gone pale at the edges, a cattleman's crease, a twisted cord. It is made after
// the one Amos's own body wears (public/people/amos-h), whose brim cannot move.
// To be seen from a yard; metres.
//
// The origin is the middle of the band, as the hat bone of a head has it
// (chars/skeleton.ts): +y up out of the crown, +z over the face.
import * as THREE from 'three';
import { forge, painted } from './plate';
import { cloth } from './stuff';

const FELT = new THREE.Color(0x452b1c);
const WORN = new THREE.Color(0x6e4a33);
const SWEAT = new THREE.Color(0x22130c);
/** The band is a cord of two strands, twisted. */
const CORD = [0x8a4a30, 0x5a2a1c] as const;
/** Half the head: across and fore and aft. */
const RX = 0.079;
const RZ = 0.099;
const CROWN = 0.112;
const BRIM = 0.079;
const ROUND = 56;
/** Under the band to the ground, when it lies on its brim. */
export const HAT_LIES = 0.016;

const sat = THREE.MathUtils.clamp;
const ease = THREE.MathUtils.smoothstep;

/** Where the felt is, `a` round the head from the face, `s` from the top of the crown (0) by the band (1) to the edge of the brim (2). */
function felt(a: number, s: number, out: THREE.Vector3): THREE.Vector3 {
  const x = Math.sin(a);
  const z = Math.cos(a);
  if (s <= 1) {
    // the top, then over the shoulder of it and down
    const r = s < 0.5 ? s / 0.5 : 1;
    const down = s < 0.5 ? 0 : (s - 0.5) / 0.5;
    const taper = 0.8 + 0.2 * down ** 0.8;
    const px = x * r * RX * taper;
    const pz = z * r * RZ * (0.84 + 0.16 * down ** 0.8);
    // rounded off where top meets side; higher in front than behind
    let y = CROWN * (1 - down) - 0.014 * r ** 6 * (1 - ease(down, 0, 0.3)) + 0.012 * (pz / RZ) * (1 - down);
    // one crease down the middle, two dents beside it at the front
    const top = 1 - ease(down, 0, 0.35);
    y -= 0.03 * Math.exp(-((px / 0.017) ** 2)) * ease(1 - r, 0, 0.35) * top;
    const dent = Math.exp(-(((Math.abs(px) - 0.05) / 0.02) ** 2) - ((pz - 0.048) / 0.032) ** 2);
    y -= 0.016 * dent * top;
    const pinch = 1 - 0.13 * Math.exp(-(((Math.abs(a) > Math.PI ? 0 : Math.abs(a)) - 0.75) ** 2) / 0.09) * (1 - down) * r;
    return out.set(px * pinch, y, pz);
  }
  const w = s - 1;
  // the sides come up, the front and the back go down, and it has been sat on once
  const side = x * x;
  const curl = side * (0.05 * w * w) - (1 - side) * 0.013 * w ** 1.5 + 0.006 * Math.sin(a * 3 + 0.7) * w * w;
  const k = 1 + 0.06 * Math.abs(z) ** 3;
  return out.set(x * (RX + BRIM * w * (1 - 0.13 * side * w)), curl, z * (RZ + BRIM * w * k));
}

/** The dark under a thing that lies on the ground: `x` by `z` metres, soft to nothing at its edge. */
export function under(x: number, z: number, dark = 0.6): THREE.Mesh {
  const N = 28;
  const p: number[] = [0, 0, 0];
  const c: number[] = [0.03, 0.012, 0.02, dark];
  const ix: number[] = [];
  for (const [r, a] of [[0.45, dark * 0.8], [0.75, dark * 0.32], [1, 0]] as const) {
    const n = p.length / 3;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      p.push(Math.sin(t) * r * x, 0, Math.cos(t) * r * z);
      c.push(0.03, 0.012, 0.02, a);
      const j = (i + 1) % N;
      if (n === 1) ix.push(0, n + i, n + j);
      else ix.push(n - N + i, n + i, n + j, n - N + i, n + j, n - N + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
  g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.renderOrder = 2;
  return m;
}

export class Hat {
  readonly root = new THREE.Group();
  private readonly mesh: THREE.Mesh;
  private readonly rest: Float32Array;
  /** Round the head and out over the brim, for each corner of the brim; the brim is what the wind moves. */
  private readonly brim: { i: number; a: number; w: number }[] = [];

  constructor() {
    const rows: { s: number; under: number }[] = [];
    for (let i = 0; i <= 26; i++) rows.push({ s: i / 26, under: 0 });
    for (let i = 1; i <= 9; i++) rows.push({ s: 1 + i / 9, under: 0 });
    // round the edge and back underneath, as thick as felt is
    for (let i = 9; i >= 0; i--) rows.push({ s: 1 + (i / 9) * 0.995, under: 0.0032 });
    const p: number[] = [];
    const c: number[] = [];
    const ix: number[] = [];
    const v = new THREE.Vector3();
    const col = new THREE.Color();
    rows.forEach(({ s, under }, j) => {
      for (let i = 0; i <= ROUND; i++) {
        const a = (i / ROUND) * Math.PI * 2 - Math.PI;
        felt(a, s, v);
        const n = p.length / 3;
        p.push(v.x, v.y - under, v.z);
        if (s > 1) this.brim.push({ i: n, a, w: Math.min(1, s - 1) });
        // pale along the ridges and the edge, dark over the band
        const ridge = s < 1 ? ease(s, 0.32, 0.48) * (1 - ease(s, 0.5, 0.66)) : ease(s, 1.8, 2);
        const m = 0.5 + 0.5 * Math.sin(a * 5 + s * 9) * Math.sin(a * 2.3 + s * 4 + 1);
        col.copy(FELT).lerp(WORN, sat(ridge * 0.6 + m * 0.12, 0, 1)).lerp(SWEAT, s < 1 ? ease(s, 0.78, 0.94) * (0.35 + 0.4 * m) : under ? 0.45 : 0);
        c.push(col.r, col.g, col.b, 0.05);
        if (j && i) ix.push(n - ROUND - 2, n - ROUND - 1, n - 1, n - ROUND - 1, n, n - 1);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
    g.setIndex(ix);
    g.computeVertexNormals();
    this.seam(g);
    this.mesh = new THREE.Mesh(g, cloth());
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.rest = Float32Array.from(p);
    const strands = CORD.map((c, n) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 168; i++) {
        const a = (i / 168) * Math.PI * 2;
        const tw = a * 21 + n * Math.PI;
        felt(a > Math.PI ? a - Math.PI * 2 : a, 0.955, v);
        const o = 0.0032 + 0.0021 * Math.cos(tw);
        pts.push(new THREE.Vector3(v.x + Math.sin(a) * o, 0.0085 + 0.0024 * Math.sin(tw), v.z + Math.cos(a) * o));
      }
      return painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 252, 0.0026, 5, true), c, 0.25);
    });
    const band = forge(cloth(), strands);
    this.root.add(this.mesh, band);
  }

  /** The seam at the back is one place, and has one normal. */
  private seam(g: THREE.BufferGeometry): void {
    const n = g.attributes.normal as THREE.BufferAttribute;
    for (let k = 0; k < n.count; k += ROUND + 1) {
      const e = k + ROUND;
      const x = n.getX(k) + n.getX(e);
      const y = n.getY(k) + n.getY(e);
      const z = n.getZ(k) + n.getZ(e);
      const l = Math.hypot(x, y, z) || 1;
      n.setXYZ(k, x / l, y / l, z / l);
      n.setXYZ(e, x / l, y / l, z / l);
    }
  }

  /** The wind gets under the brim on the side it comes from, `from` round the head from the face; `gust` 0..1. */
  blow(t: number, from: number, gust: number): void {
    const g = this.mesh.geometry;
    const p = g.attributes.position as THREE.BufferAttribute;
    for (const { i, a, w } of this.brim) {
      const at = Math.max(0, Math.cos(a - from));
      const lift = gust * w * w * at * at * (0.042 + 0.01 * Math.sin(t * 17 + a * 2)) + gust * w * w * 0.003 * Math.sin(t * 23 + a * 5);
      p.setY(i, this.rest[i * 3 + 1]! + lift);
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
    this.seam(g);
  }
}
