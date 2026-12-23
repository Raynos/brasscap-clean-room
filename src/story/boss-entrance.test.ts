import { expect, it } from 'vitest';
import { arena, watchBlows } from '../game/arena.node';
import { WARN } from '../game/mobs/fair-logic';

it('Bess waits for her entrance and shows the whole warning after the cut', async () => {
  const a = await arena({ level: 11 });
  const hits = watchBlows(a);
  const bess = a.foe('boss_bess', 0, 2);
  try {
    // Reach the tender while she is already drawing the maul back.
    for (let i = 0; i < 300 && !bess.blow; i++) a.run(1 / 60);
    expect(bess.blow).not.toBeNull();
    const resume = bess.waitForEntrance();
    const mark = bess.pos.clone();
    const blows = bess.attacks;
    a.run(5, () => { bess.alerted = true; });
    expect(bess.pos.distanceTo(mark)).toBeLessThan(0.001);
    expect(bess.blow).toBeNull();
    expect(bess.attacks).toBe(blows);
    expect(hits).toHaveLength(0);
    resume();
    const cut = a.g.time;
    a.run(10);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]!.t - cut).toBeGreaterThanOrEqual(WARN);
    expect(hits[0]!.warning).toBeGreaterThanOrEqual(WARN - 0.03);
  } finally { a.clear(); }
});
