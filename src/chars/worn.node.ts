import type { FolkFile } from './folk/file';
import { choice, joined, sources } from './folk/gear';

// The wear mesh now has detachable panels. Join exactly what Folk draws
// before checking seams (including coincident vertices on different pieces).
export function worn(file: Pick<FolkFile, 'info' | 'data'>, level: string) {
  const g = joined(sources(file as FolkFile, level, null, choice({})));
  const weights = g.getAttribute('skinWeight');
  return {
    positions: g.getAttribute('position').array,
    bones: g.getAttribute('skinIndex').array,
    weights: Float32Array.from({length:weights.count*4}, (_,i)=>weights.getComponent(i>>2,i&3)),
    indices: g.index!.array,
  };
}
