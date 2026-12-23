import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { expect, it, vi } from 'vitest';
import { unpack } from '../chars/folk/file';
import { buildHumanoid, type Humanoid } from '../chars/humanoid';
import { weaponMaterial } from '../chars/weapons';
import { GEAR, getDef, WEAPONS } from '../game/data';
import { slotsFor } from '../game/rules/inventory';
import { Wardrobe } from '../game/wardrobe';
import { newGame } from '../game/rules/player-state';
import { DRIFTERS } from '../story/drifters';
import { gearLook, trialSlots } from './gear-look';
import { dressPortrait } from './portrait-kit';

it('names every piece, including charms, without putting it in the save', () => {
  const save = newGame(), original = structuredClone(save);
  for (const d of GEAR) {
    const slots = trialSlots(save.equipped, d.slot, d.id);
    expect(gearLook(slots)[d.slot]).toBe(d.id);
  }
  for (const w of WEAPONS) {
    const def = getDef(w.id)!;
    for (const s of slotsFor(def)) {
      const slots = trialSlots(save.equipped, s, w.id);
      expect(slots[s]).toBe(w.id);
      expect(gearLook(slots)).toEqual(gearLook(save.equipped));
    }
  }
  expect(save).toEqual(original);
});

it('keeps an invalid piece or slot out of the picture', () => {
  const { equipped } = newGame();
  expect(trialSlots(equipped, 'hat', 'coat_serape')).toEqual(equipped);
  expect(trialSlots(equipped, 'ranged2', 'jerky')).toEqual(equipped);
  expect(gearLook({ hat: null, boots: 'jerky', coat: 'hat_campaign', charm: 'gone' }))
    .toEqual({ hat: null, boots: null, coat: null, charm: null });
});

function portrait(h: Humanoid) {
  const copy = clone(h.root) as THREE.Group;
  const bones: Record<string, THREE.Bone> = {};
  copy.traverse(node => { if (node instanceof THREE.Bone) bones[node.name] = node; });
  return { copy, bones };
}

it('hands the dresser the clone, and retires only the pieces it lends us', () => {
  const h = buildHumanoid(DRIFTERS[0].look);
  const { copy, bones } = portrait(h);
  const release = vi.fn(), dressPreview = vi.fn(() => release);
  const save = newGame();
  save.equipped.hat = 'hat_silverbelly';
  save.equipped.charm = 'charm_wyrm_tooth';
  const close = dressPortrait({ ...h, dressPreview }, copy, bones, save, 'coat', 'coat_serape');
  expect(dressPreview).toHaveBeenCalledWith(copy, { hat: 'hat_silverbelly', coat: 'coat_serape', boots: 'boots_cracked', charm: 'charm_wyrm_tooth' });
  const charm = bones.chest.children.find(o => o instanceof THREE.Mesh) as THREE.Mesh;
  expect(charm.material).toBe(weaponMaterial());
  const freed = vi.fn();
  charm.geometry.addEventListener('dispose', freed);
  close();
  expect(freed).toHaveBeenCalledOnce();
  expect(release).toHaveBeenCalledOnce();
});

it.each(DRIFTERS)('previews a fitted pair in both hands of $name and leaves the real hands alone', ({ look }) => {
  const h = buildHumanoid(look), save = newGame();
  const { copy, bones } = portrait(h);
  save.flags['rail:fits:rev_navy'] = 7;
  const before = structuredClone(save);
  const close = dressPortrait(h, copy, bones, save, 'ranged2', 'rev_navy');
  const free = vi.fn();
  for (const hand of ['handL', 'handR'] as const) {
    const gun = bones[hand].children.find(o => o instanceof THREE.Mesh) as THREE.Mesh;
    expect(gun.material).toBe(weaponMaterial());
    expect(h.sockets[hand].children).toHaveLength(0);
    gun.geometry.addEventListener('dispose', free);
  }
  const shared = vi.fn();
  weaponMaterial().addEventListener('dispose', shared);
  close();
  weaponMaterial().removeEventListener('dispose', shared);
  expect(free).toHaveBeenCalledTimes(2);
  expect(shared).not.toHaveBeenCalled();
  expect(save).toEqual(before);
});

