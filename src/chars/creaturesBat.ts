import * as T from 'three';
import { MeshBuilder, shade, mixCol, type Skin, type Col } from './build';
import { Base, lerp, smooth } from './creature';
import type { BoneDef } from './rig';
import { distances, point, sections, sides, tau, type Point, type Level } from './creaturesLod';

const shoulder: Point = [0.059, 0.03, 0.067],
  elbow: Point = [0.184, 0.053, -0.019],
  wrist: Point = [0.318, 0.179, 0.137];
const ankle: Point = [0.058, -0.056, -0.227];
const fingers: Point[] = [
  [0.748, 0.054, 0.034],
  [0.657, -0.101, -0.118],
  [0.481, -0.153, -0.229],
  [0.276, -0.184, -0.282],
];
const mirror = (d: number, p: Point): Point => [d * p[0], p[1], p[2]];
function skeleton() {
  const bones: BoneDef[] = [
    { name: 'breast', parent: -1, pos: [0, 0, 0] },
    { name: 'face', parent: 0, pos: [0, 0.033, 0.132] },
    { name: 'jaw', parent: 1, pos: [0, -0.018, 0.059] },
    { name: 'feet', parent: 0, pos: [0, -0.023, -0.103] },
  ];
  for (const d of sides) {
    const b = bones.length;
    bones.push(
      { name: 'shoulder' + d, parent: 0, pos: mirror(d, shoulder) },
      { name: 'elbow' + d, parent: b, pos: [d * (elbow[0] - shoulder[0]), elbow[1] - shoulder[1], elbow[2] - shoulder[2]] },
      { name: 'wrist' + d, parent: b + 1, pos: [d * (wrist[0] - elbow[0]), wrist[1] - elbow[1], wrist[2] - elbow[2]] },
      { name: 'knuckle' + d, parent: b + 2, pos: [d * 0.183, -0.011, -0.068] },
      { name: 'ear' + d, parent: 1, pos: [d * 0.041, 0.043, 0.018] },
    );
  }
  return bones;
}

