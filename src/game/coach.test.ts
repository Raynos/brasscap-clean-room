import { describe, expect, it } from 'vitest';
import { LESSONS, lessonText, Coach } from './coach';
import type { Game } from './game';

describe('coach lines follow the device in hand', () => {
  const gun = LESSONS.find((l) => l.id === 'gun')!;

  it('waits for the round map and retires its lesson when the rounds take the corner', () => {
    const map = LESSONS.find(l => l.id === 'map')!;
    let phone = true;
    const g = {state:{level:2},cam:{fpTarget:1},mobs:{list:[]},player:{pos:{}},
      hud:{root:{classList:{contains:(s:string)=>s==='ph' && phone}}}} as unknown as Game;
    const coach = {age:50} as Coach;
    expect(map.when(g,coach)).toBe(false);
    expect(map.done!(g,coach)).toBe(true);
    phone = false;
    expect(map.when(g,coach)).toBe(true);
    phone = true;
    g.cam.fpTarget = 0;
    expect(map.when(g,coach)).toBe(true);
  });

  it('keeps the gun lesson off the glass until the rider has left the cage', () => {
    let aboard = true;
    const g = {cam:{},player:{pos:{x:1,z:1}},rpg:{panels:{}},mobs:{list:[]},
      rides:{lifts:[{riding:false,aboard:()=>aboard}]},combat:{stance:'melee'},
      state:{level:4,save:{flags:{},quests:{}},weapon:()=>true,getFlag:(key:string)=>key!=='coach:gun',setFlag() {}},
      hud:{root:{classList:{contains:()=>false}},messages:{hintStart:()=>true}}} as unknown as Game;
    const coach = new Coach(g);
    coach.update(5);
    expect(coach['now']).toBeNull();
    aboard = false;
    coach.update(.6);
    expect(coach['now']?.id).toBe('gun');
  });

  it('touch gets thumb words, keys and mouse get key words', () => {
    expect(lessonText(gun, 'touch')).toBe(gun.touch);
    expect(lessonText(gun, 'kbm')).toBe(gun.keys);
  });

  it('no touch line names a key or the mouse, and no key line names a thumb or a tap', () => {
    for (const l of LESSONS) {
      expect(l.touch).not.toMatch(/\b(click|mouse|right button|[A-Z] (draws|rolls|drinks|opens)|W A S D)\b/i);
      expect(l.keys).not.toMatch(/\b(thumb|tap)\b/i);
    }
  });

  it('desktop aim is taught as a toggle, not a hold', () => {
    expect(gun.keys).not.toMatch(/\bhold\b/i);
    expect(gun.keys).toMatch(/right-click/i);
  });
});

describe('only what has not been done yet is taught', () => {
  const at = (flags: Record<string, number>, quests: Record<string, { state: string }> = {}) => ({
    state: { save: { flags, quests }, getFlag: (k: string) => flags[k] },
  }) as unknown as Game;
  const taught = (g: Game) => LESSONS.filter((l) => !l.known(g)).map((l) => l.id);

  it('a new drifter is taught everything', () => {
    expect(taught(at({}))).toEqual(LESSONS.map((l) => l.id));
  });

  it('a game loaded at the Halt, the train fight behind it, does not say how to walk (judge, release 2, U11)', () => {
    expect(taught(at({ 'script:opening:hand': 1, 'script:scene:river': 1, 'coach:fight': 1 }, { mq01: { state: 'active' } }))).not.toContain('move');
  });

  it('what was done by hand is not taught: a step, a blow and a roll, a drink, a shot, the map', () => {
    expect(taught(at({ 'move:walk': 1 }))).not.toContain('move');
    expect(taught(at({ 'move:attack': 1 }))).toContain('fight');
    expect(taught(at({ 'move:attack': 1, 'move:dodge': 2 }))).not.toContain('fight');
    expect(taught(at({ 'move:heal': 1 }))).not.toContain('tonic');
    expect(taught(at({ 'move:fire': 3 }))).not.toContain('gun');
    expect(taught(at({ 'move:map': 1 }))).not.toContain('map');
    // (named on the bar and never used is not done)
    expect(taught(at({ 'move:heal': 30 }))).toContain('tonic');
  });

  it('a save far into the story, kept before anything was counted, is taught nothing', () => {
    const done = Object.fromEntries(['mq01', 'mq02', 'mq03', 'mq04', 'mq05'].map((q) => [q, { state: 'done' }]));
    expect(taught(at({}, done))).toEqual([]);
  });
});
