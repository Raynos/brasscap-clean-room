// The first minute, for somebody who has never played: told how to walk until they have walked, told who
// they are, and never left standing on a roof with nothing happening.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { input } from '../input';
import { buildBoxcar, buildCaboose, buildCoach, buildFlatcar } from '../world/props/rolling';
import { HOLD_MOST, Opening } from './opening';
import { IDLE } from './opening-logic';

const DT = 1 / 20;

function roof(how = () => 'W A S D') {
  const hints: string[] = [];
  const barks: string[] = [];
  const flags: Record<string, number> = {};
  const here = { now: true };
  let left = 0;
  let kind: string | undefined;
  const page = {
    names: null as null | string,
    get hinting() { return left > 0; },
    hint(a: string, b: string, secs: number, names: string | null = null, k?: string) { hints.push(`${a}. ${b}`); left = secs; kind = k; page.names = names; },
    hush(only?: string) { if (!only || only === kind) { left = 0; page.names = null; } },
  };
  const models = [null, null, buildBoxcar(), buildFlatcar(1), buildCoach(), buildBoxcar(), buildFlatcar(2), buildCaboose()];
  let z = 0;
  const cars = models.map((m) => {
    const L = m?.length ?? 8;
    const node = new THREE.Group();
    node.position.z = -(z + L / 2);
    z += L + 0.7;
    node.updateMatrixWorld(true);
    return { node, model: m ?? { kind: 'tender', length: L, decks: [{ y: 2.7, minX: -1.3, maxX: 1.3, minZ: -3, maxZ: 2 }] }, off: 0 } as any;
  });
  const frames = cars.map((c) => ({ node: c.node, ...c.model.decks[0], minX: -0.9, maxX: 0.9 }));
  const local = (v: any, p: THREE.Vector3, out: THREE.Vector3) => v.node.worldToLocal(out.copy(p));
  const world = (v: any, p: THREE.Vector3, out: THREE.Vector3) => v.node.localToWorld(out.copy(p));
  const pos = world(cars[7], new THREE.Vector3(0, 3.5, 2.3), new THREE.Vector3());
  const op: any = Object.assign(Object.create(Opening.prototype), {
    on: true, through: true, waitingFrom: null, t: 0, gain: 0, wasZ: 0, stood: 0, told: '', urged: false, comer: null, leapt: -1, walked: false, fighters: [],
    g: {
      player: { pos, grounded: true, anim: { play() {} } }, rpg: {}, state: { save: { hp: 100 }, maxHp: 100, setFlag: (k: string, n: number) => (flags[k] = n) },
      train: { vehicles: cars, riding: cars[7], toLocal: local, toWorld: world, path: { length: 900 }, s: 0 },
      mobs: { deckUnder: (p: THREE.Vector3) => frames.find((_, i) => Math.abs(local(cars[i], p, new THREE.Vector3()).z) < cars[i].model.length / 2) ?? null },
    },
    st: { peopled: () => here.now, director: {}, page, bark: (id: string) => barks.push(id), keyName: how },
    weather() {}, lamplight() {}, behind() {}, fall() {}, hand() {},
  });
  const run = (secs: number, each?: () => void) => { for (let t = 0; t < secs; t += DT) { left -= DT; op.update(DT); each?.(); } };
  return { here, op, hints, barks, flags, page, cars, frames, run };
}

describe('the first steps', () => {
  it('says how to walk until they have walked, over whatever else was said, and not again after', () => {
    const r = roof();
    r.run(20);
    expect(r.hints).toEqual(['Get to Sam on the engine. W A S D']);
    r.page.hint('Not yet', '', 1.4);
    r.run(3);
    expect(r.hints.slice(-1)).toEqual(['Get to Sam on the engine. W A S D']);
    const go = vi.spyOn(input, 'moveY', 'get').mockReturnValue(1);
    try {
      r.run(1);
    } finally { go.mockRestore(); }
    expect(r.page.hinting).toBe(false);
    expect(r.flags['coach:move']).toBe(1);
    const n = r.hints.length;
    r.run(5);
    expect(r.hints.length).toBe(n);
  });

  it('says it for the hand that is on the game now', () => {
    let how = 'W A S D';
    const r = roof(() => how);
    r.run(1);
    how = 'Left thumb';
    r.run(1);
    expect(r.hints.slice(-1)).toEqual(['Get to Sam on the engine. Left thumb']);
  });
});

