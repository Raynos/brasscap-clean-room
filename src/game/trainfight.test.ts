import { describe, expect, it } from 'vitest';
import { buildBoxcar, buildCaboose, buildCoach, buildFlatcar, buildLoco, buildTender, type VehicleModel } from '../world/props/rolling';
import { LOOT, getEnemy } from './data';
import { QUESTS } from './data/quests';
import { keepOnFrame, type MobFrame } from './mobs/mob';
import { isRecordedScript } from './rpg/logic';
import {
  BESS,
  BESS_DOWN,
  BoardWatch,
  KEEPS,
  Wounds,
  CAPTURED,
  CAR,
  CREW,
  QUEST,
  THROTTLE_KEY,
  bessShielded,
  bessThrottle,
  crewDone,
  deckAt,
  deckFrame,
  mayCrew,
  mayFill,
  type CrewQuest,
} from './trainfight';

// the consist, in train.ts order
const CONSIST: VehicleModel[] = [buildLoco(), buildTender(), buildBoxcar(0x7a2e22, 1), buildFlatcar(1), buildCoach(0x2f4a3a, 1), buildBoxcar(0x8a6a30, 2), buildFlatcar(2), buildCaboose()];

const frame = (car: number, deck: number): MobFrame => ({ node: null as never, ...deckFrame(CONSIST[car]!, deck) });

describe('keepOnFrame', () => {
  const f: MobFrame = { node: null as never, y: 1, minX: -1, maxX: 1, minZ: -5, maxZ: 5, solids: [{ x: -0.5, z: 0, hx: 0.5, hz: 0.5 }] };
  const out = { x: 0, z: 0 };

  it('leaves a clear spot alone', () => {
    expect(keepOnFrame(f, 0.8, 3, 0.4, out)).toBe(false);
    expect(out).toEqual({ x: 0.8, z: 3 });
  });

  it('never lets a body off the deck', () => {
    expect(keepOnFrame(f, 4, -9, 0.4, out)).toBe(true);
    expect(out).toEqual({ x: 1, z: -5 });
  });

  it('pushes out of freight the short way, onto deck that exists', () => {
    // just inside the crate's right face: out to the right
    keepOnFrame(f, 0.2, 0.1, 0.4, out);
    expect(out.x).toBeCloseTo(0.4);
    expect(out.z).toBeCloseTo(0.1);
    // deep on the crate's left, where the deck ends: out along the car instead
    keepOnFrame(f, -0.9, 0.3, 0.4, out);
    expect(out.z).toBeCloseTo(0.9);
    expect(out.x).toBeCloseTo(-0.9);
  });
});

describe('deck frames', () => {
  it('flatcars walk round all their freight, roofs are clear', () => {
    expect(frame(CAR.flatcar1, 0).solids!.length).toBe(7);
    expect(frame(CAR.boxcar1, 0).solids).toEqual([]);
    expect(frame(CAR.tender, 0).solids).toEqual([]);
    // the cupola stands on the caboose roof
    expect(frame(CAR.caboose, 0).solids!.length).toBe(1);
    // the coach roof is the narrow clerestory
    const roof = frame(CAR.coach, 0);
    expect(roof.maxX).toBeLessThan(0.5);
  });

  it('keeps the feet in from every edge', () => {
    for (const m of CONSIST) {
      m.decks.forEach((d, i) => {
        const f = deckFrame(m, i);
        expect(f.y).toBe(d.y);
        expect(f.minX).toBeGreaterThanOrEqual(d.minX);
        expect(f.maxX).toBeLessThanOrEqual(d.maxX);
        expect(f.minZ).toBeLessThanOrEqual(f.maxZ);
        expect(f.minX).toBeLessThanOrEqual(f.maxX);
      });
    }
  });

  it('finds the deck under a point, nearest in height', () => {
    const coach = CONSIST[CAR.coach]!;
    expect(deckAt(coach.decks, 0, 0, 4)!.y).toBeCloseTo(4.01);
    expect(deckAt(coach.decks, 0.5, 5.6, 1.3)!.y).toBeCloseTo(1.2);
    expect(deckAt(coach.decks, 0, 9, 1)).toBeNull();
  });
});

