// The gangs' files as they ship: budgets, and that every foe is whole.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { ENEMY_BY_ID } from '../../game/data/enemies';
import { lookForEnemy } from '../looks';
import { floats, unpack, view } from './file';
import { Foe, Gang, GANG_OF, type GangInfo } from './foe';
import { FOE_STEP } from './foeRank';
import { DYES } from './mats';

const dir = 'public/people';
// (the wardrobe of the townspeople has nobody ready made in it: town.test.ts)
const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.gang') && f !== 'town.gang') : [];
const open = async (f: string) => {
  const b = readFileSync(`${dir}/${f}`);
  const { info, data } = await unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  return { info: info as unknown as GangInfo, data, bytes: b.length };
};

describe('the gangs that ship', () => {
  it('are the ones the game asks for, with everyone it asks for in them', async () => {
    expect(files.map((f) => f.replace('.gang', '')).sort()).toEqual([...new Set(Object.values(GANG_OF))].sort());
    for (const f of files) {
      const { info } = await open(f);
      expect(Object.keys(info.foes).sort()).toEqual(Object.keys(GANG_OF).filter((k) => GANG_OF[k] === info.name).sort());
      for (const id of Object.keys(info.foes)) expect(ENEMY_BY_ID.has(id), id).toBe(true);
    }
  });

  it.each(files)('%s keeps to its budget', async (f) => {
    const { info, data, bytes } = await open(f);
    const g = new Gang(info, data);
    for (const id of Object.keys(info.foes)) {
      const [least, far, half, mid] = g.tris(id);
      expect(mid, `${id} near by`).toBeLessThanOrEqual(8000);
      expect(far, `${id} far off`).toBeLessThanOrEqual(2200);
      expect(half, `${id} half`).toBeLessThanOrEqual(4200);
      expect(least, `${id} the plainest`).toBeLessThanOrEqual(1500);
      const { mid: near, far: plain } = g.geometry(id);
      for (const x of [near, plain]) expect(Math.max(...x.index!.array), `${id}: a triangle past the points`).toBeLessThan(x.attributes.position!.count);
    }
    // (the points of all of them, and the lists of as many as are ever met in one place)
    const met = new Gang(info, data);
    for (const id of Object.keys(info.foes).slice(0, 9)) met.geometry(id);
    expect(met.memory()).toBeLessThan(3.2 * 1048576);
    expect(bytes).toBeLessThan(1.2 * 1048576);
  });

  it.each(files)('%s has nothing torn, unlit or undyed in it', async (f) => {
    const { info, data } = await open(f);
    for (const [name, p] of Object.entries(info.pieces)) {
      const N = floats(data, p.attributes.normal!), I = view(data, p.index), S = view(data, p.attributes.stuff!), W = view(data, p.attributes.skinWeight!), J = view(data, p.attributes.skinIndex!);
      for (let i = 0; i < N.length; i += 4) expect(Math.abs(Math.hypot(N[i]!, N[i + 1]!, N[i + 2]!) - 1), `${name}: a normal`).toBeLessThan(0.05);
      expect(Math.max(...I), `${name}: a triangle past the points`).toBeLessThan(p.points);
      for (let i = 0; i < W.length; i += 4) expect(W[i]! + W[i + 1]! + W[i + 2]! + W[i + 3]!, `${name}: weights`).toBe(255);
      expect(Math.max(...J), `${name}: a bone`).toBeLessThan(28);
      const slots = new Set<number>();
      for (let i = 0; i < S.length; i += 4) slots.add(S[i]! >> 3);
      const body = name.split('.')[1]!, part = name.split('.').slice(2).join('.');
      for (const [id, foe] of Object.entries(info.foes)) {
        if (foe.body !== body || !foe.wears.includes(part)) continue;
        for (const s of slots) if (s) expect(foe.dyes[DYES[s - 1]!], `${id} wears ${part} and has no colour for its ${DYES[s - 1]}`).toBeTruthy();
      }
    }
  });

  it.each(files)('%s: a foe is the full body near by and the plain one further off, with one shadow', async (f) => {
    const { info, data } = await open(f);
    const g = new Gang(info, data);
    const id = Object.keys(info.foes)[0]!;
    const foe = new Foe(g, id, lookForEnemy(ENEMY_BY_ID.get(id)!), 4);
    foe.root.updateMatrixWorld(true);
    const cam = new PerspectiveCamera();
    const from = (z: number) => {
      cam.position.set(0, 1.3, z);
      cam.updateMatrixWorld(true);
      foe.far.onBeforeRender(null as never, null as never, cam, null as never, null as never, null as never);
    };
    from(FOE_STEP - 2);
    expect([foe.level, foe.mesh.visible, foe.far.layers.isEnabled(0), foe.far.visible]).toEqual(['mid', true, false, true]);
    from(FOE_STEP + 3);
    expect([foe.level, foe.mesh.visible, foe.far.layers.isEnabled(0)]).toEqual(['far', false, true]);
    // hidden whole by the camera (game/bodies.ts), they stay hidden
    foe.root.traverse((o) => o.layers.disable(0));
    from(FOE_STEP + 3);
    expect(foe.far.layers.isEnabled(0)).toBe(false);
  });
});
