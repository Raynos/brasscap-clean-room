// Who has the regulator, and the ending from the kill to its last frame.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { COUNT } from '../story/roll';
import { arena } from './arena.node';
import { HUNT, QUEEN } from './queen-logic';
import { Holds } from './train-hold';

describe('who has the train', () => {
  it('nobody, until somebody takes hold', () => {
    const h = new Holds();
    expect(h.speed).toBeNull();
    h.set('queen', null);
    expect(h.speed).toBeNull();
    h.set('queen', 0);
    expect(h.speed).toBe(0);
  });

  it('is let go only by whoever holds it', () => {
    const h = new Holds();
    h.set('story', 0);
    h.set('queen', null);
    expect(h.speed).toBe(0);
    h.set('story', null);
    expect(h.speed).toBeNull();
  });

  it('is the last to take hold; the one before has it back after', () => {
    const h = new Holds();
    h.set('queen', 24);
    h.set('story', 0);
    // (asking again every frame is not taking hold again)
    h.set('queen', 12.8);
    expect(h.speed).toBe(0);
    h.set('story', null);
    expect(h.speed).toBe(12.8);
  });
});

describe('the ending, from the kill to its last frame', () => {
  it('stands at the Halt until the story lets it go, whatever the hunt does', async () => {
    const a = await arena({ level: 18 });
    const { QueenHunt } = await import('./queen');
    const holds = new Holds();
    const g = a.g;
    const noop = (): void => {};
    g.train = { riding: null, driving: false, speed: 0, s: 0, length: 90, vehicles: [], path: { length: 1000 }, hold: (who: string, v: number | null) => holds.set(who, v) };
    g.gfx ??= {};
    g.gfx.scene ??= new THREE.Scene();
    g.terrain ??= { heightAt: () => 0 };
    g.rpg = { ...(g.rpg ?? {}), quests: { list: () => [], def: () => undefined } };
    g.sound ??= { cue: noop };
    const hunt = new QueenHunt(g);
    // she has stood the train on the trestle, and falls there
    holds.set('queen', 0);
    bus.emit('enemy:killed', { uid: 1, defId: QUEEN, level: 18, pos: { x: 0, y: 0, z: 0 }, rare: false, elite: false, boss: true });
    // (the story, with the player standing calm: 0.35 s of quiet, 3 s, 1 s of black; and 14 s after "Here.")
    const takes = 4.35;
    const here = takes + COUNT.length + 10;
    const gives = here + 14;
    let took = false;
    let gave = false;
    for (let t = 0; t < gives + 5; t += 1 / 30) {
      if (!took && t >= takes) {
        took = true;
        holds.set('story', 0);
      }
      if (!gave && t >= gives) {
        gave = true;
        holds.set('story', null);
      }
      hunt.pre(1 / 30);
      expect(holds.speed, `at ${t.toFixed(1)} s`).toBe(gave ? null : 0);
    }
    // the hunt did let go of its own hold, in the middle of the scene
    expect(HUNT.after).toBeGreaterThan(takes);
    expect(HUNT.after).toBeLessThan(here);
    expect(holds.has('queen')).toBe(false);
  }, 900_000);
});