describe('the crew', () => {
  const mq08 = QUESTS.find((q) => q.id === QUEST)!;

  it('is 9-14 hands of the 10-12 band, Bess on the tender', () => {
    expect(CREW.length).toBeGreaterThanOrEqual(9);
    expect(CREW.length).toBeLessThanOrEqual(14);
    for (const s of CREW) {
      const d = getEnemy(s.def);
      expect(d, s.id).toBeDefined();
      expect(d!.band, s.id).toBe('10-12');
      expect(d!.brain, s.id).not.toBe('rider');
      expect(d!.brain, s.id).not.toBe('thrower');
    }
    const bess = CREW.filter((s) => s.def === BESS);
    expect(bess.length).toBe(1);
    expect(bess[0]!.car).toBe(CAR.tender);
    expect(new Set(CREW.map((s) => s.id)).size).toBe(CREW.length);
  });

  it('guards the way to the engine: reaching it is the job, not a count of six', () => {
    expect(mq08.objectives.some((o) => o.type === 'kill' && o.enemy !== BESS)).toBe(false);
    expect(CREW.filter((s) => s.def !== BESS).length).toBeGreaterThan(6);
  });

  it('stands everyone on clear deck, apart from each other', () => {
    expect(CONSIST.map((m) => m.kind)).toEqual(['loco', 'tender', 'boxcar', 'flatcar', 'coach', 'boxcar', 'flatcar', 'caboose']);
    const out = { x: 0, z: 0 };
    for (const s of CREW) {
      const f = frame(s.car, s.deck);
      // a humanoid's radius is 0.36 x scale x bulk; 1.3 is the bulkiest look
      const r = 0.36 * 1.3 * (getEnemy(s.def)!.scale ?? 1);
      expect(keepOnFrame(f, s.x, s.z, r, out), s.id).toBe(false);
      for (const o of CREW) {
        if (o === s || o.car !== s.car || o.deck !== s.deck) continue;
        expect(Math.hypot(o.x - s.x, o.z - s.z), `${s.id}/${o.id}`).toBeGreaterThan(1.5);
      }
    }
  });
});

describe('the quest chain', () => {
  const mq08 = QUESTS.find((q) => q.id === QUEST)!;
  const at = (pred: (o: (typeof mq08.objectives)[number]) => boolean) => mq08.objectives.findIndex(pred);

  it('runs boarded, the engine, Bess, key, throttle in that order', () => {
    const boarded = at((o) => o.type === 'event' && o.event === 'train:boarded');
    const guards = at((o) => o.type === 'event' && o.key === 'train:engine');
    const bess = at((o) => o.type === 'kill' && o.enemy === BESS);
    const key = at((o) => o.type === 'collect' && o.item === THROTTLE_KEY);
    const captured = at((o) => o.type === 'event' && o.event === 'train:captured');
    expect(boarded).toBeGreaterThanOrEqual(0);
    expect([boarded, guards, bess, key, captured]).toEqual([...[boarded, guards, bess, key, captured]].sort((a, b) => a - b));
    expect(new Set([boarded, guards, bess, key, captured]).size).toBe(5);
    expect(mq08.onComplete).toEqual(expect.arrayContaining(['flag:train_owned', 'train:player_owned']));
  });

  it('Bess always carries the throttle key', () => {
    const t = LOOT.find((l) => l.id === BESS)!;
    expect(t.rolls.find((e) => e.id === THROTTLE_KEY)?.chance).toBe(1);
  });

  it('records the scripts Train.owned reads back as flags', () => {
    expect(isRecordedScript(BESS_DOWN)).toBe(true);
    expect(isRecordedScript(CAPTURED)).toBe(true);
    expect(isRecordedScript('train:player_owned')).toBe(true);
  });

  const q = (o: Partial<CrewQuest>): CrewQuest => ({ owned: false, state: 'available', objective: -1, bessAt: 3, ...o });

  it('keeps the crew while anyone still needs them', () => {
    expect(crewDone(q({}))).toBe(false);
    expect(crewDone(q({ owned: true }))).toBe(true);
    expect(crewDone(q({ state: 'done' }))).toBe(true);
    // owned, but the job is back at the guards (abandoned and taken again): they come back
    expect(crewDone(q({ owned: true, state: 'active', objective: 2 }))).toBe(false);
    expect(crewDone(q({ owned: true, state: 'active', objective: 3 }))).toBe(false);
    expect(crewDone(q({ owned: true, state: 'active', objective: 4 }))).toBe(true);
  });

  it('shields Bess only until her guards are counted', () => {
    expect(bessShielded(q({}))).toBe(false);
    expect(bessShielded(q({ state: 'active', objective: 0 }))).toBe(true);
    expect(bessShielded(q({ state: 'active', objective: 2 }))).toBe(true);
    expect(bessShielded(q({ state: 'active', objective: 3 }))).toBe(false);
    expect(bessShielded(q({ state: 'ready', objective: -1 }))).toBe(false);
  });
});

