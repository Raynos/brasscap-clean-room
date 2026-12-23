import type { BufferAttribute } from 'three';

// The whole live prefix was rewritten. Replace any pending range from a
// skipped draw. Nothing outside the prefix will be read before its next write.
export function changedPrefix(a: BufferAttribute, count: number): void {
  if (count === 0) return;
  a.clearUpdateRanges();
  a.addUpdateRange(0, count * a.itemSize);
  a.needsUpdate = true;
}
