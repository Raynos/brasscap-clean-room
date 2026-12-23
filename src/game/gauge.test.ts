// The lens stays off a line with a train on it (the Judge's first five minutes
// on the phone: cars drove through the picture at the Halt).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GROUPS_PLATFORM, Physics } from '../physics/physics';
import { buildCaboose, buildFlatcar, type VehicleModel } from '../world/props/rolling';
import { CameraRig } from './camera';
import { DrawnNear } from './drawn';
import { Gauge, GAUGE, gaugeRoom, gaugeShut } from './gauge';
import { Player } from './player';

describe('gaugeShut', () => {
  const shut = (at: number, head = 100, speed = 10) => gaugeShut(at, head, 60, speed, 1000);
  it('is shut along the train, and open well before and behind it', () => {
    for (const at of [100, 70, 40, 104]) expect(shut(at)).toBe(1);
    expect(shut(30)).toBe(0);
    expect(shut(160)).toBe(0);
    expect(shut(600)).toBe(0);
  });

  it('closes by degrees before the engine comes, and is closed when it does', () => {
    let last = 1;
    for (let at = 106; at < 140; at++) {
      expect(shut(at)).toBeLessThanOrEqual(last);
      expect(last - shut(at)).toBeLessThan(0.12);
      last = shut(at);
    }
    expect(last).toBe(0);
    // (0.7 s before the engine is within reach of the arm)
    expect(shut(113)).toBe(1);
  });

  it('knows the train round the join of the loop, and one that stands still', () => {
    expect(gaugeShut(990, 20, 60, 10, 1000)).toBe(1);
    expect(gaugeShut(5, 990, 60, 10, 1000)).toBeGreaterThan(0.9);
    expect(shut(112, 100, 0)).toBe(0);
    expect(shut(80, 100, 0)).toBe(1);
  });
});

describe('gaugeRoom', () => {
  const room = (x: number, dx: number, dz = 0, k = 1) => gaugeRoom({ x, y: 0, z: 0 }, { x: dx, y: 0, z: dz }, 5, 0, 0, 0, 1, k);
  it('stops an arm toward the line and leaves every other alone', () => {
    expect(room(4.5, -1)).toBeCloseTo(4.5 - GAUGE.half);
    expect(room(-4.5, 1)).toBeCloseTo(4.5 - GAUGE.half);
    expect(room(4.5, 1)).toBe(5);
    expect(room(4.5, 0, 1)).toBe(5);
    expect(room(9, -1)).toBe(5);
  });

  it('gives somebody at the edge an arm all the same, and one on the line the whole of it', () => {
    expect(room(2.2, -1)).toBe(GAUGE.least);
    expect(room(0.5, -1)).toBe(5);
  });

  it('comes in by degrees', () => {
    expect(room(4.5, -1, 0, 0)).toBe(5);
    expect(room(4.5, -1, 0, 0.5)).toBeCloseTo((5 + 4.5 - GAUGE.half) / 2);
  });
});

