// Rockfall at the joints between the baked cliff and its apron. Coordinates
// on steep ground refer to the exposed face, not the top of the mesa above it.
import { Rng } from '../../core/noise';
import type { Dresser } from '../dress';
import { levelOf } from '../props/packs';
import { turned } from './furniture';
import { bank, onSlope } from './talus';

type Bed = [x: number, z: number, foot: number, yaw: number, scale: number, wedge?: boolean];

export function fall(d: Dresser, beds: Bed[]): void {
  // No invisible barriers if the pack failed to load.
  if (!d.packs.ready || !levelOf('fall_slab', 2)) return;
  for (const [x, z, y, yaw, s, wedge] of beds) {
    d.packs.place(wedge ? 'fall_wedge' : 'fall_slab', x, z, yaw, y, s, {
      tint: wedge ? [0.32, 0.38, 0.62] : [0.56, 0.61, 0.85],
      bare: true, // rock beds overlap and tilt; a rectangular foot shadow would float
    });
  }
}

// Small fragments get out into the open, in runs broken by sage and bare dirt.
export function skirt(d: Dresser, x: number, z: number, yaw: number, length: number, seed: number): void {
  if (!d.packs.ready || !levelOf('fall_chips', 2)) return;
  const r = new Rng(seed);
  const u = Math.cos(yaw), v = Math.sin(yaw);
  for (let i = 0; i < length; i += 0.68 + r.next() * 0.85) {
    const cross = r.next() ** 2 * 2.4;
    const px = x + i * u + cross * v, pz = z - i * v + cross * u;
    const y = d.ground.heightAt(px, pz);
    const size = (0.72 + r.next() * 0.49) * (1 - cross * 0.23);
    const turn = yaw + r.next() * 1.8 - 0.9;
    const lip = Math.min(y, d.ground.heightAt(px + u * 0.62, pz - v * 0.62), d.ground.heightAt(px - u * 0.62, pz + v * 0.62));
    if (y - lip > 0.22) continue;
    d.packs.place('fall_chips', px, pz, turn, lip - 0.083, size, { tint: 0.27 + r.next() * 0.23, bare: true });
    if (r.next() < 0.26) d.put('sage_c', px, y - 0.08, pz, turn, size, [0.63, 0.76, 0.77]);
  }
}

function widowsBend(d: Dresser): void {
  // The rim disappears into the rock. Leave the footbridge approach and
  // the diagonal out through the gate clear below the western end.
  const fan = bank(d, [
    [[273, 16, 248], [272, 16, 252]],
    [[276, 34.6, 251.2], [274.2, 16.3, 255.9]],
    [[279, 35.1, 255.6], [276.5, 16.3, 259.4]],
    [[282, 34.5, 258.65], [280.4, 16.4, 263.1]],
    [[286, 32.2, 259.61], [284.3, 16.4, 264.95]],
    [[290.8, 29.6, 259.95], [290, 16.3, 265.78]],
    [[295, 26.4, 261.1], [295.3, 16.4, 265.6]],
    [[299.8, 22.8, 261.25], [301, 16.3, 265.2]],
    [[304, 16.2, 260.5], [305, 16.3, 263.2]],
  ], 183);
  fan.stone(2.95, 0.18, 0.80, 1.32, 'fall_slab');
  fan.stone(3.24, 0.46, 0.08, 1.15, 'fall_slab');
  fan.stone(4.85, 0.35, 0.22, 0.86, 'fall_wedge');
  fan.stone(1.73, 0.62, -0.32, 0.74, 'fall_wedge');
  fan.stone(3.78, 0.69, 0.34, 0.77, 'fall_slab');
  fan.stone(5.87, 0.66, -0.38, 0.68, 'fall_slab');
  const green = (name: string, u: number, v: number, yaw: number, size: number) => {
    const { p } = fan.seat(u, v);
    d.put(name, p.x, p.y - 0.12, p.z, yaw, size, [0.35, 0.47, 0.52]);
  };
  green('juniper_a', 2.13, 0.37, -0.9, 1.06);
  green('juniper_b', 6.39, 0.23, 2.5, 0.98);
  green('sage_a', 1.74, 0.51, 0.43, 1.08);
  green('sage_a', 3.46, 0.32, 0.6, 1.34);
  green('sage_c', 3.72, 0.36, 2.3, 1.06);
  green('sage_c', 5.27, 0.67, 0, 1.16);
  green('yucca', 3.72, 0.29, 2.3, 1.26);
  const { p } = fan.seat(2.65, 0.61);
  d.packs.place('pear_1', p.x, p.z, -0.7, p.y - 0.14, 1.3, { solid: false, bare: true });
  skirt(d, 274.9, 258.2, -0.58, 5, 47);
  skirt(d, 289.5, 266.1, -0.08, 8, 192);
  d.put('yucca', 281.2, 16.76, 262.4, 0.9, 1.35);
  d.packs.place('pear_1', 278.4, 260.42, -0.86, 16.76, 1.3, { solid: false });

  // Kit on the river side of the hand-marked tent, outside the walking line.
  d.packs.place('crate_low', 274.5, 269.28, 0.19, undefined, 1.02);
  d.packs.place('crate', 273.63, 269.49, -0.25, undefined, 0.55);
  d.far(48, () => d.place(272.61, 269.82, -1.22, m => {
    m.rod([-0.4, 0.165, 0], [0.4, 0.165, 0], 0.17, 0.17, 9, 0x526243);
    for (const x of [-0.24, 0.24]) m.rod([x, 0.165, 0], [x + 0.045, 0.165, 0], 0.179, 0.179, 9, 0x482a24);
    m.translate(0.62, 0, 0.16);
    turned(m, [[0.115, 0], [0.15, 0.05], [0.15, 0.19], [0.16, 0.2, 0x25223c]], 9, 0xffefce, 0.45);
    m.cyl(0, 0.2, 0.215, 0, 0.142, 0.142, 9, 0x251924);
  }));
}

