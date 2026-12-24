// Sections are in metres. The same landmarks and skin weights survive all
// three distances. Near the camera, extra sections describe muscle and bone.
import { MeshBuilder, mixCol, shade, type Col, type Skin } from './build';
import type { SteedSpec } from './steed';

export const S = {
  body: 0,
  chest: 1,
  neck1: 2,
  neck2: 3,
  head: 4,
  jaw: 5,
  earL: 6,
  earR: 7,
  mane1: 8,
  mane2: 9,
  tail1: 10,
  tail2: 11,
  tail3: 12,
  flu: 13,
  fll: 14,
  flp: 15,
  fru: 16,
  frl: 17,
  frp: 18,
  hlf: 19,
  hlg: 20,
  hlc: 21,
  hlp: 22,
  hrf: 23,
  hrg: 24,
  hrc: 25,
  hrp: 26,
  rein: 27,
  bight: 28,
};
type Point = [number, number, number];
// centre, half width, depth ahead and behind, bone(s), pigment, section tilt
type Section = [number, number, number, number, number, number, Skin, Col, number?];
const tau = 2 * Math.PI;
const BRASS = 0xd69e54;
const shadow = 0x211518;
const indigo = 0x394459;
const star = 0xf1e4cf;

export function mareMesh(spec: SteedSpec, level: 0 | 1 | 2, stirrup: Point): MeshBuilder {
  const m = new MeshBuilder();
  const near = level === 0,
    far = level === 2;
  const bay = spec.bay;
  const coat = bay ? 0x69321e : spec.col;
  const base = shade(coat, 0.64),
    light = shade(coat, bay ? 1 : 1.17);
  const black = bay ? 0x1d1718 : spec.points;
  const hair = bay ? 0x201a20 : spec.mane;
  const grey = bay ? 0x4c403d : spec.muzzle;
  // (hers from the Lazy K, until something else is bought for her)
  const own = bay && !spec.tack?.bought;
  const leather = own ? 0x64432b : (spec.tack?.leather ?? shadow);
  const brass = spec.tack?.metal ?? BRASS;
  const welt = shade(leather, 1.65),
    dark = shade(leather, 0.5);
  const N = near ? 16 : far ? 6 : 10;
  // A horizontal loop by default. Rotate its depth axis up towards +Y
  // to take oblique sections across the neck, or straight across the nose.
  function form(rows: Section[], n = N, tilt = 0, gloss = 0.08, square = 1) {
    const start = m.count;
    for (const [x, y, z, w, a, b, bone, c, angle = tilt] of rows) {
      for (let j = 0; j < n; j++) {
        const t = (j * tau) / n,
          u = Math.cos(t),
          v = Math.sin(t);
        const dx = w * Math.sign(u) * Math.abs(u) ** square;
        const d = (v > 0 ? a : b) * Math.sign(v) * Math.abs(v) ** square;
        const dorsal = bay && angle > 1 && y > 1 ? Math.max(0, v) ** 3 : 0;
        const value = 1 + 0.08 * v + 0.035 * Math.cos(t * 3) - 0.49 * dorsal;
        m.vert(x + dx, y + d * Math.sin(angle), z + d * Math.cos(angle), shade(c, value), gloss, bone);
      }
    }
    for (let r = 0; r < rows.length; r++)
      for (let j = 0; j < n; j++) {
        const a = start + r * n + j,
          b = start + r * n + ((j + 1) % n);
        if (r) m.quadI(a - n, b - n, b, a);
        if (j > 0 && j < n - 1 && (r === 0 || r === rows.length - 1)) m.tri(start + r * n, b, a);
      }
  }
  function cord(pts: Point[], width: number, c: Col, bone: Skin, sides = near ? 6 : 4) {
    for (let i = 1; i < pts.length; i++) m.rod(pts[i - 1], pts[i], width, width, sides, c, 0.22, bone);
  }
  const rib: Skin = [S.body, S.chest, 0.48];
  const chest = S.chest,
    hip = S.body;
  // Subdivide the broad planes with a cubic midpoint, preserving landmarks.
  // Only split the fleshy part of the leg, never the hard edge of a shoe.
  function round(rows: Section[], limit = rows.length): Section[] {
    if (!near) return rows;
    const out: Section[] = [];
    for (let i = 0; i < rows.length; i++) {
      const a = rows[i],
        b = rows[i + 1];
      out.push(a);
      if (!b || i >= limit) continue;
      const prev = rows[i - 1] ?? a,
        next = rows[i + 2] ?? b;
      const mid = (j: 0 | 1 | 2 | 3 | 4 | 5) => (9 * (a[j] + b[j]) - prev[j] - next[j]) / 16;
      const A = a[6],
        B = b[6];
      const bone: Skin =
        typeof A === 'number' && typeof B === 'number'
          ? [A, B, 0.5]
          : typeof A !== 'number' && typeof B !== 'number' && A[0] === B[0] && A[1] === B[1]
            ? [A[0], A[1], (A[2] + B[2]) * 0.5]
            : A;
      out.push([mid(0), mid(1), mid(2), mid(3), mid(4), mid(5), bone, mixCol(a[7], b[7], 0.5)]);
    }
    return out;
  }
  // Croup, loin, dip under the tree, withers, point of shoulder, brisket.
  form(
    round([
      [0, 1.21, -0.856, 0.1, 0.105, 0.12, hip, base],
      [0, 1.21, -0.81, 0.229, 0.197, 0.212, hip, coat],
      [0, 1.21, -0.71, 0.321, 0.274, 0.27, hip, light],
      [0, 1.216, -0.565, 0.355, 0.307, 0.292, hip, coat],
      [0, 1.22, -0.415, 0.34, 0.3, 0.295, hip, coat],
      [0, 1.204, -0.29, 0.294, 0.289, 0.289, hip, base],
      [0, 1.16, -0.17, 0.296, 0.317, 0.318, hip, coat],
      [0, 1.139, 0.015, 0.317, 0.327, 0.351, rib, coat],
      [0, 1.14, 0.19, 0.327, 0.359, 0.367, rib, coat],
      [0, 1.148, 0.33, 0.312, 0.391, 0.36, chest, base],
      [0, 1.16, 0.47, 0.309, 0.402, 0.339, chest, coat],
      [0, 1.17, 0.59, 0.296, 0.344, 0.308, chest, light],
      [0, 1.17, 0.704, 0.251, 0.28, 0.255, chest, coat],
      [0, 1.174, 0.78, 0.175, 0.19, 0.205, chest, coat],
      [0, 1.18, 0.813, 0.076, 0.094, 0.115, chest, base],
    ]),
    near ? 32 : far ? 6 : 14,
    Math.PI / 2,
    0.105,
  );
  // Crest, throat latch and the concavity behind the cheek.
  form(
    [
      [0, 1.255, 0.507, 0.26, 0.303, 0.317, chest, coat, 2.19],
      [0, 1.344, 0.623, 0.23, 0.307, 0.314, [chest, S.neck1, 0.42], light, 2.23],
      [0, 1.445, 0.723, 0.203, 0.319, 0.28, S.neck1, coat, 2.29],
      [0, 1.557, 0.812, 0.176, 0.291, 0.232, S.neck1, coat, 2.34],
      [0, 1.668, 0.869, 0.15, 0.245, 0.18, [S.neck1, S.neck2, 0.55], coat, 2.34],
      [0, 1.76, 0.924, 0.131, 0.191, 0.156, S.neck2, base, 2.23],
      [0, 1.828, 0.961, 0.112, 0.126, 0.126, [S.neck2, S.head, 0.5], coat, 2.06],
      [0, 1.864, 1.01, 0.095, 0.078, 0.113, S.head, base, 1.88],
    ],
    N,
    0.0,
    0.13,
  );

  // The gluteal mass sits well behind the stifle. The point of the hock
  // overhangs the cannon, which drops nearly plumb to the fetlock.
  for (const sx of [-1, 1])
    for (const front of [true, false]) {
      const u = front ? (sx > 0 ? S.flu : S.fru) : sx > 0 ? S.hlf : S.hrf;
      const l = u + 1,
        cannon = front ? l : u + 2,
        p = cannon + 1;
      const sock = !bay && (spec.socks ?? 0) & ((front ? 1 : 4) * (sx > 0 ? 1 : 2));
      const foot = sock ? star : black,
        hoof = bay ? 0x423639 : spec.hoof;
      const z = front ? 0.485 : -0.59,
        x = 0.215;
      const knee: Skin = [u, l, 0.55],
        hock: Skin = [l, cannon, 0.52];
      const fade = mixCol(coat, black, 0.86);
      m.push().scale(sx, 1, 1);
      const upper: Section[] = front
        ? [
            [0.142, 1.474, 0.424, 0.058, 0.074, 0.062, chest, base],
            [0.196, 1.352, 0.472, 0.095, 0.162, 0.132, [chest, u, 0.16], coat],
            [0.211, 1.208, 0.537, 0.114, 0.174, 0.195, [chest, u, 0.42], light],
            [0.214, 1.096, 0.525, 0.118, 0.158, 0.2, [chest, u, 0.59], coat],
            [0.199, 0.976, 0.468, 0.114, 0.155, 0.154, [chest, u, 0.82], coat],
            [0.197, 0.871, 0.453, 0.103, 0.128, 0.11, u, base],
            [0.204, 0.788, 0.475, 0.088, 0.099, 0.104, u, coat],
            [0.209, 0.69, 0.49, 0.067, 0.072, 0.078, u, fade],
            [x, 0.594, 0.485, 0.049, 0.059, 0.054, u, black],
            [x, 0.543, 0.485, 0.056, 0.071, 0.061, knee, shade(black, 1.28)],
            [x, 0.501, 0.486, 0.052, 0.059, 0.068, [u, l, 0.84], black],
            [x, 0.437, 0.48, 0.038, 0.043, 0.05, l, black],
          ]
        : [
            [0.159, 1.467, -0.548, 0.088, 0.111, 0.139, hip, base],
            [0.191, 1.378, -0.547, 0.151, 0.206, 0.211, [hip, u, 0.18], coat],
            [0.203, 1.243, -0.534, 0.167, 0.261, 0.282, [hip, u, 0.35], light],
            [0.204, 1.111, -0.508, 0.16, 0.263, 0.28, [hip, u, 0.6], coat],
            [0.207, 0.993, -0.461, 0.141, 0.227, 0.247, [hip, u, 0.85], coat],
            [0.209, 0.906, -0.441, 0.12, 0.19, 0.179, knee, base],
            [0.213, 0.827, -0.484, 0.102, 0.143, 0.135, [u, l, 0.82], coat],
            [x, 0.719, -0.563, 0.069, 0.101, 0.094, l, fade],
            [x, 0.631, -0.619, 0.052, 0.074, 0.098, l, black],
            [x, 0.58, -0.642, 0.054, 0.067, 0.089, hock, shade(black, 1.24)],
            [x, 0.52, -0.64, 0.046, 0.052, 0.061, [l, cannon, 0.9], black],
            [x, 0.46, -0.625, 0.039, 0.043, 0.049, cannon, black],
          ];
      const leg: Section[] = [
        ...upper,
        [x, 0.32, z - (front ? 0.004 : 0.016), 0.036, 0.04, 0.047, cannon, black],
        [x, 0.214, z, 0.039, 0.042, 0.051, cannon, foot],
        [x, 0.169, z, 0.052, 0.053, 0.069, [cannon, p, 0.26], foot],
        [x, 0.137, z, 0.049, 0.053, 0.062, [cannon, p, 0.68], foot],
        [x, 0.106, z + 0.018, 0.042, 0.048, 0.046, p, foot],
        [x, 0.081, z + 0.03, 0.053, 0.057, 0.05, p, foot],
        [x, 0.074, z + 0.031, 0.055, 0.059, 0.051, p, shade(hoof, 1.32)],
        [x, 0.018, z + 0.044, 0.067, 0.078, 0.061, p, hoof],
        [x, 0, z + 0.045, 0.068, 0.082, 0.062, p, shade(hoof, 0.55)],
      ];
      form(far ? leg.filter((_, i) => [1, 3, 5, 7, 9, 11, 13, 15, 17, 20].includes(i)) : round(leg, 7), near ? 20 : far ? 4 : 8);
      m.pop();
    }
  // The long axis of the face runs down from the poll. Keep enough width
  // under the orbit for the masseter, then cut in hard at the cheekbone.
  const H = S.head,
    J = S.jaw,
    tilt = 0.994;
  m.push().translate(0, 1.9, 0.985).rotate(tilt, 0, 0);
  form(
    [
      [0, 0, -0.062, 0.072, 0.03, 0.088, H, base],
      [0, 0, 0.006, 0.111, 0.057, 0.155, H, coat],
      [0, 0, 0.085, 0.128, 0.071, 0.206, H, coat],
      [0, 0, 0.165, 0.128, 0.078, 0.222, H, light],
      [0, 0, 0.216, 0.119, 0.074, 0.202, H, coat],
      [0, 0, 0.284, 0.099, 0.066, 0.156, H, coat],
      [0, 0, 0.35, 0.079, 0.06, 0.097, H, light],
      [0, 0, 0.42, 0.074, 0.056, 0.084, H, coat],
      [0, 0, 0.476, 0.081, 0.054, 0.077, H, mixCol(coat, grey, 0.64)],
      [0, 0, 0.528, 0.087, 0.057, 0.068, H, grey],
      [0, 0, 0.575, 0.077, 0.045, 0.062, H, grey],
      [0, 0, 0.603, 0.058, 0.021, 0.047, H, shade(grey, 0.8)],
      [0, 0, 0.61, 0.038, 0.003, 0.033, H, base],
    ],
    near ? 20 : far ? 6 : 12,
    Math.PI / 2,
    0.145,
  );
  form(
    [
      [0, -0.132, 0.123, 0.083, 0.04, 0.074, J, base],
      [0, -0.132, 0.204, 0.087, 0.052, 0.066, J, coat],
      [0, -0.1, 0.312, 0.067, 0.048, 0.052, J, base],
      [0, -0.075, 0.46, 0.056, 0.026, 0.043, J, shade(grey, 0.6)],
      [0, -0.076, 0.538, 0.065, 0.022, 0.041, J, grey],
      [0, -0.069, 0.583, 0.052, 0.017, 0.022, J, shade(grey, 0.74)],
    ],
    far ? 4 : near ? 14 : 8,
    Math.PI / 2,
  );
  if (spec.blaze) {
    const points: Point[] = [
      [-0.012, 0.078, 0.106],
      [0.001, 0.079, 0.119],
      [0.014, 0.079, 0.11],
      [0.021, 0.08, 0.136],
      [0.033, 0.08, 0.148],
      [0.021, 0.08, 0.16],
      [0.009, 0.081, 0.179],
      [-0.006, 0.08, 0.2],
      [-0.014, 0.081, 0.175],
      [-0.031, 0.08, 0.16],
      [-0.024, 0.08, 0.134],
    ];
    for (let i = 0; i < points.length; i++) m.poly([[0, 0.083, 0.149], points[i], points[(i + 1) % points.length]], star, 0, H);
  }
  for (const sx of [-1, 1]) {
    m.push().scale(sx, 1, 1);
    if (!far) {
      m.push().translate(-0.002, -0.015, -0.002);
      m.blob(0.12, 0.016, 0.177, 0.018, 0.021, 0.034, near ? 12 : 6, near ? 6 : 3, shadow, 0.12, H);
      m.blob(0.134, 0.019, 0.177, 0.009, 0.014, 0.022, near ? 12 : 5, near ? 6 : 3, 0x542e18, 0.38, H);
      if (near) {
        m.blob(0.142, 0.021, 0.177, 0.004, 0.009, 0.016, 10, 4, 0x110d11, 0.46, H);
        m.blob(0.145, 0.026, 0.171, 0.002, 0.0028, 0.0034, 6, 3, 0xffecd5, 0.45, H);
        cord(
          [
            [0.122, 0.008, 0.144],
            [0.134, 0.034, 0.156],
            [0.136, 0.035, 0.177],
            [0.123, 0.033, 0.202],
            [0.108, 0.01, 0.221],
          ],
          0.007,
          base,
          H,
        );
        m.blob(0.107, 0.04, 0.164, 0.025, 0.019, 0.046, 12, 5, coat, 0.09, H);
      }
      m.pop();
      m.push().translate(0.071, 0.023, 0.534).rotate(0, 0, 0.61);
      m.blob(0, 0, 0, 0.013, 0.027, 0.039, near ? 14 : 6, near ? 6 : 4, shade(grey, 1.08), 0.1, H);
      m.blob(0.008, -0.003, 0.004, 0.008, 0.018, 0.028, near ? 12 : 5, near ? 6 : 4, 0x302323, 0.05, H);
      m.pop();
      cord(
        [
          [0.063, -0.058, 0.465],
          [0.069, -0.06, 0.533],
          [0.054, -0.056, 0.583],
          [0.001, -0.051, 0.598],
        ],
        0.004,
        shadow,
        H,
        4,
      );
    }
    if (spec.tack && !far) {
      cord(
        [
          [0.108, -0.041, 0.015],
          [0.135, -0.053, 0.14],
          [0.116, -0.057, 0.233],
          [0.091, -0.05, 0.331],
          [0.079, -0.049, 0.474],
        ],
        0.012,
        dark,
        H,
      );
      if (near) {
        cord(
          [
            [0.132, -0.04, 0.081],
            [0.143, -0.04, 0.134],
            [0.141, -0.07, 0.135],
            [0.129, -0.07, 0.08],
            [0.132, -0.04, 0.081],
          ],
          0.004,
          brass,
          H,
        );
        const ring: Point[] = [];
        for (let i = 0; i <= 12; i++) ring.push([0.085, -0.052 + 0.034 * Math.sin((i * tau) / 12), 0.473 + 0.034 * Math.cos((i * tau) / 12)]);
        cord(ring, 0.005, brass, H, 5);
      }
    }
    m.pop();
  }
  if (spec.tack)
    for (const [z, w, a, b] of [
      [0.036, 0.132, 0.078, 0.184],
      [0.384, 0.083, 0.065, 0.104],
    ]) {
      form(
        [
          [0, 0, z - 0.017, w, a, b, H, welt],
          [0, 0, z - 0.013, w + 0.002, a + 0.002, b, H, dark],
          [0, 0, z + 0.014, w + 0.002, a + 0.002, b, H, leather],
          [0, 0, z + 0.017, w, a, b, H, welt],
        ].map((r) => r as Section),
        far ? 6 : N,
        Math.PI / 2,
        0.16,
      );
    }
  m.pop();
  for (const sx of [-1, 1]) {
    const ear = sx > 0 ? S.earL : S.earR;
    m.push()
      .translate(sx * 0.059, 1.925, 0.985)
      .rotate(0, 0, -sx * 0.18);
    form(
      [
        [0, -0.02, 0, 0.022, 0.022, 0.026, ear, base],
        [0, 0.041, 0, 0.037, 0.024, 0.027, ear, coat],
        [0, 0.091, 0.002, 0.032, 0.019, 0.024, ear, base],
        [0, 0.131, 0.013, 0.019, 0.012, 0.012, ear, black],
        [0, 0.158, 0.023, 0.004, 0.005, 0.005, ear, black],
      ],
      far ? 4 : near ? 12 : 7,
    );
    m.poly(
      [
        [-0.023, 0.048, 0.021],
        [0, 0.132, 0.027],
        [0.024, 0.066, 0.022],
        [0, 0.019, 0.026],
      ],
      shadow,
      0.03,
      ear,
    );
    m.pop();
  }
  // One continuous fall over her near shoulder. The root follows the crest,
  // the hem separates into four scallops and trails behind the neck.
  const sections = far ? 7 : near ? 32 : 16;
  const curtain = [];
  for (let i = 0; i <= sections; i++) {
    const t = i / sections;
    const y = 1.566 + 0.391 * Math.sin(t * 1.5),
      z = 0.337 + 0.642 * t;
    const w = 0.222 - 0.09 * t;
    const root = t < 0.54 ? S.neck1 : S.neck2,
      tip = t < 0.54 ? S.mane1 : S.mane2;
    const len = 0.104 + 0.167 * Math.sin(t * 2.77) + 0.047 * Math.sin(t * 4 * Math.PI) ** 2;
    const edge = 0.08 * Math.sin(t * Math.PI * 4) ** 4;
    const fall = (x: number, h: number, d: number, k: number, v: number) => ({
      p: [x, y + h, z - d] as Point,
      skin: [root, tip, k] as Skin,
      col: shade(hair, v * (1 + 0.15 * Math.cos(t * 44))),
      gloss: 0.08,
    });
    const row = [
      fall(-0.057, -0.067, 0, 0, 0.85),
      fall(-0.033, 0.007, 0, 0, 1),
      fall(0, 0.027, 0, 0, 1.52),
      fall(0.045, 0.019, 0.009, 0.04, 1.22),
      fall(0.096, -0.026, 0.036, 0.18, 1.42),
      fall(w * 0.88, -len * 0.56, 0.052, 0.51, 1.2),
      fall(w, -len * 0.87, 0.064, 0.77, 0.91),
      fall(w * 0.98, -len - edge, 0.08 + edge * 0.5, 0.97, 0.73),
      fall(w * 0.89, -len * 0.81, 0.056, 0.76, 0.66),
      fall(0.052, -0.093, 0.026, 0.15, 0.72),
    ];
    curtain.push(far ? row.filter((_, j) => [0, 2, 5, 7, 9].includes(j)) : row);
  }
  m.grid(curtain, true, false);
  for (let i = -1; i <= 1; i++)
    form(
      [
        [i * 0.021, 1.963, 1.003, 0.043, 0.027, 0.031, H, hair],
        [i * 0.029, 1.933, 1.059, 0.039, 0.033, 0.031, H, shade(hair, 1.42)],
        [i * 0.043 + 0.037, 1.888, 1.095, 0.028, 0.018, 0.022, H, hair],
        [i * 0.054 + 0.075, 1.845 + i * 0.033, 1.119, 0.002, 0.004, 0.004, H, hair],
      ],
      far ? 3 : 8,
    );
  // The dock carries a convex arch. Hair fans out below it, then turns
  // under at the hock with a few offset ends on the last spring.
  const tails = far ? 1 : near ? 7 : 3;
  for (let i = 0; i < tails; i++) {
    const x = Math.sin(i * 2.4) * 0.073,
      dz = i ? Math.cos(i * 2.4) * 0.041 : 0;
    const w = i ? 0.042 : 0.089,
      c = shade(hair, 1 + 0.27 * Math.sin(i * 1.87));
    form(
      [
        [0, 1.425, -0.747, 0.037, 0.041, 0.047, hip, base],
        [x * 0.19, 1.415, -0.81, 0.048, 0.052, 0.058, S.tail1, c],
        [x * 0.42, 1.37, -0.875, 0.055, 0.05, 0.061, S.tail1, c],
        [x * 0.64, 1.28, -0.926 + dz * 0.55, w * 0.78, w * 0.86, w * 0.86, [S.tail1, S.tail2, 0.26], c],
        [x * 0.94, 1.128, -0.963 + dz, w, w, w, [S.tail1, S.tail2, 0.81], c],
        [x + 0.009, 0.925, -0.98 + dz, w * 1.16, w * 1.09, w * 1.1, S.tail2, shade(c, 1.26)],
        [x * 1.17 + 0.019, 0.746, -0.974 + dz, w * 1.07, w, w, [S.tail2, S.tail3, 0.66], c],
        [x * 1.08 + 0.015, 0.54, -0.945 + dz, w * 0.81, w * 0.76, w * 0.76, S.tail3, c],
        [x * 0.94, 0.393, -0.922 + dz, w * 0.52, w * 0.54, w * 0.54, S.tail3, c],
        [x * 0.88 - 0.019, 0.26 + 0.082 * Math.sin(i * 4), -0.943 + dz, 0.003, 0.007, 0.006, S.tail3, c],
      ],
      far ? 5 : near ? 10 : 5,
    );
  }
  if (!spec.tack) return m;
  // Blanket drapes down both sides, following the rise at the withers.
  const field = own ? indigo : spec.tack.blanket[0];
  const stripe = own ? 0xb38047 : spec.tack.blanket[1];
  const hem = own ? 0x8b302b : (spec.tack.hem ?? spec.tack.blanket[2]);
  for (const sx of [-1, 1]) {
    m.push().scale(sx, 1, 1);
    const cloth = [
      [0.335, 1.063, dark],
      [0.339, 1.08, field],
      [0.342, 1.121, field],
      [0.343, 1.125, stripe],
      [0.342, 1.15, stripe],
      [0.34, 1.154, field],
      [0.326, 1.288, field],
      [0.252, 1.407, field],
      [0.143, 1.485, field],
      [0, 1.51, field],
    ] as [number, number, Col][];
    const drape = far ? cloth.filter((_, i) => [0, 4, 7, 9].includes(i)) : cloth;
    if (bay && !far) cloth.splice(2, 0, [0.34, 1.09, hem], [0.341, 1.112, hem]);
    m.grid(
      (far ? [-0.438, 0.06, 0.32] : [-0.438, -0.29, -0.14, 0.06, 0.21, 0.32]).map((z) =>
        drape.map(([x, y, col]) => ({
          p: [x * (1 + Math.max(0, -z - 0.29) * 0.62), y + Math.abs(z + 0.036) ** 2 * 0.26, z] as Point,
          col,
          skin: hip,
        })),
      ),
      false,
      false,
    );
    if (!far) {
      // Livery sheet C11. Double skirts, conchos, latigos and bound edges.
      const skirt: Point[] = [
        [0.226, 1.448, -0.274],
        [0.277, 1.409, -0.216],
        [0.304, 1.354, -0.118],
        [0.315, 1.329, 0.018],
        [0.304, 1.357, 0.112],
        [0.282, 1.412, 0.221],
        [0.235, 1.48, 0.248],
      ];
      for (const layer of [0, 1]) {
        m.grid(
          skirt.map(([x, y, z]) => [
            { p: [0.087, 1.52 + layer * 0.016, z] as Point, col: dark, skin: hip },
            { p: [x - 0.018 + layer * 0.015, y + 0.017 + layer * 0.046, z] as Point, col: leather, skin: hip },
            { p: [x + layer * 0.008, y + layer * 0.046, z] as Point, col: welt, skin: hip },
          ]),
          false,
          false,
        );
      }
      for (const z of [-0.178, 0.208]) {
        m.blob(0.301, 1.41, z, 0.015, 0.023, 0.023, near ? 10 : 5, near ? 5 : 2, brass, 0.68, hip);
        for (const d of [-1, 1])
          m.grid(
            [
              [0.298, 1.41],
              [0.35, 1.287],
              [0.358, 1.14 + d * 0.044],
            ].map(([x, y]) => [-0.009, 0.009].map((w) => ({ p: [x, y, z + 0.014 * d + w] as Point, col: leather, skin: hip }))),
            false,
            false,
          );
        if (near)
          cord(
            [
              [0.365, 1.16, z - 0.024],
              [0.365, 1.2, z - 0.024],
              [0.365, 1.2, z + 0.024],
              [0.365, 1.16, z + 0.024],
              [0.365, 1.16, z - 0.024],
            ],
            0.005,
            brass,
            hip,
          );
      }
      if (near) {
        // Supple breast collar with a central ring. Leave the throat clear.
        const collar: Point[] = [
          [0.299, 1.407, 0.224],
          [0.35, 1.315, 0.413],
          [0.343, 1.22, 0.574],
          [0.281, 1.167, 0.698],
          [0.166, 1.128, 0.787],
          [0, 1.113, 0.827],
        ];
        m.grid(
          collar.map(([x, y, z]) => [-0.025, 0.025].map((d) => ({ p: [x, y + d, z] as Point, col: d > 0 ? leather : dark, skin: chest }))),
          false,
          false,
        );
        cord(collar, 0.004, welt, chest, 4);
        if (sx === 1) m.blob(0, 1.114, 0.829, 0.038, 0.038, 0.012, 10, 4, brass, 0.5, chest);
      }
      // Girth, fender, bow and brass tread.
      for (const z of [0.245, -0.157]) {
        const path: Point[] = [
          [0.295, 1.349, z],
          [0.352, 1.146, z],
          [0.323, 1.01, z],
          [0.252, 0.88, z],
          [0.147, 0.796, z],
          [0, 0.757, z],
        ];
        const b = z > 0 ? 0.043 : 0.02;
        m.grid(
          path.map(([x, y, z]) =>
            [-b, b].map((d) => ({ p: [x, y + (z < 0 ? 0.078 : 0), z + d] as Point, col: z > 0 ? welt : dark, skin: rib })),
          ),
          false,
          false,
        );
      }
      form(
        [
          [0.154, 1.515, 0.064, 0.039, 0.075, 0.106, hip, dark],
          [0.288, 1.397, 0.085, 0.031, 0.077, 0.113, hip, leather],
          [0.349, 1.27, 0.094, 0.014, 0.087, 0.098, hip, welt],
          [0.36, 1.134, 0.107, 0.012, 0.063, 0.076, hip, leather],
          [0.365, 1.056, 0.112, 0.013, 0.035, 0.036, hip, dark],
        ],
        8,
      );
      const [x, y, z] = stirrup;
      cord(
        [
          [x - 0.058, y, z],
          [x - 0.071, y + 0.025, z],
          [x - 0.037, y + 0.133, z],
          [x + 0.037, y + 0.133, z],
          [x + 0.071, y + 0.025, z],
          [x + 0.058, y, z],
        ],
        0.012,
        brass,
        hip,
      );
      m.box(x, y - 0.009, z, 0.153, 0.018, 0.074, brass, 0.42, hip);
      cord(
        [
          [0.214, 1.495, -0.25],
          [0.306, 1.43, -0.303],
          [0.359, 1.357, -0.316],
          [0.385, 1.214, -0.322],
        ],
        0.012,
        dark,
        hip,
      );
    }
    // Round-bottomed saddle pockets with a fold-over flap and two straps.
    m.push().translate(0.348, 1.327, -0.336).rotate(0, 0, 0.17);
    form(
      [
        [0, 0.115, 0, 0.044, 0.099, 0.097, hip, dark],
        [0, 0.087, 0, 0.067, 0.119, 0.12, hip, welt],
        [0, 0.018, 0, 0.071, 0.121, 0.12, hip, leather],
        [0, -0.079, 0, 0.068, 0.114, 0.112, hip, leather],
        [0, -0.104, 0, 0.051, 0.09, 0.091, hip, dark],
      ],
      far ? 4 : near ? 14 : 8,
      0,
      0.15,
      0.46,
    );
    if (!far) {
      form(
        [
          [0.028, 0.123, 0, 0.035, 0.107, 0.106, hip, welt],
          [0.062, 0.09, 0, 0.018, 0.124, 0.125, hip, leather],
          [0.072, 0.016, 0, 0.012, 0.123, 0.122, hip, leather],
          [0.073, -0.012, 0, 0.011, 0.105, 0.104, hip, welt],
        ],
        8,
        0,
        0.19,
        0.5,
      );
      for (const z of [-0.062, 0.062]) {
        m.box(0.085, 0.014, z, 0.009, 0.167, 0.023, dark, 0.15, hip);
        m.box(0.092, -0.021, z, 0.009, 0.033, 0.037, brass, 0.5, hip);
        if (near) m.box(0.097, -0.021, z, 0.004, 0.017, 0.022, dark, 0.09, hip);
      }
    }
    m.pop().pop();
    // Reins. Keep both lines clear of the throat even with the head down.
    const bitY = 1.9 - 0.473 * Math.sin(tilt) - 0.052 * Math.cos(tilt);
    const bitZ = 0.985 + 0.473 * Math.cos(tilt) - 0.052 * Math.sin(tilt);
    const line: [number, number, number, number][] = [
      [0.085, bitY, bitZ, 0],
      [0.165, bitY - 0.108, 1.096, 0.12],
      [0.254, 1.244, 0.935, 0.29],
      [0.314, 1.245, 0.77, 0.46],
      [0.347, 1.296, 0.618, 0.59],
      [0.332, 1.407, 0.465, 0.73],
      [0.249, 1.557, 0.334, 0.89],
      [0.023, 1.693, 0.214, 1],
    ];
    m.grid(
      line.map(([x, y, z, t]) =>
        [-0.009, 0.009].map((d) => ({
          p: [sx * x, y + d, z + d * 0.35] as Point,
          skin: (t < 0.5 ? [H, S.bight, 2 * t] : [S.bight, S.rein, 2 * t - 1]) as Skin,
          col: dark,
        })),
      ),
      false,
      false,
    );
  }
  form(
    [
      [0, 1.553, -0.31, 0.128, 0.042, 0.063, hip, dark],
      [0, 1.593, -0.265, 0.196, 0.094, 0.087, hip, welt],
      [0, 1.561, -0.211, 0.188, 0.079, 0.075, hip, leather],
      [0, 1.53, -0.084, 0.173, 0.044, 0.064, hip, dark],
      [0, 1.535, 0.048, 0.159, 0.047, 0.077, hip, leather],
      [0, 1.57, 0.164, 0.173, 0.09, 0.082, hip, welt],
      [0, 1.552, 0.231, 0.133, 0.061, 0.063, hip, leather],
    ],
    far ? 6 : N,
    Math.PI / 2,
    0.17,
  );
  if (near) {
    for (const sx of [-1, 1]) m.blob(sx * 0.089, 1.592, 0.178, 0.072, 0.076, 0.071, 12, 5, leather, 0.18, hip);
    const rim: Point[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i * Math.PI) / 12;
      rim.push([0.186 * Math.cos(a), 1.583 + 0.108 * Math.sin(a), -0.265]);
    }
    cord(rim, 0.009, welt, hip);
  }
  m.rod([0, 1.615, 0.181], [0, 1.724, 0.212], 0.046, 0.023, far ? 4 : 10, dark, 0.13, hip);
  m.cyl(0, 1.711, 1.739, 0.212, 0.045, 0.049, far ? 4 : 12, welt, 0.31, hip);
  return m;
}
