import * as T from 'three';
import { hide, smooth } from './creature';
import { MeshBuilder, shade, type Col, type Skin } from './build';
import { PawRig } from './creaturesPaws';
import { distances, point, sections, sides, tau, type Level, type Slice } from './creaturesLod';
import type { BoneDef } from './rig';

const X = 0.112,
  Z = 0.355,
  H = 0.489;
function skeleton() {
  const bones: BoneDef[] = [];
  const joint = (name: string, parent: number, x: number, y: number, z: number) => bones.push({ name, parent, pos: [x, y, z] });
  joint('loin', -1, 0, H, -0.31);
  joint('breast', 0, 0, 0.004, 0.61);
  joint('skull', 1, 0, 0.074, 0.289);
  joint('jaw', 2, 0, -0.039, 0.058);
  for (const d of sides) joint('ear' + d, 2, d * 0.104, 0.061, -0.008);
  joint('tail', 0, 0, 0.083, -0.179);
  joint('bend', 6, 0, -0.23, -0.305);
  for (let i = 0; i < 4; i++) {
    const a = 8 + 4 * i,
      hind = i >= 2;
    joint('shoulder' + i, hind ? 0 : 1, X * sides[i % 2], hind ? 0 : -0.004, hind ? -0.045 : 0.055);
    joint('knee' + i, a, 0, hind ? -0.22 : -0.2, 0);
    joint('hock' + i, a + 1, 0, hind ? -0.195 : -0.2, 0);
    joint('paw' + i, a + 2, 0, hind ? -0.14 : -0.083, 0);
  }
  joint('curl', 7, 0, -0.171, -0.302);
  joint('tip', 24, 0, 0.026, -0.183);
  return bones;
}

