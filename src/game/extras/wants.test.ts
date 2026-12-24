// What the player's money puts in the world, built and stepped with nothing round it: that it can be made at all (the game
// does not start when it cannot), and that what is bought is there again when it is made anew from the save.
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../../core/events';
import type { Game } from '../game';
import { SPOTS } from '../data/want-spots';
import { WANTS, wantFlag } from '../data/wants';
import { PlayerState } from '../rules/player-state';
import { normalizeSave } from '../rules/save';
import { Wants } from './wants';
import { isPlate, PLATE } from './want-shapes';

const studio = vi.hoisted(() => ({ set: 0, struck: 0, plate: '7' }));
vi.mock('../../ui/photograph', () => ({
  Sitting: class {
    constructor() { studio.set++; }
    end() { studio.struck++; }
    take() { return Promise.resolve(studio.plate); }
  },
}));

afterEach(() => bus.clear());

/** As much of a game as this asks for, its drifter at (x, z). */
function around(state: PlayerState, x: number, z: number) {
  const scene = new THREE.Scene();
  const solids = new Set<object>();
  const player = {
    pos: new THREE.Vector3(x, 250, z), yaw: 0, speed: 0, mode: 'move', grounded: true,
    teleport(px: number, py: number, pz: number) { this.pos.set(px, py, pz); },
  };
  const g = {
    state, player, time: 0, train: { tune: null }, rides: { lifts: [] }, mobs: { inCombat: 0 },
    horse: { present: false, mounted: false, body: { root: new THREE.Group(), update: () => undefined }, become(body: object) { this.body = body as never; } }, sound: { cue: () => undefined }, gfx: { scene },
    terrain: { heightAt: () => 250 }, physics: { addBox: () => { const c = {}; solids.add(c); return c; }, drop: (c: object) => solids.delete(c), groundY: () => 250 },
    rpg: { interact: { add: () => undefined }, panels: { prepare: () => undefined }, npcs: { list: [] } }, uiSystems: [], world: { dresser: { propMat: new THREE.MeshBasicMaterial() } },
  } as unknown as Game;
  return { g, player, solids, bought: () => scene.children.filter((o) => o.name === 'bought') as THREE.Mesh[] };
}

/** Made as the game makes it (game.ts): what comes after the extras is not there yet, and is by the first frame. */
function boot(g: Game): Wants {
  const later = ['horse', 'rides', 'story', 'dog', 'lariat', 'duels'] as const;
  const all = g as unknown as Record<string, unknown>;
  const kept = later.map((k) => all[k]);
  for (const k of later) delete all[k];
  const wants = new Wants(g);
  later.forEach((k, i) => (all[k] = kept[i]));
  wants.update(0);
  return wants;
}

function owner(): PlayerState {
  const st = new PlayerState();
  for (let i = 1; i <= 13; i++) st.save.quests[`mq${String(i).padStart(2, '0')}`] = { state: 'done', objective: 0, count: 0 };
  for (const x of WANTS) st.setFlag(wantFlag(x.id), x.id === 'gun' ? 'revolver:0' : x.id === 'photo' ? '7'.repeat(PLATE.w * PLATE.h) : 1);
  return new PlayerState(normalizeSave(JSON.parse(JSON.stringify(st.save))));
}

describe('the photograph', () => {
  it('is made ready when the saloon\u2019s counter opens, once, and struck when it shuts unsold', async () => {
    const st = owner();
    st.setFlag(wantFlag('photo'), 0);
    const w = around(st, 0, 0), panels = w.g.rpg.panels as { atShop: string | null };
    const wants = boot(w.g), frame = () => w.g.uiSystems.forEach((s) => s.update(0.016));
    Object.assign(studio, { set: 0, struck: 0 });
    panels.atShop = 'shop_general';
    frame();
    expect(studio.set).toBe(0);
    panels.atShop = 'shop_saloon';
    frame();
    frame();
    expect(studio).toMatchObject({ set: 1, struck: 0 });
    panels.atShop = null;
    frame();
    expect(studio).toMatchObject({ set: 1, struck: 1 });
    // paid for: taken with what was made ready, and kept
    panels.atShop = 'shop_saloon';
    frame();
    st.setFlag(wantFlag('photo'), 1);
    panels.atShop = null;
    frame();
    wants.update(0.016);
    await Promise.resolve();
    await Promise.resolve();
    expect(studio).toMatchObject({ set: 2, struck: 1 });
    expect(st.getFlag(wantFlag('photo'))).toBe('7');
  });
});

