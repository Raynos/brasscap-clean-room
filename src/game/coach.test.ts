import { describe, expect, it } from 'vitest';
import { LESSONS, lessonText, Coach } from './coach';
import { Messages } from '../ui/messages-logic';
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
      state:{level:4,save:{quests:{}},weapon:()=>true,getFlag:(key:string)=>key!=='coach:gun'&&key!=='coach:drawn',setFlag() {}},
      hud:{root:{classList:{contains:()=>false,toggle() {}}},messages:{hintStart:()=>true}}} as unknown as Game;
    const coach = new Coach(g);
    coach.update(5);
    expect(coach['now']).toBeNull();
    aboard = false;
    coach.update(.6);
    expect(coach['now']?.id).toBe('gun');
  });

  /** A drifter in town, with the HUD's own queue, a tenth of a second at a time. */
  const town = (flags: Record<string, number> = {}, quests: Record<string, { state: string }> = {}) => {
    const messages = new Messages(), on = new Set<string>(), facts = { talk: false, fight: false };
    const g = {cam:{},player:{pos:{x:1,z:1}},rpg:{panels:{}},mobs:{list:[]},combat:{stance:'melee'},gun:false,
      state:{level:2,hp:1,maxHp:1,save:{quests},weapon:()=>g.gun,bestTonic() {},getFlag:(k:string)=>flags[k],setFlag:(k:string,v:number)=>void (flags[k]=v)},
      hud:{messages,root:{classList:{contains:()=>false,toggle:(k:string,v:boolean)=>void (v ? on.add(k) : on.delete(k))}}}} as unknown as Game & { gun: boolean };
    const coach = new Coach(g);
    const run = (secs: number, until = () => false): number => {
      let t = 0;
      for (; t < secs && !until(); t += .1) {
        messages.tick(.1, facts);
        coach.update(.1);
      }
      return t;
    };
    return { g, coach, messages, flags, facts, run, lit: () => on.has('gun-new'), says: () => coach['now']?.id };
  };

  it('says how to draw within six seconds of the talk that gave the gun, before anything else that waits', () => {
    const t = town();
    t.run(60);
    t.facts.talk = true;
    t.run(5);
    t.g.gun = true;
    t.messages.banner({ title: 'A Dollar a Day', sub: 'New job' });
    for (const text of ['Two old Navies', 'Coyotes 0/3', 'A tonic']) t.messages.toast({ text, kind: 'loot' });
    t.messages.banner({ title: 'Brasscap', soft: true });
    t.facts.talk = false;
    expect(t.run(20, () => t.says() !== undefined)).toBeLessThan(6);
    expect(t.says()).toBe('gun');
    // (and it stays till it is read, whatever waits)
    t.run(5);
    expect(t.says()).toBe('gun');
    // drawn, by whatever way: learned, and the line goes
    t.g.combat.stance = 'gun';
    t.run(.3);
    expect(t.says()).toBeUndefined();
    expect(t.flags['coach:drawn']).toBe(1);
  });

  it('never teaches the draw to whoever has had the gun in hand, also after Continue; and once more to whoever has not', () => {
    const t = town();
    t.g.gun = true;
    t.g.combat.stance = 'gun';
    t.run(1);
    t.g.combat.stance = 'melee';
    const never = (x: ReturnType<typeof town>) => expect(x.run(120, () => x.says() === 'gun')).toBeGreaterThan(119);
    never(t);
    const again = town(t.flags);
    again.g.gun = true;
    never(again);
    // the line was read and the gun left where it was
    const slow = town();
    slow.g.gun = true;
    slow.run(30);
    expect(slow.flags['coach:gun']).toBe(1);
    const next = town(slow.flags);
    next.g.gun = true;
    expect(next.run(20, () => next.says() === 'gun')).toBeLessThan(6);
    next.run(12);
    never(next);
    // a save from before anybody asked, with the job done long ago
    const old = town({ 'coach:gun': 1 }, { mq02: { state: 'done' } });
    old.g.gun = true;
    never(old);
    expect(old.lit()).toBe(false);
  });

  it('lights the wheel of a phone from the first gun until it has been drawn, once and for all', () => {
    const t = town();
    t.run(.1);
    expect(t.lit()).toBe(false);
    t.g.gun = true;
    t.run(.1);
    expect(t.lit()).toBe(true);
    t.g.combat.stance = 'gun';
    t.run(.1);
    expect(t.lit()).toBe(false);
    t.g.combat.stance = 'melee';
    t.run(.1);
    expect(t.lit()).toBe(false);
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
