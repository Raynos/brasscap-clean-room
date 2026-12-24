// Where some of the scenes are, for whoever must know before their sets are here (rest.ts): numbers and no more.
import { HOUSES } from '../../world/houses';
import { HAT_LIES } from '../props/hat';

type Spot = { x: number; y: number; z: number };

/** 5. The Deacon's nave, where the drifter stands. */
export const NAVE = { x: 90.4, y: 336.15, z: 219.2, yaw: Math.PI / 2 } as const;
export const inNave = (p: Spot): boolean => p.x > 87.2 && p.x < 98 && Math.abs(p.z - 219.2) < 4 && Math.abs(p.y - NAVE.y) < 1.6;

/** 9. Ma Hobb's landing. */
export const onLanding = (p: Spot): boolean => {
  const w = HOUSES.wharf;
  return p.x > w.x0 - 3 && p.x < w.x1 + 2 && p.z > w.z0 - 9 && p.z < w.z1 + 1 && p.y < w.y + 5 && p.y > w.y - 1;
};

/** 3. Jim, before he is anybody's: where he waits for somebody to come up the street, and where he goes back to (the porch). */
export const WAITS = { x: 231, z: 80 } as const;

/** 4. The wall Jim plays against, and where a hat was laid on the boards before it. */
export const WALL = { x: 238.6, z: 75.2, yaw: -Math.PI / 2 } as const;
export const LAY = { x: 0.45, z: 5.5 } as const;
export function hatLies(g: { terrain: { heightAt(x: number, z: number): number } }): Spot & { yaw: number } {
  const x = WALL.x - LAY.z;
  const z = WALL.z + LAY.x;
  return { x, y: g.terrain.heightAt(x, z) + HAT_LIES, z, yaw: WALL.yaw + 2.5 };
}
