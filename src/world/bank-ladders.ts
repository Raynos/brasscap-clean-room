// Ways out of the Sorrow. All along it the banks have a band four metres high
// too steep to walk, and whoever went in at Rosa's had to wade to Perdition to
// get out. So people have leaned ladders on the banks: here is where. Pure
// data, not read by the bake; places/banks.ts builds them, game/ladders.ts
// climbs them, and bank-ladders.world.test.ts walks from the water to the top.
import { LADDERS, type Ladder } from './houses';
import type { P3 } from './spline';

/** A ladder that leans: `over` is how far its head lies from its foot, m along x and z. */
export interface Leaning extends Ladder {
  over: readonly [number, number];
}

const SPOTS: readonly (readonly [id: string, foot: P3, head: P3])[] = [
  // under Rosa's camp, both ways off the point
  ['rosa', [325.8, 12.0, 288.0], [328.2, 16.13, 289.8]],
  ['rosa_up', [331.8, 11.74, 282.0], [334.8, 15.45, 282.6]],
  // the south bank, down-river from her
  ['south_1', [301.8, 12.54, 306.0], [304.2, 15.93, 307.8]],
  ['south_2', [275.4, 11.75, 318.0], [278.4, 15.74, 319.2]],
  ['south_3', [159.6, 11.98, 336.0], [156.0, 16.4, 337.8]],
  // the north bank, from the Halt's side
  ['north_1', [298.2, 12.57, 274.8], [297.0, 15.24, 273.0]],
  ['north_2', [270.0, 12.47, 289.2], [269.4, 15.15, 286.8]],
  ['north_3', [222.0, 12.43, 300.6], [220.2, 16.58, 299.4]],
  ['north_4', [178.8, 12.57, 310.2], [177.0, 17.04, 307.8]],
  // up-river
  ['up_1', [349.8, 12.12, 252.6], [351.0, 15.17, 255.0]],
  ['up_2', [318.6, 12.48, 252.6], [317.4, 15.5, 250.2]],
  ['up_3', [333.0, 12.44, 198.6], [331.2, 15.2, 196.8]],
  ['up_4', [366.0, 12.38, 140.4], [364.2, 16.28, 139.8]],
  ['up_5', [397.8, 11.97, 150.0], [400.2, 16.55, 151.8]],
];

export const BANK_LADDERS: readonly Leaning[] = SPOTS.map(([id, foot, head]) => {
  const [dx, dz] = [head[0] - foot[0], head[2] - foot[2]];
  const L = Math.hypot(dx, dz);
  // (he goes up a hand off the rungs, and steps off half a metre past the head)
  const out = 0.34;
  return {
    id: `bank_${id}`,
    x: foot[0] - (dx / L) * out,
    z: foot[2] - (dz / L) * out,
    y0: foot[1],
    y1: head[1],
    yaw: Math.atan2(dx, dz),
    bottom: foot,
    top: [head[0] + (dx / L) * 0.5, head[1], head[2] + (dz / L) * 0.5],
    over: [dx, dz],
  };
});

/** Every ladder there is to climb. */
export const CLIMBABLE: readonly (Ladder & { over?: readonly [number, number] })[] = [...LADDERS, ...BANK_LADDERS];

/** Where on it the climber is with his boots at `y`. */
export function along(l: Ladder & { over?: readonly [number, number] }, y: number): [x: number, z: number] {
  if (!l.over) return [l.x, l.z];
  const u = Math.min(1, Math.max(0, (y - l.y0) / (l.y1 - l.y0)));
  return [l.x + l.over[0] * u, l.z + l.over[1] * u];
}
