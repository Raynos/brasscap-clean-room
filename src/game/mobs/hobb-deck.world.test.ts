// Ma Hobb's landing hangs 18 m over the river. Whoever fights on it stays on it, thrown about or not.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { hasBake, headlessWorld } from '../../world/headless.node';
import { arena } from '../arena.node';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';

describe.skipIf(!hasBake())("Ma Hobb's deck", () => {
  it('keeps her and hers on it through a fight', async () => {
    await arena({ level: 12 });
    const w = await headlessWorld();
    const a = await arena({ level: 12, physics: w.physics, heightAt: w.heightAt });
    const camp = DUNGEON_SPAWNS.filter((s) => s.id.startsWith('hanging_houses.landing'));
    expect(camp.length).toBe(3);
    w.physics.ensureTerrain({ x: 84.6, y: 18.3, z: 334 });
    const fell: string[] = [];
    const v = new THREE.Vector3();
    for (let round = 0; round < 6; round++) {
      a.clear();
      a.player.teleport(84.6, 18.5, 340, Math.PI);
      const all = camp.map((s) => {
        const m = a.mobs.spawn(s.def, s.x, s.y!, s.z, s.yaw ?? 0, { camp: s.camp, level: 12, rare: false })!;
        m.setAggro(true);
        m.alerted = true;
        return m;
      });
      all[0]!.hp = all[0]!.maxHp * 0.5; // (and her dynamiter is called in)
      const told = new Set<number>();
      let t = 0;
      a.run(40, () => {
        t++;
        a.state.save.hp = a.state.maxHp;
        for (const m of a.mobs.list) {
          if (m.dead) continue;
          m.hp = Math.max(m.hp, m.maxHp * 0.5);
          // thrown one way and then another, now and then off their feet
          if (t % 90 === (m.uid * 17) % 90) {
            const at = Math.random() * 6.28;
            v.set(Math.sin(at), 0, Math.cos(at));
            a.mobs.damage(m, 1, { dir: v, stagger: t % 180 < 90 ? 6 : 1, push: 9, kind: 'blast' });
          }
          if (m.pos.y < 16.5 && !told.has(m.uid)) {
            told.add(m.uid);
            fell.push(`${m.def.id} at ${(t / 60).toFixed(0)} s, ${m.pos.x.toFixed(1)}, ${m.pos.y.toFixed(1)}, ${m.pos.z.toFixed(1)}`);
          }
        }
      });
    }
    expect(fell).toEqual([]);
  }, 900_000);
});
