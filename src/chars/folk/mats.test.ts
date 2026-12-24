// People share their programs: what tells one from another is read from their own handles as they are drawn.
import { DataTexture } from 'three';
import { expect, it } from 'vitest';
import type { FolkFile } from './file';
import { fleshMaterial, hairMaterial, handles, wearMaterial } from './mats';

const pic = () => new DataTexture(new Uint8Array(4), 1, 1);
const person = (n: number, more = {}) => ({
  info: { eyes: [[-0.03, 1.6 + n, 0.08], [0.03, 1.6 + n, 0.08]], radius: 0.012, mouth: [0, 1.62, 0.09], look: { hairRoot: [n, 0, 0], hairTip: [0, n, 0], grey: [0, 0, n] }, ...more }, color: pic(), detail: pic(), locks: pic(),
}) as unknown as FolkFile;
const made = (f: FolkFile): any[] => {
  const h = handles(f.info);
  return [fleshMaterial(f, h), hairMaterial(f, h, 'none'), hairMaterial(f, h, 'phone'), wearMaterial(f, h), wearMaterial(f, h, { caster: true })];
};

it('two people have one set of nodes, and each their own numbers and pictures', () => {
  const file = [person(0.1), person(0.2, { brim: { y: 0.1, z: 0, rx: 0.2, rz: 0.2 } })];
  const [a, b] = file.map(made) as [any[], any[]];
  a.forEach((m, i) => expect(b[i].customProgramCacheKey()).toBe(m.customProgramCacheKey()));
  expect(a[0].uniforms.eye0.value.y).not.toBe(b[0].uniforms.eye0.value.y);
  expect([a[0].uniforms.brimmed.value, b[0].uniforms.brimmed.value]).toEqual([0, 1]);
  expect(b[0].uniforms.face.value).toBe(file[1]!.color);
  expect(b[1].uniforms.locks.value).toBe(file[1]!.locks);
});

it('a program reads the picture of whoever is drawn', () => {
  const a = person(0.1), b = person(0.2);
  const [flesh] = made(a), [other] = made(b);
  const pictures: any[] = [];
  flesh.colorNode.traverse((n: any) => n.isTextureNode && n.getUpdateType() === 'object' && pictures.push(n));
  expect(pictures.length).toBeGreaterThan(0);
  for (const m of [other, flesh]) for (const n of pictures) {
    n.update({ object: { material: m } });
    expect([m.uniforms.face.value, m.uniforms.lines.value]).toContain(n.value);
  }
});

it('scrollwork is written only for somebody who has it', () => {
  const plain = made(person(0.1))[3], braided = made(person(0.1, { braid: [1, 0.8, 0.2] }))[3];
  expect(braided.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey());
});
