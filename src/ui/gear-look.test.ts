import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { expect, it, vi } from 'vitest';
import { unpack } from '../chars/folk/file';
import { buildHumanoid, type Humanoid } from '../chars/humanoid';
import { weaponMaterial } from '../chars/weapons';
import { GEAR, getDef, WEAPONS } from '../game/data';
import { slotsFor } from '../game/rules/inventory';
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

it('keeps the shipped face, rides on the copied bones and never edits the real clothing', async () => {
  const { Folk } = await import('../chars/folk/folk');
  const raw = readFileSync('public/people/drifter-h.bin');
  const file = await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  const h = new Folk({ ...file, base: '', astc: false, color: new THREE.Texture(), detail: new THREE.Texture(), locks: new THREE.Texture() },
    { look: DRIFTERS[0].look });
  const fetchGear = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(Uint8Array.from(readFileSync('public/people/drifter-h.gear'))));
  try {
    await h.dress({ hat: 'hat_campaign', coat: null, boots: null });
    expect(fetchGear).toHaveBeenCalledOnce();
  } finally {
    fetchGear.mockRestore();
  }
  const wear = h.root.children.find(o => o.name.endsWith('.mid.wear')) as THREE.SkinnedMesh;
  const index = wear.geometry.index!;
  const disposed = vi.fn();
  wear.geometry.addEventListener('dispose', disposed);
  for (const [slot, id] of [['hat', 'hat_vaquero'], ['coat', 'coat_serape'], ['boots', 'boots_jinglebob']] as const) {
    const { copy, bones } = portrait(h);
    const close = dressPortrait(h, copy, bones, newGame(), slot, id);
    expect(copy.children.find(o => o.name.endsWith('.mid.flesh'))?.visible).toBe(true);
    const changed = copy.getObjectByName(wear.name) as THREE.SkinnedMesh;
    expect(changed.geometry.index!.count).toBeGreaterThan(0);
    expect(changed.geometry).not.toBe(wear.geometry);
    const points = changed.geometry.getAttribute('position').array;
    const original = wear.geometry.getAttribute('position').array;
    // The hat and its replacement can share the same triangle topology.
    expect(points.length !== original.length || points.some((v,i) => v !== original[i]), id).toBe(true);
    expect(changed.skeleton.bones[0]).toBe(bones.hips);
    expect(changed.skeleton.bones[0]).not.toBe(h.rig.root);
    const released = vi.fn();
    changed.geometry.addEventListener('dispose', released);
    close();
    expect(released).toHaveBeenCalledOnce();
    expect(wear.geometry.index).toBe(index);
    expect(wear.visible).toBe(true);
    expect(disposed).not.toHaveBeenCalled();
  }
  h.dispose();
}, 30000);
