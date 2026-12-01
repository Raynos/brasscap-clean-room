import { afterEach, describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { ACTIVITIES } from '../game/data/activities';
import { COLLECTIBLES } from '../game/data/collectibles';
import { ENEMIES } from '../game/data/enemies';
import { QUESTS } from '../game/data/quests';
import { newGame, PlayerState } from '../game/rules/player-state';
import { POIS } from '../world/pois';
import { buildRecords, playTime, REC_DEATHS, REC_EARNED, REC_KILLS, recKill, trackRecords } from './records';

afterEach(() => bus.clear());

describe('buildRecords', () => {
  it('a new rider has done nothing, and every section knows how much there is to do', () => {
    const r = buildRecords(newGame());
    expect(r.count.pastimes[0]).toBe(0);
    expect(r.count.pastimes[1]).toBeGreaterThanOrEqual(ACTIVITIES.length);
    expect(r.count.finds).toEqual([0, COLLECTIBLES.length]);
    expect(r.count.places).toEqual([0, POIS.length]);
    expect(r.count.trophies).toEqual([0, ENEMIES.filter((e) => e.boss || e.elite || e.rareOf).length]);
    expect(r.count.bounties).toEqual([0, QUESTS.filter((q) => q.kind === 'bounty').length]);
    expect(r.pastimes.every((p) => p.best === '' && p.medal === '')).toBe(true);
    expect(r.bounties.every((b) => b.state === 'unknown' || b.state === 'posted')).toBe(true);
    expect(r.totals.find((t) => t.label === 'Enemies put down')!.value).toBe('0');
  });

  it('reads bests with their medal and the next one up', () => {
    const s = newGame();
    const g = ACTIVITIES.find((a) => a.id === 'act_gallery')!;
    s.bests.act_gallery = g.medals[1];
    s.bests.act_duel_dandy_jim = 0.3124;
    const r = buildRecords(s);
    const row = r.pastimes.find((p) => p.id === 'act_gallery')!;
    expect(row).toMatchObject({ best: String(g.medals[1]), medal: 'silver', next: `Gold at ${g.medals[2]}` });
    expect(r.pastimes.find((p) => p.id === 'act_duel_dandy_jim')).toMatchObject({ best: '0.31 s', duel: true });
    expect(r.count.pastimes[0]).toBe(2);
  });

  it('counts finds by set and keeps what each one said', () => {
    const s = newGame();
    s.collected.push('brass_cap_01', 'brass_cap_03', 'novel_02');
    s.flags['set_done:novel'] = 1;
    const r = buildRecords(s);
    const caps = r.sets.find((x) => x.id === 'brass_cap')!;
    expect(caps.found).toBe(2);
    expect(caps.total).toBe(20);
    expect(caps.finds[0]).toBe('Stage Road');
    expect(caps.finds[1]).toBe('');
    expect(r.sets.find((x) => x.id === 'novel')!.done).toBe(true);
    expect(r.count.finds[0]).toBe(3);
  });

  it('a claimed bounty is a trophy even on a save older than the kill counter', () => {
    const s = newGame();
    s.quests.mq04 = { state: 'done', objective: 0, count: 0 };
    s.quests.bounty_deacon = { state: 'done', objective: 1, count: 0 };
    s.quests.bounty_dandy_jim = { state: 'active', objective: 0, count: 0 };
    const r = buildRecords(s);
    expect(r.bounties.find((b) => b.id === 'bounty_deacon')).toMatchObject({ state: 'claimed', name: 'The Deacon' });
    expect(r.bounties.find((b) => b.id === 'bounty_dandy_jim')!.state).toBe('taken');
    expect(r.trophies.find((g) => g.id === 'boss')!.rows.find((t) => t.id === 'boss_deacon')!.kills).toBe(1);
    s.flags[recKill('boss_deacon')] = 3;
    expect(buildRecords(s).trophies[0]!.rows.find((t) => t.id === 'boss_deacon')!.kills).toBe(3);
  });

  it('places are counted by region, discovered ones only', () => {
    const s = newGame();
    s.discovered.push('saloon', 'gunsmith', 'perdition');
    s.flags['seen:brasscap'] = 1;
    const r = buildRecords(s);
    expect(r.regions.find((x) => x.id === 'brasscap')).toMatchObject({ found: 2, seen: true });
    expect(r.regions.reduce((n, x) => n + x.total, 0)).toBe(POIS.length);
    expect(r.count.places[0]).toBe(3);
  });
});

describe('trackRecords', () => {
  it('counts kills, named kills, deaths and silver earned', () => {
    const st = new PlayerState(newGame());
    trackRecords(st);
    const kill = (defId: string, o: { rare?: boolean; elite?: boolean; boss?: boolean } = {}) =>
      bus.emit('enemy:killed', { uid: 1, defId, level: 3, pos: { x: 0, y: 0, z: 0 }, rare: !!o.rare, elite: !!o.elite, boss: !!o.boss });
    kill('coyote');
    kill('ghost_coyote', { rare: true });
    kill('ghost_coyote', { rare: true });
    kill('boss_deacon', { boss: true });
    bus.emit('player:died', { source: 'coyote' });
    bus.emit('money:changed', { delta: 25, total: 25 });
    bus.emit('money:changed', { delta: -10, total: 15 });
    expect(st.getFlag(REC_KILLS)).toBe(4);
    expect(st.getFlag(recKill('ghost_coyote'))).toBe(2);
    expect(st.getFlag(recKill('boss_deacon'))).toBe(1);
    expect(st.getFlag(recKill('coyote'))).toBeUndefined();
    expect(st.getFlag(REC_DEATHS)).toBe(1);
    expect(st.getFlag(REC_EARNED)).toBe(25);
  });
});

describe('playTime', () => {
  it('reads as hours and minutes', () => {
    expect(playTime(59)).toBe('0m');
    expect(playTime(4 * 3600 + 12 * 60 + 5)).toBe('4h 12m');
  });
});
