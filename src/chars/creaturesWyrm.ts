import * as T from 'three';
import { MeshBuilder, shade, mixCol, type Skin } from './build';
import { smooth, lerp, type CreatureAct } from './creature';
import type { Rig, BoneDef } from './rig';
import { point, sections, tau, type Level, type Point, type Slice } from './creaturesLod';

// A full-sized canyon animal is 1.6 times this skeleton. Ten links and
// the four lips together span 3.4 m before scaling.
export const crown = 11,
  gap = 0.297,
  Y = gap * 10;
export function canyonBones(thunder = false) {
  const bones: BoneDef[] = [{ name: 'ground', parent: -1, pos: [0, 0, 0] }];
  for (let j = 1; j <= crown; j++) bones.push({ name: 'coil' + j, parent: j - 1, pos: [0, j === 1 ? 0 : gap, 0] });
  if (thunder) {
    for (const name of ['jaw', 'tongue', 'jowl', 'horns']) bones.push({ name, parent: name === 'tongue' ? 12 : crown, pos: [0, 0, 0] });
  } else for (let j = 0; j < 4; j++) bones.push({ name: 'lip' + j, parent: crown, pos: [0, 0, 0] });
  for (let j = 0; j < 8; j++) bones.push({ name: 'stone' + j, parent: 0, pos: [0, 0, 0] });
  bones.push({ name: 'ridge', parent: 0, pos: [0, 0, 0] });
  if (thunder) for (let i = 0; i < 9; i++) bones.push({ name: 'rope' + i, parent: 0, pos: [0.287, 9 * gap - 0.226 * i, 0.19] });
  return bones;
}
function radial(a: number, y: number, r: number): Point {
  return [Math.sin(a) * r, y, Math.cos(a) * r];
}
export function canyonMesh(river: boolean, l: Level) {
  const near = l === 0,
    far = l === 2,
    m = new MeshBuilder();
  const back = river ? 0x1b4c49 : 0x532e29,
    edge = river ? 0x739980 : 0xbb6740,
    base = river ? 0x396856 : 0x904629;
  const sand = river ? 0xd4c78c : 0xe6ae73,
    ivory = 0xffdea1;
  const n = [20, 12, 7][l];
  const rows = [];
  for (let j = 0; j <= 10; j++) {
    const r = 0.367 - 0.0069 * j + 0.028 * Math.cos(j * 0.74);
    const bone = j + 1;
    const cuts = j === 10 ? [0] : near ? [0, 0.17, 0.56, 0.91] : far ? [0] : [0, 0.3];
    for (const k of cuts) {
      const y = (j + k) * gap;
      // Recess the continuous hide under the scales. A projecting rim here
      // caught direct sun across every joint, even with the rim light off.
      const w = r * (j === 10 || far ? 0.91 : 0.864);
      const skin: Skin = [bone, Math.min(bone + 1, crown), k];
      const band = [];
      for (let i = 0; i < n; i++) {
        const a = (i * tau) / n;
        const belly = Math.cos(a);
        const col = belly > 0.53 ? sand : belly > -0.28 ? base : back;
        band.push({ p: radial(a, y, w), skin, col: shade(col, far ? 0.8 : 0.48), gloss: 0.015 });
      }
      rows.push(band);
    }
    if (j === 10) break;
    // The upper rim slips under the next shingle. The free lower edge
    // stands away from the hinge, especially along the back of the neck.
    const plates = far ? 3 : near ? 9 : 5;
    for (let i = 0; i < plates; i++) {
      const a = tau * (i / plates + 0.5),
        w = Math.PI / plates;
      const light = Math.cos(a) > 0.57;
      const col = light ? sand : mixCol(back, edge, 0.36 + 0.26 * Math.cos(a) + 0.13 * ((i + j) % 3));
      const y = j * gap;
      const spike = i === 0 && j > 0 ? 0.07 + 0.058 * Math.sin(j * 0.33) : 0;
      if (far) {
        point(
          m,
          radial(a - w, y + 0.21, r * 0.94),
          radial(a, y + 0.27, r),
          radial(a + w, y + 0.19, r * 0.94),
          radial(a, y - 0.09, r * 1.13 + spike),
          col,
          bone,
        );
        continue;
      }
      const shell = [];
      for (const u of near ? [0, 0.22, 0.56, 0.86, 1] : [0, 0.46, 1]) {
        const band = [];
        const count = near ? 5 : 3;
        for (let t = 0; t < count; t++) {
          const v = (t * 2) / (count - 1) - 1;
          const angle = a + v * w * (0.67 + 0.45 * Math.sin(Math.PI * u));
          const h = y - 0.071 + 0.371 * u + Math.abs(v) * (0.128 - 0.158 * u);
          const width = r * (1.145 - 0.176 * u + 0.052 * Math.cos(v * Math.PI)) + spike * (1 - u) ** 3 * (1 - Math.abs(v));
          band.push({
            p: radial(angle, h, width),
            skin: [bone, bone + 1, u * 0.84] as Skin,
            col: shade(col, (1.15 - 0.41 * u) * (1 - 0.12 * Math.abs(v))),
            gloss: 0.21,
          });
        }
        shell.push(band);
      }
      m.grid(shell, false, false);
    }
  }
  m.grid(rows, true, false);
  m.blob(0, Y + 0.012, 0, 0.233, 0.049, 0.233, n, near ? 4 : 2, 0x320f12, 0.04, crown);
  // A dark inner face with two rows of inward-facing teeth per valve.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4,
      b = 12 + i;
    const cuts = near ? 9 : far ? 3 : 5,
      band = [];
    for (const [z, r, t] of far
      ? [
          [0, 0.288, 1],
          [0.28, 0.204, 0.95],
          [0.452, 0.022, 0.37],
        ]
      : [
          [0, 0.305, 1],
          [0.086, 0.337, 1],
          [0.23, 0.29, 0.96],
          [0.36, 0.198, 0.93],
          [0.452, 0.018, 0.37],
        ]) {
      const row = [];
      for (let j = 0; j < cuts; j++) {
        const d = (j * 2) / (cuts - 1) - 1;
        row.push({
          p: radial(a + d * 0.748 * t, Y + z, r * (1 - 0.14 * d * d)),
          col: shade(base, 1.23 - 0.48 * Math.abs(d)),
          skin: b,
          gloss: 0.23,
        });
      }
      row.push({ p: radial(a, Y + z, 0.024), skin: b, col: 0x431216, gloss: 0.12 });
      band.push(row);
    }
    m.grid(band, true, false);
    if (!far)
      for (const d of [-1, 1])
        for (let j = 0; j < (near ? 6 : 3); j++) {
          const u = j / (near ? 5 : 2),
            z = Y + 0.092 + 0.287 * u,
            r = 0.209 - 0.123 * u;
          m.rod(
            radial(a + d * 0.62, z, r),
            radial(a + d * 0.87, z + 0.041, r - 0.075 + 0.034 * u),
            0.024 - 0.007 * u,
            0.001,
            near ? 6 : 3,
            ivory,
            0.22,
            b,
          );
        }
    if (river) {
      const horn: Slice[] = [];
      const steps = near ? 9 : far ? 3 : 5;
      for (let j = 0; j < steps; j++) {
        const u = j / (steps - 1),
          w = 0.082 * (1 - u) + 0.002;
        horn.push([radial(a, Y + 0.085 + 0.974 * u, 0.25 + 0.745 * Math.sin(u * 2.06)), w, w, u < 0.2 ? 0xd3ac72 : ivory, b]);
      }
      sections(m, horn, near ? 9 : far ? 3 : 5, 0.25);
    }
  }
  brokenGround(m, l);
  return m;
}

