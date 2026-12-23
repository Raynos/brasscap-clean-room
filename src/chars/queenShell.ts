// Metres in bind space. The hinge is at the origin, nose toward +Z.
// k is a fractional spine station for muscle and an integer for shell.
import * as T from 'three';
const { sin, cos, PI, abs, max, min, pow } = Math;
const tau = 2 * PI;
export const count = 28,
  pitch = 2.25,
  jaw = count;
type Pt = [number, number, number];
const iron = 0x29202e,
  steel = 0x615e71,
  silver = 0xbac4df,
  edge = 0xf1e9dc;
const gut = 0x451124,
  gum = 0x983b48,
  hide = 0x77606a;
/** The gloss of the inside of her mouth, and of nothing else: by it the material keeps the hollow dark behind her teeth. */
export const inside = 0.47;
const tint = new T.Color();
const mix = T.MathUtils.lerp;
const sat = (x: number) => min(1, max(0, x));

class Skin {
  p: number[] = [];
  c: number[] = [];
  ids: number[] = [];
  weights: number[] = [];
  indices: number[] = [];
  readonly scars: number[] = [];
  constructor(readonly near: boolean) {}
  v(x: number, y: number, z: number, b: number, color: number, k = 1, gloss = 0.13, web = 0) {
    this.p.push(x, y, z);
    const root = Math.floor(b),
      w = Math.round(255 * (web || b - root));
    this.ids.push(root, web ? jaw : Math.ceil(b), 0, 0);
    this.weights.push(255 - w, w, 0, 0);
    tint.setHex(color);
    for (const v of [tint.r, tint.g, tint.b]) this.c.push(Math.round(255 * sat(v * k)));
    this.c.push(Math.round(255 * gloss));
  }
  grid(w: number, h: number, fn: (u: number, v: number) => void) {
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= w; i++) {
        const a = this.p.length / 3;
        fn(i / w, j / h);
        if (i && j) this.indices.push(a - w - 2, a - w - 1, a - 1, a - 1, a - w - 1, a);
      }
  }
  // Quadratic sweep. Radii taper independently at root and tip.
  sweep(b: number, A: Pt, B: Pt, C: Pt, r: number, flat: number, c: number, d: number, g: number, root = 0.8, end = 0.02, rough = 0) {
    const a = new T.Vector3(...A),
      m = new T.Vector3(...B),
      z = new T.Vector3(...C);
    const axis = z.clone().sub(a).normalize();
    const across = new T.Vector3(1, 0, 0);
    if (abs(axis.x) > 0.88) across.set(0, 1, 0);
    across.addScaledVector(axis, -axis.dot(across)).normalize();
    const up = new T.Vector3().crossVectors(axis, across),
      p = new T.Vector3();
    this.grid(this.near ? 7 : 4, this.near ? 4 : 2, (u, v) => {
      const q = sin(tau * u * 3 + v * 9 + A[2] * 45) * rough;
      const f = r * (mix(root, end, v) + sin(PI * v) * 0.56) * (1 + q);
      p.copy(a)
        .multiplyScalar((1 - v) ** 2)
        .addScaledVector(m, 2 * v * (1 - v))
        .addScaledVector(z, v * v)
        .addScaledVector(across, cos(tau * u) * f)
        .addScaledVector(up, sin(tau * u) * f * flat);
      this.v(p.x, p.y, p.z, b, v < 0.38 ? c : d, (0.64 + 0.44 * v) * (1 + q), g);
    });
  }
  // Sample the actual diagonal of a skin quad. A point on the ideal
  // analytic surface would float over its coarser triangular face.
  sample(first: number, width: number, x: number, y: number, k: number) {
    const i = Math.floor(x), j = Math.floor(y);
    const a = x - i, b = y - j;
    const stride = (width + 1) * 3;
    const t = first + i * 3 + j * stride + k;
    return a + b < 1
      ? this.p[t] * (1 - a - b) + this.p[t + 3] * a + this.p[t + stride] * b
      : this.p[t + 3 + stride] * (a + b - 1) + this.p[t + 3] * (1 - b) + this.p[t + stride] * (1 - a);
  }
  // Split a ribbon down a face of the existing grid. Follow both triangles
  // of every quad so the black cut and torn silver rims flex with the plate.
  // These indices are appended together, hidden until she is scarred.
  split(first: number, width: number, height: number, bone: number, seed: number, head = false) {
    const n = this.near ? (head ? 10 : 8) : 4;
    const begin = this.indices.length;
    this.grid(4, n, (u, v) => {
      const split = 0.27 + v * 0.45 + 0.085 * sin(seed + 19 * v) + 0.038 * cos(37 * v);
      const w = (0.02 + 0.067 * sin(PI * v)) * (0.91 + 0.21 * cos(17 * v + seed));
      const x = (split + (u * 2 - 1) * w) * width;
      const y = (0.09 + 0.87 * v) * height;
      const sample = (k: number) => this.sample(first, width, x, y, k);
      const rim = u === 0 || u === 1;
      const lift = rim ? 1.024 : 1.012;
      this.v(sample(0) * lift, sample(1) * lift, sample(2), bone, rim ? (u ? edge : 0x95745a) : u === 0.5 ? 0x201622 : 0x4d3539, 1, rim ? 0.92 : 0.15);
    });
    this.scars.push(...this.indices.splice(begin));
  }
  finish() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('color', new T.Uint8BufferAttribute(this.c, 4, true));
    // WebGPU expands standalone integer attributes to uint32. Two
    // aligned byte4 lanes keep the whole skin at eight bytes per vertex.
    const joint = new Uint8Array(this.ids.length * 2);
    for (let j = 0; j < this.ids.length; j++) {
      const k = 8 * Math.floor(j / 4) + (j % 4);
      joint[k] = this.ids[j];
      joint[k + 4] = this.weights[j];
    }
    const packed = new T.InterleavedBuffer(joint, 8);
    geo.setAttribute('skinIndex', new T.InterleavedBufferAttribute(packed, 4, 0));
    geo.setAttribute('skinWeight', new T.InterleavedBufferAttribute(packed, 4, 4, true));
    geo.userData.whole = this.indices.length;
    geo.setIndex(this.indices.concat(this.scars));
    geo.setDrawRange(0, this.indices.length);
    // Faceted shading derives the normal from the posed triangle.
    return geo;
  }
}

