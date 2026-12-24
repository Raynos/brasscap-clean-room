import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getNpc, NPCS } from '../game/data/npcs';
import { DRIFTERS } from '../game/rpg/townlife-logic';
import { QUESTS } from '../game/data/quests';
import { COAT_NAME, cleanName, ROSTER, rollOrder } from './roster';
import SECS from './secs.json';
import { HEARD } from './heard';
import { CALLS } from './roll';
import { lineSecs, SCRIPT, scriptLine, VOICES } from './script';
import { AFTER, BEFORE, GREY_HINT, MIRRORS_HINT, numberOf, SMALL_TALK, SPARES, TALES, TOWN_VOICES, voiceOfLook } from './small-talk';

describe('the book', () => {
  it('holds sixty names: forty-nine alive, eleven of the section crew', () => {
    expect(ROSTER.length).toBe(60);
    expect(ROSTER.filter((r) => !r.dead).length).toBe(49);
    expect(ROSTER.filter((r) => r.coach).length).toBe(9);
    expect(ROSTER.filter((r) => r.aloud).length).toBe(10);
    expect(new Set(ROSTER.map((r) => r.name)).size).toBe(60);
    expect(new Set(ROSTER.map((r) => r.lamp)).size).toBe(60);
    expect(new Set(ROSTER.map((r) => r.line)).size).toBe(60);
    const sam = ROSTER.find((r) => r.name === 'Samuel Reddick')!;
    expect([sam.lamp, sam.owed]).toEqual([212, 40]);
    expect(rollOrder().length).toBe(60);
    expect(rollOrder().at(-1)).toBe(sam);
  });

  it('never leaves the drifter without a name', () => {
    expect(cleanName('   ')).toBe(COAT_NAME);
    expect(cleanName('Bartholomew Longfellow')).toBe('Bartholomew');
    expect(cleanName('<b>Ann</b>').length).toBeLessThanOrEqual(12);
    expect(COAT_NAME.length).toBeLessThanOrEqual(12);
  });
});

describe('the spoken script', () => {
  it('numbers every line once, in order, with a speaker, a mood and a length', () => {
    const ids = SCRIPT.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort((a, b) => Number(a) - Number(b))).toEqual(ids);
    for (const l of SCRIPT) {
      expect(l.who === 'player' || l.who in VOICES || !!getNpc(l.who), `${l.id} ${l.who}`).toBe(true);
      expect(l.mood.length, l.id).toBeGreaterThanOrEqual(3);
      expect(l.id in SECS, `${l.id} is timed: run python3 tools/story/clock.py`).toBe(true);
      expect(lineSecs(l.id), `${l.id} drags`).toBeLessThanOrEqual(8);
    }
  });

  it('never says what the drifter is', () => {
    const said = [...SCRIPT.map((l) => l.text), ...QUESTS.flatMap((q) => [...q.offer, ...q.progress, ...q.complete].map((l) => l.text))];
    for (const t of said) expect(t, t).not.toMatch(/\bmy son\b|\bmister\b|\bma'am\b|\bA man who misses\b/i);
  });

  it('is what the story quests say: every line they speak is in the script', () => {
    const ids = new Set(SCRIPT.map((l) => l.id));
    for (const q of QUESTS.filter((x) => x.kind === 'main' && x.id !== 'mq01')) {
      for (const l of [...q.offer, ...q.progress, ...q.complete]) expect(l.id && ids.has(l.id), `${q.id}: ${l.text}`).toBeTruthy();
    }
  });

  it('is what the side quests and the activities say, each from a range of its own, by whoever gives it', () => {
    const side = QUESTS.filter((q) => q.kind === 'side' || q.kind === 'activity');
    const from = side.map((q) => {
      const said = [...q.offer, ...q.progress, ...q.complete];
      for (const l of said) {
        expect(l.id, `${q.id}: ${l.text}`).toBeTruthy();
        expect([q.giver, q.turnIn, 'player'], `${q.id}: ${l.id}`).toContain(l.who);
      }
      const ranges = new Set(said.map((l) => l.id!.split('.')[0]));
      expect([...ranges], q.id).toHaveLength(1);
      expect(said.map((l) => l.id), q.id).toEqual(SCRIPT.filter((l) => l.id.split('.')[0] === [...ranges][0]).map((l) => l.id));
      return [...ranges][0];
    });
    expect(new Set(from).size).toBe(side.length);
  });

  it('has no line that nobody hears', () => {
    const src = (f: string): string => readFileSync(new URL(f, import.meta.url), 'utf8');
    const places = ['./scenes.ts', '../game/data/learnt.ts', './opening.ts', './chase.ts', './story.ts', './heard.ts', '../game/mobs/brains.ts', '../game/queen.ts', '../game/data/quests.ts', '../game/mobs/shouts.ts', '../game/trainfight.ts', '../game/deacon-bells.ts', '../game/bess-cut.ts', '../game/data/roadside.ts'].map(src).join('\n');
    const heard = new Set([...places.matchAll(/\b\d+\.\d\d\b/g)].map((m) => m[0]));
    for (const c of CALLS) if (c.say) heard.add(c.say);
    // (small talk is asked for by who says it and what: below)
    expect(SCRIPT.filter((l) => !heard.has(l.id) && Number(l.id) < 71).map((l) => l.id)).toEqual([]);
    for (const h of HEARD) for (const id of h.say) expect(() => scriptLine(id)).not.toThrow();
  });

  it('has a number and a voice for all the small talk, and none that nobody says', () => {
    const said = new Set<string>();
    const say = (who: string, text: string): void => {
      expect(numberOf(who, text), `${who}: ${text}`).toBeTruthy();
      said.add(numberOf(who, text)!);
    };
    for (const n of NPCS) for (const t of n.idle) say(n.id, t);
    for (const d of DRIFTERS) for (const t of d.idle) say(voiceOfLook(d.look), t);
    for (const t of [...BEFORE, ...AFTER, ...Object.values(TALES)]) say(TOWN_VOICES.find((v) => numberOf(v, t)) ?? 'nobody', t);
    for (const t of [MIRRORS_HINT, GREY_HINT]) for (const v of TOWN_VOICES) say(v, t);
    // (whoever rides by in a raid)
    for (const d of DRIFTERS.filter((x) => x.ride)) for (const t of SPARES) say(voiceOfLook(d.look), t);
    expect(SMALL_TALK.map((s) => s[0]).filter((id) => !said.has(id))).toEqual([]);
    // each voice of the street has something for the train coming, or gone, or for a quiet hour, early and late
    for (const set of [BEFORE, AFTER]) for (const v of TOWN_VOICES) expect(set.slice(8).filter((t) => numberOf(v, t)).length, v).toBeGreaterThanOrEqual(5);
  });

  it('says every name that is read aloud at the Halt, and gives it the time', () => {
    for (const c of CALLS.filter((x) => x.by)) {
      expect(c.say, c.who.name).toBeTruthy();
      expect(lineSecs(c.say!), c.who.name).toBeLessThanOrEqual(c.secs);
    }
  });
});
