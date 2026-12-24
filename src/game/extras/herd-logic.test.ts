import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { STAMPEDE_ROUTES } from '../data/happenings';
import { getHappening } from '../data/happenings';
import { Herd, placeOf } from './herd';
import { GATHER, herdGone, herdStep, overRim, pace, rimPast, TAIL, TURNED, WALKS, wheeled, WHEELS, type HerdEnd } from './herd-logic';
import { routeLength } from './logic';
import { Steer } from './steer';

const o = { turn: 0, gait: 0 };
const run = (h: HerdEnd, s: number) => {
  for (let i = 0; i < s * 60; i++) herdStep(h, 1 / 60, o);
};

describe('a stampede', () => {
  /** Seconds from the bell to the rim, turned so many times half way. */
  const lasts = (long: number, turns: number): number => {
    let d = 0;
    let t = GATHER;
    for (; d < long - 0.5; t += 1 / 60) {
      d += pace(d, long) / 60;
      if (turns && d > long / 2) {
        turns--;
        d -= long * TURNED;
        t += WHEELS;
      }
    }
    return t;
  };

  it('gathers way to a run, and leaves time to get there and to turn it', () => {
    const def = getHappening('hap_stampede')!;
    for (const r of STAMPEDE_ROUTES) {
      const long = routeLength(r);
      expect(pace(0, long)).toBeLessThan(2);
      expect(pace(long, long)).toBeGreaterThan(6);
      // (it was 41 s, at a walk)
      expect(lasts(long, 0)).toBeGreaterThan(28);
      expect(lasts(long, 0)).toBeLessThan(def.duration);
      // two turns, and there is still a run left to make the third in
      expect(lasts(long, 2)).toBeGreaterThan(lasts(long, 0) + 2 * WHEELS);
    }
  });

  it('turned, wheels and runs back: never a jump, and is on its way again when it is done', () => {
    const w = { d: 0, turn: 0 };
    let last = 50;
    let most = 0;
    for (let t = 0; t <= WHEELS + 0.001; t += 1 / 60) {
      wheeled(t, 50, 64, w);
      most = Math.max(most, Math.abs(w.d - last));
      last = w.d;
    }
    expect(most * 60).toBeLessThan(12);
    expect(w.d).toBeCloseTo(50 - 64 * TURNED, 3);
    expect(w.turn).toBeCloseTo(0, 3);
    expect(wheeled(WHEELS / 2, 50, 64, w).turn).toBe(1);
  });
});

describe('a herd when the stampede is over', () => {
  it('turned, it wheels about, walks back a way and stands, and is there as long as somebody is', () => {
    const h: HerdEnd = { d: 80, long: 120, speed: 12, won: true, t: 0, rim: 5 };
    run(h, 1);
    expect(o.turn).toBeGreaterThan(0.4);
    expect(h.d).toBeGreaterThan(80);
    run(h, WALKS + 2);
    expect(o).toEqual({ turn: 1, gait: 0 });
    expect(h.d).toBeLessThan(65);
    const at = h.d;
    run(h, 60);
    expect(h.d).toBe(at);
    expect(herdGone(h, 20)).toBe(false);
    expect(herdGone(h, 90)).toBe(true);
  });

  it('not turned, it runs on over the edge and falls, and is then put away', () => {
    const h: HerdEnd = { d: 119.5, long: 120, speed: 5, won: false, t: 0, rim: 16 };
    // the last of them, thirty metres behind, is over it before any is put away
    run(h, 9.5);
    expect(h.d - h.long - TAIL).toBeGreaterThan(16);
    expect(herdGone(h, 5)).toBe(false);
    run(h, 2);
    expect(herdGone(h, 5)).toBe(true);
    // (the edge is where the ground goes, not where the route ends: from there they fall, and do not drop at once)
    expect(rimPast((m) => (m < 16.2 ? 249 - m * 0.1 : 190))).toBe(16);
    expect(rimPast(() => 249)).toBe(40);
    expect(overRim(-1, 12, 250, 251)).toBe(251);
    expect(overRim(12, 12, 250, 200)).toBeCloseTo(243, 5);
    expect(overRim(60, 12, 250, 200)).toBe(200);
  });
});

