// A quest item that only a boss carries can never be lost with the boss.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bus } from '../../core/events';
import type { SaveData } from '../defs';
import { getItem, LOOT } from '../data';
import { QUESTS } from '../data/quests';
import { newGame, PlayerState } from '../rules/player-state';
import { BOSS_QUEST_ITEMS } from './boss-items';
import { QuestLog } from './questlog';

beforeEach(() => bus.clear());
afterEach(() => bus.clear());

/** A save with these quests handed in (and the rest untouched). */
function saveWith(done: string[], extra: Partial<SaveData['quests']> = {}): SaveData {
  const save = newGame();
  save.level = 20;
  for (const id of done) save.quests[id] = { state: 'done', objective: QUESTS.find((q) => q.id === id)!.objectives.length, count: 0 };
  Object.assign(save.quests, extra);
  return save;
}

const upTo = (n: number) => Array.from({ length: n }, (_, i) => `mq${String(i + 1).padStart(2, '0')}`);

describe('quest items a boss carries', () => {
  it('knows every quest item in the loot of a placed boss, and its gate', () => {
    const byItem = Object.fromEntries(BOSS_QUEST_ITEMS.map((b) => [b.item, `${b.boss} ${b.gate}`]));
    expect(byItem).toMatchObject({
      deacons_ledger: 'boss_deacon script:mission:bell_silenced',
      engineers_spectacles: 'boss_ma_hobb script:houses:cleared',
      switch_key: 'boss_crowe script:queen:wakes',
      crowe_survey: 'boss_crowe script:queen:wakes',
    });
    // nothing missed: every quest item any placed boss drops is on the list
    for (const t of LOOT.filter((l) => l.id.startsWith('boss_'))) {
      for (const e of [...t.rolls, ...(t.oneOf ?? [])]) {
        if (getItem(e.id)?.kind !== 'quest' || ['boss_bess'].includes(t.id)) continue;
        expect(byItem[e.id], `${t.id} drops ${e.id}`).toBeDefined();
      }
    }
  });

  it('hands back the spectacles on load when Ma Hobb is gone and her bag was never picked up', () => {
    const st = new PlayerState(saveWith(upTo(9)));
    expect(st.inv.count('engineers_spectacles')).toBe(0);
    const log = new QuestLog(st);
    expect(st.inv.count('engineers_spectacles')).toBe(1);
    // and mq10 can be finished with them
    expect(log.accept('mq10')).toBe(true);
    expect(log.view('mq10')!.objectives.at(-1)!.text).toMatch(/spectacles/);
  });

  it('hands them back the moment mq09 is handed in, with no reload', () => {
    const st = new PlayerState(saveWith(upTo(8), { mq09: { state: 'ready', objective: 5, count: 0 } }));
    const log = new QuestLog(st);
    expect(st.inv.count('engineers_spectacles')).toBe(0);
    expect(log.turnIn('mq09')).toBe(true);
    expect(st.inv.count('engineers_spectacles')).toBe(1);
  });

  it('never hands out a second one, nor one before the boss is gone or after the quest is done', () => {
    // she is still down there: kill her
    expect(new PlayerState(saveWith(upTo(8))).inv.count('engineers_spectacles')).toBe(0);
    const before = new PlayerState(saveWith(upTo(8)));
    new QuestLog(before).dispose();
    expect(before.inv.count('engineers_spectacles')).toBe(0);
    // already in the bags
    const has = new PlayerState(saveWith(upTo(9)));
    has.giveItem('engineers_spectacles');
    new QuestLog(has).dispose();
    expect(has.inv.count('engineers_spectacles')).toBe(1);
    // given back to Wen already
    const after = new PlayerState(saveWith(upTo(10)));
    new QuestLog(after).dispose();
    expect(after.inv.count('engineers_spectacles')).toBe(0);
  });

  it("hands back Crowe's switch key for mq13 when only the world flag says he is gone", () => {
    const save = saveWith(upTo(11), { mq12: { state: 'active', objective: 7, count: 0 } });
    save.flags['script:queen:wakes'] = 1;
    const st = new PlayerState(save);
    new QuestLog(st).dispose();
    expect(st.inv.count('switch_key')).toBe(1);
    // mq12 still wants the survey and Crowe will not come back with it
    expect(st.inv.count('crowe_survey')).toBe(1);
  });
});
