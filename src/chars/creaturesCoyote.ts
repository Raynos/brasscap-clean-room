import * as T from 'three';
import { Base, hide, smooth } from './creature';
import { MeshBuilder, mixCol, shade, type Col, type Skin } from './build';
import { solveLimb, type BoneDef } from './rig';
import { distances, point, sections, sides, tau, type Point, type Level, type Slice } from './creaturesLod';

const X = 0.084,
  H = 0.48,
  Z = 0.244;
const footBase = 8;
function skeleton() {
  const bones: BoneDef[] = [];
  function joint(name: string, parent: number, ...pos: Point) {
    bones.push({ name, parent, pos });
  }
  joint('loin', -1, 0, H, -0.2);
  joint('breast', 0, 0, 0.004, 0.39);
  joint('poll', 1, 0, 0.102, 0.255);
  joint('jaw', 2, 0, -0.035, 0.051);
  for (const side of sides) joint('ear' + side, 2, 0.048 * side, 0.061, 0.008);
  joint('brush', 0, 0, 0.04, -0.121);
  joint('tip', 6, 0, -0.144, -0.228);
  for (let i = 0; i < 4; i++) {
    const hind = i >= 2;
    joint('shoulder' + i, hind ? 0 : 1, sides[i % 2] * X, hind ? 0 : -0.004, hind ? -0.044 : 0.054);
    joint('knee' + i, footBase + 4 * i, 0, hind ? -0.22 : -0.2, 0);
    joint('hock' + i, footBase + 4 * i + 1, 0, hind ? -0.195 : -0.2, 0);
    joint('paw' + i, footBase + 4 * i + 2, 0, hind ? -0.14 : -0.083, 0);
  }
  return bones;
}

