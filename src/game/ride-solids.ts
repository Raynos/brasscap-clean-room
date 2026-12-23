// The solids of the things that move in the world (the lift cages and their
// landing blocks, the mission door's bar), apart from their looks, so the game
// (rides.ts, mission.ts), the open-ground check and the tests all build the
// same ones (docs/SAVES.md). Pure Rapier: no scene, no sound.
import { GROUPS_PLATFORM, GROUPS_RAIL, GROUPS_WORLD, RAPIER } from '../physics/physics';
import { HOUSES } from '../world/houses';
import { SHAFTS } from '../world/mines';
import { LONG_DROP } from '../world/places/canyon';

export interface LiftDef {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Floor heights of the stops, bottom first. */
  stops: number[];
  /** Per stop, the open side of the cage: +1 south (+z), -1 north (-z), 0 both. */
  sides: number[];
  /** Top speed, m/s. */
  speed: number;
  /** Height of the sheave above the top stop (where the rope comes from). */
  head: number;
  /** Stop the cage waits at on a new game. */
  start: number;
  /** Save flag that unchains the cage (quests hand it out); absent = free to use. */
  lock?: string;
  /** Save flag that lets the cage be sent DOWN from its top stop (the winding house key); coming up is always free. */
  lockDown?: string;
}

/** Every lift in the zone: the Long Drop, the Powder Hoist and the mine cages. */
export const LIFTS: readonly LiftDef[] = [
  { id: 'long_drop', name: 'The Long Drop', x: LONG_DROP.x, z: LONG_DROP.z, stops: [LONG_DROP.bottom, LONG_DROP.top], sides: [1, -1], speed: 17, lockDown: 'lift_long_drop', head: 7.2, start: 1 },
  // the Hanging Houses' powder hoist: off the lowest deck of the Walk, down to the Landing
  { id: 'houses_hoist', name: 'The Powder Hoist', x: HOUSES.hoist.x, z: HOUSES.hoist.z, stops: [HOUSES.hoist.bottom, HOUSES.hoist.top], sides: [1, -1], speed: 15, head: HOUSES.hoist.head, start: 1 },
  ...SHAFTS.map((s) => ({
    id: s.id,
    name: s.name,
    x: s.x,
    z: s.z,
    stops: s.stops,
    sides: s.stops.map(() => 0),
    speed: s.speed,
    head: s.open ? 9.2 : 4.6,
    start: s.stops.length - 1,
    lock: s.id === 'consolidated_cage' ? 'lift_consolidated' : undefined,
  })),
];

/** The cage's half width (m) and height. */
export const CAGE_HW = 1.2;
export const CAGE_H = 2.5;
/**
 * The two levers, in the cage's own space (its floor at 0): the pin each turns on, x to the west for "up" and
 * to the east for "down", and how far it goes over either side of upright, along z. The hand closes round a grip
 * 32 mm through and 150 mm long, its middle `grip` above the pin: 1.28 m off the floor (agreed with Motion and Scenes).
 */
export const LEVER = { x: 1.04, y: 1.1, z: 0.25, grip: 0.19, swing: (22 * Math.PI) / 180 } as const;
/** The hook over the south-west corner that the cage's lantern hangs from, and how far under it the flame is. */
export const LANTERN = { x: -0.905, y: 2.425, z: 0.905, drop: 0.325 } as const;
/** A landing's block (in the shaft while the cage is away) reaches this far from the shaft's axis, and is this tall. */
export const BLOCK_HW = CAGE_HW + 0.3;
export const BLOCK_H = 1.4;

/**
 * A lift shaft's column: the cage and its landing blocks fill it, by turns.
 * No spot in it is ever open ground (open-ground.ts): which of them is there
 * depends on where the cage stands, and that is not saved (a load always finds
 * the cage at its start stop).
 */
export function inShaft(x: number, z: number, margin = 0): LiftDef | null {
  const r = BLOCK_HW + margin;
  for (const l of LIFTS) if (Math.abs(x - l.x) < r && Math.abs(z - l.z) < r) return l;
  return null;
}

