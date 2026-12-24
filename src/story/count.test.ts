// The count at the Halt: who answers, who does not, and that nothing is laid over the eleven.
import { describe, expect, it } from 'vitest';
import { getScene } from './scenes';
import { HITS } from '../audio/stings';
import { countTune } from '../game/audiobridge';
import { alongAt, CALLS, COUNT, FOUR, saidAt } from './roll';
import { ROSTER } from './roster';
import { lineSecs, scriptLine } from './script';
import { clothes } from './passengers';
import { doffed, manner, MANNERS } from './sets/manner';
import { lensAt, placeOf, ROW, SATO_AT } from './sets/row';

const crew = CALLS.filter((c) => c.who.dead);
const living = CALLS.filter((c) => !c.who.dead);

describe('the count', () => {
  it('has an answer only from the living, each in a voice of their own', () => {
    const who = CALLS.flatMap((c) => (c.answer ? [scriptLine(c.answer.id).who] : []));
    expect(who.length).toBe(15);
    expect(new Set(who).size).toBe(15);
    for (const c of crew) expect(c.answer, c.who.name).toBeUndefined();
    for (const c of CALLS) if (c.answer) expect(scriptLine(c.answer.id).text).toBe('Here.');
  });

  it('lets the last of the living answer, and then nobody', () => {
    expect(living.at(-2)!.who.name).toBe('Will Sorley');
    expect(living.at(-2)!.answer).toBeTruthy();
    expect(crew.map((c) => c.who.name)).toEqual(ROSTER.filter((r) => r.dead).map((r) => r.name));
  });

  it('gives each of the eleven a silence, with no cut and no line in it', () => {
    const def = getScene('count')!;
    for (const c of crew) {
      const from = c.t + lineSecs(c.say!);
      const to = c.t + c.secs;
      expect(to - from, c.who.name).toBeGreaterThanOrEqual(2.4);
      expect(def.shots.filter((s) => s.t > COUNT.dead - 8 && s.t < to - 0.2), c.who.name).toEqual([]);
      expect(def.lines!.filter((l) => l.t >= from && l.t < to)).toEqual([]);
      expect(def.events!.filter((e) => e.t >= from && e.t < to)).toEqual([]);
    }
  });

  it('has the four notes alone after the last of the eleven, over the lamps, whole and with no word near them', () => {
    const { end } = HITS.ending_four_g;
    expect(COUNT.four).toBeCloseTo(crew.at(-1)!.t + crew.at(-1)!.secs, 5);
    expect(COUNT.four + FOUR.wait + end).toBeLessThan(COUNT.sam);
    const def = getScene('count')!;
    for (let t = COUNT.four; t < COUNT.sam - 0.2; t += 0.1) expect(saidAt(t)).toBeNull();
    expect(def.lines!.filter((l) => l.t > COUNT.four - 1 && l.t < COUNT.sam)).toEqual([]);
    expect(def.shots.filter((s) => s.t >= COUNT.four && s.t < COUNT.sam - 0.2)).toHaveLength(1);
    // and after the last word the train answers, before there is any music
    const from = COUNT.length + COUNT.face + COUNT.nothing;
    expect(def.events!.find((e) => e.do === 'whistle')!.t).toBeGreaterThan(from);
    expect(countTune(COUNT.four + 3)).toBe('silence');
    expect(countTune(from + COUNT.answer - 0.1)).toBe('silence');
    expect(countTune(from + COUNT.answer + 0.1)).toBe('ending_home');
  });

  it('says a name, and then the answer to it, and does not run one into the next', () => {
    for (const c of CALLS) {
      if (!c.answer) continue;
      expect(saidAt(c.t + 0.01)).toBe(c.say);
      expect(c.answer.at).toBeGreaterThan(lineSecs(c.say!));
      expect(saidAt(c.t + c.answer.at + 0.01)).toBe(c.answer.id);
      expect(c.answer.at + lineSecs(c.answer.id), c.who.name).toBeLessThan(c.secs);
    }
  });

  it('has room on the platform for all of them, and Sato past the last', () => {
    for (let i = 1; i < 59; i++) expect(placeOf(i)).toBeLessThan(placeOf(i - 1));
    expect(placeOf(0)).toBeLessThan(9.4);
    expect(SATO_AT).toBeGreaterThan(-9.6);
    expect(ROW.front).toBeLessThan(Math.min(...ROW.back));
  });

  it('walks the lens along the row one way, never at a run, and abreast of whoever answers', () => {
    for (let t = 0; t < COUNT.sam; t += 1 / 30) {
      const v = (lensAt(t) - lensAt(t + 1 / 30)) * 30;
      expect(v).toBeGreaterThanOrEqual(-1e-6);
      expect(v, `at ${t.toFixed(1)} s`).toBeLessThan(1.1);
    }
    for (const c of CALLS.filter((c) => c.answer || c.who.dead)) {
      const at = c.t + (c.answer ? c.answer.at + 0.3 : c.secs / 2);
      expect(Math.abs(lensAt(at) - placeOf(CALLS.indexOf(c))), c.who.name).toBeLessThan(0.75);
    }
  });

  it('leaves some seconds of nothing after the last of them', () => {
    const def = getScene('count')!;
    const said = def.lines!.at(-1)!;
    expect(said.id).toBe('13.51');
    expect(def.shots.filter((s) => s.t > COUNT.you && s.t < said.t + 5)).toEqual([]);
    expect(COUNT.nothing).toBeGreaterThanOrEqual(3);
    expect(alongAt(COUNT.length)).toBeCloseTo(CALLS.length, 5);
  });

  it('gives each who answers one thing of their own, over by the time they say it', () => {
    const who = CALLS.filter((c) => c.answer).map((c) => c.who);
    expect(Object.keys(MANNERS).sort()).toEqual(who.map((w) => w.name).sort());
    expect(new Set(Object.values(MANNERS).map((m) => JSON.stringify([m.l, m.r, m.move, m.hat]))).size).toBe(15);
    for (const w of who) {
      const m = MANNERS[w.name]!;
      // (nobody takes off a hat they do not have)
      if (m.hat) expect(clothes(w).hat, w.name).not.toBe('none');
      expect(manner(m, -5), w.name).toBe(1);
      expect(manner(m, 0.1), w.name).toBe(m.keeps ? 1 : 0);
    }
    expect(doffed(-5)).toBe(0);
    for (let t = -4; t < 3; t += 0.05) expect(Math.abs(doffed(t + 0.05) - doffed(t))).toBeLessThan(0.06);
  });
});
