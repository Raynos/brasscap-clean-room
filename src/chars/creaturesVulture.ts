import * as T from 'three';
import { MeshBuilder, shade, mixCol, type Skin, type Col } from './build';
import { Base, lerp, smooth } from './creature';
import { distances, point, sections, sides, tau, type Point, type Level, type Slice } from './creaturesLod';
import type { BoneDef } from './rig';

// Rest axes face the beak along +z. The long outer fingers are separate
// primaries and can close over one another as the elbow folds back.
const shoulder: Point = [0.083, 0.041, 0.076],
  elbow: Point = [0.322, 0.068, -0.008],
  wrist: Point = [0.54, 0.083, 0.143],
  palm: Point = [0.795, 0.091, 0.063];
const flank = 5,
  span = 12,
  quills = 6;
const hand = (d: number, p: Point): Point => [d * p[0], p[1], p[2]];
const base = (i: number): Point => [0.803 - 0.013 * i, 0.081 - 0.004 * i, 0.101 - 0.058 * i];
function bones() {
  const def: BoneDef[] = [
    { name: 'breast', parent: -1, pos: [0, 0, 0] },
    { name: 'neck', parent: 0, pos: [0, 0.048, 0.161] },
    { name: 'skull', parent: 1, pos: [0, 0.059, 0.201] },
    { name: 'bill', parent: 2, pos: [0, -0.013, 0.083] },
    { name: 'fan', parent: 0, pos: [0, 0.011, -0.189] },
  ];
  for (const d of sides) {
    const b = def.length;
    const rel = (a: Point, o: Point) => hand(d, [a[0] - o[0], a[1] - o[1], a[2] - o[2]]);
    def.push(
      { name: 'shoulder' + d, parent: 0, pos: hand(d, shoulder) },
      { name: 'elbow' + d, parent: b, pos: rel(elbow, shoulder) },
      { name: 'wrist' + d, parent: b + 1, pos: rel(wrist, elbow) },
      { name: 'hand' + d, parent: b + 2, pos: rel(palm, wrist) },
    );
    for (let i = 0; i < quills; i++) def.push({ name: 'primary' + d + '.' + i, parent: b + 3, pos: rel(base(i), palm) });
    def.push({ name: 'shank' + d, parent: 0, pos: [d * 0.062, -0.078, -0.073] }, { name: 'claws' + d, parent: b + 10, pos: [0, -0.161, 0.014] });
  }
  return def;
}

