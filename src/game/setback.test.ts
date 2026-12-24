// A fall from a rim: the real drifter walks off the edge of a rock table in real Rapier, and comes to back on top of it.
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { input } from '../input';
import { Physics } from '../physics/physics';
import type { TerrainChunk } from '../world/terrain';
import type { Game } from './game';
import { Player } from './player';
import { SetBack } from './setback';
import { harm, SETBACK } from './setback-logic';

const DT = 1 / 60;
const TOP = 100;

function rock(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): TerrainChunk {
  const positions = new Float32Array([x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1]);
  const indices = new Uint16Array([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 5, 1, 0, 4, 5, 1, 6, 2, 1, 5, 6, 2, 7, 3, 2, 6, 7, 3, 4, 0, 3, 7, 4]);
  const min = new THREE.Vector3(x0, y0, z0);
  const max = new THREE.Vector3(x1, y1, z1);
  return { mesh: null as unknown as THREE.Mesh, interior: false, positions, indices, center: min.clone().add(max).multiplyScalar(0.5), radius: min.distanceTo(max) / 2 };
}

const off: (() => void)[] = [];
afterEach(() => {
  off.splice(0).forEach((f) => f());
  input.inject.move(0, 0);
  input.take('scene', false);
});

/** A table of rock whose edge runs along x = 0, `deep` over the floor on its far side; he stands `in_` metres in, facing the drop. */
async function table(deep: number, more: Record<string, unknown> = {}, in_ = 9, ledges: TerrainChunk[] = []) {
  const ph = await Physics.create();
  ph.setTerrain([rock(-40, TOP - 60, -30, 0, TOP, 30), rock(0, TOP - deep - 4, -30, 60, TOP - deep, 30), ...ledges]);
  ph.streamTerrain(new THREE.Vector3(0, TOP, 0), true, 300, 400);
  ph.step();
  const pl = new Player(ph, new THREE.Scene());
  const log: string[] = [];
  const state = {
    hp: 100,
    maxHp: 100,
    get dead() { return state.hp <= 0; },
    damage(n: number) {
      const took = Math.min(n, state.hp);
      state.hp -= took;
      log.push(`took ${took}`);
      if (state.hp <= 0) log.push('died');
      return took;
    },
  };
  const g = {
    physics: ph, player: pl, state, mobs: { boss: null, overlook: () => undefined }, train: null, story: null,
    unstuck: { probe: { physics: ph, heightAt: () => TOP + 20 }, nearest: () => null },
    rpg: { blackout: (on: boolean) => log.push(on ? 'black' : 'light') },
    sound: { cue: () => undefined },
    cam: { director: { cutTo: () => undefined }, arrive: () => undefined },
    ...more,
  } as unknown as Game;
  pl.anim.getUp = () => void log.push('gets up');
  const back = new SetBack(g);
  pl.teleport(-in_, TOP, 0, Math.PI / 2, false);
  // (what game.ts does at a landing)
  const land = ({ impact }: { impact: number }) => {
    const hurt = pl.iframes <= 0 ? harm(impact, state.maxHp) : 0;
    if (!back.takes(hurt) && hurt > 0) state.damage(hurt);
  };
  off.push(bus.on('player:land', land));
  const run = (secs: number, stick = 1, each?: () => boolean | void) => {
    for (let t = 0; t < secs; t += DT) {
      input.inject.move(0, stick);
      input.beginFrame(DT);
      pl.update(DT, Math.PI / 2);
      back.update(DT);
      ph.step();
      input.endFrame();
      if (each?.()) return true;
    }
    return false;
  };
  return { pl, state, log, run, back };
}

