import { MeshBuilder, type Col, type Skin } from './build';
import { hide, smooth } from './creature';
import { canineBones } from './creaturesCoyote';
import { sections, sides, tau, type Slice } from './creaturesLod';
import { PawRig } from './creaturesPaws';

/** Its coat, its ears and back, its white, its eyes and nose. */
export type DogCoat = readonly [coat: Col, back: Col, white: Col, eyes: Col];
const STREET: DogCoat = [0xa65326, 0x753615, 0xffedcf, 0x241817];
const { sin } = Math;
function dogCoat([brown, liver, cream, black]: DogCoat) {
  const m = new MeshBuilder();
  const fur = (rows: [number, number, number, number, Skin, Col][], n = 10) =>
    hide(
      m,
      rows.map(([z, y, w, h, skin, col]) => ({ z, y, w, h, skin, col, back: col === brown ? liver : col, belly: cream })),
      n,
    );
  fur([
    [-0.372, 0.461, 0.034, 0.057, 0, brown],
    [-0.304, 0.478, 0.115, 0.126, 0, brown],
    [-0.219, 0.484, 0.137, 0.145, 0, brown],
    [-0.108, 0.489, 0.115, 0.111, [0, 1, 0.22], cream],
    [-0.048, 0.48, 0.117, 0.116, [0, 1, 0.39], cream],
    [0.031, 0.47, 0.124, 0.129, [0, 1, 0.56], brown],
    [0.132, 0.454, 0.144, 0.168, [0, 1, 0.84], brown],
    [0.216, 0.463, 0.147, 0.162, 1, brown],
    [0.294, 0.486, 0.124, 0.14, 1, cream],
    [0.373, 0.536, 0.096, 0.11, [1, 2, 0.48], cream],
    [0.46, 0.572, 0.082, 0.09, 2, cream],
  ]);
  fur([
    [0.334, 0.591, 0.073, 0.072, 2, cream],
    [0.418, 0.596, 0.121, 0.12, 2, brown],
    [0.496, 0.594, 0.121, 0.117, 2, brown],
    [0.557, 0.582, 0.093, 0.081, 2, brown],
    [0.598, 0.55, 0.072, 0.052, 2, cream],
    [0.655, 0.55, 0.049, 0.044, 2, cream],
  ]);
  // A white blaze, pendant ears, dark nose and a glimpse of tongue.
  const tube = (rows: Slice[], n = 6) => sections(m, rows, n);
  tube([
    [[0, 0.708, 0.435], 0.021, 0.013, cream, 2],
    [[0, 0.692, 0.505], 0.031, 0.021, cream, 2],
    [[0, 0.629, 0.551], 0.018, 0.02, cream, 2],
    [[0, 0.585, 0.609], 0.034, 0.014, cream, 2],
  ]);
  m.blob(0, 0.568, 0.655, 0.053, 0.035, 0.032, 8, 3, black, 0.17, 2);
  tube([
    [[0, 0.534, 0.493], 0.074, 0.046, brown, 3],
    [[0, 0.515, 0.578], 0.061, 0.028, cream, 3],
    [[0, 0.51, 0.643], 0.04, 0.022, cream, 3],
  ]);
  m.blob(0, 0.535, 0.604, 0.049, 0.012, 0.063, 6, 2, 0xbd5540, 0.08, 3);
  for (const d of sides) {
    const ear = d < 0 ? 4 : 5;
    tube(
      [
        [[d * 0.062, 0.669, 0.441], 0.047, 0.049, liver, ear],
        [[d * 0.129, 0.662, 0.437], 0.058, 0.04, liver, ear],
        [[d * 0.143, 0.566, 0.416], 0.035, 0.073, liver, ear],
        [[d * 0.136, 0.499, 0.418], 0.017, 0.03, 0x50271b, ear],
      ],
      7,
    );
    m.blob(d * 0.078, 0.612, 0.553, 0.021, 0.023, 0.019, 7, 3, black, 0.22, 2);
    m.blob(d * 0.078, 0.62, 0.57, 0.006, 0.006, 0.004, 4, 2, cream, 0.17, 2);
    m.blob(d * 0.055, 0.551, 0.593, 0.035, 0.042, 0.057, 6, 2, cream, 0.04, 2);
  }
  tube(
    [
      [[0, 0.518, -0.294], 0.044, 0.045, brown, 6],
      [[0, 0.427, -0.45], 0.039, 0.045, brown, 6],
      [[0, 0.376, -0.544], 0.034, 0.036, brown, [6, 7, 0.57]],
      [[0, 0.369, -0.666], 0.034, 0.031, cream, 7],
      [[0, 0.405, -0.781], 0.008, 0.01, cream, 7],
    ],
    8,
  );
  for (let i = 0; i < 4; i++) {
    const a = 8 + 4 * i,
      x = sides[i % 2] * 0.084,
      hind = i >= 2,
      z = hind ? -0.244 : 0.244,
      knee = hind ? 0.26 : 0.28,
      hock = hind ? 0.065 : 0.08,
      paw = hind ? -0.075 : -0.003;
    tube([
      [[x * 0.82, 0.565, z], 0.054, 0.064, brown, a],
      [[x, 0.444, z], hind ? 0.081 : 0.066, hind ? 0.097 : 0.076, brown, a],
      [[x, knee + 0.04, z], 0.042, 0.05, brown, a],
      [[x, knee, z], 0.035, 0.039, cream, [a, a + 1, 0.62]],
      [[x, hock + 0.031, z], 0.024, 0.028, cream, a + 1],
      [[x, hock, z], 0.025, 0.032, cream, a + 2],
      [[x, paw, z], 0.022, 0.025, cream, a + 2],
    ]);
    m.blob(x, paw - 0.005, z + 0.022, 0.043, 0.027, 0.062, 6, 2, cream, 0.02, a + 3);
  }
  return m;
}