describe('somebody who stands still', () => {
  it('is called to, and then a lookout comes over the roofs to them inside fifteen seconds or so', () => {
    const r = roof();
    // (a body that does as it is told: legs one after another, and a jump on to the next deck)
    const m: any = { frame: r.frames[5], pos: new THREE.Vector3(0, r.frames[5]!.y, 0.5), wpos: new THREE.Vector3(), dead: false, gone: false, legs: [], u: 0, aggro: false,
      get going() { return this.legs.length > 0; },
      go(l: any[]) { this.legs = [...l]; this.u = 0; },
      setAggro(on: boolean) { this.aggro = on; },
      hopTo(f: any, x: number, z: number) { this.frame = f; this.pos.set(x, f.y, z); return true; } };
    r.op.fighters = [m];
    let came = 0, t = 0, low = Infinity;
    r.run(IDLE.come + 9, () => {
      t += DT;
      if (m.legs.length && (m.u += DT) >= m.legs[0].s) { m.pos.copy(m.legs.shift().to); m.u = 0; }
      m.frame.node.localToWorld(m.wpos.copy(m.pos));
      low = Math.min(low, m.pos.y - m.frame.y);
      if (!came && m.frame === r.frames[7]) came = t;
    });
    expect(r.barks).toEqual(['103.02', '103.03']);
    expect(came).toBeGreaterThan(IDLE.come);
    expect(came).toBeLessThan(IDLE.come + 7);
    expect(low).toBeGreaterThan(-0.01);
    expect(m.aggro).toBe(true);
    // (and there he stays: nobody hops to and fro)
    expect(m.going).toBe(false);
  });

  it('is left alone while they walk or somebody is at them', () => {
    const r = roof();
    const go = vi.spyOn(input, 'moveX', 'get').mockReturnValue(1);
    try {
      r.run(20);
    } finally { go.mockRestore(); }
    expect(r.barks).toEqual([]);
    r.op.fighters = [{ dead: false, gone: false, wpos: r.op.g.player.pos, frame: r.frames[7] }];
    r.run(20);
    expect(r.barks).toEqual([]);
  });
});

describe('somebody at the engine before the country is in', () => {
  it('holds the tender against whoever comes, never in the dark; and the hand on the cord is there as soon as the bank is', () => {
    const r = roof();
    const hand = vi.fn(), went: unknown[] = [];
    r.op.hand = hand;
    Object.assign(r.op, { walked: true, holding: false, more: 0, lullFor: 0, heldFor: 0 });
    const g = r.op.g;
    g.terrain = { finishGround() {} };
    g.late = { solid: false };
    g.train.riding = r.cars[1];
    r.cars[5].frame = r.frames[5];
    r.cars[1].node.localToWorld(g.player.pos.set(0, 2.7, 0));
    g.mobs.spawn = (id: string, x: number, y: number, z: number, _yaw: number, o: any) => {
      const m: any = { id, frame: o.frame, pos: new THREE.Vector3(x, y, z), wpos: new THREE.Vector3(), dead: false, gone: false, legs: [], u: 0,
        get going() { return this.legs.length > 0; },
        go(l: any[]) { this.legs = [...l]; this.u = 0; },
        setAggro() {},
        hopTo(f: any, hx: number, hz: number) { this.frame = f; this.pos.set(hx, f.y, hz); return true; } };
      went.push(m);
      return m;
    };
    let reached = 0;
    const step = (): void => {
      for (const m of r.op.fighters.filter(Boolean)) {
        if (m.legs.length && (m.u += DT) >= m.legs[0].s) { m.pos.copy(m.legs.shift().to); m.u = 0; }
        m.frame.node.localToWorld(m.wpos.copy(m.pos));
        // (and is put down as soon as he is across)
        if (m.frame === r.frames[1] && !m.dead) { m.dead = true; reached++; }
      }
    };
    r.run(HOLD_MOST - 1, step);
    expect(r.hints).toEqual(['Hold the tender. They are coming over the roofs']);
    expect(r.barks).toEqual([]);
    expect(reached).toBeGreaterThan(1);
    expect(hand).not.toHaveBeenCalled();
    expect(went.length).toBeLessThanOrEqual(4);
    // the country stands, but not the last of its rock: not yet
    g.late.solid = true;
    r.run(0.4, step);
    expect(hand).not.toHaveBeenCalled();
    // nor while anybody is missing who is in the scene
    delete g.terrain.finishGround;
    r.here.now = false;
    r.run(DT, step);
    expect(hand).not.toHaveBeenCalled();
    r.here.now = true;
    r.run(DT, step);
    expect(hand).toHaveBeenCalled();
  });

  it('is not held there for ever by a line that brings nothing', () => {
    const r = roof();
    const hand = vi.fn();
    Object.assign(r.op, { hand, walked: true, holding: false, more: 4, lullFor: 0, heldFor: 0 });
    r.op.g.terrain = { finishGround() {} };
    r.op.g.late = { solid: false };
    r.op.g.train.riding = r.cars[1];
    r.run(HOLD_MOST - 1);
    expect(hand).not.toHaveBeenCalled();
    r.run(2);
    expect(hand).toHaveBeenCalled();
  });

  it('knows nothing of it on a quick line', () => {
    const r = roof();
    const hand = vi.fn();
    r.op.hand = hand;
    r.op.walked = true;
    r.op.g.terrain = {};
    r.op.g.train.riding = r.cars[1];
    r.run(DT);
    expect(hand).toHaveBeenCalled();
    expect(r.hints).toEqual([]);
  });
});
