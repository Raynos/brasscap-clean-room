import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bodyOf } from '../chars/folk/cast';
import { ENEMIES } from '../game/data/enemies';
import { QUESTS } from '../game/data/quests';
import { inVoice, isCommon, leaveLines, spotLines } from '../game/mobs/shouts';
import { KEEP_CALLS } from '../audio/lines';
import { castAhead, COUNTED, countRest, headsFrom, linesAhead, REST_AT, shoutsOf, TalkAhead } from './ahead';
import { SCENES } from './scenes';
import { DOOR_TALK } from './door-talk';
import { GROWN_TALK, HOME_TALK, SMALL_TALK } from './small-talk';
import { WANT_TALK } from './want-talk';
import { lineSecs, SCRIPT } from './script';
import { VOICED } from './voices';

const steps = QUESTS.flatMap((q) => q.objectives.map((_, i) => `${q.id}.${i}`));

const secsOf = (ids: readonly string[]): number => ids.reduce((n, id) => n + (VOICED[id.replace('.', '_')]?.secs ?? VOICED[`${id.replace('.', '_')}-0`]?.secs ?? 0), 0);

const common = SCRIPT.filter((l) => isCommon(l.id));

describe('people fetched ahead', () => {
  it('has whoever has a body of their own at hand before the step whose scene they are in', () => {
    // who a set brings, read from the sets themselves
    const dir = new URL('./sets/', import.meta.url);
    const brought = new Map(readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => [f.slice(0, -3), [...readFileSync(new URL(f, dir), 'utf8').matchAll(/\.bring\('(\w+)'/g)].map((m) => m[1]!).filter((w) => bodyOf(w))]));
    const plays: [string, string][] = [['mq05.4', 'deacon'], ['mq08.3', 'bess'], ['mq09.3', 'hobb'], ['mq11.5', 'scales'], ['mq12.7', 'crowe'], ['mq12.10', 'wakes'], ['mq13.2', 'aboard']];
    for (const q of QUESTS) for (const [i, o] of q.objectives.entries()) if (o.type === 'event' && o.key?.startsWith('scene:')) plays.push([`${q.id}.${i}`, o.key.slice(6)]);
    expect(plays.length).toBeGreaterThan(8);
    expect(plays.filter(([, id]) => brought.get(id)?.length).length, 'scenes that bring somebody').toBeGreaterThan(3);
    for (const [step, id] of plays) {
      const who = brought.get(id) ?? [];
      const [q, n] = step.split('.');
      for (const s of [step, ...(Number(n) ? [`${q}.${Number(n) - 1}`] : [])]) expect(castAhead(s), `${id} at ${s}`).toEqual(expect.arrayContaining(who));
    }
    expect(castAhead('mq12.6')).toContain('sam');
    expect(castAhead('mq01.0')).toEqual([]);
  });
});

describe('lines fetched ahead', () => {
  it('knows whose every shout in a fight is', () => {
    const bosses = new Set(ENEMIES.flatMap((d) => shoutsOf(d.id)));
    // (58 is what the drifter says to themselves after a third fall, whoever it was: boss-again.ts)
    expect(SCRIPT.filter((l) => /^5[0-79]\./.test(l.id) && !bosses.has(l.id)).map((l) => l.id)).toEqual([]);
    // (a common foe's are those of his voice: it is all fetched when he is near, and two voices of them are kept)
    const men = ENEMIES.filter((d) => d.rig === 'humanoid' && !d.boss && !shoutsOf(d.id).length);
    const near = new Set(men.flatMap((def) => [0, 1, 2, 3].flatMap((x) => [...inVoice([...spotLines(def), ...leaveLines(def)], { def, homeX: x, homeZ: 0 })])));
    expect(common.filter((l) => !near.has(l.id)).map((l) => l.id)).toEqual([]);
    const secs = (who: string) => common.filter((l) => l.who === who).reduce((n, l) => n + 1.2 * lineSecs(l.id), 0);
    const voices = [...new Set(common.map((l) => l.who))].map(secs).sort((a, b) => b - a);
    expect(voices[0]! + voices[1]!).toBeLessThan(KEEP_CALLS);
  });

  it('has every recorded line that is said over play at hand before its step can call for it', () => {
    const talked = new Set(QUESTS.flatMap((q) => [...q.offer, ...q.progress, ...q.complete].flatMap((l) => (l.id ? [l.id] : []))));
    const staged = new Set(SCENES.flatMap((s) => (s.lines ?? []).map((l) => l.id)));
    // (the first shout of the raid is fetched by extras/happenings.ts, when one may begin)
    // (and what is shouted in a fight, as whoever shouts it comes near: audiobridge.ts, hail)
    const ahead = new Set(['14.01', ...linesAhead('shout:14.01'), ...steps.flatMap(linesAhead), ...countRest(), ...ENEMIES.flatMap((d) => shoutsOf(d.id)), ...common.map((l) => l.id)]);
    // (small talk is fetched from right in front of whoever says it: TalkAhead)
    for (const [id] of [...SMALL_TALK, ...GROWN_TALK, ...HOME_TALK]) ahead.add(id);
    // (indoors: as you come in, and while a price is read: extras/rooms.ts `ready`, extras/wants.ts)
    for (const [id] of [...DOOR_TALK, ...WANT_TALK]) ahead.add(id);
    const late = SCRIPT.filter((l) => VOICED[l.id.replace('.', '_')] ?? VOICED[`${l.id.replace('.', '_')}-0`])
      .map((l) => l.id)
      .filter((id) => !talked.has(id) && !staged.has(id) && !ahead.has(id));
    expect(late, 'name these in ahead.ts').toEqual([]);
  });

  it('names only steps and lines that are there', () => {
    const ids = new Set(SCRIPT.map((l) => l.id));
    for (const s of steps) for (const id of linesAhead(s)) expect(ids.has(id), `${s}: ${id}`).toBe(true);
    expect(linesAhead('mq02.4')).toEqual(expect.arrayContaining(['2.22', '2.24', '2.28']));
    expect(linesAhead('mq05.4').filter((l) => !l.startsWith('102.'))).toEqual(['5.21', '5.22', '5.23']); // (102: on the road)
    expect(linesAhead('mq09.3')).toEqual(['9.11', '9.12', '9.15']);
    expect(linesAhead('mq12.7')).toEqual(expect.arrayContaining(['12.34', '12.35', '12.36']));
  });

  it('never asks for more than is kept: a minute of speech', () => {
    for (const s of steps) {
      expect(secsOf(linesAhead(s)), s).toBeLessThan(45);
    }
    expect(secsOf(countRest())).toBeLessThan(45);
  });

  it('has every name of the count, and every answer, five seconds before it is said, on a slow line', () => {
    // 1.6 Mbit/s and 150 ms (docs/v3/checks/startup.mjs), and the music has half of it
    const RATE = 1.6e6 / 8 / 2, WAIT = 0.15;
    const file = (id: string) => `${id.replace('.', '_')}${VOICED[id.replace('.', '_')] ? '' : '-0'}.mp3`;
    const lands = new Map<string, number>();
    const fetch = (ids: readonly string[], from: number) => {
      let t = from + WAIT;
      for (const id of ids) if (!lands.has(id)) lands.set(id, (t += statSync(new URL(`../../public/voice/${file(id)}`, import.meta.url)).size / RATE));
    };
    // (the first half is asked for as the last fight begins; here, only when she is dead: three seconds before the picture goes)
    fetch(linesAhead('mq13.5'), -3);
    fetch(countRest(), REST_AT);
    expect(COUNTED.length).toBeGreaterThan(20);
    for (const c of COUNTED) expect(c.t - (lands.get(c.id) ?? Infinity), `${c.id}, said at ${c.t.toFixed(1)}`).toBeGreaterThan(5);
  });
});

