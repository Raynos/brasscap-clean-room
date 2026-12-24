// Whoever speaks to somebody looks at them, whatever the rest of the body is about.
import { expect, test } from 'vitest';
import * as THREE from 'three';
import { Player } from '../game/player';
import { Physics } from '../physics/physics';

const DEG = 180 / Math.PI;

/** The least and the most the head is turned from the body in twenty seconds, degrees, and the most it is tipped. */
function watch(pl: Player): { least: number; most: number; tip: number } {
  const { human, anim } = pl;
  const out = { least: Infinity, most: -Infinity, tip: 0 };
  for (let i = 0; i < 600; i++) {
    anim.update(1 / 30);
    human.root.updateMatrixWorld(true);
    const m = human.sockets.head.matrixWorld.elements;
    const yaw = Math.atan2(m[8]!, m[10]!) * DEG;
    out.least = Math.min(out.least, yaw);
    out.most = Math.max(out.most, yaw);
    out.tip = Math.max(out.tip, Math.abs(Math.asin(m[9]!)) * DEG);
  }
  return out;
}

test('a head left to itself looks about; one that speaks to somebody stays with them, standing and seated', async () => {
  const pl = new Player(await Physics.create(), new THREE.Scene());
  const { human, anim } = pl;
  human.root.position.set(0, 0, 0);
  human.root.rotation.y = 0;
  const free = watch(pl);
  // (this is what turned the faces of those who spoke out of the picture)
  expect(free.most - free.least).toBeGreaterThan(40);
  for (const seat of [null, { y: 0.4725, z: 0 }]) {
    anim.seat = seat;
    for (const to of [-1.1, -0.5, 0, 0.5, 1.1]) {
      anim.attend = to;
      const s = watch(pl);
      expect(Math.abs(s.least - to * DEG), `seat ${!!seat}, to ${to}`).toBeLessThan(15);
      expect(Math.abs(s.most - to * DEG), `seat ${!!seat}, to ${to}`).toBeLessThan(15);
      expect(s.tip, `seat ${!!seat}, to ${to}`).toBeLessThan(25);
    }
  }
  // who kneels with the chin on the chest looks up to speak
  anim.seat = null;
  anim.play('dazed');
  anim.attend = 0;
  watch(pl);
  expect(watch(pl).tip, 'on the knees').toBeLessThan(30);
  anim.stop('dazed');
  // and is let go again when the talk is over
  anim.attend = null;
  anim.seat = null;
  const after = watch(pl);
  expect(after.most - after.least).toBeGreaterThan(30);
});
