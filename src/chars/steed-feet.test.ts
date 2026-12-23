// Her hooves plant: while a hoof is down it stays where it landed.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Steed, STEEDS } from './steed';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const GAITS = { walk: 1.9, trot: 4.6, canter: 8.6, gallop: 13 };
/** Pastern bones in hoof order: near fore, off fore, near hind, off hind. */
const PASTERN = [15, 18, 22, 26];

it('draws one skin at each distance within the mare budget', () => {
  const s = new Steed(STEEDS.horse_bay!);
  const lod = s.root.children.find(o => o instanceof THREE.LOD) as THREE.LOD;
  const camera = new THREE.PerspectiveCamera();
  let bytes = s.rig.skeleton.boneMatrices!.byteLength;
  for (const [i, distance] of [4, 16, 38].entries()) {
    camera.position.z = distance;
    camera.updateMatrixWorld();
    lod.update(camera);
    const visible = lod.children.filter(m => m.visible);
    expect(visible).toHaveLength(1);
    const mesh = visible[0] as THREE.SkinnedMesh;
    expect(mesh.skeleton).toBe(s.rig.skeleton);
    const g = mesh.geometry;
    expect(g.index!.count / 3).toBeLessThanOrEqual([18000, 6000, 1500][i]);
    bytes += g.index!.array.byteLength;
    for (const a of Object.values(g.attributes)) bytes += a.array.byteLength;
  }
  expect(bytes).toBeLessThan(3_000_000);
});

/** Metres each planted hoof slides over the ground: the worst in one frame at 60 a second, and over a whole stance. */
export function slide(speed: number, seconds = 5): { frame: number; stance: number; under: number } {
  const s = new Steed(STEEDS.horse_bay!, 1);
  const st = (s as Any).st;
  const bones = (s as Any).rig.bones as THREE.Bone[];
  s.speed = speed;
  const p = new THREE.Vector3();
  const land = [NaN, NaN, NaN, NaN];
  const last = [NaN, NaN, NaN, NaN];
  let frame = 0;
  let stance = 0;
  let under = 0;
  for (let i = 0; i < seconds * 60; i++) {
    s.root.position.z += speed / 60;
    s.update(1 / 60);
    s.root.updateMatrixWorld(true);
    if (i < 60) continue;
    for (let k = 0; k < 4; k++) {
      bones[PASTERN[k]!]!.getWorldPosition(p);
      const c = st.cycle(k);
      if (c < st.gait.duty) {
        if (last[k] === last[k]) frame = Math.max(frame, Math.abs(p.z - last[k]!));
        if (land[k] !== land[k]) land[k] = p.z;
        stance = Math.max(stance, Math.abs(p.z - land[k]!));
        last[k] = p.z;
        under = Math.max(under, 0.15 - p.y);
      } else last[k] = land[k] = NaN;
    }
  }
  return { frame, stance, under };
}

describe('her hooves on the ground', () => {
  for (const [name, speed] of Object.entries(GAITS))
    it(`${name}: a planted hoof slides no more than a millimetre a frame`, () => {
      const r = slide(speed);
      expect(r.frame, JSON.stringify(r)).toBeLessThan(0.001);
      expect(r.stance, JSON.stringify(r)).toBeLessThan(0.02);
    });
});
