// Who stands inside the dungeons. Unlike the outdoor camps (spawns.ts) these
// are under rock or on top of a butte, so every point carries its own feet
// height; places come from the dungeon's plan (world/mission.ts and friends).
//
// Yaw: 0 faces south (+z), PI/2 east (+x).
import type { SpawnDef } from '../mobs/mobs';

type P = [x: number, y: number, z: number, yaw: number];

function band(camp: string, def: string, at: P[], extra: Partial<SpawnDef> = {}): SpawnDef[] {
  return at.map(([x, y, z, yaw], i) => ({ id: `${camp}.${i}`, def, x, z, y, yaw, camp, ...extra }));
}

const ACO = 'acolyte';
/** The flock are gone for good once the bell is silenced. */
const FLOCK = { unlessFlag: 'mission:bell_silenced' };

/** The Mission of the Brass Bell: up the Penitents' Stair, room by room, to the Deacon in the nave. */
export const MISSION_SPAWNS: SpawnDef[] = [
  // two on the first flight, where the stair turns south
  ...band('mission.stair_low', ACO, [[114.0, 269.1, 242.6, 2.8], [112.4, 270.7, 246.6, 2.6]], FLOCK),
  // the landing under the south slit
  ...band('mission.south_slit', ACO, [[95.5, 279.9, 258.0, 1.6], [91.9, 281.4, 259.9, 1.5]], FLOCK),
  // the Ossuary: four at their devotions under the candle wheel
  ...band('mission.ossuary', ACO, [[75.6, 291.0, 238.2, -1.6], [72.0, 291.0, 239.2, 1.6], [75.2, 291.0, 244.4, -1.6], [71.4, 291.0, 244.0, 1.2]], FLOCK),
  // the north flight
  ...band('mission.north_flight', ACO, [[80.7, 300.5, 216.0, -1.1], [84.9, 302.4, 214.2, -1.3]], FLOCK),
  // the Cistern: where they sleep
  ...band('mission.cistern', ACO, [[87.6, 325.6, 247.4, 1.2], [96.6, 325.6, 247.2, -1.2], [92.0, 325.6, 249.8, 3.1]], FLOCK),
  // on top: round the cloister brazier, and round the fire in the atrium
  ...band('mission.cloister', ACO, [[94.4, 336.1, 235.2, -1.9], [90.2, 336.1, 236.6, 2.4], [93.0, 336.1, 231.6, -0.3]], FLOCK),
  ...band('mission.atrium', ACO, [[70.2, 336.1, 228.2, 2.0], [74.2, 336.1, 229.0, -2.2], [73.4, 336.1, 224.6, -0.4]], FLOCK),
  // the nave: the Deacon before the altar, two of his own in the pews
  ...band('mission.nave', ACO, [[88.6, 336.1, 216.6, -1.57], [88.6, 336.1, 221.8, -1.57]], FLOCK),
  { id: 'mission.deacon', def: 'boss_deacon', x: 95.2, z: 219.2, y: 336.4, yaw: -Math.PI / 2, camp: 'mission.nave', respawn: 0, unlessFlag: 'mission:bell_silenced' },
];

export const DUNGEON_SPAWNS: SpawnDef[] = [...MISSION_SPAWNS];
