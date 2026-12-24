// The ledges where bots pressed Unstuck, on the land as baked: whoever fell to one of them and goes over its edge comes
// to where there is a way on, not on the ledge again. Needs the bake (npm run bake); skipped without it.
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { input } from '../input';
import { ON_FOOT, wayOn } from '../physics/way-on';
import { hasBake, headlessWorld } from '../world/headless.node';
import type { Game } from './game';
import { Player } from './player';
import { SetBack } from './setback';
import { harm } from './setback-logic';

const DT = 1 / 60;
const off: (() => void)[] = [];
afterEach(() => {
  off.splice(0).forEach((f) => f());
  input.inject.move(0, 0);
});

describe.skipIf(!hasBake())('a ledge one only falls to', () => {
  it.each<[string, readonly [number, number, number], readonly [number, number, number]]>([
    // (the ledge; and the ground over it that he goes over the edge of)
    ["under Perdition's bench, west", [192, 108, 289], [190, 121.2, 287]],
    ["under Perdition's bench, east", [210, 110, 272], [209, 121, 277]],
    ['on the cliff of the Hanging Houses', [105, 94, 283], [104.6, 151, 286]],
  ])('%s', async (_, ledge, over) => {
    const { physics: ph, heightAt } = await headlessWorld();
    ph.ensureTerrain({ x: ledge[0], y: ledge[1], z: ledge[2] }, 40);
    ph.ensureTerrain({ x: over[0], y: over[1], z: over[2] }, 30);
    ph.step();
    const pl = new Player(ph, new THREE.Scene());
    const state = { hp: 400, maxHp: 400, dead: false, damage: (n: number) => (state.hp -= n) };
    let black = 0;
    const g = {
      physics: ph, player: pl, state, mobs: { boss: null }, train: null, story: null,
      unstuck: { probe: { physics: ph, heightAt }, nearest: () => null },
      rpg: { blackout: (on: boolean) => void (black += +on) },
      sound: { cue: () => undefined },
      cam: { director: { cutTo: () => undefined }, arrive: () => undefined },
    } as unknown as Game;
    pl.anim.getUp = () => undefined;
    const back = new SetBack(g);
    const run = (secs: number, yaw: number, stick: number, until?: () => boolean) => {
      for (let t = 0; t < secs; t += DT) {
        input.inject.move(0, stick);
        input.beginFrame(DT);
        if (stick && Math.floor(t / DT) % 50 === 30) input.inject.tap('jump');
        pl.update(DT, yaw);
        back.update(DT);
        ph.ensureTerrain(pl.pos);
        ph.step();
        input.endFrame();
        if (until?.()) return true;
      }
      return false;
    };
    off.push(bus.on('player:land', ({ impact }) => back.takes(pl.iframes <= 0 ? harm(impact, state.maxHp) : 0)));
    const circles: string[] = [];
    // over the edge of the ledge every way there is
    for (let k = 0; k < 8; k++) {
      state.hp = 400;
      pl.teleport(over[0], over[1], over[2], 0, false);
      // (a few steps about up there, then down on the ledge as a fall leaves him: nobody puts him there)
      run(1.2, (k * Math.PI) / 4 + Math.PI, 0.35);
      pl.placeUnchecked(ledge[0], ledge[1] + 0.3, ledge[2]);
      run(0.7, 0, 0);
      black = 0;
      if (!run(9, (k * Math.PI) / 4, 1, () => black > 0)) continue;
      run(1.5, 0, 0);
      const p = pl.pos;
      if (p.y < over[1] - 6 && !wayOn({ physics: ph, heightAt }, p, ON_FOOT)) circles.push(`way ${k}: back at ${p.toArray().map((v) => v.toFixed(0))}`);
      if (Math.hypot(p.x - ledge[0], p.y - ledge[1], p.z - ledge[2]) < 9) circles.push(`way ${k}: on the ledge again, ${p.toArray().map((v) => v.toFixed(0))}`);
    }
    expect(circles).toEqual([]);
  }, 600_000);
});