function fur(ghost: boolean, l: Level) {
  const m = new MeshBuilder(),
    near = l === 0,
    far = l === 2;
  const n = [14, 9, 5][l],
    k = [9, 6, 4][l];
  const rust = ghost ? 0xcabfb6 : 0x995b36,
    saddle = ghost ? 0xa49ea4 : 0x413e40,
    straw = ghost ? 0xfff4dd : 0xc7b496,
    flank = ghost ? 0xe1d8ca : 0x887764;
  const coal = 0x23191b,
    inner = ghost ? 0xb77b74 : 0x743e2a;
  type Band = [number, number, number, number, Skin, Col?];
  function coat(rows: Band[], count = n) {
    hide(
      m,
      rows.map(([z, y, w, h, skin, col = flank]) => ({ z, y, w, h, col, back: saddle, belly: straw, skin })),
      count,
    );
  }
  const rib: Skin = [0, 1, 0.53];
  coat([
    [-0.37, 0.462, 0.029, 0.06, 0, rust],
    [-0.302, 0.478, 0.103, 0.123, 0, rust],
    [-0.224, 0.485, 0.129, 0.141, 0, rust],
    [-0.11, 0.503, 0.102, 0.103, [0, 1, 0.2]],
    [0.015, 0.481, 0.105, 0.118, rib],
    [0.126, 0.457, 0.13, 0.16, [0, 1, 0.82]],
    [0.214, 0.463, 0.139, 0.164, 1, rust],
    [0.286, 0.485, 0.114, 0.147, 1],
    [0.367, 0.529, 0.098, 0.117, [1, 2, 0.45]],
    [0.443, 0.58, 0.081, 0.085, 2],
  ]);
  // A black saddle breaking up over the ribs and a cream bib.
  for (const d of sides) {
    if (!far) {
      for (let i = 0; i < 6; i++) {
        const z = -0.25 + i * 0.105,
          y = 0.57 + 0.027 * Math.cos(i * 1.15);
        point(
          m,
          [d * 0.031, y + 0.012, z - 0.07],
          [d * 0.082, y + 0.016, z],
          [d * 0.086, y - 0.009, z + 0.074],
          [d * (i < 2 ? 0.132 : 0.138), y - 0.065, z - 0.064],
          mixCol(saddle, rust, 0.12 + 0.09 * (i % 3)),
          i < 3 ? 0 : 1,
        );
      }
      for (let i = 0; i < 3; i++) {
        const z = 0.26 + i * 0.053,
          y = 0.368 + 0.051 * i;
        point(
          m,
          [0, y + 0.014, z - 0.04],
          [0.095 * d, y + 0.079, z],
          [0.056 * d, y + 0.031, z + 0.079],
          [0.078 * d, y - 0.053, z - 0.054],
          straw,
          1,
        );
      }
    }
  }
  // Canines have a distinct stop above a shallow wedge of muzzle.
  coat(
    [
      [0.366, 0.588, 0.065, 0.075, 2],
      [0.428, 0.6, 0.102, 0.097, 2, rust],
      [0.487, 0.599, 0.096, 0.081, 2, rust],
      [0.537, 0.586, 0.072, 0.06, 2],
      [0.565, 0.57, 0.054, 0.04, 2],
      [0.641, 0.551, 0.034, 0.026, 2, straw],
      [0.668, 0.548, 0.024, 0.017, 2, coal],
    ],
    n,
  );
  sections(
    m,
    [
      [[0, 0.54, 0.497], 0.069, 0.038, straw, 3],
      [[0, 0.522, 0.551], 0.052, 0.023, straw, 3],
      [[0, 0.518, 0.644], 0.024, 0.011, straw, 3],
    ],
    k,
  );
  m.blob(0, 0.555, 0.66, 0.031, 0.019, 0.022, k, near ? 4 : 2, coal, 0.32, 2);
  for (const d of sides) {
    const ear = d === -1 ? 4 : 5;
    point(
      m,
      [d * 0.012, 0.628, 0.47],
      [d * 0.05, 0.647, 0.384],
      [d * 0.098, 0.615, 0.455],
      [d * 0.118, ghost ? 0.841 : 0.797, 0.456],
      rust,
      ear,
    );
    point(
      m,
      [d * 0.026, 0.647, 0.475],
      [d * 0.062, 0.662, 0.479],
      [d * 0.088, 0.645, 0.46],
      [d * 0.11, ghost ? 0.819 : 0.776, 0.463],
      inner,
      ear,
    );
    if (!far) {
      point(m, [d * 0.092, 0.61, 0.474], [d * 0.089, 0.567, 0.508], [d * 0.046, 0.551, 0.56], [d * 0.113, 0.535, 0.356], straw, 2);
      point(m, [d * 0.082, 0.625, 0.457], [d * 0.1, 0.585, 0.474], [d * 0.089, 0.57, 0.507], [d * 0.128, 0.548, 0.38], flank, 2);
      point(m, [d * 0.032, 0.604, 0.556], [d * 0.078, 0.615, 0.543], [d * 0.089, 0.623, 0.511], [d * 0.087, 0.632, 0.467], saddle, 2);
      m.blob(d * 0.075, 0.602, 0.529, 0.024, 0.02, 0.027, k, near ? 4 : 2, coal, 0.2, 2);
      m.blob(d * 0.09, 0.603, 0.54, 0.015, 0.013, 0.018, k, near ? 3 : 2, ghost ? [0.3, 2.4, 4] : [1.65, 0.59, 0.052], 0.45, 2);
      if (near) {
        m.blob(d * 0.101, 0.604, 0.548, 0.006, 0.009, 0.007, 6, 3, coal, 0.45, 2);
        for (const j of [0, 1, 2])
          m.rod(
            [d * (0.042 - j * 0.006), 0.539, 0.564 + j * 0.028],
            [d * (0.04 - j * 0.006), 0.515 - j * 0.005, 0.568 + j * 0.028],
            0.009,
            0.0005,
            5,
            0xffedcf,
            0.1,
            2,
          );
      }
      m.rod([d * 0.056, 0.54, 0.544], [d * 0.024, 0.531, 0.652], 0.005, 0.002, 4, coal, 0.03, 2);
    }
  }
  // Swept hackles sit over, and follow, the shoulder and loin.
  const locks = far ? 2 : ghost ? 13 : 5;
  for (let i = 0; i < locks; i++) {
    const t = i / (locks - 1),
      z = 0.419 - t * (ghost ? 0.675 : 0.37),
      y = 0.61 + 0.044 * Math.max(0, 1 - t * 4);
    const h = ghost ? 0.084 + 0.041 * Math.cos(i * 1.7) : 0.013 + 0.006 * Math.cos(i * 1.7);
    for (const d of sides)
      point(
        m,
        [0, y - 0.036, z + 0.048],
        [d * 0.049, y + (ghost ? 0.063 : 0.01), z - 0.019],
        [d * 0.087, y - 0.066, z - 0.028],
        [d * 0.046, y + h, z - (ghost ? 0.178 : 0.105)],
        ghost ? (i % 2 ? 0xf9edd8 : 0xd9cfca) : saddle,
        z > 0.29 ? [1, 2, 0.43] : z > 0 ? 1 : 0,
      );
  }
  if (!far)
    for (const d of sides) {
      const num = ghost ? 10 : 5;
      for (let i = 0; i < num; i++) {
        const z = 0.386 - i * 0.069,
          y = 0.592 + (ghost ? 0.028 : 0) - 0.021 * Math.sin(i * 1.6);
        const start = z > 0.27 ? 0.092 : 0.119;
        const b = z > 0.28 ? ([1, 2, 0.32] as Skin) : z > 0.02 ? 1 : 0;
        point(
          m,
          [d * (start - 0.047), y + 0.042, z + 0.067],
          [d * start, y - 0.017, z],
          [d * (start - 0.029), y - 0.073, z + 0.017],
          [d * (start + 0.025), y - (ghost ? 0.087 : 0.052), z - (ghost ? 0.15 : 0.104)],
          ghost ? (i % 2 ? 0xf7e8d9 : 0xe5dbd4) : mixCol(rust, saddle, 0.77),
          b,
        );
        if (ghost)
          point(
            m,
            [d * 0.058, y + 0.014, z + 0.065],
            [d * 0.092, y + 0.049, z],
            [d * 0.12, y - 0.008, z],
            [d * 0.127, y + 0.03, z - 0.123],
            i % 2 ? 0xcfc4c7 : 0xfff4e5,
            b,
          );
      }
    }
  // The Ghost already inherits the game’s rare scale. Drop the ruff
  // between the forelegs rather than enlarging its collision volume.
  if (ghost)
    for (const d of sides) {
      const locks = far ? 1 : near ? 12 : 6;
      for (let j = 0; j < locks; j++) {
        const u = locks === 1 ? 0.5 : j / (locks - 1),
          z = 0.43 - u * 0.27,
          x = 0.064 + 0.092 * Math.sin(2.1 * u);
        const y = 0.51 - 0.082 * u;
        point(
          m,
          [d * x * 0.47, y + 0.053, z + 0.047],
          [d * (x + 0.027), y + 0.016, z],
          [d * x, y + 0.14, z - 0.058],
          [d * (x + 0.016), [0.18, 0.306, 0.248][j % 3] + 0.082 * Math.abs(2 * u - 1), z - 0.073],
          j % 2 ? 0xfef6e3 : 0xded4c9,
          1,
        );
        if (near)
          point(
            m,
            [d * 0.087, y + 0.075, z],
            [d * (x + 0.049), y + 0.1, z - 0.026],
            [d * x, y + 0.163, z],
            [d * (x + 0.072), y - [0.104, 0.062, 0.13][j % 3], z - [0.156, 0.113, 0.067][j % 3]],
            j % 2 ? 0xf8efe7 : 0xd6cbc6,
            1,
          );
      }
    }
  // Brush, rough black end and loose guard hairs.
  sections(
    m,
    [
      [[0, 0.52, -0.297], 0.041, 0.043, saddle, 6],
      [[0, 0.406, -0.426], 0.043, 0.057, flank, 6],
      [[0, 0.316, -0.529], 0.081, 0.101, flank, [6, 7, 0.55]],
      [[0, 0.267, -0.647], 0.087, 0.108, saddle, 7],
      [[0, 0.224, -0.738], 0.055, 0.072, saddle, 7],
      [[0, 0.123, -0.825], 0.004, 0.005, saddle, 7],
    ],
    n,
  );
  if (!far)
    for (const d of sides)
      for (let i = 0; i < 6; i++) {
        const z = -0.385 - i * 0.064,
          y = 0.454 - i * 0.044,
          x = d * (0.036 + 0.057 * Math.sin(i * 0.59));
        point(
          m,
          [x * 0.42, y + 0.061, z],
          [x, y + 0.012, z + 0.022],
          [x, y - 0.031, z],
          [x * 1.16, y - (ghost ? 0.156 : 0.11) - (i % 2) * 0.04, z - (ghost ? 0.155 : 0.102)],
          i > 2 ? saddle : flank,
          i < 2 ? 6 : 7,
        );
      }
  for (let i = 0; i < 4; i++) {
    const a = footBase + i * 4,
      d = sides[i % 2],
      hind = i >= 2,
      x = d * X,
      z = hind ? -Z : Z;
    const knee = H - (hind ? 0.22 : 0.2),
      hock = knee - (hind ? 0.195 : 0.2),
      paw = hock - (hind ? 0.14 : 0.083);
    const rows: Slice[] = [
      [[x * 0.88, H + 0.081, z], 0.045, 0.058, rust, a],
      [[x, H - 0.018, z], hind ? 0.083 : 0.069, hind ? 0.112 : 0.085, rust, a],
      [[x, H - 0.094, z], 0.059, hind ? 0.096 : 0.06, flank, a],
      [[x, knee + 0.02, z], 0.034, 0.043, flank, [a, a + 1, 0.3]],
      [[x, knee - 0.01, z], 0.031, 0.036, flank, a + 1],
      [[x, knee - 0.067, z], 0.029, hind ? 0.04 : 0.031, flank, a + 1],
      [[x, hock + 0.02, z], 0.018, 0.022, flank, [a + 1, a + 2, 0.35]],
      [[x, hock, z], 0.023, 0.029, flank, a + 2],
      [[x, paw + 0.006, z], 0.016, 0.019, flank, a + 2],
    ];
    sections(m, far ? rows.filter((_, j) => [1, 4, 7, 8].includes(j)) : rows, k);
    m.blob(x, paw - 0.007, z + 0.017, 0.035, 0.025, 0.054, k, near ? 4 : 2, flank, 0.02, a + 3);
    if (!far)
      for (const t of [-1, 0, 1])
        m.blob(x + t * 0.019, paw - 0.017, z + 0.046, 0.012, 0.015, 0.027, near ? 7 : 4, near ? 3 : 2, shade(flank, 0.44), 0, a + 3);
  }
  return m;
}

