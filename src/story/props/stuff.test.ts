import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { keep, take, taken } from './kept';
import { LodeEye, normalsOf } from './lode';
import { ember, fire, flame, glass, metal, paper } from './stuff';

const key = (m: any): string => m.customProgramCacheKey();

describe('the stuff of the close-ups', () => {
  it('has one program for all of a kind, and its own numbers in each', () => {
    const sheet = (): THREE.Texture => Object.assign(new THREE.Texture(), { colorSpace: THREE.NoColorSpace });
    for (const [a, b] of [[glass(1), glass(0xffddaf, 0.5)], [flame(4), flame(5)], [fire(1.7), fire(3)], [ember(1, 2), ember(0xff5a1c, 5)], [paper(sheet()), paper(sheet(), { white: 0.5 })], [metal(), metal({ scale: 0.3 })]]) {
      expect(a).not.toBe(b);
      expect(key(a)).toBe(key(b));
      expect(a.uniforms).not.toBe(b.uniforms);
    }
    const [one, two] = [flame(), flame()];
    one.uniforms.uSeed.value = 18;
    expect(two.uniforms.uSeed.value).toBe(0);
    expect(key(glass())).not.toBe(key(flame()));
  });
});

describe('a piece made before its scene', () => {
  it('is the one the scene gets, once', () => {
    const make = (): { root: THREE.Group } => ({ root: new THREE.Group() });
    const [root] = keep('t', make);
    root!.userData.later = true;
    new THREE.Group().add(root!);
    expect(taken('t')).toBe(false);
    const got = take('t', make);
    expect(got.root).toBe(root);
    expect(got.root.parent).toBe(null);
    expect(got.root.userData.later).toBe(false);
    expect(taken('t')).toBe(true);
    expect(take('t', make).root).not.toBe(root);
    keep('t', make);
    expect(taken('t')).toBe(false);
  });
});

describe('the eye in the wall', () => {
  it('has the normals three would give its lids, however far it is open', () => {
    const eye = new LodeEye();
    for (const t of [7, 8, 9]) {
      eye.open(t);
      for (const lid of eye.root.children.slice(0, 2) as THREE.Mesh[]) {
        const g = lid.geometry;
        normalsOf(g);
        const ours = Float32Array.from(g.attributes.normal!.array);
        g.computeVertexNormals();
        const theirs = g.attributes.normal!.array;
        let off = 0;
        for (let i = 0; i < ours.length; i++) off = Math.max(off, Math.abs(ours[i]! - theirs[i]!));
        expect(off).toBeLessThan(1e-6);
      }
    }
  });
});
