// Far blocks: the static world is built in small pieces (50 m cells of
// props, one instanced batch per scatter kind per cell, the terrain's baked
// chunks) so that what is near can be culled piece by piece. Far off that
// buys nothing and costs a draw a piece, on every pass that draws the world.
// So the pieces are also gathered by block, and a block wholly far enough
// from the camera is drawn as one piece: the same triangles, the same
// material, one draw. Two sizes: 100 m blocks past 75 m, and 200 m blocks
// of them past 150 m. Nothing about the picture changes; only how many calls
// it takes. (A third size, 600 m blocks past 350 m, saved few draws and drew
// far more triangles, since a whole block is drawn even where most of it is
// off screen: it was taken out.)

import { storey } from './cull-logic';

/** The sizes of block, biggest first: side in metres, and how far all of it must be to draw whole. */
export const LEVELS: readonly { size: number; near: number }[] = [
  { size: 200, near: 150 },
  { size: 100, near: 75 },
];
/** The nearest a block is ever drawn whole. */
export const NEAR = 75;

/** The block a piece belongs to at one size, by its centre (and its storey, cull-logic.ts, given its height). */
export function blockKey(x: number, z: number, size: number, y?: number): string {
  return `${Math.floor(x / size)},${Math.floor(z / size)}${y === undefined ? '' : storey(y)}`;
}

/** What one piece of a block would show on its own this frame. */
export interface PieceWant {
  /** Drawn at all (its own cull: distance, the rock). */
  want: boolean;
  /** Seen by the camera (layer 0); false still casts (a mesa top from the mines). */
  sees: boolean;
}

/**
 * Draw a block whole, or look inside it? Whole only when it is far enough
 * (`dist` from the camera to the nearest of it, past `near`) and every
 * piece agrees, so the whole shows exactly what the pieces would: 'whole'
 * (all drawn), 'none' (none drawn), or 'inside'.
 */
export function settle(dist: number, near: number, pieces: readonly PieceWant[]): 'whole' | 'none' | 'inside' {
  if (dist <= near || pieces.length === 0) return 'inside';
  const a = pieces[0]!;
  for (const p of pieces) if (p.want !== a.want || (a.want && p.sees !== a.sees)) return 'inside';
  return a.want ? 'whole' : 'none';
}