function coat(ghost: boolean, l: Level) {
  const near = l === 0,
    far = l === 2,
    m = new MeshBuilder(),
    n = [11, 7, 4][l],
    k = [7, 5, 3][l];
  const dark = ghost ? 0x927d95 : 0x281824,
    fur = ghost ? 0xefe0ce : 0x4b304b,
    bib = ghost ? 0xfff4e3 : 0x694865,
    rose = ghost ? 0xd9909d : 0xa24f49;
  const rib = ghost ? 0xffe2c6 : 0x492133;
  const skin = ghost ? 0xbaa2cc : 0x654367,
    edge = ghost ? 0xe5bac6 : 0xb85d45;
  sections(
    m,
    [
      [[0, -0.024, -0.19], 0.024, 0.029, dark, 0],
      [[0, -0.019, -0.099], 0.068, 0.062, fur, 0],
      [[0, 0.004, 0.001], 0.094, 0.087, fur, 0],
      [[0, 0.012, 0.076], 0.104, 0.091, bib, 0],
      [[0, 0.025, 0.136], 0.069, 0.06, fur, [0, 1, 0.5]],
      [[0, 0.037, 0.184], 0.072, 0.063, fur, 1],
      [[0, 0.041, 0.223], 0.052, 0.034, bib, 1],
      [[0, 0.031, 0.261], 0.023, 0.019, dark, 1],
    ],
    n,
  );
  m.blob(0, 0.041, 0.256, 0.029, 0.017, 0.016, k, near ? 4 : 2, 0x2c1920, 0.22, 1);
  if (!far) {
    m.blob(0, 0.008, 0.212, 0.046, 0.023, 0.038, k, near ? 4 : 2, 0x330d1d, 0, 2);
    m.blob(0, -0.002, 0.211, 0.049, 0.019, 0.04, k, near ? 4 : 2, fur, 0.06, 2);
  }
  for (let j = 0; j < 2; j++) {
    const d = sides[j],
      b = 4 + 5 * j;
    const p = (v: Point) => mirror(d, v);
    if (!far) {
      for (let i = 0; i < (near ? 8 : 4); i++) {
        const a = (i * tau) / (near ? 8 : 4),
          x = 0.086 * Math.cos(a),
          y = 0.084 * Math.sin(a);
        point(
          m,
          [d * 0.035, 0.022, 0.136],
          [d * x, 0.01 + y, 0.093],
          [d * (x - 0.031), y + 0.025, 0.002],
          [d * x * 1.31, 0.003 + y * 1.39, -0.023 - 0.036 * (i % 2)],
          i % 2 ? fur : bib,
          0,
        );
      }
      m.blob(d * 0.042, 0.057, 0.224, 0.018, 0.016, 0.013, k, 3, 0x1f0f19, 0.04, 1);
      point(
        m,
        p([0.021, 0.057, 0.237]),
        p([0.05, 0.071, 0.223]),
        p([0.064, 0.052, 0.22]),
        p([0.044, 0.043, 0.241]),
        ghost ? [0.63, 1.46, 2.51] : [3.1, 0.64, 0.12],
        1,
      );
      point(m, p([0.008, 0.061, 0.236]), p([0.054, 0.077, 0.232]), p([0.065, 0.05, 0.19]), p([0.101, 0.099, 0.122]), dark, 1);
      for (const i of near ? [0, 1, 2] : [0]) {
        const x = 0.023 + i * 0.006,
          z = 0.258 - i * 0.013;
        m.rod(p([x, 0.019, z]), p([x * 0.96, -0.031 + i * 0.01, z + 0.004]), 0.011 - i * 0.002, 0.0006, near ? 5 : 3, 0xffead1, 0.17, 1);
      }
    }
    // A rolled outside edge and a warm concave ear bowl.
    if (ghost && !far)
      for (let i = 0; i < 4; i++)
        point(
          m,
          p([0.013, 0.001, 0.148]),
          p([0.023 + i * 0.014, 0.043, 0.121]),
          p([0.051 + i * 0.015, 0.011, 0.083]),
          p([0.018 + 0.035 * i, -0.147 + 0.022 * i, 0.062]),
          i % 2 ? bib : fur,
          0,
        );
    const h = ghost ? 0.371 : 0.246;
    const ear = b + 4;
    const rows = [];
    const cut = far ? 3 : near ? 9 : 5;
    for (let i = 0; i < cut; i++) {
      const u = i / (cut - 1),
        x = 0.043 + (ghost ? 0.134 : 0.089) * u,
        y = 0.069 + (h - 0.069) * u;
      const width = 0.004 + 0.044 * Math.pow(Math.sin(Math.PI * u), 0.81) + 0.017 * (1 - u);
      const row = [];
      for (const t of far ? [-1, 0, 1] : near ? [-1, -0.87, -0.62, 0, 0.62, 0.87, 1] : [-1, -0.71, 0, 0.71, 1]) {
        const col = Math.abs(t) > 0.84 ? fur : mixCol(rose, bib, 0.04 + 0.25 * u);
        row.push({ p: p([x + t * width, y - 0.34 * t * width, 0.155 - 0.068 * u + 0.034 * Math.abs(t) * (1 - u)]), skin: ear, col });
      }
      rows.push(row);
    }
    m.grid(rows, false, false);
    if (!far) {
      point(m, p([0.039, 0.086, 0.174]), p([0.067, 0.08, 0.167]), p([0.069, 0.102, 0.159]), p([0.073, 0.145, 0.16]), rose, ear);
      m.rod(p([0.042, -0.018, -0.099]), p(ankle), 0.014, 0.009, k, dark, 0.07, 3);
      for (const i of [-1, 0, 1])
        m.rod(p(ankle), p([0.057 + i * 0.017, -0.079, -0.263 + 0.007 * Math.abs(i)]), 0.006, 0.0015, near ? 5 : 3, 0x392129, 0.08, 3);
    }
    const tips: Point[] = fingers.map(([x, y, z], i) => [x + (ghost ? 0.074 - 0.015 * i : 0), y - (ghost ? 0.052 : 0), z - (ghost ? 0.058 : 0)]);
    // Each finger supports the same edge on both neighbouring panels. The
    // outer knuckle trails the wrist and the last panel runs to the ankle.
    const wh = p(wrist);
    const joint = (v: Point, c: Col, bone: number) => m.vert(...p(v), c, 0.09, bone);
    const e = joint(elbow, dark, b),
      w = joint(wrist, skin, b + 2),
      a = joint(ankle, skin, 3),
      s = joint(shoulder, fur, 0);
    m.tri(s, a, e).tri(s, e, w);
    const ray = (i: number, t: number): Point => {
      const end = i === 4 ? ankle : tips[i];
      const bow = Math.sin(t * Math.PI);
      return p([
        lerp(wrist[0], end[0], t) + 0.011 * bow,
        lerp(wrist[1], end[1], t) + (i === 4 ? 0 : i === 0 ? 0.056 : 0.027) * bow,
        lerp(wrist[2], end[2], t) + 0.022 * bow,
      ]);
    };
    const weight = (i: number, t: number): Skin => (i === 4 ? [b + 2, 3, t] : [b + 2, b + 3, smooth(0.32, 0.92, t) * (1 - i / 3)]);
    for (let i = 0; i < 4; i++) {
      const span = near ? 9 : far ? 3 : 5,
        depth = near ? 8 : far ? 3 : 5;
      const rows = [];
      for (let r = 0; r < depth; r++) {
        const t = r / (depth - 1);
        const row = [];
        for (let a = 0; a < span; a++) {
          const u = a / (span - 1),
            scallop = Math.sqrt(4 * u * (1 - u)),
            v = t * (1 - (ghost ? 0.35 : 0.29) * scallop);
          const x = ray(i, v),
            y = ray(i + 1, v);
          const pos: Point = [
            lerp(x[0], y[0], u),
            lerp(x[1], y[1], u) - 0.015 * scallop * Math.sin(t * Math.PI),
            lerp(x[2], y[2], u) + 0.015 * t * scallop,
          ];
          const col = mixCol(skin, edge, t ** 3 * (0.74 + 0.13 * Math.cos(i)));
          const w: Skin = i === 3 ? [b + 2, 3, t * u] : [b + 2, b + 3, smooth(0.32, 0.92, v) * (1 - (i + u) / 3)];
          row.push({ p: pos, col: shade(col, 0.74 + 0.44 * scallop + 0.17 * Math.sin(t * 4)), skin: w, gloss: 0.04 });
        }
        rows.push(row);
      }
      const start = m.count;
      m.grid(rows, false, false);
      // Sew the inner web to the actual skinned edge. Spanning it with
      // one flat triangle leaves daylight on the upstroke.
      if (i === 3)
        for (let j = 1; j < depth; j++) {
          const at = start + (j + 1) * span - 1;
          m.tri(e, at - span, at);
        }
      if (!far) {
        const cuts = near ? 8 : 4;
        sections(
          m,
          Array.from({ length: cuts }, (_, j) => {
            const u = j / (cuts - 1),
              w = (i === 0 ? 0.013 : 0.008) * (1 - u * 0.85);
            return [ray(i, u), w, w, i === 0 ? mixCol(rib, edge, 0.31) : rib, weight(i, u)];
          }),
          near ? 5 : 3,
          0.12,
        );
      }
    }
    if (!far) {
      m.rod(p(shoulder), p(elbow), 0.024, 0.017, k, rib, 0.18, b);
      m.rod(p(elbow), wh, 0.017, 0.012, k, rib, 0.18, b + 1);
      m.blob(...wh, 0.018, 0.019, 0.022, k, 3, rib, 0.24, b + 2);
      m.rod(wh, p([0.332, 0.217, 0.166]), 0.011, 0.002, k, ghost ? 0xffe9cd : 0xa57a6b, 0.22, b + 2);
    }
  }
  point(m, [-0.059, -0.053, -0.222], [0, -0.012, -0.117], [0.059, -0.053, -0.222], [0, -0.079, ghost ? -0.378 : -0.269], skin, 3);
  return m;
}

