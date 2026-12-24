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
      state:{level:4,weapon:()=>true,getFlag:(key:string)=>key!=='coach:gun',setFlag() {}},
      hud:{root:{classList:{contains:()=>false,toggle() {}}},messages:{hintStart:()=>true}}} as unknown as Game;
    const coach = new Coach(g);
    coach.update(5);
    expect(coach['now']).toBeNull();
    aboard = false;
    coach.update(.6);
    expect(coach['now']?.id).toBe('gun');
  });

  it('lights the wheel of a phone from the first gun until it has been drawn, once and for all', () => {
    let gun = false;
    const flags: Record<string, number> = {}, on = new Set<string>();
    const g = {cam:{cine:{}},player:{pos:{x:1,z:1}},rpg:{panels:{}},mobs:{list:[]},combat:{stance:'melee'},
      state:{weapon:()=>gun,getFlag:(k:string)=>flags[k],setFlag:(k:string,v:number)=>void (flags[k]=v)},
      hud:{root:{classList:{contains:()=>false,toggle:(k:string,v:boolean)=>void (v ? on.add(k) : on.delete(k))}}}} as unknown as Game;
    const lit = (c: Coach) => (c.update(.1), on.has('gun-new'));
    const coach = new Coach(g);
    expect(lit(coach)).toBe(false);
    gun = true;
    expect(lit(coach)).toBe(true);
    g.combat.stance = 'gun';
    expect(lit(coach)).toBe(false);
    g.combat.stance = 'melee';
    expect(lit(coach)).toBe(false);
    // (nor after a reload)
    expect(lit(new Coach(g))).toBe(false);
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