describe('a talk fetched ahead', () => {
  const town = () => {
    const asked: string[][] = [];
    const ada = { dist: 60, lines: ['3.01', '3.02', '3.03'] }, mags = { dist: 60, lines: ['4.04'] }, idle = { dist: 60, lines: [] as string[] };
    const t = new TalkAhead<typeof ada>((p) => p.lines, (ids) => void asked.push([...ids]));
    return { asked, ada, mags, idle, step: (rev = 1) => t.step([idle, mags, ada], rev) };
  };

  it('has the first lines of the nearest person with something to say from 25 m, and all of theirs from 14 m', () => {
    const w = town();
    w.step();
    expect(w.asked).toEqual([]);
    [w.ada.dist, w.mags.dist, w.idle.dist] = [24, 24.5, 3];
    w.step();
    w.step();
    expect(w.asked).toEqual([['3.01', '3.02']]);
    w.ada.dist = 13;
    w.step();
    w.step();
    expect(w.asked.slice(1)).toEqual([['3.01', '3.02', '3.03']]);
    // she is behind us, and the other is the one ahead
    [w.ada.dist, w.mags.dist] = [22, 20];
    w.step();
    expect(w.asked.slice(2)).toEqual([['4.04']]);
  });

  it('has the one line of small talk of whoever has no work for you, from right in front of them, and again next time', () => {
    const asked: string[][] = [];
    let next = '72.01';
    const amos = { dist: 10 };
    const t = new TalkAhead<typeof amos>(() => [], (ids) => void asked.push([...ids]), () => next);
    const at = (d: number): void => { amos.dist = d; t.step([amos], 1); };
    at(10);
    expect(asked).toEqual([]);
    at(5);
    at(4);
    expect(asked).toEqual([['72.01']]);
    next = '72.02';
    at(9);
    at(5);
    expect(asked).toEqual([['72.01'], ['72.02']]);
  });

  it('asks again when the quests have moved on, and after a long way off', () => {
    const w = town();
    w.ada.dist = 10;
    w.step(1);
    w.step(2);
    expect(w.asked.length).toBe(2);
    w.ada.dist = 28;
    w.step(2);
    w.ada.dist = 10;
    w.step(2);
    expect(w.asked.length).toBe(2);
    w.ada.dist = 40;
    w.step(2);
    w.ada.dist = 10;
    w.step(2);
    expect(w.asked.length).toBe(3);
  });
});

describe('the faces of the count', () => {
  it('come in from the boarding on, and are no part of any earlier step', () => {
    const steps = Array.from({ length: 13 }, (_, q) => Array.from({ length: 8 }, (_, i) => `mq${String(q + 1).padStart(2, '0')}.${i}`)).flat();
    expect(steps.filter(headsFrom)).toEqual(['mq13.2', 'mq13.3', 'mq13.4', 'mq13.5']);
  });
});
