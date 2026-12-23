// The marks that say "here": a post with a lit lantern on it, and a hitching rail with a brass
// horseshoe hung from it. Shapes from the packs (art/halt, art/lamps, art/street) for whoever carries
// or instances them; null when the packs did not come, and then the caller's plain shape stands in.
import type * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shapeOf } from './packs';

/** How high the middle of the lantern's glass is, metres. */
export const MARK_LIGHT = 1.46;

export const markPost = (lod: number): THREE.BufferGeometry | null => shapeOf('marker_post', lod);

/** The lantern, stood on the post's shelf (1.21 m up). */
export const markLantern = (lod: number): THREE.BufferGeometry | null => shapeOf('lantern', lod)?.scale(1.25, 1.25, 1.25).translate(0, MARK_LIGHT, 0) ?? null;

const joined = (a: THREE.BufferGeometry | null, b: THREE.BufferGeometry | null): THREE.BufferGeometry | null => a && b && mergeGeometries([a, b], false);

/** Post and lantern as one shape. */
export const lanternPost = (lod: number): THREE.BufferGeometry | null => joined(markPost(lod), markLantern(lod));

/** A rail along x, 2.6 m between its posts, the horseshoe at its middle. */
export const travelRail = (lod: number): THREE.BufferGeometry | null => joined(shapeOf('hitch', lod)?.scale(0.867, 1, 1) ?? null, shapeOf('marker_shoe', lod)?.translate(0, 0.875, -0.07) ?? null);
