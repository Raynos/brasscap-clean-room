// Nobody comes along the bottom of the Sorrow. Foes had its bed for a floor, four metres under the water, where nobody
// sees them and no shot is aimed: one a quest counts was a dead end there. The river bears them at the chest, as the drifter.
import { beforeAll, describe, expect, it } from 'vitest';
import { hasBake, headlessWorld, type HeadlessWorld } from '../../world/headless.node';
import { RIVER_Y } from '../../world/layout';
import { arena } from '../arena.node';
import { ENEMY_BY_ID } from '../data/enemies';
import { QUESTS } from '../data/quests';
import { SPAWNS } from '../data/spawns';
import { HALL } from '../crowe-logic';
import { borne, WADE } from '../wade-logic';

const COUNTED = new Set(QUESTS.flatMap((q) => q.objectives.flatMap((o) => (o.type === 'kill' ? [o.enemy].flat() : []))));

describe.skipIf(!hasBake())('foes at the river', () => {
  let w: HeadlessWorld;
  beforeAll(async () => {
    await arena({ level: 12 }); // (the browser's stand-ins, before the world asks for them)
    w = await headlessWorld();
  }, 900_000);

  it("do not float in Crowe's hall, which lies lower than the river's face with the hill over it", () => {
    for (let x = -HALL.r; x <= HALL.r; x += 2)
      for (let z = -HALL.r; z <= HALL.r; z += 2)
        if (Math.hypot(x, z) <= HALL.r) expect(borne(HALL.y, w.heightAt(HALL.x + x, HALL.z + z), RIVER_Y), `${x} ${z}`).toBe(HALL.y);
  });

  it('wade in after the drifter with their heads over the water, those a quest counts first', async () => {
    const a = await arena({ level: 12, physics: w.physics, heightAt: w.heightAt });
    /** Deep water within 30 m of a camp: the drifter stands there. */
    const deep = (x: number, z: number): [number, number] | null => {
      for (let r = 4; r < 30; r += 2)
        for (let k = 0; k < 16; k++) {
          const [px, pz] = [x + Math.sin(k * 0.3927) * r, z + Math.cos(k * 0.3927) * r];
          if (w.heightAt(px, pz) < RIVER_Y - 2.5) return [px, pz];
        }
      return null;
    };
    const by = SPAWNS.filter((s) => {
      const d = ENEMY_BY_ID.get(s.def)!;
      return d.brain !== 'wyrm' && (s.y ?? w.heightAt(s.x, s.z)) < 26 && deep(s.x, s.z);
    }).sort((p, q) => Number(COUNTED.has(q.def)) - Number(COUNTED.has(p.def)));
    expect(by.filter((s) => COUNTED.has(s.def)).length).toBeGreaterThan(3);
    const under: string[] = [];
    let waded = 0;
    for (const s of by) {
      a.clear();
      const [px, pz] = deep(s.x, s.z)!;
      w.physics.ensureTerrain({ x: s.x, y: RIVER_Y, z: s.z }, 45);
      a.player.teleport(px, RIVER_Y - WADE.deep, pz, 0);
      const m = a.foe(s.def, s.x, s.z);
      m.pos.set(s.x, s.y ?? w.heightAt(s.x, s.z), s.z);
      m.home.copy(m.pos);
      m.setAggro(true);
      let low = Infinity;
      let wet = false;
      a.run(14, () => {
        a.state.save.hp = a.state.maxHp;
        const bed = w.heightAt(m.pos.x, m.pos.z);
        if (bed > RIVER_Y - WADE.deep - 0.4 || m.pos.y < bed - 1) return;
        wet = true;
        low = Math.min(low, m.pos.y);
      });
      if (wet) waded++;
      if (low < RIVER_Y - WADE.deep - 0.6) under.push(`${COUNTED.has(s.def) ? 'counted: ' : ''}${s.id} ${s.def} at ${m.pos.x.toFixed(0)}, ${low.toFixed(1)}, ${m.pos.z.toFixed(0)}`);
    }
    console.log(`${by.length} foes by the river, ${waded} waded`);
    expect(under).toEqual([]);
    expect(waded).toBeGreaterThan(3);
  }, 900_000);
});
