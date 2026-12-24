// Quest 9's lookout on the lowest deck of the Hanging Houses, as Jake asked: put the player there with three guns and
// shoot him. (A bot stood at 104, 140, 283 for twenty minutes and did not scratch him.) The real drifter, the real
// foe, alive and at his post; the sight on what is drawn of him, his hat first, then his chest.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { hasBake, headlessWorld } from '../../world/headless.node';
import { arena } from '../arena.node';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';

describe.skipIf(!hasBake())('the lookout on the lowest deck of the Hanging Houses', () => {
  it('is hurt by a pistol, a rifle and a shotgun, from the places one would shoot him from', async () => {
    await arena({ level: 14 }); // (the browser's stand-ins, before the world asks for them)
    const w = await headlessWorld();
    const ph = w.physics;
    const post = DUNGEON_SPAWNS.find((s) => s.id === 'hanging_houses.deck_6.0')!;
    ph.ensureTerrain({ x: post.x, y: post.y!, z: post.z }, 40);
    // where the bot stood, and round about on the same deck: whatever of it bears a body with a line to him
    const places: [number, number, number][] = [];
    for (let x = 97; x <= 110; x += 2)
      for (let z = 279; z <= 292; z += 2) {
        const y = ph.groundY(x, post.y! + 1.2, z, 2);
        if (Math.abs(y - post.y!) > 0.4 || Math.hypot(x - post.x, z - post.z) < 1.5) continue;
        places.push([x, y, z]);
      }
    places.unshift([104, post.y!, 283]);
    const [c, e, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const tell: string[] = [];
    for (const gun of ['rev_psalm_and_verse', 'lever_tin_repeater', 'coach_sawn_off']) {
      const a = await arena({ level: 14, gear: [gun], physics: ph, heightAt: w.heightAt });
      const hurt: string[] = [];
      const not: string[] = [];
      for (const [x, y, z] of places) {
        a.clear();
        a.player.teleport(x, y + 0.1, z, 0);
        const m = a.foe(post.def, post.x, post.z);
        m.pos.set(post.x, post.y!, post.z);
        m.home.copy(m.pos);
        let n = 0;
        let at = -1;
        a.run(6, (t) => {
          a.state.save.hp = a.state.maxHp;
          if (m.hp < m.maxHp || m.dead) return void (at = at < 0 ? t : at);
          m.center(c);
          if (n % 60 < 40) c.y = m.wpos.y + m.height * 0.9;
          e.copy((a.g.gfx.camera as THREE.Camera).position);
          d.subVectors(c, e);
          a.g.cam.yaw = Math.atan2(d.x, d.z);
          a.g.cam.pitch = Math.max(-1, Math.min(1, Math.atan2(d.y, Math.hypot(d.x, d.z))));
          if (a.g.combat.stance !== 'gun') n % 30 || a.tap('ranged');
          else if (n % 15 === 0) a.tap('attack');
          n++;
        });
        (at < 0 ? not : hurt).push(`${x},${z}`);
      }
      a.clear();
      tell.push(`${gun}: hurt from ${hurt.length} of ${places.length} places${not.length ? `, not from ${not.join(' ')}` : ''}`);
      expect(hurt, gun).toContain('104,283');
      expect(hurt.length / places.length, gun).toBeGreaterThan(0.8);
    }
    console.log(tell.join('\n'));
  }, 600_000);
});
