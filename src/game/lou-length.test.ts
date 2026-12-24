// How long Lariat Lou lasts by a person's hands (person.node.ts), with his ring and his rope (lou-ring.ts), and that a
// person gets through all of it.
import { describe, expect, it } from 'vitest';
import { input } from '../input';
import { arena } from './arena.node';
import { BossStage } from './boss-stage';
import { kitIds, tonicOf, wellGeared } from './data/kit';
import { LouRope } from './lou';
import { LouRing } from './lou-ring';
import { person } from './person.node';
import { QuestLog } from './quests/questlog';
import { Interactions } from './rpg/logic';

interface Fight { secs: number; won: boolean; seen: string[]; deaths: number }

async function fights(level: number, seeds: readonly number[]): Promise<Fight[]> {
  const a = await arena({ level });
  a.g.rpg.interact = new Interactions();
  a.g.rpg.quests = new QuestLog(a.state);
  a.g.rpg.props = { travelSpot: () => null };
  const stage = (a.g.bossStage = new BossStage(a.game));
  const ring = new LouRing(a.game);
  const rope = new LouRope(a.game);
  const foes = a.mobs.update.bind(a.mobs);
  a.mobs.update = (dt: number) => {
    foes(dt);
    rope.update(dt);
    ring.update(dt);
    stage.update(dt);
  };
  for (const id of kitIds(wellGeared(level))) {
    a.state.giveItem(id, 1);
    a.state.equip(id);
  }
  return seeds.map((seed) => {
    a.clear();
    a.run(1, () => {});
    a.state.save.level = level;
    a.state.revive(1);
    a.state.giveItem(tonicOf(level), 9);
    a.player.teleport(0, 0, 0, 0);
    const m = a.foe('elite_lariat_lou', 0, 18);
    m.setAggro(true);
    m.alerted = true;
    const p = person(a, { seed, tonic: tonicOf(level), room: { x: 0, z: 0, r: 40 }, boss: () => (m.dead ? undefined : m) });
    const t0 = a.g.time as number;
    const f: Fight = { secs: 0, won: false, seen: [], deaths: 0 };
    let held = 0;
    for (let t = 0; t < 420 && !m.dead; t++)
      a.run(1, () => {
        if (stage.playing?.phase === 'hold' && stage.playing.t > 1) input.inject.tap('attack');
        if (ring.state !== f.seen[f.seen.length - 1]) f.seen.push(ring.state);
        // (on the rope a person takes most of a second to read it, and then rolls, and rolls again)
        held = ring.doing === 'held' && ring.state === 'pull' ? held + 1 / 60 : 0;
        if (held > 0.8 && seed % 2 && Math.floor(held * 60) % 50 === 0) a.tap('dodge');
        if (!stage.active) p.tick();
      });
    f.secs = (a.g.time as number) - t0;
    f.won = m.dead;
    f.deaths = p.deaths;
    if (process.env.LENGTHS) process.stderr.write(`LOU L${level} ${f.secs.toFixed(0)} s, ${p.drunk} bottles, ${p.deaths} deaths, ${f.seen.join(' ')}\n`);
    return f;
  });
}

describe("Lou by a person's hands", () => {
  it.each([12, 13, 15])('at level %i: the ring, the rope and the last throw, every time', async (level) => {
    for (const f of await fights(level, [1, 2, 3])) {
      expect(f.won).toBe(true);
      expect(f.seen.filter((x) => x === 'pass').length).toBe(2);
      expect(f.seen).toContain('pull');
      expect(f.secs).toBeGreaterThan(150);
      expect(f.secs).toBeLessThan(270);
    }
  }, 240_000);
});