// Plant in world space through the support phase. A release runs to the
// next predicted touchdown in local space, even when the body has turned.
const ankle = new T.Vector3(),
  pole = new T.Vector3(),
  axis = new T.Vector3(1, 0, 0);
const bend = new T.Quaternion(),
  orientation = new T.Quaternion();
export class Coyote extends Base {
  private land = Array.from({ length: 4 }, () => new T.Vector3());
  contacts = 0;
  constructor(ghost: boolean, seed: number) {
    super();
    this.seed = seed;
    this.phase = seed * 0.317;
    this.finish(fur(ghost, 0), skeleton(), 0.75);
    if (!ghost) this.material.uniforms.uRim!.value = 0.26;
    distances(this, (l) => fur(ghost, l));
    this.height = 0.67;
    this.radius = 0.62 * 0.42;
    this.headBone = 2;
    this.headOff.set(0, -0.038, 0.206);
  }
  update(dt: number) {
    this.common(dt);
    const r = this.rig,
      R = r.rot,
      O = r.off;
    r.clear();
    const c = this.curve(dt);
    const leap = c.name === 'leap';
    const gather = c.a + (c.name && c.u >= 0.5 && c.u < 0.6 ? 1 - c.s : 0);
    const down = gather * (leap ? 1 : 0.52),
      lunge = c.s;
    const move = smooth(0.03, 1, this.speed) * (1 - down);
    const run = smooth(2.6, 5.8, this.speed);
    const hz = 1.6 + this.speed * 0.41;
    this.phase += dt * hz * move;
    const cycle = this.phase * tau;
    const flex = Math.sin(cycle) * move * run;
    const t = this.t + this.seed,
      hit = this.flinchX;
    const fall = this.dead ? smooth(0, 0.57, this.deadT) : 0;
    O[1] = -0.023 * flex - 0.069 * down + 0.032 * lunge + 0.005 * Math.sin(t * 2.3) - 0.34 * fall;
    O[2] = -0.055 * down + 0.048 * lunge;
    R[0] = 0.09 * flex + 0.28 * down + 0.055 * lunge - 0.24 * hit;
    R[2] = T.MathUtils.clamp(-this.turn * 0.073, -0.26, 0.26) * (1 - fall) + fall * 1.54;
    O[4] = -0.042 * down + 0.024 * flex - 0.02 * fall;
    R[3] = -0.17 * flex + 0.18 * down + 0.09 * lunge;
    R[4] = T.MathUtils.clamp(this.turn * 0.12, -0.36, 0.36);
    R[6] = -0.35 * down + 0.1 * lunge + 0.055 * Math.sin(2 * cycle) * move - 0.22 * hit + 0.04 * Math.sin(t * 2.6);
    R[7] = R[4] * 0.6 + 0.075 * Math.sin(t * 0.9) * (1 - move);
    R[8] = hit * 0.53;
    R[9] = 0.048 + 0.32 * down + 0.52 * lunge + 0.22 * hit;
    for (let i = 4; i < 6; i++) R[i * 3] = 0.136 - 1.13 * down + 0.24 * Math.pow(Math.max(0, Math.cos(t * 3 + i * 2)), 16);
    R[18] = 0.28 * move + 0.38 * down + 0.13 * flex - 0.18 * hit;
    R[19] = Math.sin(t * 3) * 0.15 - this.turn * 0.12;
    R[21] = 0.19 * Math.sin(cycle - 1.4) * move + 0.15 * down;
    R[22] = Math.sin(t * 3 - 1.2) * 0.19 - this.turn * 0.08;
    if (this.dead) {
      const ease = smooth(0.08, 0.82, this.deadT);
      for (let i = 0; i < R.length; i++) if (i !== 2) R[i] *= 1 - ease;
      R[6] = 0.4 * ease;
      R[7] = -0.35 * ease;
      R[9] = 0.18 * ease;
      R[18] = 0.44 * ease;
      O[1] = -0.348 * fall;
      O[2] = 0.077 * fall;
      O[4] = -0.036 * fall;
    }
    r.apply();
    this.root.updateWorldMatrix(true, true);
    this.root.getWorldQuaternion(orientation);
    const duty = 0.56 - 0.34 * run;
    const span = Math.min(0.19, (this.speed / hz) * duty * 0.5) * move;
    let contact = 0;
    for (let i = 0; i < 4; i++) {
      const hind = i >= 2,
        d = sides[i % 2],
        a = footBase + 4 * i;
      const time = (this.phase + [0, 0.5, 0.5, 0][i] + run * [0, -0.36, 0.01, 0.66][i]) % 1;
      const swing = Math.max(0, (time - duty) / (1 - duty));
      const stride = swing ? -Math.cos(swing * Math.PI) : 1 - (2 * time) / duty;
      const offset = (hind ? -0.057 : 0.027) * (1 - move);
      const lift = Math.sin(Math.PI * swing) * move;
      const strideZ = (hind ? -Z : Z) + offset + stride * span + d * 0.077 * (1 - move) + (hind ? -0.09 : 0.234) * down;
      const y = 0.032 + (0.083 + 0.061 * run) * lift + 0.13 * Number(this.airborne);
      ankle.set(d * X, y, strideZ);
      if (time < duty && this.speed > 0.1 && !this.dead && !this.airborne && down < 0.05 && !c.name) {
        contact |= 1 << i;
        if (this.contacts & (1 << i)) this.root.worldToLocal(ankle.copy(this.land[i]));
        else this.root.localToWorld(this.land[i].copy(ankle));
      }
      if (fall) ankle.lerp(pole.set(0.31 + d * 0.043, 0.041, (hind ? -0.36 : 0.43) + d * 0.12), fall);
      const len = hind ? 0.14 : 0.083;
      // Straighten the pastern before asking the shoulder for more reach.
      const joint = r.bones[a];
      joint.getWorldPosition(pole);
      this.root.worldToLocal(pole);
      const dist = ankle.distanceTo(pole);
      const straight = smooth(hind ? 0.437 : 0.398, hind ? 0.537 : 0.472, dist);
      const pitch = T.MathUtils.lerp(
        (hind ? -0.69 : -0.08) + 0.67 * lift - (hind ? 0.32 : 0.67) * down,
        -Math.atan2(ankle.z - pole.z, pole.y - ankle.y),
        straight,
      );
      ankle.y += len * Math.cos(pitch);
      ankle.z += len * Math.sin(pitch);
      ankle.applyMatrix4(this.root.matrixWorld);
      const parent = r.bones[hind ? 0 : 1];
      parent.worldToLocal(pole.copy(ankle)).sub(joint.position);
      const max = hind ? 0.413 : 0.398;
      if (pole.length() > max) joint.position.addScaledVector(pole, Math.min(0.09, pole.length() - max) / pole.length());
      bend.setFromAxisAngle(axis, pitch).premultiply(orientation);
      pole.set(d * 0.16, 0, hind ? 1 : -1);
      solveLimb(r.bones[hind ? 0 : 1], r.bones[a], r.bones[a + 1], r.bones[a + 2], ankle, pole, bend, 1);
      r.bones[a + 3].rotation.x = -pitch + 0.61 * lift;
    }
    this.contacts = contact;
  }
}
