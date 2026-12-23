// A made plant has a root that goes under the ground. Dresser.put sinks one that stands on a slope until all of it is
// covered, but one that hangs over an edge it leaves alone, and scatter.ts keeps plants off those spots. This is the
// two of them together: nobody finds a tree with its foot in the air.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Dresser, type Apron } from '../dress';
import { hasBake } from '../heightfield.node';
import { headlessWorld } from '../headless.node';
import { levelOf, PIECES } from './packs';

/** What of a loose piece goes under the ground, the same as Dresser.kind takes it from a scattered one. */
function rootOf(name: string): number[] {
  const l = levelOf(name, 0)!;
  const { lo, hi } = PIECES.get(name)!;
  const out: number[] = [];
  for (let i = 0; i < l.n; i++) {
    const p = [0, 1, 2].map((k) => lo[k]! + ((hi[k]! - lo[k]!) * l.u16[i * 8 + k]!) / 65535);
    if (p[1]! < -0.1) out.push(...p);
  }
  return out;
}

/** How high the rockfalls laid over the land reach at a spot (places/talus.ts); `heightAt` knows only the land. */
function laidAt(aprons: readonly Apron[], x: number, z: number): number {
  let top = -Infinity;
  for (const { pos, index } of aprons) {
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
      const [ux, uz] = [pos[b]! - pos[a]!, pos[b + 2]! - pos[a + 2]!];
      const [vx, vz] = [pos[c]! - pos[a]!, pos[c + 2]! - pos[a + 2]!];
      const area = ux * vz - uz * vx;
      if (Math.abs(area) < 1e-9) continue;
      const s = ((x - pos[a]!) * vz - (z - pos[a + 2]!) * vx) / area;
      const t = (ux * (z - pos[a + 2]!) - uz * (x - pos[a]!)) / area;
      if (s < 0 || t < 0 || s + t > 1) continue;
      top = Math.max(top, pos[a + 1]! + s * (pos[b + 1]! - pos[a + 1]!) + t * (pos[c + 1]! - pos[a + 1]!));
    }
  }
  return top;
}

interface Kinds {
  kinds: Map<string, { root?: number[]; cells: Map<string, { m: ArrayLike<number> }> }>;
}

it.skipIf(!hasBake())('no made plant stands with its root in the air', async () => {
  // (the plants are modelled into the cells at the end: looked at just before that)
  const plants: { name: string; m: THREE.Matrix4; root: number[] }[] = [];
  let aprons: readonly Apron[] = [];
  const finish = Dresser.prototype.finish;
  Dresser.prototype.finish = function (this: Dresser, ...a: Parameters<typeof finish>) {
    for (const [name, k] of (this as unknown as Kinds).kinds) {
      // (a timber set stands in a gallery, where the ground over it says nothing)
      if (!k.root?.length || name === 'mine_set') continue;
      for (const { m } of k.cells.values()) for (let i = 0; i < m.length; i += 16) plants.push({ name, m: new THREE.Matrix4().fromArray(m, i), root: k.root });
    }
    for (const p of this.packs.placed) if (p.name.startsWith('saguaro')) plants.push({ name: p.name, m: p.m, root: rootOf(p.name) });
    aprons = this.aprons;
    return finish.apply(this, a);
  };
  try {
    const w = await headlessWorld();
    const p = new THREE.Vector3();
    const count: Record<string, number> = {};
    const bare: string[] = [];
    for (const { name, m, root } of plants) {
      count[name] = (count[name] ?? 0) + 1;
      let gap = -Infinity;
      for (let i = 0; i < root.length; i += 3) {
        p.fromArray(root, i).applyMatrix4(m);
        const over = p.y - w.heightAt(p.x, p.z);
        if (over > gap) gap = Math.max(gap, over > 0 ? Math.min(over, p.y - laidAt(aprons, p.x, p.z)) : over);
      }
      if (gap > 0) bare.push(`${name} at ${m.elements[12]!.toFixed(2)}, ${m.elements[14]!.toFixed(2)}: ${(gap * 100).toFixed(0)} cm`);
    }
    if (process.env.ROOTS) console.log(JSON.stringify(count), bare.length, '\n' + bare.join('\n'));
    // (it did look at them: the packs are there, and the kinds have roots)
    expect(plants.length).toBeGreaterThan(300);
    expect(bare).toEqual([]);
  } finally {
    Dresser.prototype.finish = finish;
  }
}, 120_000);