/** the shipped drifter, whose finds are fetched from `base`.gear */
async function shipped(base: string) {
  const { Folk } = await import('../chars/folk/folk');
  const raw = readFileSync('public/people/drifter-h.bin');
  const file = await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  const h = new Folk({ ...file, base, astc: false, color: new THREE.Texture(), detail: new THREE.Texture(), locks: new THREE.Texture() },
    { look: DRIFTERS[0].look });
  const wear = h.root.children.find(o => o.name.endsWith('.mid.wear')) as THREE.SkinnedMesh;
  const disposed = vi.fn();
  wear.geometry.addEventListener('dispose', disposed);
  return { h, wear, disposed };
}
const bytes = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const same = (g: THREE.BufferGeometry, points: ArrayBufferView) => bytes(g.attributes.position!.array).equals(bytes(points));
const FINDS = [['hat', 'hat_vaquero'], ['coat', 'coat_serape'], ['boots', 'boots_jinglebob']] as const;

it('keeps the shipped face, rides on the copied bones and never edits the real clothing', async () => {
  const fetched = vi.fn(async (_url: string) => new Response(readFileSync('public/people/drifter-h.gear')));
  vi.stubGlobal('fetch', fetched);
  const { h, wear, disposed } = await shipped('people/there');
  const own = wear.geometry, index = own.index!, points = own.attributes.position!.array.slice();
  for (const [slot, id] of FINDS) {
    const { copy, bones } = portrait(h);
    const close = dressPortrait(h, copy, bones, newGame(), slot, id);
    const flesh = copy.children.find(o => o.name.endsWith('.mid.flesh')) as THREE.SkinnedMesh;
    const changed = copy.getObjectByName(wear.name) as THREE.SkinnedMesh;
    // (the finds are one file, fetched the first time; until it is here the copy has its own clothes on)
    await vi.waitFor(() => expect(changed.geometry).not.toBe(own), 10000);
    expect(changed.geometry.index!.count).toBeGreaterThan(0);
    expect(same(changed.geometry, points)).toBe(false);
    expect(changed.visible).toBe(true);
    expect(flesh.visible).toBe(true);
    expect(flesh.geometry).toBe((h.root.getObjectByName(flesh.name) as THREE.SkinnedMesh).geometry);
    expect(changed.skeleton.bones[0]).toBe(bones.hips);
    expect(changed.skeleton.bones[0]).not.toBe(h.rig.root);
    const freed = vi.fn();
    changed.geometry.addEventListener('dispose', freed);
    close();
    expect(freed).toHaveBeenCalledOnce();
    expect(wear.geometry).toBe(own);
    expect(own.index).toBe(index);
    expect(same(own, points)).toBe(true);
    expect(wear.visible).toBe(true);
    expect(disposed).not.toHaveBeenCalled();
  }
  expect(fetched).toHaveBeenCalledOnce();
  expect(fetched).toHaveBeenCalledWith('people/there.gear');
  h.dispose();
  vi.unstubAllGlobals();
}, 30000);

it('leaves the old clothes on when the finds cannot be fetched, on the page and in the world, and asks again', async () => {
  const fetched = vi.fn(async (_url: string) => new Response(null, { status: 503 }));
  vi.stubGlobal('fetch', fetched);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { h, wear, disposed } = await shipped('people/away');
  const own = wear.geometry;
  const { copy, bones } = portrait(h);
  const close = dressPortrait(h, copy, bones, newGame(), 'coat', 'coat_serape');
  await vi.waitFor(() => expect(warn).toHaveBeenCalledOnce());
  const kept = copy.getObjectByName(wear.name) as THREE.SkinnedMesh;
  expect(kept.geometry).toBe(own);
  expect(kept.visible).toBe(true);
  close();
  await expect(h.dress({ coat: 'coat_serape' })).rejects.toThrow('503');
  expect(wear.geometry).toBe(own);
  expect(wear.visible).toBe(true);
  expect(disposed).not.toHaveBeenCalled();
  expect(fetched).toHaveBeenCalledTimes(2);
  // the player's own wardrobe asks again after a while, not every frame
  vi.useFakeTimers();
  const w = new Wardrobe(), worn = { ...newGame().equipped, coat: 'coat_serape' };
  const dress = vi.fn(() => Promise.reject(new Error('503')));
  const human = { dress } as unknown as Humanoid;
  for (let i = 0; i < 5; i++) w.follow(human, worn);
  await vi.advanceTimersByTimeAsync(1000);
  w.follow(human, worn);
  expect(dress).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(30000);
  for (let i = 0; i < 5; i++) w.follow(human, worn);
  expect(dress).toHaveBeenCalledTimes(2);
  vi.useRealTimers();
  warn.mockRestore();
  vi.unstubAllGlobals();
  h.dispose();
}, 30000);
