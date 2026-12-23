import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { splitGang } from '../../../tools/ride-gang';
import { unpack } from './file';
import { Gang, type GangInfo } from './foe';
import { ENEMY_BY_ID } from '../../game/data/enemies';
import { lookForEnemy } from '../looks';

const original = readFileSync('public/people/tin-hand.gang');
const halves = splitGang(original);
const id = 'tin_cutthroat';
const dir = '/nested/people';
const base = dir + '/tin-hand';
const bytes = (a: ArrayLike<number>) => Uint8Array.from(a).buffer;
async function reference(b: Uint8Array) {
  const { info, data } = await unpack(bytes(b));
  return new Gang(info as unknown as GangInfo, data);
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('gives the lookout all four levels and completes the same vertex pools in place', async () => {
  const whole = await reference(original);
  const part = await reference(halves.ride);
  expect(Object.keys(part.info.foes)).toEqual([id]);
  expect(halves.ride.length).toBeLessThan(original.length / 3);
  const first = part.geometry(id);
  for (const level of ['mid', 'far'] as const) {
    const early = first[level], full = whole.geometry(id)[level];
    expect(early.userData.cuts).toEqual(full.userData.cuts);
    expect(Buffer.compare(new Uint8Array(early.index!.array.buffer), new Uint8Array(full.index!.array.buffer))).toBe(0);
    const used = new Set(early.index!.array);
    for (const [name, attr] of Object.entries(early.attributes)) {
      const other = full.getAttribute(name);
      expect(attr.array.every((v, i) => !used.has(Math.floor(i / attr.itemSize)) || v === other.array[i]), name).toBe(true);
    }
  }
  await part.complete(bytes(halves.detail));
  expect(part.geometry(id)).toBe(first);
  expect(part.info).toEqual(whole.info);
  for (const foe of Object.keys(whole.info.foes)) {
    const a = part.geometry(foe), b = whole.geometry(foe);
    for (const level of ['mid', 'far'] as const) {
      expect(a[level].index!.array.every((v, i) => v === b[level].index!.array[i])).toBe(true);
      expect(a[level].userData.cuts).toEqual(b[level].userData.cuts);
      for (const [name, attr] of Object.entries(a[level].attributes)) {
        expect(attr).toBe(first[level].getAttribute(name));
        if (foe !== id) continue;
        expect('version' in attr && attr.version).toBeGreaterThan(0);
        const full = b[level].getAttribute(name).array;
        expect(attr.array.every((v, i) => v === full[i]), name).toBe(true);
      }
    }
  }
  expect(part.memory()).toBe(whole.memory());
});

it.each(['none', 'ride', 'detail', 'both'])('publishes only delivered fighters and recovers a bad %s file', async bad => {
  const { bringLookout, foeFor, foeReady, loadGang } = await import('./foe');
  const requests: string[] = [];
  vi.stubGlobal('fetch', async (path: string) => {
    requests.push(path);
    const which = path === base + '.ride.gang' ? 'ride' : path === base + '.detail.gang' ? 'detail' : 'whole';
    if (which === bad || (bad === 'both' && which !== 'ride')) return new Response(null, { status: 404 });
    return new Response(bytes(which === 'whole' ? original : halves[which]));
  });
  expect(foeReady(id)).toBe(false);
  await bringLookout(dir);
  expect(foeReady(id)).toBe(true);
  expect(foeReady('tin_gunhand')).toBe(bad === 'ride');
  expect(requests[0]).toBe(base + '.ride.gang');
  const actor = foeFor(id, lookForEnemy(ENEMY_BY_ID.get(id)!), 1)!;
  const pending = loadGang('tin-hand', dir);
  expect(loadGang('tin-hand', dir)).toBe(pending);
  if (bad === 'both') {
    await expect(pending).rejects.toThrow();
    expect(foeReady(id)).toBe(true);
    expect(foeReady('tin_gunhand')).toBe(false);
  } else {
    expect(await pending).toBe(actor.gang);
    expect(foeReady('tin_gunhand')).toBe(true);
    expect(actor.mesh.geometry).toBe(actor.gang.geometry(id).mid);
  }
  expect(requests.includes(base + '.gang')).toBe(bad !== 'none');
  expect(requests.includes(base + '.detail.gang')).toBe(bad !== 'ride');
});
