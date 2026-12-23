import { expect, it } from 'vitest';
import { RUN } from '../../story/chase-logic';
import { getActivity } from '../../game/data/activities';
import { SPAWNS } from '../../game/data/spawns';
import type { Dresser } from '../dress';
import street from '../props/packs/street.json';
import wagons from '../props/packs/wagons.json';
import { ranchCover } from './ranch-cover';

it('walks the race, the chase and the Longrope landing past the two solid pieces, leaving room for a horse', () => {
  const boxes: ((x: number, z: number) => number)[] = [];
  const pieces = { ...street.pieces, ...wagons.pieces };
  ranchCover({
    packs: {
      place(name: 'freight_wagon' | 'trough', x: number, z: number, yaw: number) {
        for (const [cx, , cz, hx, , hz] of pieces[name].solids) {
          const c = Math.cos(yaw),
            s = Math.sin(yaw);
          boxes.push((a, b) =>
            Math.hypot(Math.max(0, Math.abs((a - x) * c - (b - z) * s - cx) - hx), Math.max(0, Math.abs((a - x) * s + (b - z) * c - cz) - hz)),
          );
        }
      },
    },
  } as unknown as Dresser);
  expect(boxes).toHaveLength(2);
  const race = getActivity('act_horse_race')!;
  const route = [race.start, ...race.checkpoints!].map((p) => [p.x, p.z]);
  for (const path of [
    route,
    [...RUN, RUN[0]],
    [
      [436.29, 225.66],
      [437.65, 231],
      [437.55, 237],
      [440, 240],
    ],
  ]) {
    let room = Infinity;
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        [dx, dz] = [path[i][0] - x, path[i][1] - z];
      const n = Math.ceil(Math.hypot(dx, dz) * 10);
      for (let j = 0; j <= n; j++) for (const d of boxes) room = Math.min(room, d(x + (j * dx) / n, z + (j * dz) / n));
    }
    expect(room).toBeGreaterThan(0.6);
  }
  for (const s of SPAWNS.filter((s) => s.id.startsWith('lazy_k.siege_'))) for (const d of boxes) expect(d(s.x, s.z), s.id).toBeGreaterThan(0.42);
});
