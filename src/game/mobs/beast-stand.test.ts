// Small beasts bite from where a drifter on a phone, looking level, sees their heads.
import './wild-all';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { input } from '../../input';
import { arena, watchBlows, type Arena } from '../arena.node';
import { getEnemy, ENEMIES } from '../data/enemies';
import { buildBody, CreatureBody, SEEN } from './body';

const SMALL = ENEMIES.filter((d) => ['beast', 'snake', 'crawler'].includes(d.brain));
const v = new THREE.Vector3();

describe('where a small beast stops', () => {
  it('knows how far its bite reaches: its head is SEEN.bite from their eyes at the furthest of it', () => {
    for (const d of SMALL) {
      const b = buildBody(d, 3) as CreatureBody;
      b.setMove(0, 0);
      let far = -Infinity;
      b.attack({ kind: 'melee', anim: d.brain === 'crawler' ? 'claw' : 'bite', windup: 0.45, recover: 0.5, reach: 2, arc: 70, mult: 1 });
      for (let i = 0; i < 60; i++) {
        b.update(1 / 60);
        b.root.updateMatrixWorld(true);
        far = Math.max(far, b.head(v).z);
      }
      expect(Math.abs(b.stand()! - far - SEEN.bite), `${d.id}: stands ${b.stand()!.toFixed(2)}, reaches ${far.toFixed(2)}`).toBeLessThan(0.16);
    }
  });
});

describe('in a fight', () => {
  let a: Arena;
  beforeAll(async () => {
    a = await arena({ level: 10 });
  });
  for (const id of ['coyote', 'elite_old_scratch', 'cougar', 'rattler', 'scorpion', 'deep_crawler', 'cave_bat'])
    it(`${getEnemy(id)!.name}: its head is hardly ever nearer than a metre, and it still bites one who stands there`, () => {
      const log = watchBlows(a);
      a.clear();
      a.mobs.blows.free = -Infinity;
      a.player.teleport(0, 0, 0, 0);
      const m = a.foe(id, 0, 5);
      let near = 0;
      let n = 0;
      a.run(24, () => {
        input.inject.move(0, 0);
        a.state.save.hp = a.state.maxHp;
        m.body.root.updateMatrixWorld(true);
        m.body.head(v);
        n++;
        if (Math.hypot(v.x - a.player.pos.x, v.z - a.player.pos.z) < 1) near++;
      });
      expect(near / n).toBeLessThan(0.04);
      expect(log.length).toBeGreaterThan(1);
    }, 300_000);
});