export interface LiftSolids {
  body: RAPIER.RigidBody;
  floor: RAPIER.Collider;
  /** North gate, south gate. */
  gates: RAPIER.Collider[];
  /** One per stop. */
  blocks: RAPIER.Collider[];
}

/** The cage's solids at `y` (its floor), and a block at every landing (enabled: the caller says which are on). */
export function liftSolids(world: RAPIER.World, def: LiftDef, y: number): LiftSolids {
  const HW = CAGE_HW;
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(def.x, y, def.z));
  let grp = GROUPS_PLATFORM;
  const box = (hx: number, hy: number, hz: number, x: number, by: number, z: number) =>
    world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, by, z).setCollisionGroups(grp).setFriction(1), body);
  const floor = box(HW + 0.05, 0.12, HW + 0.05, 0, -0.12, 0);
  // everything above the floor only fences the rider in: the camera looks straight through it
  grp = GROUPS_RAIL;
  box(0.06, 0.6, HW, -(HW - 0.06), 0.6, 0);
  box(0.06, 0.6, HW, HW - 0.06, 0.6, 0);
  box(HW + 0.1, 0.1, HW + 0.1, 0, CAGE_H + 0.15, 0);
  const gates = [box(HW, 0.6, 0.05, 0, 0.6, -(HW - 0.03)), box(HW, 0.6, 0.05, 0, 0.6, HW - 0.03)];
  // at each landing: a block in the shaft while the cage is away
  const blocks = def.stops.map((sy) =>
    world.createCollider(RAPIER.ColliderDesc.cuboid(BLOCK_HW, BLOCK_H / 2, BLOCK_HW).setTranslation(def.x, sy + BLOCK_H / 2, def.z).setCollisionGroups(GROUPS_WORLD)),
  );
  return { body, floor, gates, blocks };
}

/** Is a cage whose floor is at `y` clear of the block at a landing `sy`, rider and all? */
export const blockClear = (y: number, sy: number): boolean => y > sy + BLOCK_H + 0.1 || y < sy - 2.0;

/**
 * Gates and blocks for a cage standing at stop `at` (-1: moving): the open side's gate up, every other landing
 * blocked. A landing the cage is still leaving, or coming in to (its floor at `y`), is not blocked yet: the block
 * would stand in the rider, and the never-stuck watch would lift him out of a cage that is working.
 */
export function syncLiftSolids(s: LiftSolids, def: LiftDef, at: number, y = at >= 0 ? def.stops[at]! : Infinity): boolean[] {
  const side = at >= 0 ? (def.sides[at] ?? 0) : 2;
  // gate 0 is the north side, gate 1 the south
  const shut = [side === 2 || side === 1, side === 2 || side === -1];
  for (let i = 0; i < 2; i++) s.gates[i]!.setEnabled(shut[i]!);
  for (let i = 0; i < s.blocks.length; i++) s.blocks[i]!.setEnabled(at !== i && blockClear(y, def.stops[i]!));
  return shut;
}

/** The door stands across the gate hall here (see places/mission.ts, which builds the wall round it). */
export const MISSION_DOOR = { x: 122, y: 264.9, z: 237.92, half: 1.25, height: 3.2 } as const;

/** The door's bar: solid while the door is shut. */
export function missionDoorBar(world: RAPIER.World): RAPIER.Collider {
  const D = MISSION_DOOR;
  return world.createCollider(RAPIER.ColliderDesc.cuboid(0.12, D.height / 2, D.half).setTranslation(D.x, D.y + D.height / 2, D.z).setCollisionGroups(GROUPS_WORLD));
}

/**
 * Everything above, as a new game boots it (every cage at its start stop, the
 * door shut): for tests and tools, built the way Rides and Mission build it.
 */
export function buildRideSolids(world: RAPIER.World, opts: { doorOpen?: boolean } = {}): { lifts: LiftSolids[]; door: RAPIER.Collider } {
  const lifts = LIFTS.map((d) => {
    const s = liftSolids(world, d, d.stops[d.start]!);
    syncLiftSolids(s, d, d.start);
    return s;
  });
  const door = missionDoorBar(world);
  door.setEnabled(!opts.doorOpen);
  return { lifts, door };
}