export function brokenGround(m: MeshBuilder, l: Level, stone?: (m: MeshBuilder, near: boolean, i: number, centre: Point) => void) {
  const near = l === 0,
    far = l === 2;
  // Loose shale stays rooted in the ground while the column dives.
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8;
    const d = radial(a, 0, 0.384);
    point(
      m,
      radial(a - 0.71, -0.24, 0.18),
      radial(a, 0.143 + 0.045 * Math.cos(i * 2.1), 0.21),
      radial(a + 0.71, -0.24, 0.18),
      radial(a, -0.122, 0.94),
      i % 2 ? 0xb47c4e : 0x805037,
      24,
    );
    if (far)
      point(m, radial(a - 0.36, 0, 0.43), radial(a, 0.185, 0.39), radial(a + 0.36, 0.018, 0.51), radial(a, -0.08, 0.25), 0xa46641, 16 + i);
    else if (stone) stone(m, near, i, d);
    else
      m.blob(
        d[0],
        0.038,
        d[2],
        0.14 + 0.035 * Math.sin(i * 3.42),
        0.114 + 0.034 * Math.cos(i * 2),
        0.151,
        near ? 5 + (i % 3) : 4,
        near ? 3 : 2,
        i % 2 ? 0xb48255 : 0x8f5934,
        0.01,
        16 + i,
      );
  }
}