function pelt(painted: boolean, l: Level) {
  const m = new MeshBuilder(),
    near = l === 0,
    far = l === 2;
  const n = [16, 10, 5][l],
    k = [10, 5, 3][l];
  const coat = painted ? 0x35282c : 0xb86c38,
    shadeBack = painted ? 0x211a22 : 0xa85a29,
    light = painted ? 0x5f4641 : 0xcf8950,
    cream = painted ? 0xa87e61 : 0xf5d6a8,
    ink = 0x20171a,
    brick = 0xa32f1c;
  const fur = (rows: [number, number, number, number, Skin, Col?][]) =>
    hide(
      m,
      rows.map(([z, y, w, h, skin, col]) => ({ z, y, w, h, skin, col: col ?? coat, back: shadeBack, belly: cream })),
      n,
    );
  fur([
    [-0.535, 0.508, 0.045, 0.058, 0],
    [-0.47, 0.504, 0.146, 0.161, 0],
    [-0.366, 0.512, 0.184, 0.203, 0],
    [-0.272, 0.533, 0.172, 0.178, 0],
    [-0.138, 0.538, 0.139, 0.145, [0, 1, 0.23]],
    [0.019, 0.514, 0.154, 0.178, [0, 1, 0.51]],
    [0.151, 0.47, 0.185, 0.217, [0, 1, 0.77]],
    [0.283, 0.468, 0.203, 0.252, 1],
    [0.373, 0.491, 0.184, 0.229, 1],
    [0.466, 0.518, 0.14, 0.171, [1, 2, 0.21]],
    [0.593, 0.55, 0.104, 0.105, 2],
  ]);
  // Broad cheekbones taper into a short muzzle beneath the eyes.
  fur([
    [0.488, 0.565, 0.086, 0.091, 2],
    [0.567, 0.578, 0.144, 0.127, 2],
    [0.632, 0.574, 0.152, 0.132, 2, light],
    [0.701, 0.569, 0.127, 0.106, 2, light],
    [0.757, 0.546, 0.08, 0.064, 2],
    [0.786, 0.539, 0.046, 0.05, 2],
  ]);
  const tube = (a: Slice[], s = k) => sections(m, a, s, 0.057);
  tube([
    [[0, 0.509, 0.614], 0.108, 0.083, coat, 3],
    [[0, 0.481, 0.701], 0.093, 0.052, cream, 3],
    [[0, 0.479, 0.777], 0.053, 0.038, cream, 3],
  ]);
  if (!far) m.blob(0, 0.521, 0.709, 0.085, 0.019, 0.081, k, 3, 0x632128, 0.16, 3);
  m.blob(0, 0.554, 0.784, 0.049, 0.033, 0.026, k, near ? 4 : 2, ink, 0.17, 2);
  for (const d of sides) {
    const ear = d < 0 ? 4 : 5;
    tube(
      [
        [[d * 0.099, 0.618, 0.564], 0.046, 0.039, shadeBack, ear],
        [[d * 0.133, 0.666, 0.545], 0.043, 0.029, ink, ear],
        [[d * 0.148, 0.714, 0.539], 0.028, 0.02, ink, ear],
        [[d * 0.15, 0.723, 0.54], 0.009, 0.011, ink, ear],
      ],
      far ? 3 : 7,
    );
    if (!far) {
      m.blob(d * 0.136, 0.67, 0.562, 0.029, 0.034, 0.014, k, 3, painted ? 0x78504a : 0xe5b080, 0.024, ear);
      m.blob(d * 0.084, 0.595, 0.716, 0.037, 0.017, 0.024, k, 3, ink, 0, 2);
      m.blob(d * 0.086, 0.592, 0.731, 0.021, 0.01, 0.017, k, 3, painted ? [3.1, 1.64, 0.029] : 0xf0ba41, 0.15, 2);
      m.blob(d * 0.088, 0.592, 0.743, 0.006, 0.01, 0.006, 5, 2, ink, 0.15, 2);
      point(m, [d * 0.032, 0.591, 0.751], [d * 0.14, 0.627, 0.679], [d * 0.066, 0.679, 0.676], [d * 0.113, 0.61, 0.739], shadeBack, 2);
      point(m, [d * 0.032, 0.591, 0.751], [d * 0.131, 0.609, 0.704], [d * 0.113, 0.61, 0.739], [d * 0.088, 0.601, 0.746], ink, 2);
      m.blob(d * 0.04, 0.527, 0.755, 0.058, 0.035, 0.048, k, 3, cream, 0.049, 2);
      point(m, [d * 0.079, 0.514, 0.735], [d * 0.118, 0.532, 0.682], [d * 0.104, 0.54, 0.71], [d * 0.134, 0.504, 0.604], cream, 2);
      tube(
        [
          [[d * 0.06, 0.526, 0.77], 0.018, 0.018, 0xfff1d2, 2],
          [[d * 0.062, 0.48, 0.768], 0.013, 0.012, 0xfff1d2, 2],
          [[d * 0.061, 0.446, 0.753], 0.002, 0.002, cream, 2],
        ],
        5,
      );
      if (near)
        for (let j = 0; j < 3; j++) m.blob(d * (0.048 + 0.012 * j), 0.532 - 0.006 * j, 0.799 - 0.008 * j, 0.004, 0.004, 0.003, 4, 2, ink, 0, 2);
    }
    if (painted)
      for (let i = 0; i < (far ? 3 : 9); i++) {
        const z = 0.53 - 0.039 * i,
          y = 0.691 + 0.033 * Math.sin(i * 0.48),
          x = d * (0.025 + 0.021 * (i % 3));
        point(
          m,
          [x * 0.3, y - 0.079, z + 0.065],
          [x * 1.93, y - 0.07, z],
          [x * 0.4, y - 0.042, z - 0.065],
          [x * 1.2, y + 0.113 - 0.019 * (i % 3), z - 0.138],
          i % 2 ? brick : 0x8a2219,
          1,
        );
      }
  }
  const tail: Slice[] = [
    [[0, 0.563, -0.429], 0.067, 0.068, coat, 6],
    [[0, 0.547, -0.587], 0.052, 0.061, coat, 6],
    [[0, 0.44, -0.709], 0.045, 0.044, coat, 6],
    [[0, 0.342, -0.794], 0.043, 0.046, coat, [6, 7, 0.57]],
    [[0, 0.225, -0.948], 0.043, 0.043, coat, 7],
    [[0, 0.161, -1.085], 0.049, 0.048, shadeBack, [7, 24, 0.7]],
    [[0, 0.149, -1.197], 0.052, 0.055, shadeBack, 24],
    [[0, 0.197, -1.279], 0.061, 0.064, ink, 25],
    [[0, 0.27, -1.293], 0.062, 0.067, ink, 25],
    [[0, 0.323, -1.245], 0.041, 0.046, ink, 25],
    [[0, 0.339, -1.219], 0.021, 0.019, ink, 25],
  ];
  tube(far ? tail.filter((_, i) => i % 2 === 0 || i === 7) : tail, near ? 12 : far ? 3 : 6);
  for (let i = 0; i < 4; i++) {
    const d = sides[i % 2],
      a = 8 + i * 4,
      hind = i >= 2,
      x = d * X,
      z = hind ? -Z : Z;
    const knee = H - (hind ? 0.22 : 0.2),
      hock = knee - (hind ? 0.195 : 0.2),
      paw = hock - (hind ? 0.14 : 0.083);
    const path: Slice[] = [
      [[x * 0.65, H + 0.158, z], 0.062, 0.102, coat, a],
      [[x * 0.94, H + 0.038, z], 0.104, hind ? 0.165 : 0.127, coat, a],
      [[x, H - 0.067, z + 0.012], 0.091, hind ? 0.144 : 0.102, light, a],
      [[x, knee + 0.049, z], 0.065, 0.082, coat, [a, a + 1, 0.21]],
      [[x, knee, z], 0.053, 0.063, light, a + 1],
      [[x, knee - 0.067, z], 0.047, 0.056, light, a + 1],
      [[x, hock + 0.042, z], 0.035, 0.041, coat, [a + 1, a + 2, 0.19]],
      [[x, hock, z], 0.039, 0.053, light, a + 2],
      [[x, paw, z], 0.033, 0.039, light, a + 2],
    ];
    tube(far ? path.filter((_, j) => [1, 4, 7, 8].includes(j)) : path, k);
    m.blob(x, paw + 0.004, z + 0.029, 0.06, 0.036, 0.081, far ? 3 : near ? 9 : 5, near ? 4 : 2, light, 0.015, a + 3);
    if (!far)
      for (let j = -1; j <= 1; j++) {
        m.blob(
          x + j * 0.032,
          paw - 0.007,
          z + 0.08 - 0.012 * Math.abs(j),
          0.023,
          0.025,
          0.047,
          near ? 7 : 4,
          near ? 3 : 2,
          shade(light, 0.86),
          0.03,
          a + 3,
        );
        if (near)
          point(
            m,
            [x + j * 0.032 - 0.009, paw, z + 0.102],
            [x + j * 0.032, paw + 0.011, z + 0.107],
            [x + j * 0.032 + 0.009, paw, z + 0.102],
            [x + j * 0.032, paw - 0.015, z + 0.132 - 0.011 * Math.abs(j)],
            cream,
            a + 3,
          );
      }
  }
  return m;
}

