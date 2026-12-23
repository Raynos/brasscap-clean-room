import * as T from 'three';
import { MeshBuilder, shade, type Skin, type Col } from './build';
import { Base, lerp, smooth } from './creature';
import { distances, point, sections, sides, tau, type Level, type Point, type Slice } from './creaturesLod';
import type { BoneDef } from './rig';

// Independent cross sections along the spine. Each faces the tangent of
// its neighbours, so neither a tight turn nor the recoil winds up the tail.
const n = 32,
  head = n + 2,
  jaw = head + 1,
  rattle = jaw + 1,
  tongue = rattle + 1,
  fang = tongue + 1;
function skeleton(length: number) {
  const a: BoneDef[] = [{ name: 'floor', parent: -1, pos: [0, 0, 0] }];
  for (let i = 0; i <= n; i++) a.push({ name: 'spine' + i, parent: 0, pos: [0, 0, (i / n - 1) * length] });
  a.push(
    { name: 'face', parent: 0, pos: [0, 0, 0] },
    { name: 'jaw', parent: head, pos: [0, -0.014, 0.026] },
    { name: 'rattle', parent: 0, pos: [0, 0, -length] },
    { name: 'tongue', parent: head, pos: [0, -0.017, 0.157] },
    { name: 'fang', parent: head, pos: [0, -0.011, 0.164] },
  );
  return a;
}
function scales(length: number, coat: Col, king: Col | null, level: Level) {
  const m = new MeshBuilder(),
    near = level === 0,
    far = level === 2;
  const dark = king ?? 0x231911,
    sand = king ? 0xbb8555 : 0x827739,
    pale = king ? 0xffdfa4 : 0xceb579,
    belly = 0xf6d8a9;
  const ink = 0x271b19,
    gum = 0x972f28,
    bone = 0xffefca;
  const rows = [96, 48, 24][level],
    around = [16, 10, 6][level];
  const bands = [];
  for (let i = 0; i <= rows; i++) {
    const u = i / rows,
      h = n * u,
      b = 1 + Math.floor(h);
    const skin: Skin = b === n + 1 ? b : [b, b + 1, h % 1];
    const w = (king ? 0.113 : 0.096) * (0.42 + 0.58 * smooth(0, 0.28, u) - 0.42 * smooth(0.56, 0.89, u) + 0.13 * smooth(0.91, 1, u));
    const row = [];
    for (let j = 0; j < around; j++) {
      const a = (j * tau) / around,
        x = Math.sin(a),
        y = Math.cos(a);
      // Interlocking diamonds, with bone-coloured seams over the spine
      // and a second half row ending above the belly scutes.
      const repeat = u * 6;
      const top = 2 * Math.abs(repeat - Math.round(repeat)) + Math.abs(a > Math.PI ? a - tau : a) * 0.71;
      const side = 2 * Math.abs(repeat - Math.floor(repeat) - 0.5) + Math.abs(y + 0.06) * 2.25;
      const mark = Math.min(top, side);
      const patch = mark < 0.78 ? dark : mark < 0.97 ? pale : coat;
      const col = u < 0.11 ? (Math.floor(u * 36) % 2 ? ink : pale) : y < -0.43 ? belly : y < -0.19 ? sand : patch;
      const k = 1 + (near ? 0.024 * Math.cos((i + j) * Math.PI) : 0);
      row.push({
        p: [x * w * k, Math.max(-0.078, y * w * 0.89 * k), (u - 1) * length] as Point,
        col: shade(col, 0.87 + 0.13 * y + 0.085 * Math.sin(i * 17 + j * 5)),
        skin,
        gloss: 0.18,
      });
    }
    bands.push(row);
  }
  m.grid(bands, true, false);
  const tube = (a: Slice[], count = near ? 10 : 6) => sections(m, a, far ? 4 : count, 0.14);
  // A wedge with two wide venom glands, a low brow and a separate palate.
  tube([
    [[0, 0.001, -0.056], 0.059, 0.051, coat, head],
    [[0, 0.009, 0.016], 0.111, 0.076, sand, head],
    [[0, 0.027, 0.069], 0.135, 0.074, coat, head],
    [[0, 0.033, 0.134], 0.095, 0.058, sand, head],
    [[0, 0.021, 0.195], 0.066, 0.038, coat, head],
    [[0, 0.018, 0.219], 0.04, 0.024, pale, head],
  ]);
  tube(
    [
      [[0, -0.024, 0.007], 0.062, 0.027, coat, jaw],
      [[0, -0.042, 0.081], 0.099, 0.033, pale, jaw],
      [[0, -0.041, 0.182], 0.062, 0.02, belly, jaw],
      [[0, -0.036, 0.213], 0.034, 0.015, pale, jaw],
    ],
    near ? 8 : 5,
  );
  if (!far)
    for (const d of sides) {
      const p = (x: number, y: number, z: number): Point => [d * x, y, z];
      m.blob(d * 0.101, 0.059, 0.116, 0.026, 0.026, 0.032, near ? 8 : 5, 3, ink, 0.13, head);
      m.blob(d * 0.113, 0.061, 0.129, 0.021, 0.021, 0.023, near ? 7 : 5, 3, [1.85, 0.83, 0.059], 0.3, head);
      if (near) m.blob(d * 0.126, 0.063, 0.14, 0.009, 0.018, 0.006, 5, 3, ink, 0.12, head);
      point(m, p(0.061, 0.087, 0.133), p(0.109, 0.076, 0.105), p(0.075, 0.104, 0.068), p(0.136, king ? 0.147 : 0.107, 0.014), sand, head);
      tube(
        [
          [p(0.059, -0.011, 0.164), 0.016, 0.016, bone, fang],
          [p(0.06, -0.061, 0.176), 0.012, 0.01, bone, fang],
          [p(0.055, -0.118, 0.148), 0.001, 0.001, bone, fang],
        ],
        near ? 6 : 4,
      );
      if (near) {
        m.blob(d * 0.047, 0.037, 0.204, 0.009, 0.008, 0.008, 5, 2, ink, 0.04, head);
        point(m, p(0.108, 0.003, 0.052), p(0.088, -0.015, 0.121), p(0.067, 0.003, 0.137), p(0.049, -0.047, 0.056), gum, head);
      }
      m.rod(p(0, -0.022, 0.241), p(0.019, -0.025, 0.297), 0.005, 0.0006, 3, 0xc95347, 0, tongue);
    }
  if (!far) {
    m.blob(0, -0.022, 0.105, 0.084, 0.017, 0.092, near ? 10 : 6, 3, gum, 0.18, jaw);
    m.blob(0, -0.016, 0.099, 0.085, 0.021, 0.088, near ? 10 : 6, 3, 0x4f1616, 0.18, head);
    m.rod([0, -0.018, 0.154], [0, -0.022, 0.245], 0.006, 0.005, 4, 0xc64c39, 0.13, tongue);
  }
  const count = king ? 7 : 5;
  const rs = king ? 1.23 : 1;
  for (let i = 0; i < (far ? 3 : count); i++) {
    const u = i / (far ? 3 : count),
      w = rs * (0.046 - 0.024 * u);
    m.blob(
      0,
      0,
      -length - 0.012 - u * 0.263 * rs,
      w,
      w,
      (far ? 0.065 : 0.036) * rs,
      near ? 8 : far ? 3 : 5,
      near ? 4 : 2,
      i === 0 ? ink : i === 1 ? 0x76533a : i % 2 ? 0xbf8b4f : 0xf6ce88,
      0.19,
      rattle,
    );
  }
  return m;
}
export class Snake extends Base {
  private travel = 0;
  private spine = Array.from({ length: n + 1 }, () => new T.Vector3());
  private gaze = new T.Euler(0, 0, 0, 'YXZ');
  constructor(
    private length = 2,
    coat: Col = 0x736831,
    seed = 1,
    king: Col | null = null,
  ) {
    super();
    this.seed = seed;
    this.phase = seed * 1.71;
    const skin = (l: Level) => scales(length, coat, king, l);
    this.finish(skin(0), skeleton(length), 0.79);
    distances(this, skin, 0.95);
    this.height = 0.45;
    this.radius = 0.4;
    this.headBone = head;
    this.headOff.set(0, -0.01, 0.218);
    this.update(0);
  }
  update(dt: number) {
    this.common(dt);
    const c = this.curve(dt),
      t = this.t + this.seed * 0.71;
    const dead = this.dead ? smooth(0, 0.65, this.deadT) : 0;
    const snap = c.u < 0.5 ? smooth(0.465, 0.5, c.u) : 1 - smooth(0.6, 0.94, c.u);
    const coil = c.u >= 0.5 ? 1 - smooth(0.5, 0.88, c.u) : c.a;
    this.travel += ((this.speed > 0.25 && !c.name && !this.dead ? 1 : 0) - this.travel) * (1 - Math.exp(-dt * (c.name ? 10 : 5.8)));
    const go = this.travel * (1 - dead);
    this.phase += dt * (this.speed * 5.6 + 1.4) * (1 - dead);
    const size = this.length / 2,
      side = this.flinchX;
    const sway = Math.sin(t * 2.4) * 0.043 * (1 - dead);
    const k = 1 - (1 - go) * (1 - dead);
    const bones = this.rig.bones;
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = Math.max(0, (u - 0.625) / 0.375);
      const a = 1.82 + 4.26 * Math.min(1, u / 0.625);
      let x = Math.sin(a) * 0.303 * size,
        z = -Math.cos(a) * 0.303 * size;
      const base = 0.078 - 0.04 * (1 - smooth(0.02, 0.28, u)) + 0.02 * smooth(0.86, 1, u);
      let y = base;
      if (v > 0) {
        x = x * (1 - v) + Math.sin(tau * v) * (0.104 + 0.027 * coil) * size + v * (sway + 0.26 * side);
        z += (0.49 - 0.14 * coil) * v + 0.106 * Math.sin(tau * v);
        y += (0.201 + 0.32 * coil + 0.024 * Math.sin(3 * t)) * smooth(0, 0.94, v) * size;
      }
      // The body can be travelling during the attack lunge. Keep the
      // warning coiled until the windup ends, even at full root speed.
      const wave = Math.sin(this.phase - 10.8 * u) * 0.164 * size;
      const turn = T.MathUtils.clamp(this.turn, -2, 2) * 0.09 * (1 - u);
      x = lerp(x, wave + turn, k);
      z = lerp(z, (u - 0.5) * this.length * 0.774, k);
      y = lerp(y, base + 0.077 * smooth(0.7, 1, u) * (1 - dead), k);
      const launch = snap * smooth(0.15, 0.78, u);
      x = lerp(x, 0.068 * Math.sin(u * tau * 1.4) * (1 - u), launch);
      z = lerp(z, 0.982 - (1 - u) * this.length * 0.88, launch);
      y = lerp(y, base + 0.259 * smooth(0.38, 0.93, u), launch);
      const twitch = this.dead ? Math.sin(23 * this.deadT - 8 * u) * (1 - dead) : 0;
      this.spine[i].set(x + 0.135 * twitch, y + 0.058 * Math.abs(twitch), z);
    }
    for (let i = 0; i <= n; i++) {
      const b = bones[i + 1],
        before = this.spine[Math.max(0, i - 1)],
        after = this.spine[Math.min(n, i + 1)];
      const dx = after.x - before.x,
        dz = after.z - before.z;
      b.position.copy(this.spine[i]);
      b.quaternion.setFromEuler(this.gaze.set(-Math.atan2(after.y - before.y, Math.hypot(dx, dz)), Math.atan2(dx, dz), dead * 1.1));
    }
    const gape = Math.max(snap, coil);
    const face = bones[head];
    face.position.copy(this.spine[n]);
    face.rotation.set(
      -0.32 * gape + 0.26 * snap + 0.17 * side,
      0.18 * Math.sin(t * 1.47) * (1 - snap) * (1 - dead),
      0.29 * side + 1.21 * dead,
      'YXZ',
    );
    bones[jaw].rotation.x = 0.027 + 0.97 * gape + 0.09 * dead;
    bones[tongue].scale.z = 0.025 + 0.975 * (1 - gape) * (1 - dead) * smooth(0.72, 0.95, Math.sin(t * 4.53));
    bones[fang].rotation.x = 1.32 * (1 - gape);
    const tip = bones[rattle];
    tip.position.copy(this.spine[0]);
    tip.rotation.set(
      (1.01 - 0.52 * go + 0.13 * coil + 0.13 * coil * Math.cos(t * 79)) * (1 - dead) + 0.04,
      -0.73 + 0.29 * go + 0.52 * coil * Math.sin(t * 78),
      (0.08 + 0.37 * coil) * Math.sin(t * 78) * (1 - dead),
      'YXZ',
    );
  }
}
