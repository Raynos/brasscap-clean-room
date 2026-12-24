// The people with no name: everybody the game asks for can be put together from the wardrobe that ships, neighbours are no twins, and
// nobody costs more than the gangs' bodies do.
import { readFileSync, statSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Object3D, PerspectiveCamera, Vector3 } from 'three';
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

describe('an eye', () => {
  it('keeps its iris in every list of a head, short or long, in every gang', async () => {
    // (without it the eye is a white hole: seen in the last scene, close by)
    for (const name of ['town', 'outlaws', 'tin-hand', 'crowes-own']) {
      const b = readFileSync(`public/people/${name}.gang`);
      const f = await unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
      const { pieces, foes } = f.info as unknown as GangInfo;
      const heads = Object.entries(pieces).filter(([k]) => /^mid\.\w+\.(head|(rough|smooth|bare) face)(@|$)/.test(k));
      expect(heads.length, name).toBeGreaterThan(0);
      const dark = (k: string, list: ArrayLike<number>, from = 0) => {
        const p = pieces[k]!;
        const C = view(f.data, p.attributes.color!), S = view(f.data, p.attributes.stuff!), P = floats(f.data, p.attributes.position!), w = p.attributes.position!.size;
        let n = 0;
        for (let i = 0; i < list.length; i += 3) {
          const v = list[i]! - from;
          // (no dye, dark, and at the height of the eyes on the front of the face)
          if (v >= 0 && v < p.points && !(S[v * 4]! >> 3) && C[v * 4]! < 110 && Math.abs(P[v * w + 1]! - 1.705) < 0.03 && P[v * w + 2]! > 0.06) n++;
        }
        return n;
      };
      for (const [k, p] of heads) {
        expect(dark(k, view(f.data, p.index)), `${name} ${k}`).toBeGreaterThanOrEqual(36);
        if (p.fewer) expect(dark(k, view(f.data, p.fewer)), `${name} ${k}, the short list`).toBeGreaterThanOrEqual(36);
      }
      // (a foe's own short list looks into the points of the whole level, one part after the other)
      const start = new Map<string, number>();
      let at = 0;
      for (const [k, p] of Object.entries(pieces)) if (k.startsWith('mid.')) { start.set(k, at); at += p.points; }
      for (const [id, foe] of Object.entries(foes)) {
        if (!foe.half) continue;
        for (const w of foe.wears) {
          const k = `mid.${foe.body}.${w}`;
          if (heads.some(([h]) => h === k)) expect(dark(k, view(f.data, foe.half), start.get(k)), `${name} ${id}`).toBeGreaterThanOrEqual(36);
        }
      }
    }
  });
});

