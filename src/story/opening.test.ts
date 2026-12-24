import { describe, expect, it, vi } from 'vitest';
import { Opening } from './opening';
import { input } from '../input';
import { trackPath } from '../world/layout';
import { BLOWN, FAST, HOLD, pace, REACH, RUN as RANGE, runAt } from './chase-logic';
import { ahead, CAUGHT, ducked, lost, openingFor, readRoof, roofText, RUN, startS, TO_TUNNEL } from './opening-logic';
import { CALLS, callAt, COUNT, FOUR } from './roll';
import { lineSecs } from './script';
import { LIFT } from './sets/marks';
import { liftSpeed } from '../game/rides';
import { LONG_DROP } from '../world/places/canyon';

describe('the opening', () => {
  it('keeps the roof he stands on in the save, and believes no nonsense there', () => {
    const roof = { car: 3, at: [0.25, 4.1, -2.5] as [number, number, number], s: 812.4, down: 5 };
    expect(readRoof(roofText(roof), 8, 900)).toEqual(roof);
    for (const bad of [undefined, 3, '', 'x', '3 0 0', '9 0 4 0 100 0', '-1 0 4 0 100 0', '1.5 0 4 0 100 0', '3 NaN 4 0 100 0', '3 0 4 0 -5 0', '3 0 4 0 1e9 0', '3 0 4 0 100 -1']) expect(readRoof(bad, 8, 900)).toBeNull();
  });

  it.each([2,4])('times the button to a usable roll on a roof, never on a low deck (y=%i)', y => {
    const hint = vi.fn(), hush = vi.fn(), bark = vi.fn();
    const car = {off:0,model:{kind:'coach'}};
    const train = {riding:car,vehicles:[null,null,car],path:{length:900},s:70,
      toLocal: (_v:unknown,_p:unknown,out:{y:number;z:number}) => Object.assign(out,{y,z:0})};
    const opening: Opening = Object.assign(Object.create(Opening.prototype), {
      on:true,walked:true,fighters:[],waitingFrom:null,t:20,wasZ:0,gain:0,mouth:100,
      g:{player:{},rpg:{},state:{save:{hp:10},maxHp:10},train},
      st:{director:{},page:{hint,hush},bark,keyName:()=> 'Roll now'},
      weather() {}, lamplight() {}, behind() {}, fall() {},
    });
    opening.update(.05);
    expect(bark).toHaveBeenCalledOnce();
    expect(hint.mock.calls.some(call => call[1])).toBe(false);
    train.s = 85;
    opening.update(.05);
    opening.update(.05);
    expect(hint.mock.calls.filter(call => call[1]==='Roll now')).toHaveLength(y>3 ? 1 : 0);
    expect(ducked((100-train.s)/RUN,true)).toBe(true);
    if (y<3) expect(hint).not.toHaveBeenCalled();
  });

  it('dismisses only the movement cue on a forward stroke, even if the stick stays down', () => {
    const move = vi.spyOn(input,'moveY','get').mockReturnValue(.8);
    const hush = vi.fn();
    const opening: Opening = Object.assign(Object.create(Opening.prototype), {
      on:true,waitingFrom:null,g:{player:{},rpg:{},state:{save:{hp:10},maxHp:10},train:{}},
      st:{director:{},page:{hush}},
      weather() {}, lamplight() {}, behind() {}, fall() {},
    });
    try {
      opening.update(.05);
      opening.update(.05);
      expect(hush.mock.calls).toEqual([['move']]);
    } finally { move.mockRestore(); }
  });

  it.each(['jump','dodge'] as const)('a ladder cancels a freight jump but preserves the tunnel warning (%s)', names => {
    const hush = vi.fn(), hint = vi.fn();
    const car = { model: { kind:'flatcar' } };
    const opening: Opening = Object.assign(Object.create(Opening.prototype), {
      on:true, walked:true, fighters:[], through:true, waitingFrom:null, stopped:1, t:20, tellAt:0, gain:0, wasZ:2,
      g: { player:{}, rpg:{climbOffered:true}, state:{save:{hp:10},maxHp:10},
        train:{riding:car, vehicles:[null,null,null,car], toLocal:()=>({z:2})} },
      st: { director:{}, page:{names,hush,hint} },
      weather() {}, lamplight() {}, behind() {}, fall() {},
    });
    opening.update(.05);
    expect(hush).toHaveBeenCalledTimes(names === 'jump' ? 1 : 0);
    expect(hint).not.toHaveBeenCalled();
  });

  it.each(['roof', 'river'] as const)('shows the posed roof immediately but protects the river cut (%s)', mode => {
    const black = vi.fn(), later = vi.fn(), cutArm = vi.fn(), copy = vi.fn(), bring = vi.fn(() => ({ at: () => ({ anim: { play() {} } }) }));
    const pos = { x: 23, y: 14, z: 9 };
    const car = { off: 0, yaw: 0, frame: { y: 1 }, model: { decks: [{ y: 1, maxZ: 4 }] } };
    const opening: Opening = Object.assign(Object.create(Opening.prototype), {
      g: {
        world: { rail: { portals: [] } }, train: { vehicles: Array(8).fill(car), hold() {}, jump() {}, path: { length: 900 } },
        player: { pos }, gfx: { camera: { position: { copy } } }, cam: { cutArm }, terrain: {}, mobs: { spawn() {} },
        hud: { root: { classList: {contains: () => true} } }, state: { getFlag() {} },
      },
      st: { signal() {}, keyName: () => 'Walk', page: { black, hint() {} }, later, bringFirst: async () => {}, cast: { bring } },
      put() {}, hang() {}, storm() {},
    });
    opening.start(mode);
    expect(opening.waitingForCue).toBe(mode === 'roof');
    expect(black.mock.calls).toEqual([[mode === 'roof' ? 0 : 1, 0]]);
    if (mode === 'roof') {
      later.mock.calls[0]![1]();
      expect(opening.waitingForCue).toBe(false);
      expect(cutArm).toHaveBeenCalledWith(2.1, 0.2);
      expect(copy).toHaveBeenCalledWith(pos);
      // (the people in the coach are sculpted one by one once it rolls, none of them in the first frame)
      expect(bring).not.toHaveBeenCalled();
      const coach = later.mock.calls.slice(-3);
      expect(new Set(coach.map(([t]) => t)).size).toBe(3);
      for (const [t, come] of coach) (expect(t).toBeGreaterThanOrEqual(1), come());
      expect(bring).toHaveBeenCalledTimes(3);
    } else {
      expect(cutArm).not.toHaveBeenCalled();
      expect(copy).not.toHaveBeenCalled();
    }
  });

  it('holds an early cut to the bank under black until its ground is present', () => {
    const black = vi.fn(), fadeTo = vi.fn(() => false);
    const terrain: { finishGround?: () => void } = { finishGround() {} };
    const opening: Opening = Object.assign(Object.create(Opening.prototype), {
      g: { terrain }, st: { page: { black }, fadeTo },
    });
    opening.bank();
    expect(black).toHaveBeenCalledWith(1, 0);
    expect(fadeTo).not.toHaveBeenCalled();
    delete terrain.finishGround;
    opening.bank();
    expect(fadeTo).toHaveBeenCalledWith('river', 3, expect.any(Function));
  });

  it('starts on the roof for a new game, on the bank by the switch, and never for a tool or an old hand', () => {
    expect(openingFor('', 0)).toBe('roof');
    expect(openingFor('?new', 0)).toBe('roof');
    expect(openingFor('?ride&drifter=2', 0)).toBe('roof');
    expect(openingFor('?new&opening=river', 0)).toBe('river');
    expect(openingFor('?new&opening=none', 0)).toBeNull();
    expect(openingFor('?at=1,2,3', 0)).toBeNull();
    expect(openingFor('?lvl=8&gear', 0)).toBeNull();
    for (const step of [-1, 1, 5]) expect(openingFor('', step)).toBeNull();
  });

  it('brings the tunnel mouth to somebody halfway along the roofs, when it says', () => {
    const L = trackPath().length;
    for (const behind of [20, 50, 78]) {
      const s = startS(527, behind, L);
      expect(ahead(s - behind, 527, L)).toBeCloseTo(RUN * TO_TUNNEL, 5);
    }
  });

  it('is in the open, over the river, for the first of them', () => {
    // a rider on the last car comes out of the tunnel before the picture comes up, with the first trestle under them
    const L = trackPath().length;
    const rider = (((startS(527, 75, L) - 75) % L) + L) % L;
    expect(rider + RUN * 2.6).toBeGreaterThan(22);
    expect(rider).toBeLessThan(150);
  });

  it('the lens is at the top of the wall when the cage is', () => {
    const { bottom, top } = LONG_DROP;
    let y: number = bottom;
    let t = 0;
    for (; y < top; t += 1 / 60) y += liftSpeed(top - y, y - bottom, 17) / 60;
    // (in, and not long in: the cut to the street waits for it)
    expect(t).toBeLessThan(LIFT.top - 0.2);
    expect(t).toBeGreaterThan(LIFT.top - 1);
    expect(LIFT.end).toBeGreaterThan(LIFT.top + 3);
  });

  it('down means a roll just now, or a deck that is low already', () => {
    expect(ducked(0.4, true)).toBe(true);
    expect(ducked(5, true)).toBe(false);
    expect(ducked(5, false)).toBe(true);
  });

  it('catches every fall and leaves a jump alone', () => {
    expect(lost({ riding: true, offFor: 9, under: 9, away: 0, grounded: true })).toBe(false);
    // in the air between two cars
    expect(lost({ riding: false, offFor: 0.6, under: 0.4, away: 0, grounded: false })).toBe(false);
    expect(lost({ riding: false, offFor: CAUGHT.secs + 0.1, under: 0, away: 0, grounded: false })).toBe(true);
    expect(lost({ riding: false, offFor: 0.2, under: 3, away: 0, grounded: false })).toBe(true);
    // on the ground beside the line, and stood on a crate
    expect(lost({ riding: false, offFor: 0.1, under: 3, away: 0, grounded: true })).toBe(true);
    expect(lost({ riding: false, offFor: 9, under: -1, away: 8, grounded: true })).toBe(false);
    // on a ledge over the line, with the train gone on: nobody is left up there
    expect(lost({ riding: false, offFor: 9, under: -4, away: 60, grounded: true })).toBe(true);
    expect(lost({ riding: false, offFor: 0.5, under: -4, away: 60, grounded: true })).toBe(false);
  });
});