export class Cougar extends PawRig {
  private lift = 0;
  constructor(
    private readonly painted: boolean,
    seed: number,
  ) {
    super();
    this.seed = seed;
    this.phase = seed * 0.317;
    this.finish(pelt(painted, 0), skeleton(), 0.76);
    this.material.uniforms.uRim!.value = 0.23;
    distances(this, (l) => pelt(painted, l), 1.12);
    this.height = 0.77;
    this.radius = 0.95 * 0.42;
    this.headBone = 2;
    this.headOff.set(0, -0.027, 0.204);
  }
  update(dt: number) {
    this.common(dt);
    const r = this.rig,
      R = r.rot,
      O = r.off;
    r.clear();
    const c = this.curve(dt),
      leap = c.name === 'leap',
      claw = c.name === 'claw';
    const t = this.t + this.seed,
      hit = this.flinchX;
    const die = this.dead ? smooth(0, 0.72, this.deadT) : 0,
      life = 1 - die;
    this.lift = T.MathUtils.clamp(this.lift + dt * (this.airborne ? 15 : -11), 0, 1);
    const air = smooth(0, 1, this.lift) * life;
    const catching = air * smooth(0.66, 0.94, c.u);
    const gather = (c.a + (c.name && c.u >= 0.5 && c.u < 0.6 ? 1 - c.s : 0)) * (1 - air);
    const down = gather * (leap ? 1 : 0.46),
      swipe = claw ? c.s : 0;
    const reach = Math.max(air, leap ? c.s : 0);
    const move = smooth(0.03, 1, this.speed) * (1 - down) * (1 - air) * life;
    const run = smooth(2.6, 6.4, this.speed),
      hz = 1.4 + this.speed * 0.393;
    this.phase += dt * hz * move;
    const cycle = tau * this.phase,
      flex = Math.sin(cycle) * move * run;
    // Hips sit back before the shoulders dip. In the air both ends of
    // the spine extend, then the forepaws reach out to catch the landing.
    O[1] = -0.035 * flex - 0.087 * down + 0.028 * reach + 0.008 * Math.sin(2.34 * t) * life - 0.289 * die;
    O[2] = -0.092 * down + 0.053 * reach - 0.073 * swipe;
    R[0] = (0.115 * flex + 0.173 * down - 0.118 * reach + 0.229 * catching - 0.18 * hit) * life;
    R[2] = T.MathUtils.clamp(-this.turn * 0.064, -0.27, 0.27) * life + 1.56 * die;
    O[4] = -0.041 * down + 0.025 * flex - 0.028 * die - 0.034 * swipe;
    R[3] = -0.198 * flex + 0.084 * down + 0.126 * reach + 0.052 * swipe;
    R[4] = T.MathUtils.clamp(this.turn * 0.092, -0.32, 0.32) * life - 0.31 * swipe;
    R[6] =
      -0.205 * down +
      0.116 * reach -
      0.19 * catching +
      0.04 * Math.sin(2 * cycle) * move -
      0.23 * hit +
      0.042 * Math.sin(t * 2.1) * life +
      0.51 * die;
    R[7] = R[4] * 0.45 + 0.12 * Math.sin(t * 0.95) * (1 - move) * life - 0.54 * die;
    R[8] = hit * 0.42;
    R[9] = 0.019 + 0.78 * down + 0.64 * c.s + 0.17 * hit + 0.09 * die;
    for (let j = 0; j < 2; j++) {
      R[12 + j * 3] = 0.12 - 1.36 * gather - 0.42 * reach + 0.27 * Math.pow(Math.max(0, Math.cos(3 * t + j * 2)), 14) * life;
      R[14 + j * 3] = sides[j] * (0.065 - 0.56 * gather);
    }
    // A long taper with a heavy, rounded black tip. Give each joint
    // the same sweep a little later, as the cat changes direction.
    for (let j = 0; j < 4; j++) {
      const b = [6, 7, 24, 25][j] * 3;
      R[b] =
        ([0.18, 0.17, 0.15, -0.12][j] * move +
          [0.173, 0.21, 0.49, 0.18][j] * down +
          0.052 * Math.sin(2 * t - j * 0.84) +
          0.092 * reach +
          0.075 * catching) *
        life;
      R[b + 1] = (0.23 * Math.sin(2.02 * t - j * 0.83) - T.MathUtils.clamp(this.turn * 0.093, -0.18, 0.18)) * life;
    }
    if (this.painted) {
      R[18] += 0.18 * life;
      R[21] += 0.52 * life;
      R[72] += 0.27 * life;
    }
    R[19] += 0.18 * die;
    R[21] -= 0.54 * die;
    R[72] += 0.94 * die;
    r.apply();
    this.plant({ x: X, z: Z, hz, move, run, down, fall: die, acting: !!c.name, reach, swipe, air, catching });
  }
}
