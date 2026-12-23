import { instancePieces } from './instance-pieces';

// The field can change detail while playing. Keep both lighter shapes for
// every piece, plus the closest shape of anything within reach of the roof.
// Plants make permanent meshes during placement. Keep the Halt intact for
// the cart and crane beside the train. Its markers and the hitching rail
// are built once at every level, outside the field.
export const splitPacks = [
  'street', 'wagons', 'lamps', 'lift', 'livery', 'mine', 'mission',
  'paper', 'perdition', 'graves', 'saloon', 'silver',
];
const early = new Set([
  'barrel', 'bench', 'crate', 'lantern', 'street_lamp', 'hitch', 'saddle', 'skull',
  ...instancePieces.values(),
]);

type Piece = { levels: number[][] };
export const later = (name: string, def: Piece) => def.levels.length >= 3 && !early.has(name);

/** Byte runs in pack order, with the original offsets for every other shape. */
export function detailRuns(pieces: Iterable<[string, Piece]>): [number, number][] {
  const runs: [number, number][] = [];
  for (const [name, def] of pieces) {
    if (!later(name, def)) continue;
    const [v, n, i, k] = def.levels[0];
    runs.push([v, n * 16], [i, k * 2]);
  }
  return runs.sort((a, b) => a[0] - b[0]);
}