describe('the foreman', () => {
  it('outruns a drifter on foot, not a horse, and never for ever', () => {
    expect(FAST).toBeGreaterThan(7.5);
    expect(pace(0, 20)).toBe(FAST);
    expect(pace(0, 80)).toBeLessThan(FAST);
    expect(pace(300, 5)).toBe(BLOWN);
    // somebody walking after him from the porch has him in the end
    let s = 0;
    const me: [number, number] = [430, 250];
    let near = 0;
    let t = 0;
    for (; t < 240 && near < HOLD; t += 0.1) {
      const p = runAt(s);
      const [dx, dz] = [p.x - me[0], p.z - me[1]];
      const gap = Math.hypot(dx, dz);
      s += pace(t, gap) * 0.1;
      const step = Math.min(gap, 0.5);
      me[0] += (dx / (gap || 1)) * step;
      me[1] += (dz / (gap || 1)) * step;
      near = gap < REACH ? near + 0.1 : 0;
    }
    expect(t).toBeLessThan(120);
  });
  it('keeps to the range he was measured on', () => {
    for (let s = 0; s < 400; s += 5) {
      const p = runAt(s);
      expect(Math.min(...RANGE.map(([x, z]) => Math.hypot(x - p.x, z - p.z)))).toBeLessThan(25);
    }
  });
});

describe('the count', () => {
  it('gives every name its turn, once, and leaves yours for last', () => {
    expect(CALLS.length).toBe(60);
    CALLS.forEach((c, i) => { if (i) expect(c.t).toBeCloseTo(CALLS[i - 1]!.t + CALLS[i - 1]!.secs + (i === 59 ? FOUR.secs : 0), 5); });
    expect(callAt(0)).toEqual({ n: 0, call: null });
    expect(callAt(COUNT.sam + 0.1).call?.who.name).toBe('Samuel Reddick');
    expect(callAt(COUNT.length).n).toBe(60);
    expect(CALLS.filter((c) => c.by === 'sato').length).toBe(11);
    // nobody answers for the eleven, and there is room to hear that
    for (const c of CALLS.filter((c) => c.who.dead)) expect(c.secs - lineSecs(c.say!), c.who.name).toBeGreaterThanOrEqual(1.3);
    // two minutes: fifteen who answer, and eleven who do not (count.test.ts)
    expect(COUNT.length).toBeGreaterThan(90);
    expect(COUNT.length).toBeLessThan(135);
  });
});