describe('a fall from a rim', () => {
  it('that would kill: back on top, a few metres in, his back to the edge, a quarter gone', async () => {
    const { pl, state, log, run } = await table(40);
    expect(run(12, 1, () => log.includes('gets up'))).toBe(true);
    expect(log).toEqual(['black', 'took 25', 'gets up', 'light']);
    expect(state.hp).toBe(75);
    expect(pl.pos.y).toBeCloseTo(TOP, 0);
    expect(pl.pos.x).toBeLessThanOrEqual(-SETBACK.from + 0.4);
    expect(pl.pos.x).toBeGreaterThan(-6);
    expect(Math.sin(pl.yaw)).toBeCloseTo(-1, 1);
    // the stick is still held at the edge: he lies where he is until he is up, and then it is his again
    const x = pl.pos.x;
    run(SETBACK.rise - 0.05);
    expect(Math.abs(pl.pos.x - x)).toBeLessThan(0.05);
    expect(pl.iframes).toBeGreaterThan(0);
    run(0.6);
    expect(pl.pos.x - x).toBeGreaterThan(0.5);
  }, 60_000);

  it('again and again from one rim: the same each time, and never the last of his health', async () => {
    const { state, log, run } = await table(40);
    const hp: number[] = [];
    run(60, 1, () => {
      if (log.filter((l) => l === 'gets up').length > hp.length) hp.push(state.hp);
      return hp.length === 5;
    });
    expect(hp).toEqual([75, 50, 25, 1, 1]);
    expect(log).not.toContain('died');
  }, 60_000);

  it('deeper than fifteen metres goes back though he would live; a shallower one is as it was, unless it would kill', async () => {
    const deep = await table(17);
    expect(deep.run(8, 1, () => deep.log.includes('gets up'))).toBe(true);
    const low = await table(10);
    low.run(4);
    expect(low.log).toHaveLength(1);
    expect(low.log[0]).toMatch(/^took 2\d$/);
    expect(low.pl.pos.y).toBeCloseTo(TOP - 10, 0);
    const weak = await table(10);
    weak.state.hp = 8;
    expect(weak.run(6, 1, () => weak.log.includes('gets up'))).toBe(true);
    expect(weak.state.hp).toBe(1);
  }, 60_000);

  it.each<[string, Record<string, unknown>]>([
    ['with a boss', { mobs: { boss: { dead: false, def: { id: 'boss_deacon' } } } }],
    ['on the train', { train: { riding: {} } }],
    ['in a scene', { story: { director: { scene: 'x' } } }],
  ])('%s everything stays as it was', async (_, more) => {
    const { log, run } = await table(40, more);
    run(6, 1, () => log.includes('died'));
    expect(log).toEqual(['took 100', 'died']);
  }, 60_000);

  it('off the rim of Old Thunder\'s meadow, with him alive: back from the edge, not dead', async () => {
    const { log, run, state } = await table(40, { mobs: { boss: { dead: false, def: { id: 'boss_old_thunder' } }, overlook: () => undefined } });
    run(6, 1, () => log.includes('died') || log.includes('gets up'));
    expect(log).toContain('gets up');
    expect(log).not.toContain('died');
    expect(state.hp).toBeGreaterThan(0);
  }, 60_000);

  it('off something that carried him, or off a horse or a rope, everything stays as it was', async () => {
    for (const how of ['carried', 'ride'] as const) {
      const { pl, log, run } = await table(40);
      run(6, 1, () => {
        // (let go of over the drop)
        if (pl.pos.x > -0.6 && pl.pos.y > TOP - 1) {
          if (how === 'carried') pl.sinceCarried = 0;
          else pl.mode = pl.pos.x > 0.2 ? 'move' : 'ride', pl.pos.x < 0.3 && (pl.pos.x += 0.1);
        }
        return log.includes('died');
      });
      expect(log, how).toEqual(['took 100', 'died']);
    }
  }, 60_000);

  it('set down right at the edge, with no way behind him: he does not hang in the black', async () => {
    const { log, run } = await table(40, {}, 0.6);
    run(8, 1, () => log.includes('died') || log.includes('light'));
    expect(log.at(-1)).toBe('died');
  }, 60_000);

  // Under Perdition's bench, a hundred metres over the river: he fell to a ledge, stepped off it, and was put back on it, for good.
  it.each([
    ['one drop', [rock(-1, TOP - 13, -30, 14, TOP - 8, 30)]],
    ['ledge to ledge', [rock(-1, TOP - 13, -30, 10, TOP - 5, 30), rock(9, TOP - 17, -30, 22, TOP - 11, 30)]],
  ])('over the edge of a ledge he only fell to (%s): back up where he first fell from, not on the ledge', async (_, ledges) => {
    const { pl, log, run } = await table(60, {}, 9, ledges);
    let ledge = false;
    expect(run(20, 1, () => ((ledge ||= pl.grounded && pl.pos.y < TOP - 4 && pl.pos.y > TOP - 14), log.includes('gets up')))).toBe(true);
    expect(ledge).toBe(true);
    expect(pl.pos.y).toBeCloseTo(TOP, 0);
    expect(pl.pos.x).toBeLessThan(0);
    expect(log).not.toContain('died');
  }, 60_000);

  it('over the edge of a ledge he came to on purpose, by a ladder or a rope: back on that ledge', async () => {
    const { pl, log, run } = await table(60, {}, 9, [rock(-1, TOP - 13, -30, 12, TOP - 8, 30)]);
    run(0.5, 0);
    // (where a climb ends he is put: Player.teleport)
    pl.teleport(5, TOP - 8, 0, Math.PI / 2, false);
    expect(run(12, 1, () => log.includes('gets up'))).toBe(true);
    expect(pl.pos.y).toBeCloseTo(TOP - 8, 0);
    expect(pl.pos.x).toBeGreaterThan(4);
  }, 60_000);

  it('long after an old fall, from another rim: back on that rim', async () => {
    const { pl, log, run } = await table(60, {}, 9, [rock(-1, TOP - 13, -30, 46, TOP - 8, 30)]);
    expect(run(25, 1, () => log.includes('gets up'))).toBe(true);
    expect(pl.pos.y).toBeCloseTo(TOP - 8, 0);
    expect(pl.pos.x).toBeGreaterThan(38);
  }, 60_000);

  it('put on a ledge with no way off (a save made there): by the third time over it is a fall, and he wakes at a post', async () => {
    const { pl, log, run } = await table(60, {}, 9, [rock(-1, TOP - 40, -8, 9, TOP - 20, 8)]);
    pl.teleport(1, TOP - 20, 0, Math.PI / 2, false);
    expect(run(40, 1, () => log.includes('died'))).toBe(true);
    const n = log.filter((l) => l === 'gets up').length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(3);
  }, 60_000);
});

it('nobody who had not seen the drifter falls on them as they get up, and then they may', async () => {
  const { arena } = await import('./arena.node');
  const a = await arena({ level: 3 });
  const m = a.mobs.spawn('coyote', 0, 0.05, 9, Math.PI, { level: 2, rare: false })!;
  a.run(0.1);
  if (m.aggro) m.setAggro(false);
  m.setState('idle');
  a.mobs.overlook(5);
  a.run(4.5);
  expect(m.aggro).toBe(false);
  a.run(4);
  expect(m.aggro).toBe(true);
}, 60_000);
