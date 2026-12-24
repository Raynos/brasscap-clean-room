// Old Thunder. The neck points up in rest space. At the hinge +Y is
// forward along the snout and -Z is the top of the skull.
import { MeshBuilder, shade, type Col, type Skin } from './build';
import { point, sections, sides, tau, type Level, type Point, type Slice } from './creaturesLod';
import { shale } from './thunderStone';
import { brokenGround, gap, crown } from './creaturesWyrm';

const { sin, cos, abs, sqrt, PI, max, min } = Math;
const Y = (crown - 1) * gap;
const jaw = 12,
  tongue = 13,
  ink = 0x311c19,
  leather = 0x865339,
  ash = 0x473538,
  tooth = 0xffdfa3;
const skull = (x: number, h: number, z: number): Point => [x, Y + z, -h];
const around = (a: number, y: number, r: number): Point => [r * sin(a), y, r * cos(a)];
const width = (z: number) => (0.348 - 0.109 * max(0, z)) * sqrt(max(0.0001, 1 - max(0, (z - 0.476) / 0.276) ** 2));
const lip = (z: number) => 0.013 + 0.031 * sin(6.6 * z);
const barrel = (j: number) => 0.432 - 0.014 * j + 0.012 * sin(j * 1.38);
export function thunderMesh(l: Level) {
  const m = new MeshBuilder(),
    near = l === 0,
    far = l === 2;
  const grid = (w: number, h: number, fn: (x: number, v: number) => void) => {
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= w; i++) {
        const k = m.count;
        fn(i / w, j / h);
        if (i && j) m.quadI(k - w - 2, k - w - 1, k, k - 1);
      }
  };
  const tube = (path: Slice[], n = near ? 8 : far ? 3 : 5, gloss = 0.08) => sections(m, path, n, gloss);
  // The hide: a dark skin with grit in it, and over that plates that lie one
  // over the next, each with a worn edge that stands off and its own shade.
  // From far off it is one furrowed grid.
  const rings = [23, 14, 8][l];
  const at = (k: number): Skin => {
    const j = max(0, min(9, Math.floor(k)));
    return [j + 1, min(j + 2, crown), max(0, min(1, k - j))];
  };
  const some = (n: number) => abs(sin(n * 127.1 + 11.7) * 43758.5) % 1;
  if (far)
    grid(rings, 10, (u, v) => {
      const a = (u - 0.5) * tau,
        k = 10 * v;
      const col = abs(a) < 0.92 ? 0xb08361 : abs(a) < 1.88 ? leather : ash;
      m.vert(...around(a, k * gap, barrel(k)), shade(col, 0.8 + 0.3 * some(Math.floor(k * 1.01) + abs(Math.round(a * 2)))), 0.07, at(k));
    });
  else {
    grid(near ? 6 : 7, 10, (u, v) => m.vert(...around((u - 0.5) * tau, 10 * v * gap, barrel(10 * v) * 0.9), 0x43251c, 0.02, at(10 * v)));
    // One plate: `a` its middle, `w` half its width, from `low` to `high` (in joints), `n` across.
    const scale = (a: number, w: number, low: number, high: number, n: number, col: Col, seed: number) => {
      const own = 0.8 + 0.36 * some(seed),
        lift = 0.03 * some(seed + 5);
      const rows = near ? [0, 0.4, 0.84, 0.97, 1] : [0, 0.6, 0.95, 1];
      const last = rows.length - 1;
      grid(n, last, (u, v) => {
        const i = Math.round(v * last),
          q = rows[i],
          x = 2 * u - 1;
        const chip = some(seed * 3 + Math.round(u * n)) - 0.5;
        // the free edge hangs lowest in the middle, and is broken along its length
        const k = high + (low - high) * q + q * (0.17 * x * x + 0.13 * chip) + (i === last ? 0.05 : 0);
        const out = i === last ? 0.93 : 0.925 + (0.165 + lift) * sin(1.62 * q) - 0.05 * x ** 4 + 0.022 * chip * q;
        const c: Col = i === last ? 0x24130f : i === 0 ? 0x5e2d1b : i === last - 1 ? shade(0xe0b58a, own) : shade(col, own * (0.86 + 0.2 * q + 0.12 * chip));
        m.vert(...around(a + x * w * (0.93 + 0.07 * q), k * gap, barrel(max(0, k)) * out), c, i === last - 1 ? 0.24 : 0.09, at(k));
      });
    };
    for (let j = 0; j < 10; j++) {
      const two = near ? 2 : 1;
      for (let s = 0; s < two; s++) {
        const low = j + s / two,
          high = low + 1 / two + 0.13;
        scale(0.07 * sin(j * 2.3 + s), 0.86 + 0.07 * sin(j * 5 + s * 2), low - 0.05, high, near ? 6 : 3, 0xb08361, j * 2 + s);
        for (const d of sides)
          for (let c = 0; c < two; c++) {
            const up = 0.25 * ((c + s) % 2) + 0.06 * d;
            scale(d * (near ? 1.05 + 0.45 * c : 1.28), near ? 0.27 : 0.52, low - 0.06 + up * 0.5, high + up * 0.5, 2, c ? 0x6f4433 : leather, 40 + j * 8 + s * 4 + c * 2 + (d > 0 ? 1 : 0));
          }
      }
    }
    // Old cuts across the plates, healed pale.
    if (near)
      for (const [a0, k0, a1, k1] of [
        [-0.62, 7.75, 0.3, 6.5],
        [-0.42, 7.95, 0.52, 6.75],
        [0.72, 4.5, 0.1, 3.05],
      ]) {
        const p = (t: number, side: number, h: number) => {
          const k = k0 + (k1 - k0) * t;
          return around(a0 + (a1 - a0) * t + side, k * gap, barrel(k) * h);
        };
        for (let i = 0; i < 4; i++) {
          const [t, e] = [i / 4, (i + 1.25) / 4];
          point(m, p(t, -0.05, 1.04), p(t + 0.05, 0, 1.135), p(t, 0.05, 1.04), p(e, 0, 1.105), i % 2 ? 0xe9b596 : 0xd18e74, at(k0 + (k1 - k0) * t), 0.2);
        }
      }
  }
  m.loft(
    [
      { p: [0, -0.93, 0], rx: 0.38, rz: 0.38, col: ink, skin: 1 },
      { p: [0, 0.065, 0], rx: 0.43, rz: 0.43, col: leather, skin: 1 },
    ],
    rings,
    false,
    false,
  );
  for (let j = 0; j < 10; j++) {
    for (const d of [-1, 0, 1]) {
      const joint = j + 1;
      const plate = (x: number, v: number): Point => {
        const a = PI + d * 0.83 + x * (d ? 0.56 : 0.64);
        const tip = 1 - abs(x),
          chip = 0.036 * sin(j * 8.9 + x * 11 + d * 9);
        const y = (j + 1.04 - v * (0.94 + 0.43 * tip + 0.13 * x + chip * 1.8)) * gap;
        const r = barrel(j) * (0.86 + 0.29 * sin(1.72 * v) + 0.081 * tip - 0.053 * x * x + chip - 0.084 * v ** 12);
        return around(a, y, r);
      };
      if (far) {
        point(m, plate(-0.88, 0.65), plate(0, 0.24), plate(0.88, 0.65), plate(0, 0.93), ash, joint);
        continue;
      }
      grid(near ? 6 : 3, near ? 4 : 2, (u, v) => {
        const x = u * 2 - 1,
          edge = v === 1 || abs(x) > 0.96;
        const col = edge ? 0x392827 : v > 0.7 ? 0x91705a : d ? 0x65483e : 0x544246;
        m.vert(...plate(x, v), shade(col, 0.77 + 0.18 * sin(x * 11 + j * 8) + 0.16 * v), edge ? 0.08 : 0.29, joint);
      });
      // A short, branching amber fault down the dorsal ridge.
      if (d === 0 && j > 0) {
        const fire: Col = [3.3, 1.04, 0.052];
        for (const dir of sides) {
          const p = (k: number, h: number) =>
            around(PI + dir * (0.28 + 0.12 * sin(k * 2.37 + j)), gap * (j + 0.88 - 0.17 * k), barrel(j) * (1.12 + h));
          const n = near ? 5 : 2;
          for (let i = 0; i < n; i++) {
            const a = (i * 5) / n,
              b = ((i + 1) * 5) / n;
            point(m, p(a, -0.04), p(a, 0.025), p(b, -0.03), p(b, i % 2 ? 0.15 : 0.018), fire, joint, 0.4);
          }
        }
      }
    }
  }
  // Vault and palate return to a shared lip. The mandible can close
  // without the outer cheeks sliding off the hinges.
  for (const e of sides) {
    const upper = e > 0,
      b = upper ? crown : jaw,
      size = upper ? 1 : 0.935;
    // (17 along: with 15 his skull hides the drifter a frame longer as it lands, thunder-view.test.ts)
    grid(near ? 16 : far ? 6 : 10, near ? 17 : far ? 5 : 8, (u, v) => {
      const z = 0.902 * v - 0.15,
        a = (u - 0.5) * PI;
      const w = width(z),
        h = (upper ? 0.316 - 0.14 * z : 0.218 - 0.106 * z) * max(0, cos(a)) ** 0.71 * (0.25 + 0.75 * min(1, w / 0.16));
      const wrinkle = cos(z * 52 + sin(7 * a) * 1.7);
      const col = abs(a) > 1.29 ? 0xb37d59 : upper ? 0x78513f : 0x95664a;
      m.vert(
        ...skull(size * w * sin(a), e * (lip(z) + h * (1 + 0.043 * wrinkle)), size * z),
        shade(col, 0.89 + 0.12 * wrinkle + 0.09 * cos(a * 12)),
        0.094,
        b,
      );
    });
    grid(near ? 14 : far ? 5 : 8, near ? 9 : far ? 3 : 4, (u, v) => {
      const x = 2 * u - 1,
        z = 0.752 * v;
      m.vert(
        ...skull(size * width(z) * x, e * (lip(z) + 0.035 * (1 - x * x) * (1 + 0.41 * cos(v * 35))), size * z),
        shade(abs(x) > 0.68 ? 0x832f26 : 0x400f17, 0.27 + 0.73 * v),
        0.015,
        b,
      );
    });
    for (const d of sides)
      for (let j = 0; j < 8; j++) {
        if (far && j !== 5 && j !== 7) continue;
        const z = [0.231, 0.316, 0.394, 0.468, 0.547, 0.634, 0.702, 0.743][j],
          x = d * (width(z) - 0.039) * size;
        const length = (j === 5 ? 0.18 : j === 3 ? 0.125 : 0.083 + 0.018 * sin(2.2 * j)) * (upper ? 1 : 0.82),
          r = j === 5 ? 0.045 : 0.03;
        const fang = (v: number) => skull(x * (1 - 0.108 * v), e * (lip(z) + 0.025 - v * length), size * z - 0.052 * v * v);
        if (far) point(m, skull(x - r, 0, z), skull(x + r, 0, z), skull(x, 0, z - 0.06), fang(1), tooth, b);
        else
          tube(
            [
              [fang(0), r, r, 0x976541, b],
              [fang(0.54), r * 0.69, r * 0.66, tooth, b],
              [fang(1), 0.001, 0.001, tooth, b],
            ],
            near ? 7 : 4,
            0.23,
          );
      }
  }

  // A pleated mouth corner joins skull to jaw. The throat darkens behind it.
  grid(near ? 18 : 8, near ? 6 : 3, (u, v) => {
    const a = tau * u,
      w = (1 - v) * (0.92 + 0.07 * sin(v * 27));
    m.vert(...skull(0.327 * w * sin(a), 0.22 * w * cos(a), 0.135 - 0.23 * v), shade(0x581722, (1 - v) ** 2), 0, [
      crown,
      jaw,
      0.5 - 0.48 * cos(a),
    ]);
  });
  if (!far)
    tube(
      [
        [skull(0, -0.018, 0), 0.116, 0.044, 0x4d131b, tongue],
        [skull(0, 0.064, 0.25), 0.132, 0.054, 0x902f29, tongue],
        [skull(0, 0.049, 0.446), 0.083, 0.041, 0xbd5540, tongue],
        [skull(0, 0.012, 0.574), 0.022, 0.025, 0x9d3525, tongue],
      ],
      near ? 10 : 5,
      0.16,
    );
  for (const d of sides) {
    grid(near ? 10 : far ? 3 : 6, near ? 10 : far ? 3 : 6, (u, v) => {
      const centre = sin(PI * v),
        z = -0.234 + u * (0.57 - 0.2 * centre),
        pleat = cos(24 * u + v * 4);
      const x = 0.318 - 0.07 * z + 0.042 * centre + 0.012 * pleat - 0.095 * u ** 4;
      m.vert(...skull(d * x, (1 - 2 * v) * (0.16 - 0.04 * u), z), shade(u > 0.89 ? 0x712825 : leather, 0.7 + 0.16 * pleat), 0.04, [
        crown,
        jaw,
        v * v * (3 - 2 * v),
      ]);
    });
    // Tatters of old skin along the jaw.
    if (!far)
      for (let j = 0; j < (near ? 8 : 2); j++) {
        const z = 0.02 + (near ? 0.088 : 0.3) * j,
          x = 0.935 * width(z) * 0.985,
          drop = 0.1 + 0.11 * some(j * 2 + d) + 0.05 * sin(j * 1.3);
        const h = lip(z) + 0.012;
        point(m, skull(d * x, -h, z - 0.04), skull(d * (x + 0.026), -h - 0.02, z), skull(d * x, -h, z + 0.04), skull(d * (x + 0.012), -h - drop, z - 0.07), j % 3 ? 0x9a6a49 : 0xc79a70, jaw);
      }
    // Amber under a knotted brow, a broken arc of pits on the upper lip.
    if (!far) {
      m.blob(...skull(d * 0.291, 0.119, 0.303), 0.039, 0.1, 0.058, near ? 10 : 6, near ? 4 : 3, ink, 0.02, crown);
      m.blob(...skull(d * 0.325, 0.118, 0.314), 0.016, 0.045, 0.022, near ? 9 : 5, 3, [2.24, 0.66, 0.038], 0.17, crown);
      if (near) m.blob(...skull(d * 0.34, 0.118, 0.315), 0.005, 0.008, 0.02, 6, 3, ink, 0, crown);
      tube(
        [
          [skull(d * 0.182, 0.138, 0.546), 0.022, 0.02, leather, crown],
          [skull(d * 0.289, 0.162, 0.357), 0.068, 0.051, 0x4a3232, crown],
          [skull(d * 0.29, 0.236, 0.119), 0.078, 0.061, 0x765347, crown],
          [skull(d * 0.383, 0.189, -0.14), 0.01, 0.018, ash, crown],
        ],
        near ? 9 : 5,
      );
      for (let j = 0; j < (near ? 6 : 2); j++) {
        const z = 0.592 + 0.047 * (j % 3) - 0.025 * Math.floor(j / 3),
          a = 1.1 - 0.29 * Math.floor(j / 3) + 0.08 * sin(j * 5),
          r = j === 0 ? 0.034 : 0.017;
        const h = lip(z) + (0.316 - 0.14 * z) * cos(a) ** 0.71;
        m.blob(...skull(d * width(z) * sin(a), h, z), r * 0.84, r, r * 0.89, near ? 6 : 4, near ? 3 : 2, ink, 0, crown);
      }
      for (let j = 0; j < 3; j++) {
        const h = 0.092 - j * 0.084;
        tube(
          [
            [skull(d * 0.239, h, 0.374 - j * 0.08), 0.016, 0.019, 0x9b6c4c, crown],
            [skull(d * 0.354, h - 0.053, 0.11), 0.048, 0.038, leather, crown],
            [skull(d * 0.364, h - 0.07, -0.15), 0.049, 0.046, ash, 14],
            [skull(d * 0.355, h - 0.1, -0.393), 0.006, 0.004, 0x4d3733, 14],
          ],
          near ? 7 : 4,
        );
      }
    }
    // Five horns to a side. The lower ones trail the cheek, the longer
    // pair turn up again at their worn tips. Rings of keratin at the root.
    for (let j = 0; j < 5; j++) {
      if (far && j % 2) continue;
      const horn: Slice[] = [],
        steps = near ? 10 : far ? 3 : 5;
      for (let k = 0; k < steps; k++) {
        const u = k / (steps - 1),
          h = 0.305 - 0.114 * j,
          curl = (j < 3 ? 0.22 : 0.114) * u ** 4 - 0.14 * u + 0.097 * sin(5.33 * u + j * 0.7) * u,
          x = 0.117 + 0.11 * min(j, 2) + 0.022 * sin(j * 1.83) + 0.215 * sin(2.11 * u);
        const z = 0.018 - 0.062 * cos(j * 1.53) - (0.67 + 0.13 * sin(j * 1.87)) * u;
        const w = (0.083 + 0.014 * sin(j * 2.62)) * (1 - u) ** 0.76 * (1 + 0.071 * sin(k * 2.9)) + 0.002;
        horn.push([
          skull(d * x, h + curl + u * (0.25 - 0.062 * j), z),
          w,
          w * 0.88,
          k === 0 ? ink : k === 1 ? 0x9c7751 : k === 2 ? 0xbe996b : 0xf3d597,
          15,
        ]);
      }
      tube(horn, near ? 8 : far ? 3 : 5, 0.19);
      if (near) {
        const [root, w] = horn[0];
        m.blob(...root, w * 1.35, w * 1.22, w * 1.41, 6, 2, ash, 0.19, 15);
      }
    }
  }
  // The old yellow rope rides with the collar. The loose end belongs
  // to a chain under the world root so gravity wins as the skull turns.
  const gold = 0xf1ac3a,
    rope = 0xc07a25;
  const radius = 0.343,
    ring = near ? 20 : far ? 8 : 12;
  grid(ring, near ? 5 : 3, (u, v) => {
    const a = u * tau;
    const r = radius + 0.04 * max(0, -cos(a)) + 0.019 * cos(v * tau) + 0.01 * cos(3 * a);
    m.vert(...around(a, 9 * gap + 0.023 * sin(v * tau), r), shade((u * ring) % 2 < 1 ? gold : 0xe4992a, 0.82 + 0.22 * cos(v * tau)), 0.065, 10);
  });
  m.blob(0.287, 9 * gap, 0.19, 0.048, 0.056, 0.049, near ? 6 : 4, near ? 3 : 2, gold, 0.06, 10);
  const cord: Slice[] = [];
  for (let i = 0; i < 9; i++) {
    const w = i === 8 ? 0.026 : 0.014;
    cord.push([[0.287, 9 * gap - 0.226 * i, 0.19], w, w, i === 8 ? rope : gold, 25 + i]);
  }
  tube(cord, near ? 4 : 3, 0.048);
  brokenGround(m, l, shale);
  return m;
}