// Each fracture sends a tongue of small fragments down the existing slope.
// Fall lines are hand placed to finish above trails, fence lines and graves.
type Run = [x: number, z: number, toeX: number, toeZ: number, angle: number, size: number, wedge?: boolean];

function ribs(d: Dresser, seed: number, runs: Run[]): void {
  const r = new Rng(seed);
  for (const [x, z, tx, tz, yaw, size, wedge] of runs) {
    onSlope(d, x, z, r, yaw, size, wedge ? 'fall_wedge' : 'fall_slab');
    const w = Math.hypot(tx - x, tz - z);
    const ux = (tz - z) / w, uz = (x - tx) / w;
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.55 + r.range(-0.21, 0.21)) / 5;
      const spread = r.range(-1, 1) * (1.1 + t);
      const a = x + (tx - x) * t + spread * ux;
      const b = z + (tz - z) * t + spread * uz;
      onSlope(d, a, b, r, r.range(-1.25, 1.25), r.range(0.87, 1.19) * (1.23 - 0.74 * t), 'fall_chips');
    }
  }
}

export function buildScree(d: Dresser): void {
  widowsBend(d);
  // Anvil Butte. The ranch trail passes west of the four broken beds.
  ribs(d, 42, [
    [435.22, 281.33, 432.47, 282.1, -0.26, 0.92],
    [434.41, 285.81, 432.05, 286.55, 0.65, 0.69, true],
    [435.68, 288.27, 431.78, 287.41, 0.28, 1.13],
    [433.78, 294.13, 431.31, 294.75, -0.21, 0.64],
  ]);
  // The Needles, past the sign at the eastern trailhead.
  ribs(d, 154, [
    [438.61, 50.3, 436.89, 51.27, -0.26, 0.76, true],
    [439.1, 56.35, 436.4, 56.4, -0.22, 0.82],
    [438.82, 59.4, 436.9, 59.54, 0.6, 0.58],
    [442.75, 61.64, 439.3, 63.28, -0.29, 0.9],
  ]);
  // The high rim. A bare stretch of sand between the two falls.
  ribs(d, 247, [
    [355.12, 434.88, 353.05, 431.04, 0.17, 1.14],
    [351.21, 433.67, 350.4, 432.37, -0.53, 0.55, true],
    [345.04, 435.34, 346.1, 432.6, 0.28, 1.02],
    [340.3, 434.13, 341.1, 432.9, -0.82, 0.79],
    [335.03, 435.78, 333.74, 432.86, -0.16, 0.74, true],
  ]);
  // The Preacher, above Boot Hill's southwest spoke.
  ribs(d, 83, [
    [34.99, 282.49, 36.02, 280.77, 0.41, 0.89],
    [38.21, 283.24, 38.55, 281.91, -0.41, 0.59, true],
    [42.56, 286.75, 44.28, 284.62, 0.24, 1.05],
    [45.48, 290.76, 47.02, 289.96, -0.58, 0.68],
  ]);
  // Rattlesnake Gulch, in the bend before the road bridge.
  ribs(d, 76, [
    [365.76, 369.07, 368.41, 366.88, -0.22, 1.07],
    [369.11, 372.93, 371.79, 370.92, 0.65, 0.77, true],
    [373.44, 377.03, 376.12, 375.44, 0.24, 1.12],
    [375.74, 381.7, 378.8, 380.9, -0.41, 0.84],
  ]);

  // Two abrupt ledges. The last row is sunk in the wash. Preserve the
  // natural drop of the valley along each toe, including at its two ends.
  const ledge = (sections: [x: number, z: number, high: number, toe: number][], seed: number) =>
    bank(d, sections.map(([x, z, high, toe]) => [[x, high, z], [x, d.ground.heightAt(x, toe + 1.9) - 0.52, toe]]), seed);

  const narrows = ledge([
    [418, 101.6, 21.2, 103.4], [421, 99.1, 28.4, 104.4], [425, 98.4, 32.5, 105.7],
    [429.5, 98.6, 31, 106.8], [433, 98.2, 26.8, 105.1], [437, 98.9, 23, 103.4], [440, 101, 19.2, 102.7],
  ], 95);
  narrows.stone(1.64, 0.44, 0.29, 1.14, 'fall_slab');
  narrows.stone(2.71, 0.58, -0.54, 0.73, 'fall_wedge');
  narrows.stone(3.36, 0.29, 0.42, 1.24, 'fall_slab');
  narrows.stone(4.36, 0.6, -0.23, 0.91, 'fall_slab');

  const draw = ledge([
    [181, 165, 155, 168.1], [185, 163.5, 163, 169.7], [189, 164.7, 168.7, 171.5],
    [193.7, 165.5, 167.3, 173.6], [197, 167.4, 165.3, 174.6], [201, 169.2, 160.1, 175.8], [205, 173.4, 146.2, 176.1],
  ], 96);
  draw.stone(1.32, 0.49, -0.16, 0.83, 'fall_slab');
  draw.stone(2.76, 0.41, 0.35, 1.23, 'fall_slab');
  draw.stone(3.39, 0.7, -0.21, 1.02, 'fall_wedge');
  draw.stone(4.72, 0.61, 0.24, 1.15, 'fall_slab');
}