describe('what money puts up', () => {
  const places = [['saloon', 238.6, 75.2], ...Object.entries(SPOTS).map(([k, p]) => [k, p.x, p.z] as const)] as const;

  it.each(places)('%s: is there from the save, whole', (_, x, z) => {
    const w = around(owner(), x, z);
    boot(w.g).update(0.3);
    const near = w.bought().filter((o) => o.position.distanceTo(new THREE.Vector3(x, 250, z)) < 1);
    expect(near).toHaveLength(1);
    const p = near[0]!.geometry.getAttribute('position');
    expect(p.count).toBeGreaterThan(20);
    expect([...p.array].every(Number.isFinite)).toBe(true);
  });

  it.each(Object.entries(SPOTS).filter(([k]) => k !== 'fireworks'))('%s: before it is paid there is something to say so, and who pays is not built in', (id, p) => {
    const st = owner();
    delete st.save.flags[wantFlag(id)];
    const w = around(st, p.x + 0.3, p.z + 0.1);
    const wants = boot(w.g);
    wants.update(0.3);
    const count = () => w.bought().find((o) => o.position.x === p.x && o.position.z === p.z)?.geometry.getAttribute('position').count ?? 0;
    const was = count();
    expect(was).toBeGreaterThan(0);
    const stood = w.solids.size;
    st.setFlag(wantFlag(id), 1);
    wants.update(0.3);
    expect(count()).not.toBe(was);
    expect(w.solids.size - stood).toBe(p.solids.length);
    // the feet are clear of each box, in the box's own frame
    const d = w.player.pos.clone().sub(new THREE.Vector3(p.x, 250, p.z)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -p.yaw);
    for (const [x, , z, hx, , hz] of p.solids) expect(Math.abs(d.x - x) > hx + 0.3 || Math.abs(d.z - z) > hz + 0.3).toBe(true);
  });

  it('a photograph is a grey for each point of the plate', () => {
    expect(isPlate('a'.repeat(PLATE.w * PLATE.h))).toBe(true);
    for (const no of [1, '', 'a', 'g'.repeat(PLATE.w * PLATE.h), undefined]) expect(isPlate(no)).toBe(false);
  });
});

describe('Major', () => {
  const swap = (w: ReturnType<typeof around>, wants: Wants) => ((wants as unknown as { major: { swap(): void } }).major.swap(), w.g.horse.body);

  it('changes places with the mare and back again, and is out after a reload', () => {
    const st = owner();
    const w = around(st, 207, 125);
    const mare = w.g.horse.body;
    const wants = boot(w.g);
    expect(w.g.horse.body).toBe(mare);
    const major = swap(w, wants);
    expect(major).not.toBe(mare);
    wants.update(0.1);
    // she stands in the yard
    expect(mare.root.visible).toBe(true);
    bus.clear();
    const again = around(new PlayerState(normalizeSave(JSON.parse(JSON.stringify(st.save)))), 207, 125);
    const hers = again.g.horse.body;
    boot(again.g);
    expect(again.g.horse.body).not.toBe(hers);
    expect(swap(w, wants)).toBe(mare);
  });

  it('will not be ridden before he has been stood by, but never refuses in a fight', () => {
    const st = owner();
    const w = around(st, 209.4, 123.6);
    const wants = boot(w.g);
    swap(w, wants);
    const horse = w.g.horse as unknown as { wary(): boolean; present: boolean; pos: THREE.Vector3 };
    horse.present = true;
    horse.pos = new THREE.Vector3(209.4, 250, 125);
    expect(horse.wary()).toBe(true);
    (w.g.mobs as { inCombat: number }).inCombat = 1;
    expect(horse.wary()).toBe(false);
    (w.g.mobs as { inCombat: number }).inCombat = 0;
    for (let i = 0; i < 15; i++) wants.update(0.1);
    expect(horse.wary()).toBe(false);
  });
});