export class CaveBat extends Base {
  constructor(ghost: boolean, seed: number) {
    super();
    this.seed = seed;
    this.finish(coat(ghost, 0), skeleton(), 0.75);
    distances(this, (l) => coat(ghost, l), 0.85);
    this.height = 0.4;
    this.radius = 0.4;
    this.headBone = 1;
    this.headOff.set(0, 0, 0.125);
  }
  update(dt: number) {
    this.common(dt);
    const r = this.rig,
      R = r.rot,
      O = r.off;
    r.clear();
    const t = this.t + this.seed;
    this.phase += dt * tau * (3.85 + 0.45 * Math.sin(t * 1.25));
    const p = this.phase + this.seed * 2.29;
    const c = this.curve(dt);
    // From its 4–6 m orbit the bat still has several wingbeats to go
    // at release. Keep it tucked into the dive, then flare near contact.
    const pass = c.name && c.u >= 0.5 ? (c.u - 0.5) * 2 : 0;
    const flare = smooth(0.15, 0.44, pass);
    const dive = c.a + (c.name && c.u >= 0.5 ? 1 - flare : 0),
      brake = flare * (1 - smooth(0.66, 1, pass));
    const hit = this.flinchX,
      drop = this.dead ? smooth(0, 0.31, this.deadT) : 0,
      land = this.dead ? smooth(0.28, 0.76, this.deadT) : 0;
    const beat = (1 - dive - brake) * (1 - drop);
    O[1] = (-0.041 * Math.sin(p - 0.55) + 0.015 * Math.cos(t * 5.1)) * beat + 0.112 * land;
    R[0] = (0.14 + 0.061 * Math.cos(p) * beat + 0.82 * dive - 0.53 * brake + 0.71 * hit) * (1 - drop) + 0.71 * (drop - land);
    R[2] = (T.MathUtils.clamp(-this.turn * 0.26, -0.66, 0.66) + 0.82 * hit) * (1 - drop) + 1.63 * drop - 1.7 * land;
    R[3] = (0.052 - R[0] * 0.71 + 0.42 * dive - 0.23 * brake) * (1 - drop) + 0.34 * land;
    R[4] = 0.071 * Math.sin(t * 3.8) * (1 - drop);
    R[6] = 0.36 + 0.2 * beat * Math.sin(t * 5) ** 2 + 0.32 * dive + 0.45 * brake;
    R[9] = -0.14 - 0.106 * beat * Math.cos(p) - 2.28 * dive - 2.04 * brake - 0.29 * drop;
    O[11] = 0.042 * dive + 0.025 * brake;
    for (let j = 0; j < 2; j++) {
      const d = sides[j],
        h = (4 + j * 5) * 3;
      // The elbow leads on the downbeat. The wrist folds on the return,
      // then the last phalanges trail as the wing scoops forward.
      R[h + 2] = d * ((0.037 + 0.7 * Math.sin(p)) * beat + 1.06 * dive - 0.35 * brake + (j ? 0.37 : 1.26) * (drop - land) + 0.13 * land);
      R[h + 1] = d * (0.14 * beat * Math.cos(p) + 0.36 * dive - 0.12 * brake + 0.52 * drop);
      R[h + 5] = d * (0.24 * beat * Math.sin(p - 0.72) - 0.12 * dive + 0.17 * brake - 0.23 * drop);
      R[h + 4] = d * (0.29 * beat * Math.max(0, Math.cos(p)) + 0.38 * dive + 0.23 * drop);
      R[h + 8] = d * (0.36 * beat * Math.sin(p - 1.04) - 0.39 * dive + 0.08 * brake - 0.16 * drop);
      R[h + 7] = d * (0.35 * beat * Math.max(0, Math.cos(p - 0.45)) + 0.14 * dive - 0.14 * brake + 0.54 * drop);
      R[h + 11] = d * (0.29 * beat * Math.sin(p - 1.62) - 0.15 * dive + 0.12 * brake + 0.31 * land);
      R[h + 12] = -0.27 * dive - 0.3 * drop + 0.066 * Math.sin(t * 4 + j) * beat;
    }
    r.apply();
  }
}