function feathers(picker: boolean, l: Level) {
  const m = new MeshBuilder(),
    near = l === 0,
    far = l === 2,
    k = [8, 5, 3][l],
    n = [13, 8, 4][l];
  const dark = picker ? 0x352d32 : 0x211a1b,
    wing = picker ? 0xd9c4ab : 0x493328,
    down = picker ? 0xf0ddc2 : 0x6b4937;
  const ruff = 0xffebce,
    red = 0xb6402f,
    crimson = 0x6f241e,
    ivory = 0xf5d6a3;
  const tube = (rows: Slice[], s = n) => sections(m, rows, s, 0.055);
  tube([
    [[0, 0.006, -0.317], 0.051, 0.042, dark, 0],
    [[0, 0.002, -0.205], 0.089, 0.082, wing, 0],
    [[0, 0.008, -0.081], 0.126, 0.121, wing, 0],
    [[0, -0.011, 0.054], 0.155, 0.14, wing, 0],
    [[0, 0.011, 0.148], 0.138, 0.129, down, 0],
    [[0, 0.03, 0.242], 0.071, 0.066, wing, 0],
  ]);
  tube(
    [
      [[0, 0.046, 0.148], 0.077, 0.079, ruff, 0],
      [[0, 0.075, 0.245], 0.065, 0.068, crimson, [0, 1, 0.69]],
      [[0, 0.089, 0.293], 0.052, 0.055, red, 1],
      [[0, 0.1, 0.369], 0.051, 0.056, crimson, [1, 2, 0.45]],
      [[0, 0.12, 0.422], 0.068, 0.069, red, 2],
      [[0, 0.102, 0.486], 0.057, 0.046, red, 2],
      [[0, 0.09, 0.512], 0.042, 0.035, crimson, 2],
    ],
    n,
  );
  // The upper beak turns over a short, separate lower bill.
  tube(
    [
      [[0, 0.09, 0.482], 0.041, 0.031, crimson, 2],
      [[0, 0.087, 0.523], 0.037, 0.035, ivory, 2],
      [[0, 0.076, 0.561], 0.026, 0.028, ivory, 2],
      [[0, 0.054, 0.583], 0.014, 0.015, 0xc19769, 2],
      [[0, 0.022, 0.58], 0.001, 0.002, dark, 2],
    ],
    k,
  );
  if (!far)
    tube(
      [
        [[0, 0.066, 0.451], 0.041, 0.011, crimson, 3],
        [[0, 0.055, 0.508], 0.032, 0.014, 0xaf7756, 3],
        [[0, 0.052, 0.565], 0.004, 0.005, ivory, 3],
      ],
      k,
    );
  for (let j = 0; j < (near ? 19 : far ? 7 : 12); j++) {
    const a = (tau * j) / (near ? 19 : far ? 7 : 12);
    const r = (angle: number, v: number, z: number): Point => [Math.sin(angle) * v, 0.04 + Math.cos(angle) * v, z];
    point(
      m,
      r(a - 0.48, 0.08, 0.243),
      r(a, 0.1, 0.226),
      r(a + 0.48, 0.085, 0.247),
      r(a, 0.147 + 0.028 * (j % 2) + (picker ? 0.046 : 0), 0.131 - 0.016 * (j % 3)),
      j % 2 ? ruff : 0xd7b996,
      [0, 1, 0.28],
    );
  }
  // The camera sees both faces of the vanes. A ridge down each shaft
  // catches light and separates layers without an extra material.
  function vane(a: Point, z: Point, w: number, arc: number, col: Col, b: Skin, round = false) {
    const dx = z[0] - a[0],
      dz = z[2] - a[2],
      len = Math.hypot(dx, dz),
      rows = [];
    const cuts = near ? [0, 0.21, 0.51, 0.77, 0.92, 1] : far ? [0, 0.5, 1] : [0, 0.41, 0.82, 1];
    for (const u of cuts) {
      const bow = Math.sin(u * Math.PI),
        wide = w * (round ? 0.23 + 0.77 * Math.sin(u * 2.6) : 0.19 * (1 - u) + 0.89 * bow) * (u === 1 ? 0.075 : 1);
      const stripe = [];
      for (const t of far ? [-1, 1] : [-1, 0, 1]) {
        stripe.push({
          p: [
            a[0] + dx * u + (dz / len) * wide * t,
            lerp(a[1], z[1], u) + arc * bow + 0.009 * bow * (1 - Math.abs(t)),
            a[2] + dz * u - (dx / len) * wide * t,
          ] as Point,
          col: shade(col, (t === 0 ? 1.16 : t > 0 ? 0.91 : 0.72) * (0.64 + 0.45 * u)),
          skin: b,
          gloss: 0.067,
        });
      }
      rows.push(stripe);
    }
    m.grid(rows, false, false);
  }
  for (let i = -3; i <= 3; i++)
    vane(
      [i * 0.014, 0.009, -0.175],
      [i * 0.078, 0.004 + 0.005 * Math.abs(i), -0.564 + 0.029 * Math.abs(i)],
      0.064,
      0.024,
      i % 2 ? wing : dark,
      4,
      true,
    );
  for (let j = 0; j < 2; j++) {
    const d = sides[j],
      b = flank + span * j;
    const p = (v: Point) => hand(d, v);
    if (!far) {
      m.blob(d * 0.052, 0.131, 0.457, 0.016, 0.018, 0.021, k, 3, dark, 0.18, 2);
      m.blob(d * 0.062, 0.132, 0.46, 0.016, 0.013, 0.015, k, 2, picker ? [3.5, 0.056, 0.026] : 0xe8ab53, 0.26, 2);
      point(m, p([0.019, 0.144, 0.493]), p([0.061, 0.152, 0.463]), p([0.048, 0.163, 0.421]), p([0.076, 0.153, 0.401]), red, 2);
      for (let i = 0; i < 3; i++)
        point(
          m,
          p([0.028, 0.115, 0.302 + i * 0.032]),
          p([0.064, 0.094, 0.298 + i * 0.032]),
          p([0.054, 0.068, 0.359 + i * 0.032]),
          p([0.057, 0.031, 0.32 + i * 0.032]),
          i % 2 ? crimson : red,
          1,
        );
      if (near) m.blob(d * 0.037, 0.097, 0.528, 0.004, 0.006, 0.011, 6, 3, crimson, 0, 2);
    }
    // The shoulder, forearm and hand share a continuous cambered leading edge.
    const bars: [number, number, number, number, Skin][] = [
      [0.055, 0.044, 0.132, -0.14, 0],
      [0.18, 0.066, 0.156, -0.188, b],
      [0.321, 0.063, 0.146, -0.159, [b, b + 1, 0.46]],
      [0.492, 0.081, 0.183, -0.116, b + 1],
      [0.604, 0.088, 0.181, -0.112, b + 2],
      [0.776, 0.092, 0.139, -0.147, [b + 2, b + 3, 0.63]],
      [0.882, 0.097, 0.092, -0.122, b + 3],
    ];
    const cover = bars.map(([x, y, z, end, bone]) =>
      (far ? [0, 0.5, 1] : [0, 0.12, 0.46, 0.85, 1]).map((u) => ({
        p: p([x, y + 0.035 * Math.sin(Math.PI * u) - 0.039 * u, lerp(z, end, u)]),
        skin: bone,
        col: mixCol(down, wing, u),
        gloss: 0.11,
      })),
    );
    m.grid(cover, false, false);
    for (let i = 0; i < quills; i++) {
      const u = i / (quills - 1),
        x = 1.205 + 0.116 * Math.sin(Math.PI * u) - 0.275 * u;
      vane(
        p(base(i)),
        p([x, 0.124 + 0.076 * (1 - u) ** 2 - (picker ? 0.036 : 0), 0.285 - 0.735 * u]),
        0.049,
        0.011 - 0.045 * (1 - u),
        i % 2 ? dark : shade(dark, 1.42),
        b + 4 + i,
      );
    }
    for (let i = 0; i < (far ? 6 : 12); i++) {
      const u = i / (far ? 5 : 11),
        x = 0.101 + u * 0.687;
      const skin: Skin = u < 0.35 ? [b, b + 1, u / 0.35] : u < 0.7 ? [b + 1, b + 2, (u - 0.35) / 0.35] : [b + 2, b + 3, (u - 0.7) / 0.3];
      vane(
        p([x, 0.063, 0.061]),
        p([x + 0.143 * u, 0.01 + 0.033 * u, -0.38 + 0.047 * Math.cos(u * 4)]),
        far ? 0.097 : 0.062,
        0.014,
        mixCol(dark, picker ? 0x87715d : 0xaf8260, 0.35 + 0.28 * u),
        skin,
        true,
      );
      if (!far)
        for (const top of [1, -1])
          vane(
            p([x, 0.064 + top * 0.022, 0.128]),
            p([x + 0.073, 0.034 + top * 0.043, -0.225 + 0.019 * Math.sin(i)]),
            0.065,
            0.025 * top,
            i % 2 ? down : wing,
            skin,
            true,
          );
    }
    if (!far)
      for (let i = 0; i < 5; i++)
        point(
          m,
          p([0.069, 0.089, 0.129 - i * 0.053]),
          p([0.14, 0.028, 0.081 - i * 0.053]),
          p([0.107, -0.039, 0.151 - i * 0.053]),
          p([0.139, -0.064, -0.038 - i * 0.056]),
          i % 2 ? wing : down,
          0,
        );
    if (picker)
      for (let i = 0; i < (near ? 6 : 3); i++)
        point(
          m,
          p([0.033, 0.054, 0.172]),
          p([0.087, 0.018, 0.119 - i * 0.018]),
          p([0.098, -0.04, 0.143]),
          p([0.115 + 0.01 * i, -0.162 + 0.016 * i, 0.076 - 0.035 * i]),
          i % 2 ? ruff : down,
          0,
        );
    const leg = b + 10;
    tube(
      [
        [p([0.061, -0.053, -0.066]), 0.043, 0.049, wing, leg],
        [p([0.071, -0.141, -0.052]), 0.034, 0.037, dark, leg],
        [p([0.062, -0.191, -0.058]), 0.017, 0.018, 0x97694a, leg],
        [p([0.062, -0.241, -0.059]), 0.012, 0.013, 0xb78658, leg],
      ],
      k,
    );
    if (!far)
      for (let i = -1; i <= 1; i++) {
        const x = 0.064 + i * 0.036;
        tube(
          [
            [p([0.062, -0.23, -0.062]), 0.012, 0.012, 0x956144, leg + 1],
            [p([x, -0.263, 0.006 - 0.016 * Math.abs(i)]), 0.01, 0.011, 0xb78658, leg + 1],
            [p([x, -0.299, 0.012 - 0.016 * Math.abs(i)]), 0.003, 0.002, dark, leg + 1],
          ],
          near ? 5 : 3,
        );
      }
  }
  return m;
}
export class Vulture extends Base {
  // Kept separate from speed: the brain can hold the root stationary in
  // midair during the warning. Only an actual perch folds both wings.
  perched = false;
  private perch = 0;
  constructor(picker: boolean, seed: number) {
    super();
    this.seed = seed;
    this.phase = seed * 1.7;
    this.finish(feathers(picker, 0), bones(), 0.74);
    distances(this, (l) => feathers(picker, l), 1.25);
    this.height = 0.7;
    this.radius = 0.6;
    this.headBone = 2;
    this.headOff.set(0, -0.036, 0.218);
  }
  update(dt: number) {
    this.common(dt);
    const r = this.rig,
      R = r.rot,
      O = r.off;
    r.clear();
    const c = this.curve(dt),
      t = this.t + this.seed * 2.57,
      hit = this.flinchX;
    this.phase += dt * tau * (2.38 + 0.09 * Math.sin(t * 1.54));
    const p = this.phase;
    this.perch = T.MathUtils.clamp(this.perch + dt * (this.perched && !this.dead ? 1.58 : -2.44), 0, 1);
    const land = smooth(0.03, 0.7, this.perch),
      fold = smooth(0.38, 1, this.perch);
    const drop = this.dead ? smooth(0, 0.43, this.deadT) : 0,
      still = this.dead ? smooth(0.32, 0.79, this.deadT) : 0;
    const fall = drop - still;
    const fly = 1 - drop;
    const v = c.name && c.u >= 0.5 ? (c.u - 0.5) * 2 : 0;
    const fan = smooth(0.17, 0.43, v);
    const hold = c.a + (v > 0 ? 1 - fan : 0);
    const hitAir = fan * (1 - smooth(0.63, 0.94, v));
    const thrust = hitAir + land - fold;
    // Thermalling with pairs of heavy downstrokes, then a long glide.
    const time = ((t % 4.6) + 4.6) % 4.6;
    const row = 1 - smooth(0.72, 1.11, time) + smooth(4.39, 4.6, time);
    const bank = T.MathUtils.clamp(-this.turn * 0.29, -0.64, 0.64);
    const free = Math.max(0, 1 - hold - hitAir) * (1 - land) * fly;
    const beat = free * (row + (1 - row) * (1 - smooth(1.1, 4.2, this.speed)));
    O[1] = 0.3213 * land - 0.033 * Math.sin(p - 0.52) * beat + 0.156 * still;
    R[0] =
      -0.974 * land + 0.07 * free + 0.069 * beat * Math.sin(p - 0.44) + 0.68 * hold - 0.48 * thrust + 0.67 * hit + 0.84 * fall + 0.1 * still;
    R[2] = (bank + 0.036 * Math.sin(t * 1.44)) * free + 0.84 * hit + 1.87 * fall - 0.105 * still;
    R[3] = 0.15 + 0.37 * free + 0.56 * land - 0.16 * hold - 0.24 * thrust + 0.59 * still;
    R[4] = 0.19 * Math.sin(t * 1.41) * (free + land) - 0.42 * still;
    R[6] = 0.31 * free + 0.32 * land + 0.27 * hold + 0.41 * thrust - 0.5 * R[0] - 0.9 * R[3];
    R[7] = 0.18 * Math.sin(t * 0.85) * (free + land);
    R[8] = -0.7 * R[2];
    R[9] = 0.034 + 0.22 * hold + 0.5 * thrust + 0.16 * hit;
    R[12] = -0.1 * beat * Math.cos(p) - 0.3 * thrust + 0.091 * hold + 0.63 * land + 0.13 * still;
    R[13] = -0.24 * bank * free;
    for (let j = 0; j < 2; j++) {
      const d = sides[j],
        b = (flank + j * span) * 3;
      const wind = d * bank * 0.08 * free;
      R[b] = 0.18 * fold;
      R[b + 2] =
        d *
        (0.225 * free +
          0.62 * beat * Math.sin(p) +
          wind +
          1.02 * hold +
          0.103 * thrust +
          0.24 * fold +
          (j ? 1.05 : -0.47) * fall +
          -0.025 * still);
      R[b + 1] = d * (0.042 * free + 0.17 * beat * Math.cos(p) + 0.36 * hold - 0.14 * thrust + 1.22 * fold + 0.93 * drop);
      R[b + 5] = d * (0.22 * beat * Math.sin(p - 0.77) - 0.25 * hold - 0.16 * thrust - 0.17 * fold + (j ? -0.44 : 0.7) * fall);
      R[b + 4] = d * (0.19 * beat * Math.max(0, Math.cos(p)) - 0.49 * hold - 0.13 * thrust - 1.86 * fold - 0.15 * drop);
      R[b + 8] = d * (0.33 * beat * Math.sin(p - 1.29) - 1.33 * hold + 0.25 * thrust - 0.32 * fold - 0.39 * fall - 0.096 * still);
      R[b + 7] = d * (0.114 * free + 0.17 * beat * Math.cos(p - 0.5) + 0.24 * hold - 0.009 * thrust + 1.96 * fold + 0.45 * drop);
      R[b + 11] = d * (0.05 * free + 0.18 * beat * Math.sin(p - 1.93) - 0.91 * hold + 0.2 * thrust + 0.26 * fold + 0.13 * still);
      for (let i = 0; i < quills; i++) {
        const h = b + 12 + 3 * i;
        const rank = (i - 2.5) / 2.5;
        R[h + 1] = d * rank * (0.15 * free + 0.151 * thrust - 0.22 * hold - 0.32 * fold - 0.17 * drop);
        R[h + 2] =
          d * (0.047 * Math.sin(p - 1.86 - i * 0.2) * beat + 0.017 * Math.sin(t * 3.6 - i * 0.54) * free + 0.055 * thrust - 0.018 * i * fold);
      }
      R[b + 30] = 1.19 * free - 0.94 * hold - 0.92 * thrust + 0.81 * land + 1.78 * drop;
      R[b + 32] = d * (0.41 * hold + 0.31 * thrust + 0.16 * drop);
      R[b + 33] = -0.58 * free + 0.21 * hold + 0.08 * thrust + 0.17 * land + 0.4 * drop;
    }
    r.apply();
  }
}
