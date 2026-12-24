// Fire close to the eye does not hide who is behind it: Lou's ring thins out, and Bess's thrown coals are coals, not
// flat balls a metre across (three of them were three yellow hexagons side by side over her head).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { arena } from './arena.node';
import { fireLens, Fires } from './fires';

describe('fire near the eye', () => {
  it('is as much as it is asked to be, and none at all in the lens', () => {
    const F = new Fires(new THREE.Scene(), 8, 'x');
    fireLens.set(0, 1.6, 0);
    const own = (at: number, much?: number): number => {
      F.begin(1 / 60);
      F.tongue(new THREE.Vector3(0, 0, at), 2.9, 0, 0, much);
      F.end();
      return F.mesh.count ? (F.mesh.geometry.getAttribute('own') as THREE.BufferAttribute).getZ(0) : 0;
    };
    expect(own(8)).toBe(1);
    expect(own(8, 0.25)).toBeCloseTo(0.25);
    expect(own(4, 0.01)).toBe(0);
    expect(own(1)).toBe(0);
  });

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
});