export function radius(i: number) {
  return (2.68 + 0.91 * sin(min(i / 17, 1) * PI * 0.88) + 0.38 * cos(i * 0.48)) * min(1, (27.02 - i) / 11);
}
function polar(a: number, k: number, r: number): Pt {
  return [r * sin(a), r * cos(a), -k * pitch];
}

// These scales hinge at the lip nearest the head. Keep every spine index
// (including the jaw) stable for the attack shapes and hit volumes.
export const loosePlates = [
  [2, -1],
  [3, 1],
  [5, 1],
  [6, -1],
  [8, 1],
  [10, -1],
] as const;
export function plateRoot(station: number, side: number): Pt {
  const [x, y] = polar(side * 1.28, 0, radius(station) * 0.91);
  return [x, y, 0.48 * pitch];
}

function body(s: Skin) {
  s.grid(s.near ? 18 : 10, 27 * (s.near ? 2 : 1), (u, v) => {
    const a = (u - 0.5) * tau,
      k = v * 27;
    const cord = cos(14 * a + 2.5 * sin(k * 0.97) + k * 2);
    const fold = sin(tau * k + 0.8 * cos(3 * a));
    const r = radius(k) * (0.88 + 0.026 * cord + 0.023 * fold);
    s.v(...polar(a, k, r), k, abs(a) > 2.3 ? 0x534653 : 0x3a3748, 0.74 + 0.18 * cord + 0.17 * fold);
  });
  for (let i = 0; i < 27; i++) {
    // Crescent breast shields with a rolled shadow under the trailing edge.
    s.grid(s.near ? 6 : 2, s.near ? 3 : 2, (u, v) => {
      const x = 2 * u - 1,
        a = PI + x * 0.945,
        t = abs(x);
      const k = i - 0.52 + 1.33 * v + 0.4 * t + 0.024 * sin(9 * x + i);
      const f = 0.87 + 0.165 * sin(2.15 * v) - 0.106 * pow(t, 5) - 0.17 * pow(v, 18) + 0.028 * cos(x * PI);
      const c = v === 1 ? 0x474253 : t > 0.83 ? 0x665e76 : 0xb7b7c4;
      const chip = v === (s.near ? 2 / 3 : 0.5) && u === (s.near ? (2 + i % 3) / 6 : 0.5);
      s.v(...polar(a, k, radius(i) * f), i, c, 0.34 + 0.77 * v + 0.09 * cos(x * 5 + i), chip ? 0.962 : v === 1 ? 0.38 : 0.76);
    });
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        const mid = [0.46, 1.28, 1.94][row],
          width = [0.57, 0.54, 0.36][row];
        const seed = i * 8.13 + side * 7 + row * 4.37;
        const jitter = sin(seed);
        const loose = loosePlates.findIndex(([station, d]) => station === i && side === d && row === 1);
        const bone = loose < 0 ? i : jaw + 1 + loose;
        const at = (x: number, v: number): Pt => {
          const wear = 0.048 * sin(x * 8 + seed) + 0.033 * sin(17 * x - 3 * i);
          const aft = 1 - abs(x);
          // Tuck the root under the previous row. The tip curls away
          // from the muscle, then turns under in a narrow dark bevel.
          const k = i - 0.67 + 0.18 * row + v * (1.12 + 0.56 * aft + 0.17 * x + 0.09 * jitter + wear);
          const a = side * (mid + width * x * (1.03 - 0.13 * v) + 0.12 * v + 0.026 * jitter + 0.47 * wear);
          const f =
            0.855 + (0.212 - row * 0.015) * sin(v * 1.71) + 0.072 * aft + 0.053 * v - 0.11 * pow(abs(x), 5) - 0.093 * pow(v, 23) + wear * 0.41;
          return polar(a, k, radius(i) * f);
        };
        const cuts = !s.near || i >= 20 ? 2 : i < 7 ? 5 : i < 15 ? 4 : 3;
        const start = s.p.length;
        s.grid(cuts, cuts, (u, t) => {
          const x = 2 * u - 1,
            bevel = t === 1,
            ledge = t > 1 - 1.5 / cuts;
          const v = cuts > 2 && !bevel ? (t * 0.94 * cuts) / (cuts - 1) : t;
          const sideEdge = abs(x) > 0.99;
          const ore = cos(x * 8 + 1.3 * sin(v * 6) + seed);
          const c = bevel ? 0x4d4757 : sideEdge ? 0x423e52 : ledge ? 0xbdbccb : row === 2 ? 0x777683 : 0x808299;
          const tone = (0.54 + 0.32 * v + 0.14 * ore + 0.108 * jitter) * (bevel ? 0.65 : 1);
          const chip = ledge && !bevel && u === Math.round((0.5 + 0.19 * jitter) * cuts) / cuts;
          s.v(...at(x, v), bone, c, tone, sideEdge || bevel ? 0.36 : chip ? 0.962 : ledge ? 0.855 : 0.68);
        });
        if (loose >= 0 || (row === 0 && i < 14 && (i + side) % 4 === 0)) s.split(start, cuts, cuts, bone, seed);
        if (!s.near || i > 17 || (row === 2 && (i + side) % 3)) continue;
        // Native silver threads out from a seam, branching along a chip.
        // Use the same surface samples as the plate so it travels with it.
        const vein = (branch: boolean) => {
          s.grid(2, branch ? 3 : 5, (u, v) => {
            const x = branch ? 0.04 - 0.58 * v : -0.87 + 1.64 * v;
            const y = (branch ? 0.81 - 0.38 * v : 0.78 + 0.12 * v) + 0.037 * sin(seed + v * 14);
            const w = sin(v * PI) ** 0.6;
            const a = (x + 1) * 0.5 * cuts;
            const b = ((y + (u - 0.5) * w * (branch ? 0.076 : 0.113)) * (cuts - 1)) / 0.94;
            const px = s.sample(start, cuts, a, b, 0),
              py = s.sample(start, cuts, a, b, 1),
              pz = s.sample(start, cuts, a, b, 2);
            const k = 1.003 + 0.016 * w * sin(PI * u);
            s.v(px * k, py * k, pz, bone, u === 0 ? iron : u === 1 ? silver : edge, 0.97, 0.886);
          });
        };
        vein(false);
        if (row === 1 && i < 9) vein(true);
      }
    }
  }
}

