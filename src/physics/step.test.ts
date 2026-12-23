// One thing taken out of Rapier's step (physics.ts, create): the hunt for
// what soft bodies made. What the game adds and takes away must still be known,
// and a step must not make garbage by the collider.
import RAPIER from '@dimforge/rapier3d-compat';
import { describe, expect, it } from 'vitest';
import { Physics } from './physics';

describe('a step', () => {
  it('knows the colliders added and taken away', async () => {
    const w = (await Physics.create()).world;
    const a = w.createCollider(RAPIER.ColliderDesc.ball(1));
    const body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 5, 0));
    const b = w.createCollider(RAPIER.ColliderDesc.ball(0.5), body);
    w.step();
    expect(w.colliders.len()).toBe(2);
    w.removeCollider(a, false);
    w.step();
    expect(w.getCollider(a.handle) ?? null).toBeNull();
    expect(w.getCollider(b.handle).handle).toBe(b.handle);
    w.removeRigidBody(body);
    w.step();
    expect(w.colliders.len()).toBe(0);
  });

  it('costs no more to keep up with 3000 still things than with 30', async () => {
    const calls = async (n: number) => {
      const w = (await Physics.create()).world;
      for (let i = 0; i < n; i++) w.createCollider(RAPIER.ColliderDesc.ball(0.4).setTranslation(i * 2, 0, 0));
      const raw = (w.colliders as unknown as { raw: { contains(h: number): boolean } }).raw;
      const own = raw.contains.bind(raw);
      let c = 0;
      raw.contains = (h) => (c++, own(h));
      w.step();
      return c;
    };
    expect(await calls(3000)).toBe(await calls(30));
  });
});