// The coordinates of the rumble are booked by the enemy brain. They
// stay fixed while the buried body travels underneath the target.
export class CanyonPose {
  private readonly rope?: Rope;
  floor?: { groundY(x: number, y: number, z: number, drop: number): number };
  distance = Infinity;
  constructor(private readonly thunder = false) {
    if (thunder) this.rope = new Rope();
  }
  side = 0;
  /**
   * Old Thunder as a set piece has him (game/thunder.ts), each 0 to 1 and laid over whatever else he is at: his head
   * down where it can be roped; running with a drifter on his skull, leaning into a turn by `bank`; reared up with his
   * mouth to the sky; and gone over like a tree.
   */
  readonly set = { bow: 0, ride: 0, bank: 0, rear: 0, gape: 0, fell: 0 };
  private elapsed = 0;
  private duration = 0;
  private target = new T.Vector3();
  private at = new T.Vector3();
  private surface = 0;
  private burst = 0;
  warn(at: T.Vector3, seconds: number) {
    this.target.copy(at);
    this.duration = seconds;
    this.elapsed = 0;
  }
  update(
    dt: number,
    r: Rig,
    root: T.Group,
    sunk: number,
    t: number,
    turn: number,
    hit: number,
    dead: boolean,
    deadT: number,
    c: { name: CreatureAct | null; a: number; s: number; u: number },
  ) {
    const R = r.rot,
      O = r.off;
    this.elapsed += dt;
    const warning = sunk && this.duration > 0 ? Math.min(1, this.elapsed / this.duration) : 0;
    if (!sunk) this.duration = 0;
    const a = smooth(0, 1, warning);
    const before = this.surface;
    this.surface = Math.max(0, Math.min(1, this.surface + dt * (sunk ? -2.75 : 5.4)));
    if (!sunk && before === 0) this.burst = 1;
    this.burst = Math.max(0, this.burst - dt * 1.28);
    const out = smooth(0, 1, this.surface);
    const fall = dead ? smooth(0, 0.92, deadT) : 0;
    // The spring opens at the call from the mob, never during the warning.
    // The elder has to cover several metres before impact. Start the
    // swing in the last fifth of the warning and arrive on its last tick.
    const close = this.thunder && c.name && c.name !== 'roar' ? (c.u < 0.5 ? smooth(0.402, 0.5, c.u) : c.u < 0.59 ? 1 : c.s) : 0;
    const load = c.name === 'roar' ? 0 : c.a * (1 - close);
    const snap = c.name === 'roar' ? this.burst : this.thunder ? close : c.s;
    const sway = (1 - fall) * out;
    const sweep = c.name === 'tail' ? (this.thunder ? load * 0.076 - snap * 0.092 : load * 0.088 - snap * 0.12) : 0;
    const stiff = 1 - out;
    O[4] = -4.14 * stiff - 0.025 * fall;
    for (let j = 1; j <= crown; j++) {
      const u = j / crown,
        h = j * 3;
      const bend =
        (0.037 +
          0.18 * smooth(0.16, 0.8, u) +
          0.05 * Math.sin(u * 3.2) -
          0.071 * load +
          (c.name === 'roar' ? -0.018 : 0.057) * snap -
          0.19 * hit * u) *
        out;
      R[h] = lerp(bend, j === 1 ? 0.98 : j === 2 ? 0.433 : 0.024, fall) + 0.017 * Math.sin(t * 1.6 - j * 0.53) * sway;
      R[h + 1] = T.MathUtils.clamp(turn * 0.033, -0.097, 0.097) * sway + sweep;
      R[h + 2] = (0.032 * Math.sin(t * 1.8 - j * 0.22) + hit * 0.29 * this.side) * sway + 0.067 * fall * Math.sin(j * 0.57);
    }
    if (this.thunder) {
      // Keep his head level while he draws up to bite. The jaw opens
      // before the lunge, then catches the lower row behind the fangs.
      const bite = c.name === 'bite',
        slam = c.name === 'slam',
        roar = c.name === 'roar';
      const charge = load * sway;
      const release = roar ? this.burst : snap;
      let previous = 0;
      for (let j = 1; j <= crown; j++) {
        const k = Math.min(1, (j - 1) / 9);
        R[j * 3] += (0.039 * charge - 0.015 * release) * sway;
        if (c.name === 'tail') R[j * 3 + 2] += (load * 0.109 - snap * 0.17) * sway;
        R[j * 3 + 2] += Math.sin(j * 0.67 - t * 1.83) * 0.018 * sway;
        if (j === crown) R[j * 3] += charge * 0.28 - 0.14 * release * sway;
        // Distribute the bend along the whole column. The slam folds
        // back over the hole, the bite reaches the outer 8 m arc.
        if (bite || slam) {
          const pitch = lerp(slam ? -0.184 : 0.044, slam ? 2.8 : 2.6, smooth(0, 1, k)) - 0.4 * Math.sin(Math.PI * k);
          const blend = release * sway;
          R[j * 3] = lerp(R[j * 3]!, pitch - previous, blend);
          R[j * 3 + 1] *= 1 - blend;
          R[j * 3 + 2] *= 1 - blend;
          previous = pitch;
        }
      }
      R[36] =
        0.124 +
        sway *
          (0.062 * Math.sin(t) ** 2 + ((c.name === 'tail' ? 0.12 : 0.91) * charge + release * (bite ? 0.02 : roar ? 0.88 : 0.46)) + 0.21 * hit) +
        0.37 * fall;
      R[39] = -0.13 * R[36] - 0.046 * Math.sin(t * 4.1) * sway;
      R[42] = R[36] * 0.25;
      R[45] = -0.038 * charge + 0.034 * release;
    } else
      for (let j = 0; j < 4; j++) {
        const h = (12 + j) * 3,
          angle = (j * Math.PI) / 2 + Math.PI / 4;
        const gape = 0.025 + 0.05 * sway * Math.sin(t * 1.1) ** 2 + 0.42 * load + 1.01 * snap + 0.37 * hit + 0.18 * fall;
        R[h] = Math.cos(angle) * gape;
        R[h + 2] = -Math.sin(angle) * gape;
      }
    if (this.thunder) this.staged(R, t);
    if (warning) root.worldToLocal(this.at.copy(this.target));
    else this.at.setScalar(0);
    O[72] = this.at.x;
    O[73] = this.at.y + 0.112 * a - 0.052 * stiff;
    O[74] = this.at.z;
    for (let i = 0; i < 8; i++) {
      const j = (16 + i) * 3,
        angle = (tau * i) / 8;
      const phase = t * 9 + i * 1.43;
      const toss = Math.sin(Math.PI * this.burst);
      const lift = (0.28 + 0.19 * Math.sin(phase)) * a + (0.36 + 0.043 * i) * toss;
      const radialShift = 0.11 * a + 0.42 * toss;
      O[j] = this.at.x + Math.sin(angle) * radialShift;
      O[j + 1] = this.at.y + lift - 0.085 * stiff * (1 - a);
      O[j + 2] = this.at.z + Math.cos(angle) * radialShift;
      R[j] = 0.16 * Math.cos(phase) * a + 0.6 * toss + 0.15 * Math.sin(i * 3.41);
    }
    r.apply();
    this.rope?.update(dt, r, root, out, this.distance < 36 ? this.floor : undefined);
  }