describe('a still group', () => {
  it('is one body of the gangs\' own kinds, everybody where they were put', async () => {
    const { stillGroup } = await import('./still');
    const { bringTown } = await import('./town');
    expect(stillGroup([{ look: riders[0]!.look, seed: 1, at: new Vector3(), yaw: 0, seat: 0 }])).toBeNull();
    const file = readFileSync(path);
    vi.stubGlobal('fetch', async () => new Response(file));
    await bringTown();
    vi.unstubAllGlobals();
    const crowd = riders.slice(0, 21).map((w, i) => ({ look: w.look, seed: w.seed, at: new Vector3(i * 2, 1, 0), yaw: i, seat: i < 9 ? 0.46 : 0 }));
    const lay = () => {
      const from = performance.now();
      const laid = stillGroup(crowd)!;
      console.log(`21 people laid in one in ${(performance.now() - from).toFixed(0)} ms, ${laid.geometry.index!.count / 3} triangles`);
      return laid;
    };
    lay();
    const m = lay();
    const own = gang.geometry(wear(riders[0]!)).far.attributes;
    for (const [k, a] of Object.entries(own)) {
      const b = m.geometry.attributes[k]!;
      expect([b.array.constructor.name, b.itemSize, b.normalized], k).toEqual([a.array.constructor.name, a.itemSize, a.normalized]);
    }
    const P = m.geometry.attributes.position!;
    const box = Array.from({ length: 21 }, () => [Infinity, -Infinity, 0]);
    for (let i = 0; i < P.count; i++) {
      const b = box[Math.round(P.getX(i) / 2)]!;
      b[0] = Math.min(b[0]!, P.getY(i));
      b[1] = Math.max(b[1]!, P.getY(i));
      b[2]!++;
    }
    for (const [i, b] of box.entries()) {
      expect(b[2], `${i} is there`).toBeGreaterThan(300);
      expect(b[0], `${i}'s feet`).toBeGreaterThan(0.9);
      expect(b[0], `${i}'s feet`).toBeLessThan(1.1);
      expect(b[1]! - 1, `${i} stands or sits`).toBeGreaterThan(i < 9 ? 0.95 : 1.4);
      expect(b[1]! - 1, `${i} stands or sits`).toBeLessThan(i < 9 ? 1.75 : 2.3);
    }
    expect(m.geometry.index!.count / 3 / 21).toBeLessThan(2200);
    // whoever stands before the lens, or between it and the drifter, is left out for as long
    const { clearView } = await import('./still');
    const drawn = () => {
      const at = new Set<number>();
      const list = m.geometry.index!.array;
      for (let i = 0; i < list.length; i += 3) if (list[i] !== list[i + 1]) at.add(Math.round(P.getX(list[i]!) / 2));
      return [...at].sort((a, b) => a - b);
    };
    const all = drawn();
    expect(all.length).toBe(21);
    clearView(m, new Vector3(20, 2.5, 0.8), new Vector3(24, 2.5, 0.2));
    expect(drawn()).toEqual(all.filter((i) => i < 10 || i > 11));
    clearView(m, new Vector3(20, 6, 0.8), new Vector3(24, 6, 0.2));
    expect(drawn()).toEqual(all);
    expect(m.geometry.index!.count % 2).toBe(0);
    // aboard something that moves they go with it
    const car = new Object3D();
    car.add(m);
    car.position.set(300, 20, 470);
    car.updateMatrixWorld(true);
    m.skeleton.update();
    const at = m.localToWorld(m.getVertexPosition(0, new Vector3())), was = new Vector3().fromBufferAttribute(P, 0);
    expect(at.distanceTo(was.add(car.position))).toBeLessThan(1e-3);
  });

  it('lifts the hand it is asked to, and is finer for a near lens', async () => {
    const { stillGroup } = await import('./still');
    const one = (more: object) => stillGroup([{ look: riders[2]!.look, seed: 3, at: new Vector3(), yaw: 0, seat: 0.46, sit: 'sit_straight', ...more }])!;
    // points at the height of a face and well beside it
    const beside = (m: { geometry: { attributes: Record<string, { count: number; getX(i: number): number; getY(i: number): number }> } }, side: number) => {
      const P = m.geometry.attributes.position!;
      let n = 0;
      for (let i = 0; i < P.count; i++) if (P.getY(i) > 1.1 && P.getX(i) * side > 0.26) n++;
      return n;
    };
    const still = one({ turn: 0 }), left = one({ turn: 0, wave: 'L' }), right = one({ turn: 0, wave: 'R' }), fine = one({ turn: 0, wave: 'L', fine: true });
    const l = beside(still, 1), r = beside(still, -1);
    expect(beside(left, 1)).toBeGreaterThan(l + 10);
    expect(beside(left, -1)).toBe(r);
    expect(beside(right, -1)).toBeGreaterThan(r + 10);
    expect(beside(right, 1)).toBe(l);
    expect(fine.geometry.index!.count).toBeGreaterThan(left.geometry.index!.count * 1.5);
    expect(beside(fine, 1)).toBeGreaterThan(10);
  });
});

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
