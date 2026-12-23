// "At the edge of a gap, dodge becomes jump" (docs/V3-MASTER-PLAN.md section
// 4): is there an edge ahead of him, or a ledge too high to vault that a jump
// would reach? Asked of the solid world, a few rays down.
import type { Physics } from '../physics/physics';

export const GAP = {
  /** Where the ground is felt for, metres ahead. */
  at: [0.45, 0.8, 1.15, 1.5] as readonly number[],
  /** Between one of those and the next (0.35 m on), a fall this deep is an edge and not a slope. */
  edge: 0.8,
  /** A ledge between these heights over his feet is a jump: lower he vaults, higher he cannot. */
  ledge: [1.3, 1.5] as readonly [number, number],
  /** A step up looked past, metres. */
  step: 0.6,
  /** About his height: what rises less than this is a bank or a wall, not a roof over him. */
  over: 2.1,
} as const;

/** An edge or a ledge ahead of feet at `x, y, z` going along `dx, dz` (unit)? */
export function gapAhead(ph: Pick<Physics, 'groundY'>, x: number, y: number, z: number, dx: number, dz: number): boolean {
  let was = y;
  for (const d of GAP.at) {
    const g = ph.groundY(x + dx * d, was + GAP.step, z + dz * d, GAP.step + GAP.edge + 0.7);
    if (g < was - GAP.edge) {
      // nothing below, or the ray began inside a bank or a wall? Asked again from over his head
      if (ph.groundY(x + dx * d, was + GAP.over, z + dz * d, GAP.over + GAP.edge) < was - GAP.edge) return true;
      break;
    }
    was = Math.min(g, was + GAP.step);
  }
  const top = ph.groundY(x + dx * 0.75, y + GAP.ledge[1] + 0.3, z + dz * 0.75, GAP.ledge[1]);
  return top >= y + GAP.ledge[0] && top <= y + GAP.ledge[1];
}