  /** Each link's lean from upright is written down whole, so a pose has the same outline whatever he was at before it. */
  private staged(R: Float32Array, t: number): void {
    const { bow, ride, bank, rear, gape, fell } = this.set;
    const all = Math.min(1, bow + ride + rear + fell);
    if (all <= 0) return;
    let was = 0;
    for (let j = 1; j <= crown; j++) {
      const u = (j - 1) / (crown - 1);
      // down in a long bow, and the skull level; a cobra's neck, all of it thrown forward from the ground;
      // straight up, the skull tipped back past it; and a trunk that has broken at the root
      const down = lerp(0.42, 2.02, smooth(0, 0.8, u)) - 0.4 * smooth(0.84, 1, u) + 0.02 * Math.sin(t * 2.1 - j * 0.5);
      const run = 0.86 - 0.62 * smooth(0, 0.5, u) + 1.27 * smooth(0.5, 1, u) + 0.07 * Math.sin(t * 8.5 - j * 0.75);
      const up = 0.16 * Math.sin(u * 3.1) - 0.34 * smooth(0.55, 1, u) + 0.035 * Math.sin(t * 1.7 - j * 0.6);
      const log = 1.42 + 0.14 * smooth(0, 0.25, u) - 0.05 * Math.sin(j * 1.9);
      const at = (bow * down + ride * run + rear * up) * (1 - fell) + fell * log;
      const h = j * 3;
      R[h] = lerp(R[h]!, at - was, all);
      R[h + 1] = lerp(R[h + 1]!, 0, all);
      R[h + 2] = lerp(R[h + 2]!, (ride * (bank * 0.075 + 0.05 * Math.sin(t * 6.1 - j * 0.9)) + rear * 0.02 * Math.sin(t * 2.3 - j)) * (1 - fell) + fell * 0.045 * Math.sin(j * 0.9), all);
      was = at;
    }
    R[36] = lerp(R[36]!, gape, all);
    R[39] = -0.13 * R[36]!;
    R[42] = R[36]! * 0.25;
  }
}

