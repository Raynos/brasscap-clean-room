// The table of the town's stages by itself, and every save there is against it.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { QUESTS_BY_ID } from './quests';
import { STAGES, STAGE_PLACES, STANDS, during, stageAt, stageOf, unseenFrom, type Stage, type StandKey } from './town-stages';

const CHAPTERS = new URL('../../../public/chapters/', import.meta.url);
const WANT: Record<string, Stage> = { '02': 1, '03': 1, '04': 1, '05': 1, deacon: 1, '06': 2, '07': 2, '08': 2, bess: 2, '09': 3, hobb: 3, '10': 3, '11': 3, '12': 3, crowe: 3, '13': 3, queen: 3 };

describe('the stages of the town', () => {
  it('every chapter that can be loaded comes to its own stage', () => {
    const files = readdirSync(CHAPTERS).filter((f) => f.endsWith('.json') && f !== 'index.json');
    const got = Object.fromEntries(files.map((f) => {
      const save = JSON.parse(readFileSync(new URL(f, CHAPTERS), 'utf8')) as { quests?: Parameters<typeof stageOf>[0] };
      return [f.replace('.json', ''), stageOf(save.quests ?? {})];
    }));
    expect(got).toEqual(WANT);
  });
  it('the strongholds are won with their own quests, in every chapter: the Mission after 5, the Hanging Houses after 9', () => {
    const won = (place: 'houses' | 'mission') => Object.keys(WANT).filter((f) => {
      const save = JSON.parse(readFileSync(new URL(`${f}.json`, CHAPTERS), 'utf8')) as { quests: Parameters<typeof stageOf>[0] };
      const n = stageAt(place, save.quests);
      const at = Object.entries(STANDS).filter(([, w]) => w.place === place && during(w, n)).map(([k]) => k);
      expect(at, `${place} in ${f}`).toHaveLength(1);
      return at[0] === `${place}-won`;
    }).sort();
    expect(won('mission')).toEqual(['06', '07', '08', '09', '10', '11', '12', '13', 'bess', 'crowe', 'hobb', 'queen']);
    expect(won('houses')).toEqual(['10', '11', '12', '13', 'crowe', 'queen']);
  });
  it('a new game finds it held, and the end of the story brings them home', () => {
    expect(stageOf({})).toBe(1);
    expect(stageOf({ mq05: { state: 'ready' } })).toBe(1);
    expect(stageOf({ mq05: { state: 'done' }, mq08: { state: 'done' }, mq13: { state: 'done' } })).toBe(4);
  });
  it('each stage is brought by a main quest that comes after the last one', () => {
    const order = [...QUESTS_BY_ID.keys()];
    const at = STAGES.map((s) => (s.after ? order.indexOf(s.after) : -1));
    for (const s of STAGES) if (s.after) expect(QUESTS_BY_ID.get(s.after)?.kind).toBe('main');
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
  it('a house of two coats wears one of them, and never both or neither', () => {
    const COATS: [StandKey, StandKey][] = [['hotel-shut', 'hotel-open'], ['assay-shut', 'assay-open'], ['bank-shut', 'bank-open'], ['depot-shut', 'depot-open'], ['doc-worn', 'doc-fresh'], ['undertaker', 'carpenter'], ['lamps-dark', 'lamps-lit']];
    for (const { stage } of STAGES) for (const pair of COATS) expect(pair.filter((k) => during(STANDS[k], stage)), `${pair[0]} at ${stage}`).toHaveLength(1);
  });
  it('no two stages of a place are the same', () => {
    for (const { stage } of STAGES.slice(1)) {
      const at = (n: number) => Object.entries(STANDS).filter(([, w]) => w.place === 'street' && during(w, n as Stage)).map(([k]) => k).join();
      expect(at(stage)).not.toBe(at(stage - 1));
    }
  });
  it('a place does not change under the eyes of whoever stands in it, and does while they are far off or under the rock', () => {
    for (const [k, p] of Object.entries(STAGE_PLACES)) {
      expect(unseenFrom(k as keyof typeof STAGE_PLACES, p.x, p.y, p.z), k).toBe(false);
      expect(unseenFrom(k as keyof typeof STAGE_PLACES, p.x + p.far + 1, p.y, p.z), k).toBe(true);
    }
    expect(unseenFrom('street', 228, 120, 90)).toBe(true);
  });
});
