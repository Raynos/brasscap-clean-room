// Rockfall at the joints between the baked cliff and its apron. Coordinates
// on steep ground refer to the exposed face, not the top of the mesa above it.
import { Rng } from '../../core/noise';
import type { Dresser } from '../dress';
import { levelOf } from '../props/packs';
import { turned } from './furniture';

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
    d.packs.place('fall_chips', px, pz, turn, lip - 0.045, size, { tint: 0.6 + r.next() * 0.48, bare: true });
    if (r.next() < 0.26) d.put('sage_c', px, y - 0.08, pz, turn, size, [0.63, 0.76, 0.77]);
  }
}

export function widowsBend(d: Dresser): void {
  // The high ledges key into the rising east face. The low row stops well
  // short of the route from the north-east gate to the footbridge.
  fall(d, [
    [278.9, 254.7, 29.4, -0.61, 1.72], [281.5, 256.75, 26.92, 2.51, 1.43],
    [283.2, 258.93, 24.85, -0.27, 1.27, true], [285.6, 259.3, 23.42, -0.42, 1.18, true], [293.8, 261.92, 18.06, 0.23, 1.16],
    [297.5, 262.11, 17.7, 0.44, 0.91, true],
    [277.1, 253.9, 25.7, -0.32, 2.22, true], [279.8, 256.1, 24.7, -0.94, 1.76],
    [280.5, 257.7, 21.51, -1.1, 1.84, true], [284.2, 258.9, 21.93, 0.28, 1.45],
    [287.5, 260.3, 19.4, -0.35, 1.5], [291.1, 260.65, 18.46, -0.04, 1.36, true],
    [276.7, 253.6, 22.5, -0.95, 1.7], [278.3, 255.2, 20.1, -0.39, 1.6, true],
    [279.7, 257.8, 19.3, -0.63, 1.7], [283.4, 259.8, 18.4, 0.24, 1.55, true],
    [275, 254, 16.6, -0.78, 1.29, true], [277.1, 257, 16.5, -1.27, 1.21],
    [280.5, 259.9, 16.58, -0.51, 1.18], [284.3, 261.4, 16.61, 0.17, 1.12],
    [287.9, 262.2, 16.76, 0.54, 0.69, true], [291, 262.4, 16.82, -0.35, 0.94],
    [295, 263.1, 16.73, 0.32, 0.78], [298.5, 263.2, 16.68, -0.5, 0.54, true],
  ]);
  skirt(d, 274.9, 258.2, -0.58, 9, 47);
  skirt(d, 282.5, 262.9, -0.08, 18, 192);
  d.put('mesquite_c', 279.6, 26.93, 259.23, -0.9, 1.02, [0.59, 0.7, 0.64]);
  d.put('mesquite_b', 296.75, 19.79, 262.72, 2.5, 0.85, [0.62, 0.72, 0.69]);
  d.put('sage_a', 282.45, 29.36, 259.5, 0.6, 1.34);
  d.put('sage_c', 283.5, 29.26, 259.8, 2.3, 0.92);
  d.put('yucca', 278.2, 27.46, 257.6, 2.3, 1.26);
  d.packs.place('pear_1', 281.57, 260.44, -0.7, 25.99, 1.35, { solid: false });
  d.packs.place('fall_chips', 281.74, 259.34, -0.84, 28.84, 1.05, { bare: true });
  d.packs.place('fall_chips', 285.2, 260.54, -0.05, 25.38, 1.16, { bare: true });
  d.packs.place('fall_chips', 290.35, 262, -0.4, 21.32, 0.97, { bare: true });
  d.packs.place('fall_chips', 284, 261.17, 0.46, 23.98, 1.09, { bare: true });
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