// Width of a jaw at distance z. A rounded end follows a long wedge.
function breadth(z: number) {
  return (2.63 - 0.18 * z) * Math.sqrt(max(0.0001, 1 - max(0, (z - 4.05) / 1.45) ** 2));
}
function lip(z: number) {
  return 0.255 - 0.068 * z - 0.059 * max(0, z - 3.4);
}
function mouth(s: Skin) {
  for (const sign of [1, -1]) {
    const top = sign === 1,
      b = top ? 0 : jaw,
      size = top ? 1 : 0.94;
    // Half-dome above a vaulted palate, returned under a double lip.
    s.grid(s.near ? 20 : 10, s.near ? 21 : 10, (u, v) => {
      const a = (u - 0.5) * PI,
        z = v * 6.18 - 0.68,
        w = breadth(z),
        rim = abs(sin(a));
      const lift = pow(max(0, cos(a)), 0.68);
      const h = (top ? 2.68 - z * 0.24 : 1.67 - z * 0.165) * lift * (0.25 + 0.75 * min(1, w / 1.42));
      const y = sign * (lip(z) + h + 0.05 * sin(9 * a + z * 4) * lift);
      const c = rim > 0.972 ? 0x946455 : top ? 0xa79591 : 0xb39986;
      s.v(size * w * sin(a), y, z * size, b, c, 0.65 + 0.18 * cos(14 * a + v * 7), 0.25);
    });
    s.grid(s.near ? 16 : 6, s.near ? 16 : 6, (u, v) => {
      const x = 2 * u - 1,
        z = 5.5 * v,
        w = breadth(z);
      const h = (1 - x * x) * (0.24 + 0.12 * cos(24 * v)) * (top ? 1 : 0.47);
      s.v(size * w * x, sign * (lip(z) + h), z * size, b, abs(x) > 0.72 ? gum : gut, 0.54 + 0.37 * v + 0.1 * sin(v * 58), inside);
    });
    for (const side of [-1, 1]) {
      for (let j = 0; j < 9; j++) {
        const z = [1.09, 1.74, 2.34, 2.94, 3.54, 4.19, 4.86, 5.21, 5.425][j];
        const x = side * (breadth(z) - 0.31) * size;
        const y = sign * lip(z);
        const length = (0.69 + 0.13 * sin(j * 8.33) + (j === 6 ? 0.615 : j === 4 ? 0.18 : 0)) * (top ? 1 : 0.72);
        const r = (j === 6 ? 0.318 : 0.217 + 0.031 * sin(j * 7.77)) * (top ? 1 : 0.89);
        s.sweep(
          b,
          [x, y + sign * 0.19, z * size],
          [x * 0.98, y - sign * length * 0.57, z * size + 0.06],
          [x * 0.89, y - sign * length, z * size - 0.34],
          r,
          1,
          0xb98756,
          0xffefc7,
          0.39,
          1,
        );
      }
      // The second, shorter row hooks back from the palate. Leave a
      // gap behind the two big fangs so their silhouette stays distinct.
      if (top && s.near)
        for (let i = 0; i < 7; i++) {
          const z = 1.62 + i * 0.49,
            x = side * (breadth(z) - 0.78);
          const y = lip(z),
            length = 0.39 + 0.09 * sin(8 * i);
          s.sweep(0, [x, y + 0.21, z], [x * 0.98, y - 0.24, z], [x * 0.92, y - length, z - 0.27], 0.133, 1, 0xa66a45, 0xffdb9a, 0.38, 1);
        }
      s.sweep(
        b,
        [side * 2.36, 0.06 * sign, -0.48],
        [side * 2.7, sign * 0.19, 2.5],
        [side * 1.39, -0.05 * sign, 4.98 * size],
        0.25,
        1.3,
        iron,
        0xab8878,
        0.31,
      );
    }
  }
  // The throat recesses behind the hinge. Radial ridges go almost black at depth.
  s.grid(s.near ? 24 : 10, s.near ? 12 : 5, (u, v) => {
    const a = tau * u,
      r = (1 - v) * (0.93 + 0.075 * cos(29 * v) + 0.06 * sin(a * 10));
    s.v(2.68 * r * sin(a), 2.34 * r * cos(a), 0.72 - v * 1.42, 0, gut, 0.97 * (1 - v) ** 2, inside, 0.5 - 0.49 * cos(a));
  });
  for (const d of [-1, 1]) {
    s.grid(s.near ? 8 : 4, s.near ? 8 : 4, (u, v) => {
      const h = 1 - 2 * v,
        z = 0.1 + u * (1.34 + 0.73 * h * h);
      s.v(
        d * (2.27 - 0.46 * u + 0.07 * cos(21 * u + v * 3)),
        h * (0.65 + 0.32 * u),
        z,
        0,
        u > 0.86 ? gum : 0x6e2536,
        0.65 + 0.22 * sin(22 * u) + u * 0.29,
        inside,
        v,
      );
    });
  }
  // Over the hinge outside: a fold of cheek from the lip to the jaw's rim. It is drawn back at its middle,
  // so the corner of the mouth is a corner whether she is shut or gaping, and bulges where the jaw muscle is.
  for (const d of [-1, 1])
    s.grid(s.near ? 11 : 5, s.near ? 10 : 4, (u, v) => {
      const mid = sin(PI * v);
      const rib = cos(26 * v + 3 * u);
      const z = -1.25 + u * (3.75 - 1.75 * mid);
      const y = mix(0.98, -1.12, v) + 0.12 * u * (1 - 2 * v);
      const x =
        2.67 - 0.18 * max(0, z) - 0.62 * pow(abs(2 * v - 1), 3) * (1 - 0.7 * u) + 0.36 * mid * (1 - u * 0.75) - 0.34 * pow(u, 6) + 0.028 * rib;
      const c = u > 0.93 ? gum : v < 0.34 ? 0x7b6568 : 0xa98474;
      s.v(d * x, y, z, 0, c, 0.6 + 0.16 * rib + 0.2 * mid, 0.24, max(0.002, v * v * (3 - 2 * v)));
    });
  s.sweep(jaw, [0, -0.27, 0.03], [0, 0.52, 2.42], [0, 0.16, 4.36], 0.86, 0.37, 0x581321, 0x9e3045, 0.54, 0.62, 0.065);
  s.sweep(jaw, [0, 0.07, 0.73], [0, 1.04, 2.72], [0, 0.16, 4.27], 0.059, 0.72, gut, 0x83243d, 0.34);
}