describe('pacing', () => {
  it('Bess stokes the firebox as she gets angry', () => {
    expect(bessThrottle(12.8, 1)).toBe(12.8);
    expect(bessThrottle(12.8, 2)).toBeGreaterThan(12.8);
    expect(bessThrottle(12.8, 3)).toBeGreaterThan(bessThrottle(12.8, 2));
    expect(bessThrottle(12.8, 3)).toBeLessThanOrEqual(27);
  });

  it('never leaves a rider on an empty train: fresh hands come up behind the camera', () => {
    const o = { boot: false, aboard: true, nearest: 3, seen: false, dist: 20 };
    expect(mayFill(o)).toBe(true);
    expect(mayFill({ ...o, seen: true })).toBe(false);
    expect(mayFill({ ...o, dist: 10 })).toBe(false);
    expect(mayFill({ ...o, aboard: false, dist: 10 })).toBe(true);
    expect(mayFill({ ...o, seen: true, boot: true })).toBe(true);
    expect(mayFill({ ...o, nearest: 400, boot: true })).toBe(false);
  });

  it('only crews the train where nobody can watch it happen', () => {
    const o = { aboard: false, nearest: 150, inView: false, hidden: false };
    expect(mayCrew(o)).toBe(true);
    expect(mayCrew({ ...o, aboard: true })).toBe(false);
    expect(mayCrew({ ...o, nearest: 100 })).toBe(false);
    expect(mayCrew({ ...o, inView: true })).toBe(false);
    expect(mayCrew({ ...o, inView: true, hidden: true })).toBe(true);
    expect(mayCrew({ ...o, inView: true, nearest: 240 })).toBe(true);
    expect(mayCrew({ ...o, nearest: 400 })).toBe(false);
  });

  it('counts a boarding once, not every leap between cars', () => {
    const w = new BoardWatch();
    expect(w.step(null, true, false)).toBeNull();
    expect(w.step(3, true, false)).toBe('boarded');
    expect(w.step(null, false, false)).toBeNull(); // in the air over the coupling
    expect(w.step(4, true, false)).toBeNull();
    expect(w.step(null, true, false)).toBe('left');
    expect(w.step(null, true, false)).toBeNull();
    expect(w.step(7, true, false)).toBe('boarded');
    expect(w.step(null, false, true)).toBe('left');
  });
});

describe('Bess, left half beaten', () => {
  const of = (now: number, frac: number, aggro: boolean, dead = false) => ({ now, frac, phase: frac < 0.6 ? 2 : 1, aggro, dead });
  it('is as hurt as she was when the train comes round again, though she has gone back to her post and rested', () => {
    const w = new Wounds();
    expect(w.step(of(0, 1, true))).toBeNull();
    expect(w.step(of(30, 0.4, true))).toBeNull();
    expect(w.step(of(45, 1, false))).toBe(0.4);
    expect(w.phase).toBe(2);
    expect(w.step(of(130, 1, false))).toBe(0.4);
    expect(KEEPS).toBeGreaterThan(300);
  });
  it('is no better for having killed them', () => {
    const w = new Wounds();
    w.step(of(300, 0.4, true));
    expect(w.step(of(301, 0.4, true, true))).toBeNull();
    expect(w.step(of(310, 1, false))).toBe(0.4);
    expect(w.phase).toBe(2);
  });
  it('has mended if they stay away', () => {
    const w = new Wounds();
    w.step(of(30, 0.4, true));
    expect(w.step(of(31 + KEEPS, 0.4, false))).toBe(1);
    expect(w.step(of(32 + KEEPS, 1, false))).toBeNull();
  });
});
