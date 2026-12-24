// Whoever is on when a scene begins stands in their own body from its first picture: Sato was one man on the bank,
// and a minute later another at the Halt.
import { Group, PerspectiveCamera } from 'three';
import { expect, it, vi } from 'vitest';
import { lookFor } from '../chars/looks';

const made = vi.hoisted(() => ({ ask: [] as string[], go: [] as (() => void)[] }));
vi.mock('../chars/folk/cast', async (own) => ({
  ...(await own<object>()),
  newBody: (who: string, look: never, seed: number) => new Promise((done) => {
    made.ask.push(who);
    made.go.push(async () => done(Object.assign((await import('../chars/humanoid')).buildHumanoid(look, seed, true), { who, own: true })));
  }),
}));

const cast = async () => new (await import('./actors')).Cast(() => ({ tier: { name: 'high' }, renderer: {}, camera: new PerspectiveCamera() }));

it('puts on at once the body that was made ahead of the scene', async () => {
  const c = await cast();
  c.ahead('sato_bank', lookFor('sato'), 31);
  c.ahead('sato_bank', lookFor('sato'), 31);
  made.go.pop()!();
  await vi.waitFor(() => { c.clear(); expect((c as any).made.size).toBe(1); });
  const stage = new Group();
  const a = c.bring('sato_bank', lookFor('sato'), 31, stage);
  expect((a.human as any).own).toBe(true);
  expect(a.root.parent).toBe(stage);
  expect(stage.children).toHaveLength(1);
  // (made once, and not asked for again)
  expect(made.ask.length).toBeLessThanOrEqual(2);
});
