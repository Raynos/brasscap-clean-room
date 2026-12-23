import * as T from 'three';
import { MeshBuilder, type Col } from './build';
import { Base, lerp, smooth } from './creature';
import { solveLimb, type BoneDef } from './rig';
import { distances, sections, point, tau, sides, type Level, type Slice } from './creaturesLod';

const H = 0.268,
  tail = 25,
  link = 0.25,
  arm = 31;
const hipZ = (i: number) => 0.263 - 0.174 * (i >> 1);
const hipX = (i: number) => sides[i % 2] * 0.214;
function skeleton() {
  const bones: BoneDef[] = [{ name: 'shield', parent: -1, pos: [0, H, 0] }];
  for (let i = 0; i < 8; i++) {
    const b = bones.length;
    bones.push(
      { name: 'hip' + i, parent: 0, pos: [hipX(i), -0.034, hipZ(i)] },
      { name: 'knee' + i, parent: b, pos: [0, -0.318, 0] },
      { name: 'toe' + i, parent: b + 1, pos: [0, -0.42, 0] },
    );
  }
  for (let i = 0; i <= 5; i++)
    bones.push({ name: i < 5 ? 'link' + i : 'sting', parent: i ? tail + i - 1 : 0, pos: i ? [0, link, 0] : [0, 0.01, -0.412] });
  for (const d of sides) {
    const b = bones.length;
    bones.push(
      { name: 'arm' + d, parent: 0, pos: [d * 0.195, -0.015, 0.309] },
      { name: 'palm' + d, parent: b, pos: [d * 0.333, 0.051, 0.324] },
      { name: 'finger' + d, parent: b + 1, pos: [d * 0.059, -0.031, 0.161] },
    );
  }
  return bones;
}
function armour(queen: boolean, l: Level, desert: boolean) {
  const near = l === 0,
    far = l === 2,
    m = new MeshBuilder(),
    k = [9, 5, 3][l],
    n = [12, 7, 4][l];
  const coal = desert ? 0x351d16 : 0x1c1524,
    indigo = desert ? (queen ? 0x593328 : 0xa35921) : 0x37324f,
    slate = desert ? (queen ? 0x955437 : 0xe39332) : 0x5b5279,
    steel = desert ? (queen ? 0x743d24 : 0xce7823) : queen ? 0xb8b2ce : 0x555078;
  const light: Col = desert ? [2.84, 1.21, 0.14] : queen ? [1.43, 1.34, 2.45] : [0.23, 1.65, 3.01];
  const ivory = 0xffdd9b,
    amber = 0xf3a21d;

  const small = (rows: Slice[], num = k) => sections(m, rows, num, 0.36);
  const body: Slice[] = [];
  for (const [z, w, h] of [
    [-0.49, 0.099, 0.074],
    [-0.305, 0.274, 0.152],
    [0, 0.305, 0.159],
    [0.263, 0.262, 0.132],
    [0.438, 0.182, 0.103],
    [0.509, 0.091, 0.043],
  ])
    body.push([[0, H, z], w, h, z < 0.2 ? indigo : coal, 0]);
  small(body, n);
  if (!far)
    for (let j = 0; j < 4; j++) {
      const z = -0.356 + 0.177 * j,
        w = 0.257 + 0.052 * Math.sin(j * 0.94);
      small(
        [
          [[0, H + 0.026, z - 0.115], w * 0.69, 0.124, coal, 0],
          [[0, H + 0.021, z - 0.085], w, 0.164, j % 2 ? indigo : slate, 0],
          [[0, H + 0.021, z + 0.015], w * 1.04, 0.178, desert ? (queen ? 0xba7545 : 0xf1b65a) : slate, 0],
          [[0, H + 0.022, z + 0.125], w * 0.94, 0.136, indigo, 0],
        ],
        n,
      );
      for (const d of sides)
        point(
          m,
          [d * w * 0.16, H + 0.188, z - 0.078],
          [d * w * 0.76, H + 0.152, z - 0.045],
          [d * w * 0.86, H + 0.12, z + 0.058],
          [d * w * 1.058, H + 0.023, z - 0.126],
          indigo,
          0,
          0.42,
        );
    }
  // Brow, paired luminous eyes and the hooks below the mouth.
  if (!far)
    small(
      [
        [[0, 0.307, 0.204], 0.236, 0.079, coal, 0],
        [[0, 0.341, 0.296], 0.25, 0.11, slate, 0],
        [[0, 0.34, 0.443], 0.166, 0.083, indigo, 0],
        [[0, 0.301, 0.526], 0.042, 0.037, slate, 0],
      ],
      n,
    );
  for (const d of sides) {
    point(m, [d * 0.029, 0.31, 0.516], [d * 0.155, 0.343, 0.47], [d * 0.07, 0.353, 0.489], [d * 0.086, 0.272, 0.526], light, 0);
    if (!far) {
      point(m, [d * 0.018, 0.331, 0.532], [d * 0.206, 0.409, 0.389], [d * 0.248, 0.325, 0.345], [d * 0.161, 0.345, 0.502], slate, 0, 0.44);
      small(
        [
          [[d * 0.128, 0.251, 0.418], 0.061, 0.061, indigo, 0],
          [[d * 0.094, 0.218, 0.507], 0.044, 0.057, slate, 0],
          [[d * 0.058, 0.148, 0.545], 0.004, 0.003, coal, 0],
        ],
        k,
      );
    }
  }
  // A split fan leaves a lane for the barb, right through the strike.
  if (!desert)
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      const j = Math.abs(i) - 1,
        z = (queen ? 0.142 : -0.115) - 0.078 * j,
        x = Math.sign(i) * (0.104 + 0.049 * j),
        dx = Math.sign(i) * (0.138 + j * (queen ? 0.119 : 0.051)),
        h = queen ? 0.91 - j * 0.089 : 0.601 - 0.042 * j;
      if (far) {
        if (j < 2) point(m, [x - 0.061, 0.39, z], [x, 0.42, z - 0.061], [x + 0.061, 0.39, z], [dx, h, z - 0.034], light, 0);
        continue;
      }
      small(
        [
          [[x, 0.39, z], 0.044, 0.051, indigo, 0],
          [[dx * 0.84, h - 0.077, z - 0.016], queen ? 0.054 : 0.039, 0.047, light, 0],
          [[dx, h, z - 0.049], 0.002, 0.002, 0xfffafd, 0],
        ],
        near ? 6 : 4,
      );
    }
  // Eight walking limbs rest along -y. The solver lifts their knees.
  for (let i = 0; i < 8; i++) {
    const b = 1 + i * 3,
      x = hipX(i),
      z = hipZ(i),
      y = H - 0.034;
    for (const j of [0, 1]) {
      const a = y - j * 0.318,
        end = a - (j ? 0.42 : 0.318);
      if (far) {
        point(m, [x - 0.06, a, z], [x + 0.06, a, z - 0.039], [x, a, z + 0.068], [x, end - 0.007, z], slate, b + j);
        continue;
      }
      const path: Slice[] = [
        [[x, a + 0.016, z], 0.039, 0.045, coal, b + j],
        [[x, a - 0.062, z], 0.064, 0.056, slate, b + j],
        [[x, a - (j ? 0.21 : 0.243), z], 0.042, 0.047, indigo, b + j],
        [[x, end, z], j ? 0.004 : 0.041, j ? 0.003 : 0.032, coal, b + j],
      ];
      if (near) path.splice(2, 0, [[x, a - 0.107, z], 0.061, 0.054, indigo, b + j]);
      small(path, near ? 7 : 4);
    }
    if (near) m.blob(x, y - 0.318, z, 0.049, 0.051, 0.05, 6, 3, coal, 0.28, b + 1);
  }
  // Each link has a dark socket and a lighter bevel on the outer curve.
  for (let i = 0; i < 5; i++) {
    const y = H + 0.01 + i * link,
      w = desert ? 0.109 + 0.011 * i : 0.121 - 0.009 * i,
      b = tail + i;
    const rows: Slice[] = [
      [[0, y - 0.026, -0.412], w * 0.65, w * 0.7, coal, b],
      [[0, y + 0.096, -0.417], w, w * 1.05, desert ? amber : i % 2 ? indigo : slate, b],
      [[0, y + 0.25, -0.412], w * 0.66, w * 0.68, coal, b],
    ];
    if (!far) rows.splice(2, 0, [[0, y + 0.19, -0.419], w * 0.99, w, desert ? 0xffc24e : indigo, b]);
    if (near) rows.splice(1, 0, [[0, y + 0.029, -0.412], w * 0.94, w * 0.93, indigo, b]);
    small(rows, far ? 3 : n);
  }
  const y = H + 0.01 + link * 5,
    b = tail + 5;
  small([
    [[0, y, -0.412], 0.057, 0.067, coal, b],
    [[0, y + 0.094, -0.397], 0.083, 0.083, desert ? coal : steel, b],
    [[0, y + 0.18, -0.345], 0.057, 0.064, desert ? 0x693b22 : steel, b],
    [[0, y + 0.235, -0.272], 0.032, 0.036, desert ? coal : indigo, b],
    [[0, y + 0.251, -0.171], 0.002, 0.002, coal, b],
  ]);
  // Pincers split vertically. The outer shell overhangs the toothed thumb.
  for (let j = 0; j < 2; j++) {
    const d = sides[j],
      b = arm + j * 3,
      w = desert ? (queen ? 1.82 : 1.17) : queen ? 1.92 : 1;
    const path: Slice[] = [
      [[d * 0.172, 0.251, 0.268], 0.058, 0.075, coal, b],
      [[d * 0.413, 0.342, 0.42], 0.066, 0.072, indigo, b],
      [[d * 0.529, 0.306, 0.642], 0.059, 0.062, coal, b],
    ];
    if (near) path.splice(2, 0, [[d * 0.457, 0.367, 0.479], 0.073, 0.076, slate, b]);
    small(path);
    if (desert) {
      // Hook the smooth outer finger over a narrower movable thumb.
      // Pale serrations belong to the inside edge of each finger.
      const tip = queen ? ivory : 0xf4bd68;
      const darkEdge = queen ? 0x412020 : 0x73391c;
      const x = d * 0.593;
      const blade: Slice[] = [
        [[d * 0.496, 0.307, 0.563], 0.064, 0.083, coal, b + 1],
        [[d * 0.534, 0.326, 0.668], 0.094 * w, 0.093 * w, indigo, b + 1],
        [[d * 0.576, 0.364, 0.762], 0.117 * w, 0.115 * w, steel, b + 1],
        [[x, 0.415, 0.872], 0.091 * w, 0.081 * w, slate, b + 1],
        [[x, 0.448, 0.982], 0.061 * w, 0.059 * w, queen ? ivory : steel, b + 1],
        [[x, 0.442, 1.086], 0.042 * w, 0.046, tip, b + 1],
        [[x, 0.392, 1.185], 0.027, 0.026, tip, b + 1],
        [[x, 0.314, 1.251], 0.002, 0.002, queen ? ivory : coal, b + 1],
      ];
      small(far ? blade.filter((_, j) => j % 2 === 0 || j === 7) : blade, n);
      const thumb: Slice[] = [
        [[x, 0.274, 0.738], 0.068, 0.071, coal, b + 2],
        [[x, 0.212, 0.869], 0.067 * w, 0.054 * w, steel, b + 2],
        [[x, 0.173, 0.967], 0.051 * w, 0.047, queen ? ivory : slate, b + 2],
        [[x, 0.167, 1.071], 0.041, 0.037, tip, b + 2],
        [[x, 0.207, 1.167], 0.029, 0.026, tip, b + 2],
        [[x, 0.277, 1.215], 0.002, 0.002, queen ? ivory : coal, b + 2],
      ];
      small(far ? thumb.filter((_, j) => j % 2 === 0 || j === 5) : thumb, k);
      if (!far) {
        point(
          m,
          [x - d * 0.115, 0.423, 0.704],
          [x + d * 0.063, 0.386 + 0.1 * w, 0.752],
          [x + d * 0.127, 0.384, 0.674],
          [x + d * 0.062, 0.473, 0.941],
          queen ? 0xb27546 : 0xf9b547,
          b + 1,
          0.46,
        );
        const count = near ? 6 : 3;
        for (const lower of [false, true])
          for (let i = 0; i < count; i++) {
            const u = i / (count - 1),
              z = 0.907 + u * 0.245,
              dir = lower ? 1 : -1;
            const y = lower ? 0.221 + 0.016 * Math.cos(tau * u) : 0.33 + 0.051 * Math.sin(u * 2.51);
            point(
              m,
              [x - 0.026, y - 0.012 * dir, z - 0.019],
              [x + 0.025, y - 0.011 * dir, z - 0.015],
              [x, y - 0.018 * dir, z + 0.024],
              [x, y + dir * (0.043 - 0.013 * u), z + 0.006],
              i % 3 === 2 ? darkEdge : ivory,
              b + (lower ? 2 : 1),
            );
          }
      }
      continue;
    }
    const blade: Slice[] = [
      [[d * 0.493, 0.315, 0.584], 0.066, 0.079, coal, b + 1],
      [[d * 0.593, 0.331, 0.765], 0.136 * w, 0.129 * w, steel, b + 1],
      [[d * 0.643, 0.371, 0.903], 0.114 * w, 0.094 * w, steel, b + 1],
      [[d * 0.646, 0.328, 1.07], 0.065, 0.062, steel, b + 1],
      [[d * 0.573, 0.218, 1.233], 0.002, 0.002, indigo, b + 1],
    ];
    if (!far) blade.splice(1, 0, [[d * 0.532, 0.362, 0.667], 0.103 * w, 0.105 * w, steel, b + 1]);
    small(blade, n);
    small(
      [
        [[d * 0.581, 0.284, 0.764], 0.074, 0.072, coal, b + 2],
        [[d * 0.579, 0.222, 0.892], 0.084, 0.069, indigo, b + 2],
        [[d * 0.571, 0.194, 1.047], 0.051, 0.038, slate, b + 2],
        [[d * 0.56, 0.196, 1.155], 0.003, 0.002, coal, b + 2],
      ],
      k,
    );
    if (!far) {
      point(
        m,
        [d * 0.486, 0.371, 0.68],
        [d * 0.58, 0.332 + 0.138 * w, 0.787],
        [d * 0.58, 0.407, 0.975],
        [d * 0.716, 0.338, 1.038],
        queen ? 0xe8dcec : 0x635783,
        b + 1,
        0.42,
      );
      point(m, [d * 0.606, 0.371, 0.928], [d * 0.668, 0.381, 0.97], [d * 0.689, 0.335, 1.06], [d * 0.573, 0.218, 1.233], steel, b + 1, 0.5);
    }
    if (queen)
      point(m, [d * 0.459, 0.322, 0.779], [d * 0.64, 0.495, 0.81], [d * 0.724, 0.359, 0.88], [d * 0.647, 0.668, 0.551], 0xdedbe6, b + 1, 0.52);
    if (!far)
      for (let i = 0; i < (near ? 5 : 3); i++) {
        const z = 0.886 + 0.053 * i;
        point(
          m,
          [d * 0.619, 0.307, z],
          [d * 0.661, 0.307, z + 0.032],
          [d * 0.601, 0.309, z + 0.054],
          [d * 0.619, 0.232, z + 0.024],
          indigo,
          b + 1,
        );
      }
  }
  if (desert && queen) {
    // Wide, scalloped shields on the last three tergites.
    for (const d of sides)
      for (let j = 0; j < 3; j++) {
        const z = 0.14 - 0.18 * j;
        point(
          m,
          [d * 0.09, 0.449, z],
          [d * 0.24, 0.426, z + 0.086],
          [d * 0.284, 0.327, z - 0.065],
          [d * 0.355, 0.386, z - 0.147],
          0xbe783c,
          0,
          0.47,
        );
      }
  }
  return m;
}

