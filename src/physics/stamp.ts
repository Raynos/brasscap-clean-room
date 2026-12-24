// Brasscap's world stamp (docs/SAVES.md): world-stamp.ts over everything that
// stands solid at boot, plus the baked rock.
//
// The rock is streamed in around the drifter, so its built colliders depend on
// where he stands: they are left out of the collider pass and the bake itself
// (every chunk's vertices and triangles, built or not) goes in as a digest
// instead, with the height map the game samples for spots and posts.
// Take it once, right after buildWorld and before a save is read.
import { APRON, ZONE } from '../world/layout';
import type { Physics } from './physics';
import { stamping, worldStamp, type StampCollider, type StampField, type StampWorld } from './world-stamp';

/** Bump only to throw every saved position out on purpose (the world stamp does it by itself). */
export const STAMP_SALT = 'brasscap-1';

export interface StampRock {
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
}

/** 16 hex digits over every baked chunk, in bake order, to the centimetre. */
export function rockDigest(chunks: readonly StampRock[]): string {
  let a = 0x811c9dc5 | 0;
  let b = 0x01000193 ^ 0x5bd1e995;
  const int = (v: number) => {
    v |= 0;
    a = Math.imul(a ^ v, 0x01000193);
    b = Math.imul(b ^ ((v << 7) | (v >>> 25)), 0x5bd1e995) ^ (b >>> 15);
  };
  int(chunks.length);
  for (const c of chunks) {
    int(c.positions.length);
    for (let i = 0; i < c.positions.length; i++) int(Math.round(c.positions[i]! * 100));
    int(c.indices.length);
    for (let i = 0; i < c.indices.length; i++) int(c.indices[i]!);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

/** The stamp of the world `physics` holds now, its rock and its height map. */
export function brasscapStamp(physics: Physics, heightAt: (x: number, z: number) => number, salt = STAMP_SALT, rock = rockDigest(physics.terrainChunks)): string {
  // the streamed rock is hashed from the bake; people move; neither is a static collider of the world
  const skip = (c: StampCollider) => {
    const h = (c as unknown as { handle: number }).handle;
    return physics.terrainHandles.has(h) || physics.people.has(h);
  };
  return worldStamp(physics.world as unknown as StampWorld, { skip, salt: `${salt}:rock:${rock}`, fields: fieldsOf(heightAt) });
}
const fieldsOf = (sample: (x: number, z: number) => number): StampField[] => [{ minX: -APRON, maxX: ZONE + APRON, minZ: -APRON, maxZ: ZONE + APRON, n: 128, sample }];

/**
 * The same stamp, taken in slices of `solids` alone: what the world is made of, where the game that goes on meanwhile
 * has stood things up of its own (game/late-world.ts). None of them may be taken down until it is done.
 */
export const stampingOf = (solids: readonly unknown[], heightAt: (x: number, z: number) => number, rock: string, salt = STAMP_SALT): Generator<void, string> =>
  stamping({ colliders: { forEach: (f) => (solids as StampCollider[]).forEach(f) } }, { salt: `${salt}:rock:${rock}`, fields: fieldsOf(heightAt) });
