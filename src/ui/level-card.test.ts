import { describe, expect, it } from 'vitest';
import { getDef, WEAPONS } from '../game/data';
import { QUESTS } from '../game/data/quests';
import { newGame, playerBaseHp } from '../game/rules';
import { levelGave } from './level-card';

const none = () => false;

describe('what a level gave', () => {
  it('says the health it gave, as the health bar will show it', () => {
    const save = newGame();
    for (let l = 2; l <= 20; l++) {
      const hp = playerBaseHp(l) - playerBaseHp(l - 1);
      expect(hp).toBeGreaterThan(0);
      expect(levelGave(save, l - 1, l, none, true).sub).toContain(`+${hp} health`);
      expect(levelGave(save, l - 1, l, none, true).sub).not.toMatch(/NaN|undefined/);
    }
    // two levels in one payout count from the first
    expect(levelGave(save, 3, 5, none, true).short).toBe(`+${playerBaseHp(5) - playerBaseHp(3)} health`);
  });

  it('names a thing in the bags that can be worn from now on, and its key only where there are keys', () => {
    const w = WEAPONS.find((x) => x.reqLevel === 6)!;
    const save = newGame();
    save.bags.push({ id: w.id, count: 1 });
    expect(levelGave(save, 5, 6, none, true).sub).toBe(`+${playerBaseHp(6) - playerBaseHp(5)} health · ${getDef(w.id)!.name} fits you now: B`);
    expect(levelGave(save, 5, 6, none, false).sub).not.toMatch(/: B$/);
    expect(levelGave(save, 6, 7, none, true).sub).not.toContain(w.name);
  });

  it('else says there is new work, when the journal has some that this level opened', () => {
    const q = QUESTS.find((x) => x.level === 4)!;
    const offered = (id: string) => id === q.id;
    expect(levelGave(newGame(), 3, 4, offered, true).sub).toMatch(/new work offered: J$/);
    expect(levelGave(newGame(), 4, 5, offered, true).sub).not.toMatch(/work/);
  });
});
