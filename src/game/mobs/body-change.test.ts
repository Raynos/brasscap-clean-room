// Whoever goes over to their painted body goes on facing where they faced, and
// where they turn afterwards. (Copied as a quaternion, a body that looked at
// the back half of the compass came out tipped over twice, and every turn of
// it after that was shown mirrored: Ma Hobb rolled her kegs with her back to
// the drifter.)
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildHumanoid } from '../../chars/humanoid';
import { lookForEnemy } from '../../chars/looks';
import { ENEMY_BY_ID } from '../data/enemies';
import { HumanBody } from './body';

describe('a change of body', () => {
  for (const was of [0.3, 1.5, 1.7, 2.36, 3.1, 4, 5.9]) {
    it(`made at yaw ${was}, it faces every way it is turned after that`, () => {
      const def = ENEMY_BY_ID.get('boss_ma_hobb')!;
      const b = new HumanBody(def, 3);
      const at = new THREE.Group();
      at.add(b.root);
      b.root.rotation.y = was;
      (b as unknown as { own: unknown }).own = buildHumanoid(lookForEnemy(def), 3, true);
      const old = b.root;
      b.change();
      expect(b.root).not.toBe(old);
      for (const yaw of [was, 0, 1, 2.5, 3.14, 4.4, 6]) {
        // (as mob.ts turns it, every frame)
        b.root.rotation.y = yaw;
        at.updateMatrixWorld(true);
        const look = new THREE.Vector3(0, 0, 1).transformDirection(b.root.matrixWorld);
        expect(look.x).toBeCloseTo(Math.sin(yaw), 3);
        expect(look.z).toBeCloseTo(Math.cos(yaw), 3);
        expect(new THREE.Vector3(0, 1, 0).transformDirection(b.root.matrixWorld).y).toBeCloseTo(1, 3);
      }
    });
  }
});
