import { Vector3 } from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { scriptLine } from '../story/script';
import { AGAIN, BossAgain, HELP, stepBack } from './boss-again';
import { LEARNT, lessonOf } from './data/learnt';
import type { Game } from './game';

const mob = (id: string) => ({ def: { id, boss: !id.startsWith('elite') }, hp: 1000, maxHp: 1000, aggro: true, dead: false, wpos: new Vector3() });

describe('another try at a great one', () => {
  let m: ReturnType<typeof mob>;
  let st: { dead: boolean; save: { level: number }; bestTonic: () => string | null; giveItem: (id: string, n: number) => number; getFlag: (k: string) => number | string | undefined; setFlag: (k: string, v: number | string) => void };
  let flags: Record<string, number | string> = {};
  let g: { time: number };
  let had = 0;
  let b: BossAgain;
  const begin = (id: string) => {
    had = 0;
    m = mob(id);
    st = { dead: false, save: { level: 12 }, bestTonic: () => (had ? 'x' : null), giveItem: (_, n) => (had += n), getFlag: (k) => flags[k], setFlag: (k, v) => void (flags[k] = v) };
    g = { time: 0, state: st, mobs: { list: [m] }, player: { pos: new Vector3() } } as never;
    b = new BossAgain(g as unknown as Game, (id) => LEARNT[id]!);
  };
  const falls = (low: number) => {
    m.hp = low * 1000;
    b.update();
    st.dead = true;
    b.update();
    st.dead = false;
    m.hp = 1000;
    m.aggro = false;
    b.update();
    expect(m.hp).toBe(1000);
    m.aggro = true;
    b.update();
  };
  beforeEach(() => {
    bus.clear();
    flags = {};
  });

  for (const id of Object.keys(AGAIN)) {
    it(`${id}: a step back from the furthest, above the turn it leads to, and two bottles`, () => {
      const [far] = AGAIN[id]!.steps;
      begin(id);
      falls(far!.past - 0.05);
      expect(m.hp).toBe(Math.ceil(far!.from * 1000));
      expect(far!.from).toBeGreaterThan(far!.past);
      expect(had).toBe(2);
      // (once: beaten back to the full by leaving, it is whole)
      m.hp = 1000;
      b.update();
      expect(m.hp).toBe(1000);
    });
  }

  it('whoever had it no further than the first of it begins again, and nobody who has not fallen is given anything', () => {
    begin('boss_ma_hobb');
    falls(0.9);
    expect(m.hp).toBe(1000);
    m.hp = 200;
    b.update();
    m.hp = 1000;
    b.update();
    expect(m.hp).toBe(1000);
    expect(had).toBe(0);
    expect(stepBack('boss_ma_hobb', 0.6)?.from).toBeCloseTo(0.74);
    expect(stepBack('boss_ma_hobb', 0.3)?.from).toBeCloseTo(0.48);
    expect(stepBack('boss_ma_hobb', 0.07)?.from).toBeCloseTo(0.26);
  });

  for (const id of Object.keys(LEARNT)) {
    it(`${id}: from the third fall on there is a bottle where they get up, and one line that says what to do`, () => {
      begin(id);
      const said: unknown[] = [];
      bus.on('script', ({ key, value }) => said.push(key === 'shout' ? value : key));
      const die = () => {
        m.aggro = true;
        b.update();
        // (nobody hunts the dead, and the Queen is taken away the same moment)
        st.dead = true;
        m.aggro = false;
        const list = b['g'].mobs.list.splice(0);
        b.update();
        b['g'].mobs.list.push(...list);
        b.update();
        had = 0;
        st.dead = false;
        b.update();
        for (let t = 0; t < 4; t += 0.1) {
          g.time += 0.1;
          b.update();
        }
        return had;
      };
      expect([die(), die()]).toEqual([0, 0]);
      expect(said).toEqual([]);
      // (closed and opened again in between: the save remembers)
      const kept = flags;
      begin(id);
      flags = kept;
      expect(die()).toBe(1);
      expect(said).toEqual([LEARNT[id]]);
      expect(die()).toBe(1);
      expect(said.length).toBe(2);
      const line = scriptLine(LEARNT[id]!);
      expect(line.who).toBe('player');
      expect(line.text.split(' ').length).toBeLessThan(15);
      // beaten, it is over: the next one like it starts at nothing
      m.dead = true;
      b.update();
      expect(b.falls(id)).toBe(0);
    });
  }

  it('says nothing of a fight that is switched off, and leaves the bottle all the same', () => {
    expect(lessonOf('boss_old_thunder', { thunder: false })).toBeNull();
    expect(lessonOf('boss_old_thunder', { thunder: true })).toBe('58.02');
    begin('boss_old_thunder');
    b = new BossAgain(g as unknown as Game, () => null);
    const said: unknown[] = [];
    bus.on('script', (e) => said.push(e));
    flags['fell:boss_old_thunder'] = HELP.from - 1;
    falls(0.95);
    for (let t = 0; t < 4; t += 0.1) {
      g.time += 0.1;
      b.update();
    }
    expect(had).toBe(1);
    expect(said).toEqual([]);
  });

  it('a fall to anybody else, or to a boss who was not fighting, counts for nothing', () => {
    begin('boss_deacon');
    m.aggro = false;
    for (let i = 0; i < HELP.from + 1; i++) {
      b.update();
      st.dead = true;
      b.update();
      st.dead = false;
      b.update();
    }
    expect(b.falls('boss_deacon')).toBe(0);
    expect(had).toBe(0);
  });
});
