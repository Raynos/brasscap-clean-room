// Where the player's money builds out of doors, and what of it a body walks round. By agreement with who keeps the street:
// places/town-stages.world.test walks every quest's way with all of these up. Pure.

/** A box, in the frame of what stands there: its middle and its half sizes. */
export type Solid = readonly [x: number, y: number, z: number, hx: number, hy: number, hz: number];

export interface Spot {
  x: number;
  z: number;
  yaw: number;
  solids: readonly Solid[];
}

export const SPOTS = {
  /** The pump and trough, long side north to south, the pump at the north end. */
  trough: { x: 223.5, z: 125, yaw: Math.PI / 2, solids: [[0, 0.32, 0, 1.17, 0.35, 0.43], [1.37, 0.6, 0, 0.2, 0.6, 0.2]] },
  /** The town board, facing south. */
  count: { x: 225, z: 129.5, yaw: 0, solids: [[0, 1.2, 0, 1.06, 1.2, 0.08]] },
  /** The clock, its dials north and south, across from the well and clear of the street lamps, which stand 4.5 m and more away. */
  clock: { x: 222, z: 91.2, yaw: 0, solids: [[0, 1.4, 0, 0.36, 1.4, 0.36]] },
  /** The rocket crate, beside the board. */
  fireworks: { x: 222.7, z: 130.2, yaw: 0.3, solids: [[0, 0.3, 0, 0.33, 0.3, 0.3]] },
  /** On the rim, where Amos had his box in the scene (story/sets/rim.ts): far enough back from the rail for the knees of who sits there. */
  bench: { x: 246.9, z: 162.95, yaw: 0, solids: [[0, 0.25, -0.05, 0.85, 0.25, 0.22], [0, 0.6, -0.27, 0.85, 0.42, 0.06]] },
  /** Dandy Jim, in the yard, over the lane from Amos. */
  marker: { x: 147.5, z: 239.3, yaw: -Math.PI / 2, solids: [] },
} as const satisfies Record<string, Spot>;
