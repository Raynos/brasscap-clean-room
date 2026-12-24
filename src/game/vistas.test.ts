// First sights (vistas.ts): while the lens is away from him he does not walk.
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { input } from '../input';
import type { Game } from './game';
import { Vistas } from './vistas';

const DT = 1 / 30;
/** Standing at Perdition's first sight, which is shot from past the fence. */
function at(x: number, y: number, z: number) {
  const flags: Record<string, number> = {};
  const live = new Set<string>();
  const g = {
    player: { pos: new THREE.Vector3(x, y, z), mode: 'move', looking: false },
    cam: {
      yaw: 0, pitch: 0, cine: null,
      director: {
        ask: (w: string) => live.add(w), drop: (w: string) => live.delete(w), live: (w: string) => live.has(w),
        follow: (_: string, to: number, rate: number, dt: number) => void (g.cam.yaw += Math.atan2(Math.sin(to - g.cam.yaw), Math.cos(to - g.cam.yaw)) * (1 - Math.exp(-rate * dt))),
      },
    },
    gfx: { camera: { position: new THREE.Vector3(x, y + 2, z - 4) } },
    state: { dead: false, getFlag: (k: string) => flags[k] ?? 0, setFlag: (k: string, v: number) => (flags[k] = v) },
    fightCam: { foe: null },
    rpg: { panels: { isOpen: false } },
    combat: { stance: 'melee' },
  };
  const v = new Vistas(g as unknown as Game);
  const run = (secs: number, move = 0, act?: 'jump' | 'attack') => {
    for (let t = 0; t < secs; t += DT) {
      input.inject.move(0, move);
      if (act && t === 0) input.inject.tap(act);
      input.beginFrame(DT);
      v.update(DT);
      input.endFrame();
    }
  };
  return { g, v, live, run };
}
const PERDITION = [198, 123.6, 279] as const;

describe('a first sight that leaves him out of the picture', () => {
  afterEach(() => input.inject.move(0, 0));

  it('holds him still with the stick still pushed, a second and a half at most, and until the lens is back', () => {
    const { g, v, live, run } = at(...PERDITION);
    run(0.5, 1);
    expect(v.now?.id).toBe('perdition');
    expect(live.has('vista')).toBe(true);
    expect(g.player.looking).toBe(true);
    run(0.7, 1);
    expect(v.now?.id).toBe('perdition');
    run(0.5, 1);
    expect(v.now).toBeNull();
    expect(live.has('vista')).toBe(false);
    expect(g.player.looking).toBe(true);
    run(1, 1);
    expect(g.player.looking).toBe(false);
  });

  it('and shows all of it to somebody who has let go', () => {
    const { g, v, run } = at(...PERDITION);
    run(0.3, 1);
    run(2.8, 0);
    expect(v.now?.id).toBe('perdition');
    run(0.8, 0);
    expect(v.now).toBeNull();
    run(1, 0);
    expect(g.player.looking).toBe(false);
  });

  it.each([
    ['a fresh push of the stick', (r: ReturnType<typeof at>) => (r.run(0.1, 0), r.run(0.1, 1))],
    ['a jump', (r: ReturnType<typeof at>) => r.run(0.1, 1, 'jump')],
    ['a blow', (r: ReturnType<typeof at>) => r.run(0.1, 1, 'attack')],
  ])('and gives him back at once for %s', (_, act) => {
    const r = at(...PERDITION);
    r.run(1, 1);
    expect(r.g.player.looking).toBe(true);
    act(r);
    expect(r.v.now).toBeNull();
    expect(r.g.player.looking).toBe(false);
  });

  // (the top of the Long Drop, where Amos sends whoever has just come up to town, away from the rim)
  const TOP = [247, 250.6, 144] as const;
  it('but one that only turns behind him never turns the way he is walking', () => {
    const { g, v, run } = at(...TOP);
    g.cam.yaw = Math.PI;
    run(4, 1);
    expect(v.now).toBeNull();
    expect(g.cam.yaw).toBe(Math.PI);
    run(0.5, 0);
    expect(v.now?.id).toBe('long_drop_top');
    expect(g.player.looking).toBe(false);
  });

  it('and gives him back the way he faced when he walks on from it', () => {
    const { g, v, run } = at(...TOP);
    g.cam.yaw = Math.PI;
    run(2.5, 0);
    expect(Math.abs(Math.sin(g.cam.yaw / 2))).toBeLessThan(0.5);
    run(0.7, 1);
    expect(v.now).toBeNull();
    expect(Math.cos(g.cam.yaw)).toBeLessThan(-0.99);
  });
});
