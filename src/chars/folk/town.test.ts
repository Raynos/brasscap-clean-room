// The people with no name: everybody the game asks for can be put together from the wardrobe that ships, neighbours are no twins, and
// nobody costs more than the gangs' bodies do.
import { readFileSync, statSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { TOWNSFOLK_LOOKS } from '../../game/rpg/townlife-logic';
import { BOXES, clothes, COACH } from '../../story/passengers';
import { NINE } from '../../story/sets/nine';
import type { HumanLook } from '../humanoid';
import { LOOKS, lookFor } from '../looks';
import { floats, unpack, view } from './file';
import { CROWD_STEPS, Foe, Gang, type GangInfo } from './foe';
import { DYES } from './mats';
import { dressed, manner } from './town';

const path = 'public/people/town.gang';
let gang: Gang, info: GangInfo, data: ArrayBuffer;
beforeAll(async () => {
  const b = readFileSync(path);
  const f = await unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  info = f.info as unknown as GangInfo;
  data = f.data;
  gang = new Gang(info, data);
});

const walkers = Array.from({ length: 40 }, (_, i) => ({ look: lookFor(TOWNSFOLK_LOOKS[i % TOWNSFOLK_LOOKS.length]!), seed: 401 + i * 23, vary: true }));
const riders = [...COACH, ...BOXES[0]!, ...BOXES[1]!].map((p) => ({ look: clothes(p), seed: p.lamp, vary: false }));
const nine = NINE.map((s, i) => ({ look: s.look, seed: 60 + i, vary: false }));
const plain = ['townsman_a', 'townsman_b', 'townswoman_a', 'townswoman_b', 'miner'].map((k, i) => ({ look: LOOKS[k]! as HumanLook, seed: i, vary: false }));
const wear = (w: { look: HumanLook; seed: number; vary: boolean }) => dressed(info, w.look, w.seed, w);

describe('the wardrobe', () => {
  it('dresses everybody whole: a face, hands, something above, something below, something on the feet', () => {
    for (const w of [...walkers, ...riders, ...nine, ...plain]) {
      const s = wear(w);
      const names = s.wears.map((x) => x.split('@')[0]!);
      for (const x of s.wears) expect(`mid.${s.body}.${x}` in info.pieces || `mid.man.${x}` in info.pieces, `${s.body} ${x}`).toBe(true);
      const has = (r: RegExp) => expect(names.some((n) => r.test(n)), `${r} in ${manner(s)}`).toBe(true);
      has(/face|^head$/);
      has(/hands/);
      has(/shirt|bodice|chest/);
      has(/trousers|skirt/);
      has(/boots|shoes/);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it('keeps a passer-by to the budget of a foe, and has a dye for all of it', () => {
    for (const w of [...walkers, ...riders, ...nine, ...plain]) {
      const s = wear(w);
      const [least, far, half, mid] = gang.tris(s);
      expect(mid, manner(s)).toBeLessThanOrEqual(8000);
      expect(half, manner(s)).toBeLessThanOrEqual(5000);
      expect(far, manner(s)).toBeLessThanOrEqual(2200);
      expect(least, manner(s)).toBeLessThanOrEqual(1700);
      for (const part of s.wears) {
        const p = info.pieces[`mid.${s.body}.${part}`] ?? info.pieces[`mid.man.${part}`]!;
        const S = view(data, p.attributes.stuff!);
        for (let i = 0; i < S.length; i += 4) if (S[i]! >> 3) expect(s.dyes[DYES[(S[i]! >> 3) - 1]!], part).toBeTruthy();
      }
    }
  });

  it('has no twins among neighbours', () => {
    for (const row of [walkers.slice(0, 14), riders.slice(0, 21), nine]) {
      const seen = row.map((w) => {
        const s = wear(w);
        return `${manner(s)} ${Object.values(s.dyes).join()}`;
      });
      expect(new Set(seen).size).toBe(row.length);
      const cuts = row.map((w) => manner(wear(w)));
      for (let i = 1; i < cuts.length; i++) expect(cuts[i], `${i} and the one before`).not.toBe(cuts[i - 1]);
    }
  });

  it('is the same person each time', () => {
    for (const w of walkers) expect(wear(w)).toEqual(wear(w));
  });

  it('has nothing torn in it, and stays small', () => {
    for (const [name, p] of Object.entries(info.pieces)) {
      const N = floats(data, p.attributes.normal!), W = view(data, p.attributes.skinWeight!), J = view(data, p.attributes.skinIndex!);
      for (let i = 0; i < N.length; i += 4) expect(Math.abs(Math.hypot(N[i]!, N[i + 1]!, N[i + 2]!) - 1), name).toBeLessThan(0.05);
      for (let i = 0; i < W.length; i += 4) expect(W[i]! + W[i + 1]! + W[i + 2]! + W[i + 3]!, name).toBe(255);
      expect(Math.max(...J), name).toBeLessThan(28);
      for (const r of [p.index, p.fewer!]) expect(Math.max(...view(data, r)), name).toBeLessThan(p.points);
    }
    expect(statSync(path).size).toBeLessThan(1.25 * 1048576);
    const fresh = new Gang(info, data);
    for (const w of walkers.slice(0, 14)) fresh.geometry(wear(w));
    expect(fresh.memory()).toBeLessThan(4.4 * 1048576);
  });

  it('is plainer by steps as he goes off', () => {
    const s = wear(walkers[0]!);
    const foe = new Foe(gang, 'town', walkers[0]!.look, 4, s);
    foe.crowd = true;
    foe.root.updateMatrixWorld(true);
    const cam = new PerspectiveCamera();
    const at = (z: number) => {
      cam.position.set(0, 1.3, z);
      cam.updateMatrixWorld(true);
      for (let i = 0; i < 2; i++) foe.far.onBeforeRender(null as never, null as never, cam, null as never, null as never, null as never);
      return foe.level;
    };
    expect([CROWD_STEPS[0] - 1, CROWD_STEPS[1] - 1, CROWD_STEPS[2] - 1, CROWD_STEPS[2] + 5].map(at)).toEqual(['mid', 'half', 'far', 'least']);
  });
});
