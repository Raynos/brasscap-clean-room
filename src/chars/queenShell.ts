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
  sweep(
    b: number,
    A: Pt,
    B: Pt,
    C: Pt,
    r: number,
    flat: number,
    c: number,
    d: number,
    g: number,
    root = 0.8,
    end = 0.02,
    rough = 0,
  ) {
    const a = new T.Vector3(...A),
      m = new T.Vector3(...B),
      z = new T.Vector3(...C);
    const axis = z.clone().sub(a).normalize();
    const across = new T.Vector3(1, 0, 0);
    if (abs(axis.x) > 0.88) across.set(0, 1, 0);
    across.addScaledVector(axis, -axis.dot(across)).normalize();
    const up = new T.Vector3().crossVectors(axis, across),
      p = new T.Vector3();
    this.grid(this.near ? 8 : 5, this.near ? 5 : 3, (u, v) => {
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
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    return geo;
  }
}

function radius(i: number) {
  return (2.68 + 0.91 * sin(min(i / 17, 1) * PI * 0.88) + 0.38 * cos(i * 0.48)) * min(1, (27.02 - i) / 11);
}
function polar(a: number, k: number, r: number): Pt {
  return [r * sin(a), r * cos(a), -k * pitch];
}

function body(s: Skin) {
  s.grid(s.near ? 36 : 21, 27 * (s.near ? 5 : 3), (u, v) => {
    const a = (u - 0.5) * tau,
      k = v * 27;
    const cord = cos(14 * a + 2.5 * sin(k * 0.97) + k * 2);
    const fold = sin(tau * k + 0.8 * cos(3 * a));
    const r = radius(k) * (0.88 + 0.026 * cord + 0.023 * fold);
    s.v(...polar(a, k, r), k, abs(a) > 2.3 ? 0x9c7973 : 0x423545, 0.74 + 0.18 * cord + 0.17 * fold);
  });
  for (let i = 0; i < 27; i++) {
    // Crescent breast shields with a rolled shadow under the trailing edge.
    s.grid(s.near ? 14 : 7, s.near ? 7 : 4, (u, v) => {
      const x = 2 * u - 1,
        a = PI + x * 0.945,
        t = abs(x);
      const k = i - 0.52 + 1.33 * v + 0.4 * t + 0.024 * sin(9 * x + i);
      const f = 0.85 + 0.15 * sin(2.15 * v) - 0.106 * pow(t, 5) - 0.17 * pow(v, 18) + 0.028 * cos(x * PI);
      const c = v === 1 ? 0x51343d : t > 0.83 ? 0x987575 : 0xc1a7a1;
      s.v(...polar(a, k, radius(i) * f), i, c, 0.28 + 0.71 * v + 0.09 * cos(x * 5 + i), 0.22);
    });
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        const mid = [0.46, 1.28, 1.94][row],
          width = [0.57, 0.54, 0.36][row];
        const seed = i * 8.13 + side * 7 + row * 4.37;
        const jitter = sin(seed);
        const at = (x: number, v: number): Pt => {
          const wear = 0.029 * sin(x * 10 + seed) + 0.018 * sin(17 * x - 3 * i);
          const aft = 1 - abs(x) ** 2;
          const k = i - 0.68 + 0.17 * row + v * (1.17 + 0.39 * aft + 0.13 * x + 0.1 * jitter + wear);
          const a = side * (mid + width * x * (0.91 + 0.1 * sin(PI * v)) + 0.16 * v + 0.035 * jitter + wear);
          const f =
            0.845 +
            (0.21 - row * 0.016) * sin(1.76 * v) +
            0.04 * aft +
            0.05 * v -
            0.108 * pow(abs(x), 6) -
            0.12 * pow(v, 20) +
            wear * 0.52;
          return polar(a, k, radius(i) * f);
        };
        s.grid((s.near ? [11, 9, 6] : [6, 5, 4])[row], s.near ? 7 : 4, (u, v) => {
          const x = 2 * u - 1;
          const rim = v === 1 || abs(x) > 0.99;
          const vein = cos(x * 8 + 1.3 * sin(v * 6) + seed);
          const c = rim ? iron : v > 0.79 ? 0xb0b0bf : row === 2 ? steel : 0x514e64;
          const tone = (0.28 + 0.69 * v + 0.18 * vein + 0.15 * jitter) * (rim ? 0.38 : 1);
          s.v(...at(x, v), i, c, tone, rim ? 0.36 : 0.68);
        });
        // Tapered, split scar with a raised pale lower edge on the scute.
        if ((i + 3 * side + row) % 4 === 0 && i < 14) {
          s.grid(3, s.near ? 14 : 7, (u, v) => {
            const x = v * 1.39 - 0.66;
            const y = 0.31 + v * 0.49 + 0.029 * sin(v * 21) + 0.059 * (u - 0.5) * sin(PI * v);
            const [px, py, pz] = at(x, y);
            const k = 1.014 + 0.012 * sin(u * PI);
            s.v(px * k, py * k, pz, i, u < 0.68 ? 0x571d26 : 0xcb8873, 0.79);
          });
        }
        // Broken ore runs in the direction of growth, ending in a projecting hook.
        if (row === 1 || (row === 2 && i % 2 === 0) || (row === 0 && i % 3 === 0)) {
          const A = at(-0.72, 0.46),
            B = at(0.14, 0.92),
            C = at(0.96, 1.06);
          const h = radius(i);
          B[0] *= 1.23;
          B[1] *= 1.23;
          C[0] *= 1.18;
          C[1] *= 1.14;
          C[2] -= 0.36;
          s.sweep(i, A, B, C, h * 0.153, 0.92, steel, silver, 0.94, 0.45, 0.02, 0.245);
          if (s.near && i < 12)
            for (let l = 0; l < 2; l++) {
              const p = at(-0.5 + l * 0.39, 0.74),
                q = at(l * 0.48, 0.83);
              const m: Pt = [p[0] * 1.21, p[1] * 1.21, p[2] - 0.23];
              s.sweep(i, p, m, q, h * (0.091 + 0.018 * jitter), 1, steel, edge, 0.91, 0.3, 0.22, 0.34);
            }
        }
      }
    }
  }
}