/** A street dog has no mob, damage receiver or attack behaviour. */
export class TownDogBody extends PawRig {
  sit = 0;
  sniff = 0;
  wag = 0;
  tilt = 0;
  hide = 0;
  constructor(coat = STREET) {
    super();
    this.finish(dogCoat(coat), canineBones(), 0.85);
    this.root.name = 'Brasscap dog';
    this.root.scale.setScalar(0.8);
    this.headBone = 2;
    this.headOff.set(0, -0.019, 0.21);
  }
  update(dt: number) {
    this.common(dt);
    const r = this.rig,
      R = r.rot,
      O = r.off;
    r.clear();
    const move = smooth(0.06, 1, this.speed),
      run = smooth(3, 6, this.speed),
      hz = 1.63 + this.speed * 0.47;
    this.phase += dt * hz * move;
    const t = this.t,
      phase = this.phase * tau,
      bob = move * sin(2 * phase);
    const { sit, sniff, wag } = this,
      down = 0.78 * sniff + 0.55 * this.hide;
    O[1] = -0.303 * sit - 0.076 * down + 0.015 * bob + 0.004 * sin(t * 3);
    O[2] = -0.044 * sit;
    R[0] = -0.842 * sit + 0.205 * down + 0.044 * move * sin(phase);
    O[4] = -0.045 * down + 0.036 * sniff;
    R[3] = 0.45 * sit + 0.66 * sniff + 0.12 * this.hide - 0.037 * bob;
    R[4] = 0.11 * sin(t * 1.67) * (1 - move);
    R[6] = 0.08 * sit + 0.37 * sniff - 0.26 * this.hide - 0.24 * wag + 0.046 * sin(2 * phase) * move;
    R[7] = 0.22 * sniff * sin(7 * t) + 0.18 * wag * sin(3 * t);
    R[8] = 0.19 * wag * sin(4.2 * t) + this.tilt * (0.34 + 0.046 * sin(2 * t));
    R[9] = 0.064 + 0.235 * wag + 0.096 * move;
    for (let j = 0; j < 2; j++) R[12 + j * 3] = -0.22 * move + 0.31 * bob - 0.3 * this.hide + 0.16 * wag * sin(t * 11 + j);
    R[18] = 0.48 + 0.58 * sit - 0.84 * this.hide + 0.2 * wag + 0.08 * bob;
    R[19] = 0.14 * sin(t * 3) + 0.87 * wag * sin(t * 15);
    R[21] = 0.13 + 0.2 * sin(phase) * move + 0.11 * wag;
    R[22] = 0.14 * sin(t * 3 - 0.7) + 0.52 * wag * sin(t * 15 - 0.7);
    r.apply();
    this.plant({ x: 0.084, z: 0.244, hz, move, run, down: down * 0.39, fall: 0, acting: false, sit });
  }
}
