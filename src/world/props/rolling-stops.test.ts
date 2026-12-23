import { expect, it } from 'vitest';
import { MeshBuilder } from '../../chars/build';
import type { Dresser } from '../dress';
import { nearestTrackS, trackFrame } from '../rail';
import { stationEquipment } from './rolling-stops';

it.each([-1, 1] as const)('keeps the boarding strip and station door clear of freight on side %i', side => {
  const halt = side < 0;
  const s = halt ? nearestTrackS(264, 206) : nearestTrackS(317, 478);
  const centre = trackFrame(s);
  const doorX = halt ? -5.1 : 9.9, doorZ = halt ? -0.8 : -0.3;
  const door = {
    x: centre.x + doorX * centre.tz + doorZ * centre.tx,
    z: centre.z - doorX * centre.tx + doorZ * centre.tz,
  };
  const shapes: ((x: number, z: number) => number)[] = [];
  const d: Pick<Dresser, 'place' | 'far' | 'post' | 'solid'> = {
    place(_x, _z, _yaw, build) { build(new MeshBuilder(), 0); },
    far(_range, build) { build(); },
    post(x, _y, z, radius) {
      shapes.push((px, pz) => Math.hypot(px - x, pz - z) - radius);
    },
    solid(x, z, yaw, _y, cx, _cy, cz, hx, _hy, hz) {
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      shapes.push((px, pz) => {
        const dx = (px - x) * c - (pz - z) * sn - cx;
        const dz = (px - x) * sn + (pz - z) * c - cz;
        return Math.hypot(Math.max(0, Math.abs(dx) - hx), Math.max(0, Math.abs(dz) - hz));
      });
    },
  };
  stationEquipment(d as Dresser, s, side);
  expect(shapes).toHaveLength(halt ? 4 : 5);
  const half = halt ? 15.4 : 7.5, edge = side * (halt ? 1.9 : 1.95);
  for (const clearance of shapes) {
    expect(clearance(door.x, door.z)).toBeGreaterThanOrEqual(1.2);
    let min = Infinity;
    for (let z = -half; z <= half; z += 0.1) {
      const frame = trackFrame(s + z);
      min = Math.min(min, clearance(frame.x + edge * frame.tz, frame.z - edge * frame.tx));
    }
    expect(min).toBeGreaterThanOrEqual(1.2);
  }
});
