// Everybody who starts out under the ground, where it really lies: whoever stands on it gets to fight it.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { hasBake, headlessWorld } from '../../world/headless.node';
import { arena } from '../arena.node';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';
import { ENEMY_BY_ID } from '../data/enemies';
import { SPAWNS } from '../data/spawns';

describe.skipIf(!hasBake())('whoever sleeps in the ground', () => {
  it('is awake and out of it within 25 s of somebody standing there', async () => {
    await arena({ level: 20 }); // (the browser's stand-ins, before the world asks for them)
    const w = await headlessWorld();
    const a = await arena({ level: 20, physics: w.physics, heightAt: w.heightAt });
    const asleep = [...DUNGEON_SPAWNS, ...SPAWNS].filter((s) => ENEMY_BY_ID.get(s.def)?.brain === 'wyrm');
    expect(asleep.length).toBeGreaterThan(8);
    const never: string[] = [];
    const slow: string[] = [];
    const through: string[] = [];
    const v = new THREE.Vector3();
    const UP = new THREE.Vector3(0, 1, 0);
    for (const s of asleep) {
      a.clear();
      const y = s.y ?? w.heightAt(s.x, s.z);
      w.physics.ensureTerrain({ x: s.x, y, z: s.z });
      a.player.teleport(s.x, y + 0.3, s.z, 0);
      const m = a.foe(s.def, s.x, s.z);
      // (the arena drops a foe from six metres up, which is over the roof of a shaft)
      m.pos.set(s.x, y, s.z);
      m.home.copy(m.pos);
      m.setAggro(false);
      m.alerted = false;
      let up = -1;
      for (let i = 0; i < 25 && up < 0; i++) {
        a.run(1, () => {
          a.state.save.hp = a.state.maxHp;
          if (up < 0 && m.state !== 'idle' && !m.burrowed) up = i;
        });
      }
      const at = `${s.id} ${s.def} ${m.state} at ${m.pos.x.toFixed(1)},${m.pos.y.toFixed(1)},${m.pos.z.toFixed(1)}`;
      if (up < 0) never.push(at);
      else if (up > 11) slow.push(`${at}: ${up} s`);
      // and with its head under the roof
      const over = w.physics.raycast(v.set(m.pos.x, m.pos.y + 0.3, m.pos.z), UP, m.height);
      if (up >= 0 && over) through.push(`${at}: ${(over.dist + 0.3).toFixed(1)} m of room for ${m.height.toFixed(1)}`);
    }
    console.log(`${asleep.length} buried; only on any floor: ${slow.join('; ') || 'none'}`);
    expect(never).toEqual([]);
    expect(through).toEqual([]);
  }, 900_000);
});