// Width of a jaw at distance z. A rounded end follows a long wedge.
function breadth(z: number) {
  return (2.63 - 0.18 * z) * Math.sqrt(max(0.0001, 1 - max(0, (z - 4.05) / 1.45) ** 2));
}
function lip(z: number) {
  return 0.18 + 0.21 * sin(z * 0.87) - 0.11 * max(0, z - 4);
}
function mouth(s: Skin) {
  for (const sign of [1, -1]) {
    const top = sign === 1,
      b = top ? 0 : jaw,
      size = top ? 1 : 0.94;
    // Half-dome above a vaulted palate, returned under a double lip.
    s.grid(s.near ? 28 : 16, s.near ? 27 : 16, (u, v) => {
      const a = (u - 0.5) * PI,
        z = v * 6.18 - 0.68,
        w = breadth(z),
        rim = abs(sin(a));
      const lift = pow(max(0, cos(a)), 0.68);
      const h = (top ? 2.68 - z * 0.24 : 1.67 - z * 0.165) * lift * (0.25 + 0.75 * min(1, w / 1.42));
      const y = sign * (lip(z) + h + 0.05 * sin(9 * a + z * 4) * lift);
      const c = rim > 0.972 ? 0x967369 : top ? 0x696071 : 0xaf8c7c;
      s.v(size * w * sin(a), y, z * size, b, c, 0.65 + 0.18 * cos(14 * a + v * 7), 0.25);
    });
    s.grid(s.near ? 24 : 12, s.near ? 24 : 14, (u, v) => {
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
        const length = (0.67 + 0.19 * sin(j * 8.33) + (j === 6 ? 0.71 : j === 4 ? 0.21 : 0)) * (top ? 1 : 0.72);
        const r = (j === 6 ? 0.298 : 0.19 + 0.038 * sin(j * 7.77)) * (top ? 1 : 0.89);
        s.sweep(
          b,
          [x, y + sign * 0.19, z * size],
          [x * 0.98, y - sign * length * 0.57, z * size + 0.06],
          [x * 0.89, y - sign * length, z * size - 0.34],
          r,
          1,
          0x91603e,
          0xffebc3,
          0.39,
          1,
        );
      }
      s.sweep(
        b,
        [side * 2.36, 0.06 * sign, -0.48],
        [side * 2.7, sign * 0.42, 2.5],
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
  s.grid(s.near ? 32 : 18, s.near ? 16 : 9, (u, v) => {
    const a = tau * u,
      r = (1 - v) * (0.93 + 0.075 * cos(29 * v) + 0.06 * sin(a * 10));
    s.v(2.68 * r * sin(a), 2.34 * r * cos(a), 0.72 - v * 1.42, 0, gut, 0.97 * (1 - v) ** 2, inside, 0.5 - 0.49 * cos(a));
  });
  for (const d of [-1, 1]) {
    s.grid(s.near ? 12 : 6, s.near ? 13 : 7, (u, v) => {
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
    s.grid(s.near ? 14 : 7, s.near ? 16 : 8, (u, v) => {
      const mid = sin(PI * v);
      const rib = cos(26 * v + 3 * u);
      const z = -1.25 + u * (3.75 - 1.75 * mid);
      const y = mix(0.98, -1.12, v) + 0.12 * u * (1 - 2 * v);
      const x = 2.67 - 0.18 * max(0, z) - 0.62 * pow(abs(2 * v - 1), 3) * (1 - 0.7 * u) + 0.36 * mid * (1 - u * 0.75) - 0.34 * pow(u, 6) + 0.028 * rib;
      const c = u > 0.93 ? gum : v < 0.34 ? 0x7b6568 : 0xa98474;
      s.v(d * x, y, z, 0, c, 0.6 + 0.16 * rib + 0.2 * mid, 0.24, max(0.002, v * v * (3 - 2 * v)));
    });
  s.sweep(jaw, [0, -0.35, 0.03], [0, 0.56, 2.37], [0, -0.14, 4.71], 1.03, 0.43, 0x672435, 0xb44759, 0.54, 0.68, 0.23);
  s.sweep(jaw, [0, 0.07, 0.73], [0, 0.92, 2.72], [0, 0.01, 4.43], 0.059, 0.72, gut, 0x83243d, 0.34);
}

function skull(s: Skin) {
  for (const d of [-1, 1]) {
    // Inset almond, lit violet iris under the sloping lid.
    const eye = (x: number, y: number, z: number, r: number, h: number, c: number, g: number) => {
      s.grid(s.near ? 16 : 10, s.near ? 10 : 6, (u, v) => {
        const a = u * tau,
          t = (v - 0.5) * PI;
        const z1 = cos(t) * sin(a) * r;
        s.v(d * (x + 0.24 * r * cos(a) * cos(t) - z1 * 0.24), y + h * sin(t) - z1 * 0.25, z + z1, 0, c, 1, g);
      });
    };
    eye(2.277, 1.19, 2.45, 0.81, 0.373, 0x261928, 0.15);
    eye(2.444, 1.17, 2.52, 0.431, 0.158, 0x9527fb, 1);
    eye(2.548, 1.16, 2.57, 0.049, 0.134, 0x2a1030, 0.17);
    for (const e of [-1, 1]) {
      // Upper lid projects past the iris. Both folds taper into the orbit.
      s.grid(s.near ? 16 : 9, s.near ? 6 : 3, (u, v) => {
        const f = sin(PI * u),
          z = 1.48 + 1.98 * u;
        const margin = 1.17 - 0.25 * (z - 2.52) + e * f * (0.146 + 0.42 * v);
        const x = 2.23 - 0.245 * (z - 2.52) + f * (0.36 + 0.12 * sin(PI * v) - 0.33 * v);
        s.v(d * x, margin, z, 0, v === 0 ? 0x29172b : e > 0 ? steel : 0x836773, 0.55 + 0.38 * sin(PI * v), 0.32);
      });
    }
    // Flared cheekbone returning around the joint and into the neck armour.
    s.grid(s.near ? 14 : 8, s.near ? 9 : 5, (u, v) => {
      const z = 2.82 - 4.91 * v - 0.44 * sin(u * PI),
        f = sin(PI * v);
      const x = 1.94 + 1.1 * v + 0.57 * f - 0.3 * cos(tau * u) + 0.08 * sin(14 * u + v * 5);
      const y = 0.51 + 1.37 * u - 0.93 * f * (1 - u) + 0.29 * v;
      s.v(d * x, y, z, 0, u < 0.15 ? iron : u > 0.87 ? silver : steel, 0.44 + 0.3 * f + 0.22 * sin(u * 9 + v * 5), 0.63);
    });
    s.sweep(
      0,
      [d * 2.06, 0.89, 3.08],
      [d * 3.33, 0.12, 1.18],
      [d * 3.56, 0.4, -1.54],
      0.27,
      0.61,
      steel,
      silver,
      0.9,
      0.16,
      0.015,
      0.19,
    );
    s.sweep(
      0,
      [d * 2.08, 1.04, 3.35],
      [d * 2.99, 2.15, 1.88],
      [d * 3.29, 1.89, -0.81],
      0.254,
      0.78,
      iron,
      silver,
      0.87,
      0.18,
      0.035,
      0.14,
    );
    // A swept shield above the orbit and a smaller one over the jowl.
    for (let j = 1; j < 3; j++) {
      const x = 2.11 + j * 0.13,
        y = 1.23 + j * 0.47;
      s.sweep(
        0,
        [d * (1.6 - j * 0.24), y - 0.24, 3.8 - j * 0.5],
        [d * (x + 0.52), y + 0.85, 1.95 - j * 0.6],
        [d * (3.21 - j * 0.24), y - 0.34, -1.23 - j * 0.41],
        0.52,
        0.68,
        steel,
        j === 1 ? silver : steel,
        0.78,
        0.21,
        0.025,
        0.1,
      );
    }
    s.sweep(0, [d * 1.86, 0.64, 3.5], [d * 2.67, 0.12, 1.88], [d * 2.85, -0.02, -1.25], 0.33, 0.92, hide, steel, 0.51, 0.28, 0.19);
    // Pits and nostrils follow the curvature of the end of the muzzle.
    for (let j = 0; j < 5; j++) {
      const z = 4.33 + j * 0.184,
        w = breadth(z),
        y = 0.47 + 0.24 * cos(j * 2.2);
      const x = w * (1.003 - 0.134 * y * y);
      s.sweep(
        0,
        [d * (x - 0.11), y, z - 0.15],
        [d * (x + 0.021), y + 0.08, z],
        [d * (x - 0.05), y, z + 0.12],
        j === 0 ? 0.163 : 0.074,
        0.77,
        0x392534,
        0x221623,
        0.1,
        0.37,
        0.08,
      );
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
    s.grid(s.near ? 14 : 8, s.near ? 6 : 4, (u, v) => {
      const x = u * 2 - 1,
        z = 5.23 - j * 1.18 - 1.51 * v - 0.84 * abs(x),
        a = x * 0.94;
      const y = lip(z) + (2.68 - 0.24 * z) * pow(cos(a), 0.68);
      const f = 0.98 + 0.12 * sin(PI * v) + 0.08 * (1 - abs(x));
      s.v(breadth(z) * sin(a) * f, y * f, z, 0, v === 1 ? iron : v < 0.18 ? silver : steel, 0.55 + 0.29 * cos(8 * x), 0.77);
    });
  }
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.68;
    s.sweep(
      0,
      [x * 0.42, 1.05, 5.31 - abs(x) * 0.46],
      [x * 1.13, 2.65, 2.84],
      [x * 1.18, 2.98 - 0.31 * abs(x), -1.96 + abs(x)],
      0.51,
      0.67,
      steel,
      j ? 0x817d8b : silver,
      0.73,
      0.18,
      0.16,
      0.103,
    );
  }
}

export function queenGeometry(near: boolean) {
  const s = new Skin(near);
  body(s);
  mouth(s);
  skull(s);
  return s.finish();
}
