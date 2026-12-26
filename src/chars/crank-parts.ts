// Where the parts of a crank gun are, for the model (crank-gun.ts), what is
// screwed to it (fittings.ts) and the hands that work it (crank-hand.ts).
import type { Col, MeshBuilder } from './build';

/** Height of the shaft, and how far off it the barrels stand. The one at the top fires. */
export const SHAFT = 0.036, RING = 0.0275;
export const MUZZLE = 0.53;
/** The crank: where it turns (height, depth), its throw, and how far out from the middle the fist is. */
export const CRANK = { y: 0.03, z: 0.07, r: 0.042, x: 0.114 } as const;
/** The drum: its middle (to the right, back), underside, top, radius. (Small, well back and off to the right: the eye is over the left shoulder of the gun, and sees the barrels go round past it.) */
export const DRUM = { x: -0.022, z: 0.078, y: 0.0845, top: 0.1095, r: 0.053 } as const;
/** The sights stand off to the left, where the eye is: the drum is in the way of any others. */
export const SIGHT = { x: 0.037, y: 0.0805, z: 0.44 } as const;

/** A collar round the shaft with nothing in the middle, so that what turns inside it is seen from the front. */
export function collar(m: MeshBuilder, z0: number, z1: number, inner: number, outer: number, sides: number, col: Col, edge: Col): void {
  m.push().translate(0, SHAFT, 0).rotate(Math.PI / 2, 0, 0);
  m.loft([[z0, inner, edge], [z0, outer, edge], [z1, outer, col], [z1, inner, col]].map(([z, r, c]) =>
    ({ p: [0, z as number, 0], rx: r as number, rz: r as number, col: c as Col, gloss: 0.64 })), sides, false, false, 0.5);
  m.pop();
}
