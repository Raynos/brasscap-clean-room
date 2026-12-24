// Bess's thrown coals are coals with fire about them, not flat balls a metre across: three of them were three yellow
// hexagons side by side over her head.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { arena } from './arena.node';

it("Bess's coals are small and burn; how near they are felt is as it was", async () => {
  const a = await arena({ level: 11 });
  const drawn: { shape?: string }[] = [];
  a.g.mobs.vfx.burst = (_p: unknown, o: { shape?: string }) => drawn.push(o);
  const m = a.foe('boss_bess', 0, 12, { idle: true });
  a.mobs.spit(m, new THREE.Vector3(0, 2, 11), new THREE.Vector3(0, 0, -4), 1.1, 0.8, 0);
  const s = (a.mobs as unknown as { spits: { mesh: THREE.Mesh; radius: number }[] }).spits[0]!;
  a.run(0.5);
  expect(s.mesh.scale.x).toBeLessThan(0.2);
  expect(s.radius).toBe(1.1);
  expect(drawn.some((o) => o.shape === 'fire')).toBe(true);
}, 60_000);