const foot = new T.Vector3(),
  pole = new T.Vector3(),
  direction = new T.Vector3();
const carry = [-0.86, 0.74, 0.72, 0.67, 0.55, 0.41],
  draw = [-1.11, 0.37, 0.64, 0.81, 0.71, 0.51],
  raised = [-0.53, 0.14, 0.33, 0.55, 0.69, 0.84],
  drive = [0.48, 0.48, 0.26, 0.33, 0.39, 0.01];
export class DeepCrawler extends Base {
  contacts = 0;
  private last = new T.Vector3();
  private land = Array.from({ length: 8 }, () => new T.Vector3());
  private readonly size: number;
  constructor(queen: boolean, seed: number, desert = false) {
    super();
    this.seed = seed;
    this.phase = seed * 0.33;
    const length = desert ? 0.9 : 1.05;
    this.size = length / 1.05;
    this.finish(armour(queen, 0, desert), skeleton(), 0.76);
    this.rig.root.scale.setScalar(this.size);
    distances(this, (l) => armour(queen, l, desert), 1.2);
    this.height = length * 0.75;
    this.radius = length * 0.55;
    this.headOff.set(0, 0, 0.54);
  }
  update(dt: number) {
    this.common(dt);
    const r = this.rig,
      R = r.rot,
      O = r.off;
    r.clear();
    const t = this.t + this.seed;
    const c = this.curve(dt),
      a = c.a + (c.name && c.u >= 0.5 && c.u < 0.6 ? 1 - c.s : 0);
    const desert = this.size < 1;
    const sting = c.name === 'sting',
      leap = c.name === 'leap',
      lunge = c.s;
    const spread = sting || leap ? 0 : a,
      pinch = sting || leap ? 0 : lunge;
    const flatten = leap ? a : 0;
    const dead = this.dead ? smooth(0, 0.6, this.deadT) : 0,
      life = 1 - dead;
    const move = smooth(0.02, 0.9, this.speed) * life * (1 - a);
    const hz = 2.28 + this.speed * 1.44;
    this.phase += dt * hz * move;
    const pulse = Math.sin(this.phase * tau);
    O[1] = (0.009 * Math.sin(t * 2.94) + 0.017 * move * pulse - 0.118 * flatten + 0.041 * spread + 0.036 * lunge) * life - 0.094 * dead;
    O[2] = 0.105 * lunge - 0.058 * a;
    R[0] = (-0.066 * a + 0.09 * lunge - 0.31 * this.flinchX) * life;
    R[1] = T.MathUtils.clamp(this.turn * 0.038, -0.16, 0.16) * life;
    R[2] = (0.044 * move * pulse + 0.21 * this.flinchX) * life + 0.15 * dead;
    for (let i = 0; i < 6; i++) {
      const h = (tail + i) * 3;
      let pitch = carry[i] + 0.024 * Math.sin(t * 2.6 - i * 0.55);
      if (sting) pitch += ((desert ? raised : draw)[i] - carry[i]) * a + (drive[i] - carry[i]) * lunge;
      R[h] = lerp(pitch, i === 0 ? -1.25 : i === 1 ? -0.2 : 0.05, dead);
      R[h + 2] = (0.009 * Math.cos(t * 1.82 - i * 0.32) - 0.002 * T.MathUtils.clamp(this.turn, -2, 2)) * life + 0.076 * dead;
    }
    for (let j = 0; j < 2; j++) {
      const d = sides[j],
        h = (arm + 3 * j) * 3;
      R[h] =
        -0.68 * spread + 0.044 * pinch + 0.011 * flatten + 0.035 * Math.sin(t * 3 + j) * life - (desert ? (j ? -0.252 : 0.349) : 0.13) * dead;
      R[h + 1] = d * (0.26 + 0.44 * spread - 0.62 * pinch + 0.14 * flatten + 0.35 * dead);
      R[h + 3] = (desert ? -0.185 * life : 0) - 0.15 * spread - 0.06 * pinch - 0.09 * dead;
      // Turn the palms in so the spread shows between the blades head-on.
      R[h + 5] = -d * ((desert ? 0.61 : 0.57) + 0.58 * spread - 0.55 * pinch - 0.34 * dead);
      R[h + 4] = d * ((desert ? -0.74 * life + 0.54 * pinch : 0) - 0.28 * spread - 0.32 * pinch + 0.05 * Math.cos(t * 1.4) * life - 0.22 * dead);
      R[h + 6] =
        (desert ? 0.37 : 0.203) +
        (desert ? 0.52 : 0.77) * spread -
        (desert ? 0.49 : 0.31) * pinch +
        0.062 * Math.cos(t * 3 + j) * life +
        (desert ? -0.08 : 0.29) * dead;
    }
    r.apply();
    r.root.position.multiplyScalar(this.size);
    this.root.updateWorldMatrix(true, true);
    // A crawler frequently sidesteps while facing its prey. Read the actual
    // travel direction between updates to lead the free feet in that direction.
    this.root.worldToLocal(direction.copy(this.last)).negate();
    direction.y = 0;
    if (direction.lengthSq() < 1e-8 || direction.lengthSq() > 1) direction.set(0, 0, 1);
    else direction.normalize();
    this.last.setFromMatrixPosition(this.root.matrixWorld);
    const duty = 0.49,
      span = Math.min(0.15, (this.speed / hz) * duty * 0.5) * move;
    let next = 0;
    for (let i = 0; i < 8; i++) {
      const d = sides[i % 2],
        j = i >> 1,
        b = 1 + i * 3;
      const phase = (this.phase + ((i + j) % 2) * 0.5 + j * 0.035) % 1;
      const swing = Math.max(0, (phase - duty) / (1 - duty));
      const stride = span * (swing ? -Math.cos(swing * Math.PI) : 1 - (2 * phase) / duty);
      const z = (1.5 - j) * 0.371,
        x = d * (0.795 - 0.086 * Math.abs(j - 1.5));
      foot
        .set(x, 0.003 + 0.117 * move * Math.sin(Math.PI * swing) + Number(this.airborne) * 0.16, z)
        .multiplyScalar(this.size)
        .addScaledVector(direction, stride);
      if (!swing && !this.dead && !this.airborne && this.speed > 0.05 && !c.name) {
        next |= 1 << i;
        if (this.contacts & (1 << i)) this.root.worldToLocal(foot.copy(this.land[i]));
        else this.root.localToWorld(this.land[i].copy(foot));
      }
      if (dead)
        foot.lerp(pole.set(d * 0.312, 0.264 + 0.046 * Math.sin(i) + 0.16 * Math.sin(dead * Math.PI), z * 0.62).multiplyScalar(this.size), dead);
      foot.applyMatrix4(this.root.matrixWorld);
      pole.set(d * 0.25, 1, (1.5 - j) * 0.046);
      solveLimb(r.root, r.bones[b], r.bones[b + 1], r.bones[b + 2], foot, pole, null, 1);
    }
    this.contacts = next;
  }
}