// Drag from the throat rolls down the rope one link at a time. A burst
// out of the ground mustn't fling the loose end over the skull.
class Rope {
  private previous = new T.Vector3();
  private drag = Array.from({ length: 9 }, () => new T.Vector3());
  private delta = new T.Vector3();
  private down = new T.Vector3(0, -1, 0);
  private ready = false;
  private probe = new T.Vector3();
  update(dt: number, r: Rig, root: T.Group, out: number, ground: CanyonPose['floor']) {
    const knot = r.bones[25]!.position;
    r.bones[10]!.localToWorld(knot.set(0.287, 0, 0.19));
    root.worldToLocal(knot);
    const { drag, delta } = this;
    const pull = drag[0]!;
    if (!this.ready || out < 0.03 || dt <= 0) pull.set(0, 0, 0);
    else {
      pull.subVectors(this.previous, knot).setY(0).multiplyScalar(0.23 / dt).clampLength(0, 1.8);
    }
    this.previous.copy(knot);
    this.ready = true;
    const spring = 1 - Math.exp(-dt * 15);
    for (let j = 1; j <= 8; j++) {
      const b = r.bones[25 + j]!,
        anchor = r.bones[24 + j]!.position;
      const lag = drag[j]!.lerp(drag[j - 1]!, spring);
      delta.set(0.17 + lag.x, -1, 0.24 + lag.z).normalize();
      // Only the last six links can trail on the meadow. Probe where the
      // rope would lie flat, at most once per low link. The fray is wider.
      const clearance = j === 8 ? 0.026 : 0.014;
      let floor = clearance;
      if (ground && j >= 3 && out > 0.95 && anchor.y < 0.54) {
        const p = this.probe.set(delta.x, 0, delta.z).setLength(0.226).add(anchor);
        root.localToWorld(p);
        const y = ground.groundY(p.x, p.y + 1.15, p.z, 5);
        if (Number.isFinite(y)) {
          p.y = y;
          floor += root.worldToLocal(p).y;
        }
      }
      if (out > 0.95 && anchor.y + delta.y * 0.226 < floor) {
        const y = T.MathUtils.clamp((floor - anchor.y) / 0.226, -1, 1);
        delta.y = 0;
        if (delta.lengthSq() < 0.01) delta.set(0.82, 0, 0.52);
        delta.setLength(Math.sqrt(1 - y * y));
        delta.y = y;
      }
      b.position.copy(anchor).addScaledVector(delta, 0.226);
      b.quaternion.setFromUnitVectors(this.down, delta);
    }
  }
}
