// Every kind of body's material is put together once here, in node: what is left out of a call is an error
// now and not a black figure in the street.
import { DataTexture } from 'three';
import { vec3 } from 'three/tsl';
import { describe, expect, it } from 'vitest';
import type { FolkFile } from '../chars/folk/file';
import { fleshMaterial, hairMaterial, handles, wearMaterial } from '../chars/folk/mats';
import { litNode, thinNode } from './mat';
import { keyRim } from './rim';

const pic = () => new DataTexture(new Uint8Array(4), 1, 1);
const person = (planes: boolean) => ({ info: { eyes: [[-0.03, 1.68, 0.08], [0.03, 1.68, 0.08]], radius: 0.012, mouth: [0, 1.62, 0.09], planes, look: { hairRoot: [0.1, 0.06, 0.04], hairTip: [0.2, 0.12, 0.08], grey: [0.6, 0.6, 0.6] } }, color: pic(), detail: pic(), locks: pic() }) as unknown as FolkFile;

describe('the edge a low light draws', () => {
  it('says which argument is missing', () => {
    expect(() => (keyRim as (...a: unknown[]) => unknown)(vec3(0, 1, 0), vec3(1))).toThrow(/keyRim.*body/);
    expect(keyRim(vec3(0, 1, 0), vec3(1), vec3(0.5)).isNode).toBe(true);
  });
});

describe("a body's material can be put together", () => {
  it.each([false, true])("a person's (hair in planes: %s)", (planes) => {
    const file = person(planes);
    const h = handles(file.info);
    for (const m of [fleshMaterial(file, h), hairMaterial(file, h, 'phone'), hairMaterial(file, h, 'desktop'), wearMaterial(file, h), wearMaterial(file, h, { caster: true })]) expect(m.isMaterial).toBe(true);
  });

  // the old bodies, beasts, the Queen, weapons, tools: as each asks makeLit for it
  it.each([['old bodies', { wrap: 0.22, rim: 0.55 }], ['beasts', { wrap: 0.2, rim: 0.4 }], ['the Queen', { wrap: 0.12, rim: 0.28 }], ['weapons', { rim: 0.5 }], ['tools', { rim: 0.25 }], ['a crate', { rim: 0.3, grain: true }]])('%s', (_, opts) => {
    const m = litNode(opts) as unknown as { emissiveNode: { isNode: boolean }; colorNode: { isNode: boolean } };
    expect(m.emissiveNode.isNode && m.colorNode.isNode).toBe(true);
  });

  it('and thinned by one mask between bodies that share a handle, so that nobody makes a program of their own in play', () => {
    const [a, b, c] = [{ wrap: 0.22, rim: 0.55 }, { wrap: 0.22, rim: 0.55 }, { rim: 0.3, grain: true }].map((o) => litNode(o) as unknown as { maskNode: unknown });
    const own = c!.maskNode;
    for (const m of [a, b, c]) thinNode(m, true);
    expect(a!.maskNode).toBeTruthy();
    expect(b!.maskNode).toBe(a!.maskNode);
    expect(c!.maskNode).not.toBe(own);
    for (const m of [a, b, c]) thinNode(m, false);
    expect([a!.maskNode, c!.maskNode]).toEqual([null, own]);
  });
});
