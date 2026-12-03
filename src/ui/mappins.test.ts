import { describe, expect, it } from 'vitest';
import { ACTIVITIES } from '../game/data/activities';
import type { QuestMarker, QuestView } from '../game/quests/types';
import { TOWN_SPOTS } from '../game/rpg/logic';
import { newGame } from '../game/rules/player-state';
import { icon } from './icons';
import { activitiesAt, buildPins, PIN_GLYPHS, PIN_KINDS } from './mappins';
import { recKill } from './records';

function quests(markers: Record<string, QuestMarker> = {}, board: Partial<QuestView>[] = []) {
  return {
    marker: (npc: string) => markers[npc] ?? 'none',
    board: () => board as QuestView[],
    view: () => undefined,
  };
}

describe('buildPins', () => {
  it('a new rider sees no finds, no foes and nobody asking', () => {
    const pins = buildPins(newGame(), quests());
    expect(pins.filter((p) => p.kind !== 'activity')).toEqual([]);
  });

  it('pins whoever has work or pay where they stand, pay drawn last', () => {
    const pins = buildPins(newGame(), quests({ larkin: 'ready', fitch: 'available', odalys: 'low', mags: 'active' }));
    const q = pins.filter((p) => p.id.startsWith('npc:'));
    expect(q.map((p) => [p.id, p.kind])).toEqual([
      ['npc:odalys', 'low'],
      ['npc:fitch', 'offer'],
      ['npc:larkin', 'handin'],
    ]);
    const larkin = q.find((p) => p.id === 'npc:larkin')!;
    expect([larkin.x, larkin.z]).toEqual([TOWN_SPOTS.larkin!.x, TOWN_SPOTS.larkin!.z]);
    expect(larkin).toMatchObject({ name: 'Ada Larkin', note: 'Sheriff' });
  });

  it('follows Wen Li from her cage to Candlewick', () => {
    const s = newGame();
    const caged = buildPins(s, quests({ wen: 'available' })).find((p) => p.id === 'npc:wen')!;
    s.flags['npc:wen'] = 'candlewick';
    const free = buildPins(s, quests({ wen: 'available' })).find((p) => p.id === 'npc:wen')!;
    expect(Math.hypot(caged.x - free.x, caged.z - free.z)).toBeGreaterThan(50);
  });

  it('the board is pinned when a poster can be taken', () => {
    const s = newGame();
    s.level = 5;
    expect(buildPins(s, quests({}, [{ state: 'available', level: 4 }])).find((p) => p.id === 'board')!.kind).toBe('offer');
    expect(buildPins(s, quests({}, [{ state: 'available', level: 9 }])).find((p) => p.id === 'board')!.kind).toBe('low');
    expect(buildPins(s, quests({}, [{ state: 'active', level: 4 }])).find((p) => p.id === 'board')).toBeUndefined();
  });

  it('marks what was found with what it said', () => {
    const s = newGame();
    s.collected.push('brass_cap_01', 'novel_02', 'no_such_thing');
    const finds = buildPins(s, quests()).filter((p) => p.kind === 'find');
    expect(finds.map((p) => p.id)).toEqual(['find:brass_cap_01', 'find:novel_02']);
    expect(finds[0]).toMatchObject({ x: 240, z: 22, note: 'Stage Road', glyph: 'coin' });
    expect(finds[1]!.glyph).toBe('book');
  });

  it('marks a named enemy once beaten, once however many ride with them', () => {
    const s = newGame();
    s.flags[recKill('elite_old_scratch')] = 2;
    s.flags[recKill('boss_deacon')] = 1; // bosses do not come back: no pin
    const foes = buildPins(s, quests()).filter((p) => p.kind === 'foe');
    expect(foes.map((p) => p.id)).toEqual(['foe:elite_old_scratch']);
    expect(foes[0]).toMatchObject({ x: 290, z: 127, name: 'Old Scratch' });
    expect(foes[0]!.note).toContain('2 times');
  });

  it('a pastime shows once it has a best, with its medal', () => {
    const s = newGame();
    const far = ACTIVITIES.find((a) => a.id === 'act_zipline')!;
    expect(buildPins(s, quests()).some((p) => p.id === 'act:act_zipline')).toBe(activitiesAt(far.start.x, far.start.z).length === 0);
    s.bests.act_dynamite = 400;
    expect(buildPins(s, quests()).find((p) => p.id === 'act:act_dynamite')).toMatchObject({ kind: 'activity', medal: 'gold' });
  });

  it('never doubles a pastime that already has its place on the map', () => {
    const pins = buildPins({ ...newGame(), bests: Object.fromEntries(ACTIVITIES.map((a) => [a.id, a.medals[0]])) }, quests());
    const acts = pins.filter((p) => p.kind === 'activity');
    expect(acts.length).toBeLessThan(ACTIVITIES.length);
    expect(new Set(acts.map((p) => p.id)).size).toBe(acts.length);
  });

  it('keeps the draw order and has an icon for every glyph', () => {
    const s = newGame();
    s.collected.push('vista_01');
    s.flags[recKill('elite_old_scratch')] = 1;
    s.bests.act_dynamite = 400;
    const order = buildPins(s, quests({ larkin: 'ready', fitch: 'available' })).map((p) => PIN_KINDS.indexOf(p.kind));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const g of PIN_GLYPHS) expect(icon(g)).toContain('<path');
  });
});