describe('the steers', () => {
  it('are the ranch\'s, four legs each; they swing at a run, stay on the ground and stand as they stood', () => {
    const s = new Steer(false);
    const p = s.geometry.attributes.position!;
    expect(s.legs).toHaveLength(4);
    expect(s.geometry.index!.count / 3).toBeLessThan(1000);
    const rest = Float32Array.from(p.array);
    const foot = (k: number): number => {
      let z = 0;
      let low = Infinity;
      const [a, b] = s.legs[k]!;
      for (let i = a; i < b; i++) if (p.getY(i) < low) [low, z] = [p.getY(i), p.getZ(i)];
      return z;
    };
    const seen = [0, 1, 2, 3].map(() => [Infinity, -Infinity]);
    let low = Infinity;
    for (let i = 0; i < 24; i++) {
      s.stride((i / 24) * Math.PI * 2, 0.6);
      seen.forEach((r, k) => {
        const z = foot(k);
        r[0] = Math.min(r[0]!, z);
        r[1] = Math.max(r[1]!, z);
      });
      for (let k = 1; k < p.array.length; k += 3) low = Math.min(low, p.array[k]!);
      for (const v of p.array) if (!Number.isFinite(v)) throw new Error('not a number');
    }
    for (const [a, b] of seen) expect(b! - a!).toBeGreaterThan(0.6);
    expect(low).toBeGreaterThan(-0.12);
    s.stride(1, 0);
    for (let i = 0; i < rest.length; i++) expect(Math.abs(p.array[i]! - rest[i]!)).toBeLessThan(1e-5);
  });

  it('hold the head low and the tail up at a run, and nod as they go', () => {
    const s = new Steer(false);
    const p = s.geometry.attributes.position!;
    // the muzzle, and the switch of the tail
    const far = (sign: number): number => {
      let k = 0;
      for (let i = 0; i < p.count; i++) if (p.getZ(i) * sign > p.getZ(k) * sign) k = i;
      return k;
    };
    const [nose, tuft] = [far(1), far(-1)];
    const [ny, ty] = [p.getY(nose), p.getY(tuft)];
    let [lo, hi, tail] = [Infinity, -Infinity, 0];
    for (let i = 0; i < 24; i++) {
      s.stride((i / 24) * Math.PI * 2, 0.6);
      lo = Math.min(lo, p.getY(nose));
      hi = Math.max(hi, p.getY(nose));
      tail += (p.getY(tuft) - ty) / 24;
    }
    expect(hi - lo).toBeGreaterThan(0.2);
    expect((hi + lo) / 2).toBeLessThan(ny - 0.08);
    expect(lo).toBeGreaterThan(0.5);
    expect(tail).toBeGreaterThan(0.35);
  });

  it('forty of them, none in another, drawn in six batches; put away, none', () => {
    const scene = new THREE.Scene();
    const h = new Herd(scene, new THREE.MeshBasicMaterial(), () => 0);
    const drawn = () => scene.children.reduce((n, m) => n + (m.visible ? (m as THREE.InstancedMesh).count : 0), 0);
    const r = STAMPEDE_ROUTES[0]!;
    for (let i = 0; i < 60; i++) h.pose(r, 20 + i / 15, 0, 1 / 60, null);
    h.update(1, h.head.x, 0, h.head.z);
    expect(scene.children).toHaveLength(6);
    expect(drawn()).toBe(40);
    expect(h.speed).toBeCloseTo(4, 0);
    const at: THREE.Vector3[] = [];
    const m4 = new THREE.Matrix4();
    for (const m of scene.children as THREE.InstancedMesh[]) for (let i = 0; i < m.count; i++) m.getMatrixAt(i, m4), at.push(new THREE.Vector3().setFromMatrixPosition(m4));
    for (const a of at) for (const b of at) if (a !== b) expect(a.distanceTo(b)).toBeGreaterThan(1.7);
    // (the last is no further back than `TAIL`, by which a lost herd is put away)
    expect(placeOf(h.behind, 0, { lat: 0, back: 0 }).back).toBeLessThan(TAIL);
    expect(h.near(h.head.x + 1, h.head.z, 1.5, { x: 0, z: 0, d: 0 })?.d).toBeCloseTo(1, 3);
    h.clear();
    h.update(1, h.head.x, 0, h.head.z);
    expect(drawn()).toBe(0);
  });
});
