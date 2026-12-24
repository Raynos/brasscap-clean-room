import { describe, expect, it } from 'vitest';
import { DOOR_TALK, FINDS, TELLERS, THANKS, type Room } from '../../story/door-talk';
import { ROSTER } from '../../story/roster';
import { SCRIPT, VOICES } from '../../story/script';
import { buildPins } from '../../ui/mappins';
import { newGame } from '../rules/player-state';
import { getItem } from './index';
import { COLLECT_SETS } from './collectibles';
import * as D from './doors';
import { NPCS } from './npcs';

const ROOMS = Object.keys(TELLERS) as Room[];
const done = (s: ReturnType<typeof newGame>, id: string) => {
  s.quests[id] = { state: 'done' } as never;
};

describe('the rooms off Main Street', () => {
  it('every line has a number of its own, none of them the script’s, and is short', () => {
    const ids = DOOR_TALK.map((l) => l[0]);
    expect(new Set(ids).size).toBe(ids.length);
    // (in the script too, once each: the recorder and the voices look there)
    const all = SCRIPT.map((l) => l.id);
    expect(new Set(all).size).toBe(all.length);
    expect(DOOR_TALK.filter(([id, who, , text]) => !SCRIPT.some((l) => l.id === id && l.who === who && l.text === text))).toEqual([]);
    for (const r of ROOMS) expect(VOICES[TELLERS[r].who]).toBe(TELLERS[r].name);
    expect(new Set(DOOR_TALK.map((l) => l[3])).size).toBe(DOOR_TALK.length);
    expect(DOOR_TALK.filter((l) => l[3].length > 110).map((l) => l[0])).toEqual([]);
  });

  it('nobody in them has a name that is somebody else’s', () => {
    const names = ROOMS.map((r) => TELLERS[r].name);
    const others = [...ROSTER.map((r) => r.name), ...NPCS.map((n) => n.name)];
    expect(new Set([...names, ...others]).size).toBe(names.length + new Set(others).size);
    const last = (n: string) => n.split(' ').at(-1);
    expect(names.filter((n) => others.some((o) => last(o) === last(n)))).toEqual([]);
  });

  it('somebody is in each room at each stage, but for the Assay Office while it is shut', () => {
    for (const r of ROOMS) for (const stage of [1, 2, 3, 4] as const) expect(TELLERS[r].at[stage].length > 0, `${r} ${stage}`).toBe(!(r === 'assay' && stage === 1));
  });

  it('says how things stand first, then what has been noticed, once, then the rest in turn', () => {
    const s = newGame();
    done(s, 'mq04');
    const first = D.speak(s, 'sheriff', 1);
    expect(first).toEqual([TELLERS.sheriff.at[1][0]![1]]);
    expect(D.speak(s, 'sheriff', 1)).toEqual([TELLERS.sheriff.noticed![0]![2]]);
    expect(D.speak(s, 'sheriff', 1)).toEqual(first);
    // another stage is another beginning
    expect(D.speak(s, 'hotel', 1)).toHaveLength(2);
    expect(D.speak(s, 'hotel', 2)).toHaveLength(2);
    const all = new Set<string>();
    for (let i = 0; i < 6; i++) for (const l of D.speak(s, 'hotel', 2)) all.add(l);
    expect([...TELLERS.hotel.at[2].map((l) => l[1])].filter((l) => !all.has(l))).toHaveLength(0);
  });

  it('sells the five debts in order, and something waits at the bank once a day for each', () => {
    const s = newGame();
    expect(D.waiting(s.flags, 'a')).toEqual([]);
    for (const [i, d] of D.DEBTS.entries()) {
      expect(D.nextDebt(s.flags)).toBe(d);
      expect(getItem(d.sends.id), d.sends.id).toBeTruthy();
      expect(THANKS[d.id]).toBeTruthy();
      s.flags[D.debtFlag(d.id)] = 1;
      expect(D.waiting(s.flags, 'a')).toHaveLength(i + 1);
    }
    expect(D.nextDebt(s.flags)).toBeUndefined();
    expect(D.noticed(s, 'notes') && !D.noticed(s, 'note')).toBe(true);
    D.fetched(s.flags, 'a');
    expect(D.waiting(s.flags, 'a')).toEqual([]);
    expect(D.waiting(s.flags, 'b')).toHaveLength(5);
  });

  it('a survey sheet puts what has not been found on the map, until it is', () => {
    const s = newGame();
    const quests = { marker: () => 'none', board: () => [], view: () => undefined } as never;
    const drawn = () => buildPins(s, quests).filter((p) => p.id.startsWith('sheet:'));
    expect(drawn()).toEqual([]);
    for (const sheet of D.SHEETS) expect(COLLECT_SETS.some((c) => c.id === sheet.set)).toBe(true);
    const sheet = D.nextSheet(s.flags, 2)!;
    expect(sheet.set).toBe('brass_cap');
    s.flags[D.sheetFlag(sheet.set)] = 1;
    expect(D.nextSheet(s.flags, 2)).toBeUndefined();
    const before = drawn();
    expect(before.length).toBeGreaterThan(10);
    s.collected.push(before[0]!.id.slice(6));
    expect(drawn()).toHaveLength(before.length - 1);
  });

  it('a bath and a bed last by the clock of the game, over a save', () => {
    const s = newGame();
    s.playSeconds = 100;
    D.begin(s, D.BED);
    const again = JSON.parse(JSON.stringify(s)) as typeof s;
    expect(D.lasting(again, D.BED)).toBe(D.BED.lasts);
    again.playSeconds += D.BED.lasts + 1;
    expect(D.lasting(again, D.BED)).toBe(0);
    expect(D.lasting(again, D.BATH)).toBe(0);
  });

  it('knows what a keeper would say next without its being said', () => {
    for (const room of ROOMS) for (const stage of [1, 2, 3, 4] as const) {
      const s = newGame();
      done(s, 'mq04');
      for (let n = 0; n < 5; n++) {
        const before = JSON.stringify(s);
        const next = D.wouldSay(s, room, stage);
        expect(JSON.stringify(s)).toBe(before);
        expect(D.speak(s, room, stage)).toEqual(next);
      }
    }
  });

  it('neither is sold again while most of the last one is still to come', () => {
    const s = newGame();
    for (const of of [D.BATH, D.BED]) {
      expect(D.worth(s, of)).toBe(true);
      D.begin(s, of);
      expect(D.worth(s, of)).toBe(false);
      s.playSeconds += of.lasts / 2 + 1;
      expect(D.worth(s, of)).toBe(true);
    }
  });

  it('the account keeps its name to itself until Crowe has told it', () => {
    const s = newGame();
    expect(D.reads(s, 'bank')).not.toContain('Crowe');
    done(s, 'mq12');
    expect(D.reads(s, 'bank')).toContain('Crowe');
    for (const r of ROOMS) expect(FINDS[r].text.length).toBeLessThan(180);
  });
});
