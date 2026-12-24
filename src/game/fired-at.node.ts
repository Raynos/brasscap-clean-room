// For the bosses' tests: the button of the last blow is up, and somebody goes on shooting. Balls were in the air when it
// came up, his men fire, a stick of powder lies there: nothing but the last blow may kill him.
import * as THREE from 'three';
import { expect } from 'vitest';
import { input } from '../input';
import type { BossStage } from './boss-stage';
import type { Mob } from './mobs/mob';
import type { Mobs } from './mobs/mobs';

const DT = 1 / 60;
const DIR = new THREE.Vector3(0, 0, 1);

/** `run`: so many seconds, with this done in every frame. Fired at all the while, from the button to his death. */
export function outlivesFire(m: Mob, stage: BossStage, mobs: Mobs, run: (seconds: number, each: () => void) => void): void {
  const fire = () => void (m.dead || mobs.damage(m, m.maxHp * 3, { kind: 'bullet', dir: DIR, flat: true }));
  const { kill } = (stage as unknown as { finishes: Map<string, { kill: number }> }).finishes.get(m.def.id)!;
  expect(stage.playing?.phase).toBe('hold');
  run(3, fire);
  expect(m.dead, 'shot dead while the button is up').toBe(false);
  expect(stage.playing?.phase).toBe('hold');
  input.inject.tap('attack');
  let t = 0;
  for (; t < kill + 3 && !m.dead; t += DT) run(DT, fire);
  expect(m.dead).toBe(true);
  expect(t, 'shot dead before the last blow had landed').toBeGreaterThan(kill - 0.1);
}