describe('a train going by behind him', () => {
  it.each([
    ['on a phone', 402 / 874, 0],
    ['on a phone, the view along the line a little', 402 / 874, 0.7],
    ['on a desktop', 1440 / 900, 0],
  ])('the lens keeps off the line, and does not start at every car %s', async (_, aspect, turn) => {
    const ph = await Physics.create();
    const drawn = new DrawnNear();
    // a flat car, a caboose, by turns, 0.3 m between them, along +z at the Halt's speed
    const cars: { m: VehicleModel; back: number; parts: { c: ReturnType<Physics['addBox']>; at: THREE.Vector3; h: THREE.Vector3 }[] }[] = [];
    let long = 0;
    for (let i = 0; i < 6; i++) {
      const m = i % 2 ? buildCaboose() : buildFlatcar(i);
      const back = long + m.length / 2;
      long += m.length + 0.3;
      drawn.add(m.mesh, () => true, true);
      cars.push({ m, back, parts: m.boxes.map((b) => ({ at: new THREE.Vector3(...b.c), h: new THREE.Vector3(...b.h), c: ph.addBox(new THREE.Vector3(...b.c), new THREE.Vector3(...b.h), undefined, GROUPS_PLATFORM) })) });
    }
    ph.addBox(new THREE.Vector3(7, 0.5, 0), new THREE.Vector3(5.2, 0.5, 40));
    const speed = 5.2;
    const line = { path: { length: 1000, at: (s: number, out: [number, number, number]) => ((out[0] = 0), (out[1] = 0), (out[2] = s > 500 ? s - 1000 : s)) }, s: 1000 - 40, length: long, speed, riding: null };
    const place = () => {
      const head = line.s > 500 ? line.s - 1000 : line.s;
      for (const c of cars) {
        const z = head - c.back;
        c.m.mesh.position.set(0, 0, z);
        c.m.mesh.updateMatrixWorld(true);
        for (const p of c.parts) p.c.setTranslation({ x: p.at.x, y: p.at.y, z: p.at.z + z });
      }
    };
    place();
    ph.step();
    const lens = new THREE.PerspectiveCamera(60, aspect, 0.12, 500);
    const cam = new CameraRig(lens, ph);
    cam.director.drawn = drawn;
    const gauge = new Gauge(line);
    cam.keepOff = gauge.room;
    const pl = new Player(ph, new THREE.Scene());
    cam.yaw = Math.PI / 2 + turn;
    cam.pitch = -0.12;
    const was = new THREE.Vector3();
    const bad: string[] = [];
    let quick = 0;
    let after = 0;
    let most = 0;
    let least = Infinity;
    const v = new THREE.Vector3();
    let low = 0;
    let high = 1;
    for (let i = 0; i < 60 * 24; i++) {
      const dt = 1 / 60;
      line.s = (line.s + speed * dt) % 1000;
      place();
      ph.step();
      pl.teleport(4, 1, 0, Math.PI / 2 + turn, false);
      gauge.update(dt, pl.pos);
      cam.update(dt, pl);
      lens.updateMatrixWorld(true);
      const e = lens.position;
      const head = line.s > 500 ? line.s - 1000 : line.s;
      if (i > 60 && gauge.shut > 0) quick = Math.max(quick, e.distanceTo(was) / dt);
      else if (i > 60) after = Math.max(after, e.distanceTo(was) / dt);
      was.copy(e);
      if (head < -2 || head - long > 2) continue;
      // a car is beside him
      if (Math.abs(e.x) < 1.7) bad.push(`${i}: head ${head.toFixed(1)}, lens ${e.toArray().map((a) => a.toFixed(2))}`);
      const arm = e.distanceTo(pl.pos);
      most = Math.max(most, arm);
      least = Math.min(least, arm);
      // (his hands hang by his belt; on a phone the stick and the buttons begin 60% down)
      if (aspect < 1 && head > 0) {
        low = Math.max(low, 0.5 - v.set(pl.pos.x, pl.pos.y + 0.85, pl.pos.z).project(lens).y / 2);
        high = Math.min(high, 0.5 - v.set(pl.pos.x, pl.pos.y + 1.85, pl.pos.z).project(lens).y / 2);
      }
    }
    expect(bad.slice(0, 5)).toEqual([]);
    expect(low).toBeLessThan(0.6);
    expect(high).toBeGreaterThan(0.03);
    // (it stands still while they go by: before, in at every car and out in every gap, at up to 50 m/s)
    expect(most - least).toBeLessThan(0.35);
    expect(quick).toBeLessThan(5);
    // (and behind the last car the arm goes out as it does from any wall)
    expect(after).toBeLessThan(8);
  }, 600_000);
});

// Merge six: at Rosa's camp a boulder holds the arm in, and the deeper look made for the Halt showed 33% rock.
describe('on a tall phone, the look goes down on him for a train\'s line and not for a rock', () => {
  /** With the arm held 3 m long: how far down the lens looks, and how high his belt stands in the picture (0 the top). */
  const held = async (by: 'nothing' | 'rock' | 'line') => {
    const ph = await Physics.create();
    ph.addBox(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(40, 0.5, 40));
    if (by === 'rock') ph.addBox(new THREE.Vector3(0, 10, -3.8), new THREE.Vector3(30, 10, 0.5));
    ph.step();
    const lens = new THREE.PerspectiveCamera(60, 402 / 874, 0.12, 500);
    const cam = new CameraRig(lens, ph);
    if (by === 'line') cam.keepOff = (_o, _d, len) => Math.min(len, 3);
    const pl = new Player(ph, new THREE.Scene());
    cam.yaw = 0;
    cam.pitch = -0.12;
    for (let i = 0; i < 240; i++) {
      pl.teleport(0, 0, 0, 0, false);
      cam.update(1 / 60, pl);
    }
    lens.updateMatrixWorld(true);
    const arm = Math.hypot(lens.position.x, lens.position.z);
    return { arm, down: -Math.asin(lens.getWorldDirection(new THREE.Vector3()).y), belt: 0.5 - new THREE.Vector3(0, 0.85, 0).project(lens).y / 2, crane: lens.position.y };
  };
  it('is the ordinary look by a rock, and lifts him over the thumbs by a line', async () => {
    const [free, rock, line] = [await held('nothing'), await held('rock'), await held('line')];
    const said = JSON.stringify({ free, rock, line });
    expect(rock.arm, said).toBeLessThan(3.6);
    expect(line.arm, said).toBeLessThan(3.6);
    expect(rock.down, said).toBeLessThan(line.down - 0.03);
    expect(line.belt, said).toBeLessThan(0.6);
  }, 60_000);
});
