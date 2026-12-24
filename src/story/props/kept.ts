// What a scene is built of, made before it (game/samples.ts), a piece at a time while the drifter walks: all of it made as
// the scene began was a quarter of a second in one frame on a phone. A scene that nobody was ready for makes its own.
import type { Object3D } from 'three';

type Piece = Object3D | { readonly root: Object3D } | { readonly mesh: Object3D };
const rootOf = (p: Piece): Object3D => ('root' in p ? p.root : 'mesh' in p ? p.mesh : p);
const lying = new Map<string, Piece>();
const gone = new Set<string>();

/** Make this piece now, if none lies ready: `make` as the scene itself has it. */
export function keep<T extends Piece>(name: string, make: () => T): Object3D[] {
  let p = lying.get(name);
  if (!p) lying.set(name, (p = make()));
  gone.delete(name);
  return [rootOf(p)];
}

/** It was made ready, and a scene has it: the next one that wants such a piece needs another. */
export const taken = (name: string): boolean => gone.has(name);

/** The piece that lies ready, or a new one. It is the scene's own from here on. */
export function take<T extends Piece>(name: string, make: () => T): T {
  const p = lying.get(name) as T | undefined;
  if (!p) return make();
  lying.delete(name);
  gone.add(name);
  const root = rootOf(p);
  root.removeFromParent();
  root.userData.later = false;
  return p;
}