function skull(s: Skin) {
  for (const d of [-1, 1]) {
    // A dark socket and a slit pupil. The outer lid shades the eye from above.
    const eye = (x: number, y: number, z: number, r: number, h: number, c: number, g: number) => {
      s.grid(s.near ? 12 : 6, s.near ? 6 : 3, (u, v) => {
        const a = u * tau,
          t = (v - 0.5) * PI;
        const z1 = cos(t) * sin(a) * r;
        s.v(d * (x + 0.35 * r * cos(a) * cos(t) - z1 * 0.33), y + h * sin(t) - z1 * 0.29, z + z1, 0, c, 1, g);
      });
    };
    eye(2.298, 1.18, 2.53, 0.72, 0.337, 0x211520, 0.15);
    eye(2.515, 1.133, 2.59, 0.235, 0.126, 0xff930e, 1);
    if (s.near) eye(2.591, 1.133, 2.595, 0.036, 0.11, 0x170e12, 0.17);
    for (const e of [-1, 1]) {
      s.grid(s.near ? 12 : 6, s.near ? 4 : 2, (u, v) => {
        const f = sin(PI * u),
          z = 1.48 + 1.98 * u;
        const margin = 1.15 - 0.36 * (z - 2.52) + e * f * (0.113 + 0.465 * v);
        const x = 2.23 - 0.32 * (z - 2.52) + f * (0.39 + 0.12 * sin(PI * v) - 0.33 * v);
        s.v(d * x, margin, z, 0, v === 0 ? 0x29172b : e > 0 ? steel : 0x836773, 0.55 + 0.38 * sin(PI * v), 0.32);
      });
    }
    // A pair of split flanges. A pale arris turns sharply into the
    // shadow over the eye, then runs back along the crest of the cheek.
    for (const high of [true, false]) {
      const first = s.p.length;
      s.grid(s.near ? 15 : 6, s.near ? 6 : 3, (u, v) => {
        const w = sin(PI * u) ** 0.63;
        const notch = 0.14 * sin(17 * u + 0.4) + 0.07 * sin(37 * u + d);
        const z = (high ? 3.57 : 2.06) - 4.29 * u - 0.46 * w * v;
        const y = (high ? 0.87 + 1.04 * sin(u * 2.4) : 0.76 - 0.91 * u) + w * ((high ? 0.65 : 0.68) * v + notch);
        const x = (high ? 1.96 : 2.43) + (high ? 1.02 : 0.99) * u + w * (0.79 - 0.59 * v + 0.16 * sin(tau * v) + notch * 0.6);
        const c = v === 0 ? iron : v < 0.4 ? edge : v < 0.73 ? silver : steel;
        s.v(d * x, y, z, 0, c, 0.82 + 0.17 * sin(19 * u + d * 5 + 4 * v), v === 0 ? 0.32 : 0.83);
      });
      if (high) s.split(first, s.near ? 15 : 6, s.near ? 6 : 3, 0, d * 4.1, true);
    }
    // Flared cheekbone returning around the joint and into the neck armour.
    s.grid(s.near ? 11 : 5, s.near ? 7 : 4, (u, v) => {
      const z = 2.82 - 4.91 * v - 0.44 * sin(u * PI),
        f = sin(PI * v);
      const x = 1.94 + 1.1 * v + 0.57 * f - 0.3 * cos(tau * u) + 0.08 * sin(14 * u + v * 5);
      const y = 0.51 + 1.37 * u - 0.93 * f * (1 - u) + 0.29 * v;
      s.v(d * x, y, z, 0, u < 0.15 ? iron : u > 0.87 ? silver : steel, 0.44 + 0.3 * f + 0.22 * sin(u * 9 + v * 5), 0.63);
    });
    s.sweep(0, [d * 2.06, 0.89, 3.08], [d * 3.33, 0.12, 1.18], [d * 3.56, 0.4, -1.54], 0.27, 0.61, steel, silver, 0.9, 0.16, 0.015, 0.19);
    s.sweep(0, [d * 2.08, 0.86, 3.35], [d * 2.99, 1.95, 1.88], [d * 3.29, 1.89, -0.81], 0.254, 0.78, iron, silver, 0.87, 0.18, 0.035, 0.14);
    s.sweep(0, [d * 1.86, 0.64, 3.5], [d * 2.67, 0.12, 1.88], [d * 2.85, -0.02, -1.25], 0.33, 0.92, hide, steel, 0.51, 0.28, 0.19);
    // Rings follow the surface of the muzzle. Recess the black centres
    // behind raised, bevelled rims and keep the bright edge on the nose.
    for (const [z0, a0, r] of [
      [4.69, 0.86, 0.191],
      [4.79, 1.17, 0.155],
      [4.43, 1.27, 0.121],
      [5.015, 1.04, 0.113],
      [4.17, 1.38, 0.061],
    ] as const) {
      if (!s.near && r < 0.15) continue;
      s.grid(s.near ? 10 : 6, s.near ? 4 : 2, (u, v) => {
        const z = z0 + r * 1.33 * v * sin(tau * u);
        const a = a0 + r * 1.11 * v * cos(tau * u);
        const h = (2.68 - z * 0.24 + 0.05 * sin(9 * a * d + z * 4)) * pow(cos(a), 0.68);
        const lift = v === 1 ? -0.025 : v <= 0.5 ? 0.047 : 0.097;
        s.v(
          d * (breadth(z) + lift) * sin(a),
          lip(z) + h + lift * cos(a),
          z,
          0,
          v <= 0.5 ? 0x1d1117 : v === 1 ? steel : 0xbf9980,
          1,
          v <= 0.5 ? inside : 0.32,
        );
      });
    }
    // Old cut over the lip, pale healed rim and dark centre.
    for (const l of [0, 1])
      s.sweep(
        0,
        [d * 2.13, 0.94, 3.13],
        [d * (2.18 + l * 0.05), 0.55, 3.55],
        [d * 1.82, 0.04, 4.54],
        l ? 0.049 : 0.091,
        1,
        l ? gut : 0xb78b7b,
        l ? gut : 0xad847a,
        0.1,
        0.3,
        0.02,
      );
  }
  // A plated bridge, broken into chevrons over the snout.
  for (let j = 0; j < 3; j++) {
    s.grid(s.near ? 12 : 6, s.near ? 5 : 3, (u, v) => {
      const x = u * 2 - 1,
        z = 5.23 - j * 1.18 - 1.51 * v - 0.84 * abs(x),
        a = x * 0.94;
      const y = lip(z) + (2.68 - 0.24 * z) * pow(cos(a), 0.68);
      const f = 0.98 + 0.12 * sin(PI * v) + 0.08 * (1 - abs(x));
      s.v(breadth(z) * sin(a) * f, y * f, z, 0, v === 1 ? iron : v < 0.18 ? silver : steel, 0.55 + 0.29 * cos(8 * x), 0.77);
    });
  }
  // Layered, angular capstones over the forehead. The centre ridge
  // catches the key light even in the narrow view down a tunnel.
  for (let j = 0; j < 3; j++) {
    s.grid(s.near ? 16 : 6, s.near ? 6 : 3, (u, v) => {
      const x = u * 2 - 1,
        w = 1 - x * x,
        n = 0.078 * sin(x * 14 + j * 7) + 0.054 * sin(34 * x + j * 5);
      const z = 3.66 - j * 1.46 + 0.69 * w - 1.94 * v + n;
      const y = lip(z) + (2.68 - z * 0.24) * pow(cos(1.12 * x), 0.68);
      const relief = (0.27 + 0.18 * sin(PI * v) + n) * (1 - v ** 7);
      s.v(
        (breadth(z) + relief) * sin(x * 1.12),
        y + relief,
        z,
        0,
        v === 1 ? iron : v < 0.31 ? silver : 0x827f91,
        0.94 + n + 0.12 * cos(x * 9),
        0.79,
      );
    });
  }
}

export function queenGeometry(near: boolean) {
  const s = new Skin(near);
  body(s);
  const bodyIndices = s.indices.length + s.scars.length;
  mouth(s);
  skull(s);
  const geo = s.finish();
  geo.userData.headTriangles = (s.indices.length + s.scars.length - bodyIndices) / 3;
  return geo;
}
