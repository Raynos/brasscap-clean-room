import { FarmRaid } from './raid';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Object3D, PerspectiveCamera, Vector3 } from 'three';
import { bus } from '../core/events';
import type { Game } from '../game/game';
import { QUESTS } from '../game/data/quests';
import { HIDE_RANGE, NpcActor, NpcActors } from '../game/rpg/npcs';
import { newGame, PlayerState } from '../game/rules/player-state';
import { POIS } from '../world/pois';
import { Fight } from './calm';
import { SceneDirector } from './director';
import { Story } from './story';
import { atEnd, HOME_BY_THE_RIM as WAY, length, pointAt } from './walk';

vi.mock('./sets', () => ({ makeSet: () => null }));
vi.mock('./voices', () => ({ readyLines: () => {}, speak: () => {} }));

// Whoever is led is really led, by npcs.ts and story.ts together, however far
// off the drifter gets. (home.test.ts moved Amos itself, every frame, at any
// distance: the game did not past a hundred metres, and quest 2 hung.)
const DT = 1 / 30;
const END = WAY.at(-1)!;
const noop = () => {};

function road(you: { x: number; z: number }) {
  const save = newGame();
  save.quests.mq01 = { state: 'done', objective: 9, count: 0 };
  save.quests.mq02 = { state: 'active', objective: 5, count: 0 };
  save.flags['npc:amos'] = 'amos_home';
  const state = new PlayerState(save);
  const player = { pos: new Vector3(you.x, 0, you.z), vel: new Vector3(), yaw: 0, mode: 'move', grounded: true };
  const camera = new PerspectiveCamera();
  const g = {
    state, player, gfx: { camera }, combat: { putAway: noop }, duels: { active: null }, time: 0,
    mobs: { calm: noop, list: [], inCombat: 0 }, rides: { lift: () => undefined }, terrain: { heightAt: () => 0 },
    physics: { raycast: () => ({ point: { y: 0 } }), addCylinder: () => ({ setTranslation: noop }), removeCollider: noop, lineOfSight: () => true, groundY: () => 0, world: { removeCollider: noop } },
    train: { riding: null, haltS: 100, jump: noop }, extras: { talk: { say: () => null } }, story: { hushed: true },
    rpg: {} as Record<string, unknown>,
  };
  const npcs = new NpcActors(g as unknown as Game);
  g.rpg = { panels: { close: noop, isOpen: false }, npcs, quests: { quiet: false, past: () => false, def: (id: string) => QUESTS.find((q) => q.id === id) } };
  npcs.placeAll((id) => save.quests[id]?.state ?? 'locked');
  const st: Story = Object.assign(Object.create(Story.prototype), {
    g, page: { held: noop, subtitle: noop, hush: noop, black: noop, closeSheet: noop, roll: noop, sheetUp: false },
    crashes: new Map(), barks: [], queue: [], clock: 0, still: [], held: false, ending: 0, quiet: 0, fight: new Fight(), raid: new FarmRaid(),
    walk: null, chair: false, lying: null, jimShown: false, fading: false, wantRecap: false, wantName: false,
    act: noop, say: noop, signal: noop,
  });
  Object.assign(st, { director: new SceneDirector({ release: noop, show: noop, clear: () => true }, st) });
  const played: string[] = [];
  st.play = (id: string) => (played.includes(id) || played.push(id), true);
  const amos = npcs.list.find((a) => a.def.id === 'amos')!;
  const frame = () => {
    st['triggers'](DT);
    npcs.update(DT);
  };
  /** Go in a straight line to a spot, looking that way. */
  const go = (to: { x: number; z: number }, v: number, back = false) => {
    for (let t = 0; t < 200 && Math.hypot(to.x - player.pos.x, to.z - player.pos.z) > 0.2; t += DT) {
      const [dx, dz] = [to.x - player.pos.x, to.z - player.pos.z];
      const k = Math.min(1, (v * DT) / Math.hypot(dx, dz));
      player.pos.x += dx * k;
      player.pos.z += dz * k;
      camera.position.copy(player.pos).setY(2);
      if (back) camera.lookAt(amos.pos.x, 2, amos.pos.z);
      else camera.lookAt(player.pos.x + dx, 2, player.pos.z + dz);
      camera.updateMatrixWorld();
      frame();
    }
  };
  const wait = (secs: number) => {
    for (let t = 0; t < secs && !played.length; t += DT) frame();
  };
  return { npcs, amos, player, played, go, wait, frame, state, mobs: g.mobs };
}

beforeEach(() => {
  vi.spyOn(NpcActor.prototype, 'build').mockImplementation(function (this: NpcActor) {
    const anim = new Proxy({}, { get: () => noop, set: () => true });
    Object.assign(this, { human: { root: new Object3D() }, anim });
  });
});
afterEach(() => void vi.restoreAllMocks());

describe('Amos gets to the rim, whatever the drifter does on the way (quest 2, step 5)', () => {
  it('a save opened by the end of the way, with Amos still standing in the yard 124 m off', () => {
    const { amos, player, played, wait } = road({ x: END.x - 1, z: END.z - 1 });
    expect(Math.hypot(amos.pos.x - player.pos.x, amos.pos.z - player.pos.z)).toBeGreaterThan(HIDE_RANGE);
    wait(20);
    expect(played).toEqual(['rim']);
    expect(atEnd(WAY, amos.pos)).toBe(true);
  });

  it('a drifter who rides ahead at a gallop, and gets down at the rim', () => {
    const { amos, player, played, go, wait } = road(WAY[0]!);
    wait(1);
    player.mode = 'ride';
    for (let s = 5; s < length(WAY); s += 5) go(pointAt(WAY, s), 13);
    go(END, 13);
    expect(played).toEqual([]);
    player.mode = 'move';
    wait(30);
    expect(played).toEqual(['rim']);
    expect(atEnd(WAY, amos.pos)).toBe(true);
  });

  it('a drifter who gallops ahead looking back at him all the way', () => {
    const { amos, player, played, go, wait } = road(WAY[0]!);
    wait(1);
    player.mode = 'ride';
    for (let s = 5; s < length(WAY); s += 5) go(pointAt(WAY, s), 13, true);
    go(END, 13, true);
    player.mode = 'move';
    wait(60);
    expect(played).toEqual(['rim']);
    expect(atEnd(WAY, amos.pos)).toBe(true);
  });

  it('a drifter who sets out with him, then travels to the rim by the map', () => {
    const { amos, player, played, go, wait } = road(WAY[0]!);
    go(pointAt(WAY, 12), 2);
    player.pos.set(END.x + 1, 0, END.z);
    wait(30);
    expect(played).toEqual(['rim']);
    expect(atEnd(WAY, amos.pos)).toBe(true);
  });

  it('a drifter who dies half way, wakes in town, and comes back by the road', () => {
    const { amos, player, played, go, wait, state } = road(WAY[0]!);
    for (let s = 2; s < length(WAY) / 2; s += 2) go(pointAt(WAY, s), 4);
    state.save.hp = 0;
    wait(3.4);
    const post = POIS.find((p) => p.id === 'saloon')!;
    player.pos.set(post.x, 0, post.z);
    state.revive();
    wait(5);
    expect(played).toEqual([]);
    go(END, 5.6);
    wait(30);
    expect(played).toEqual(['rim']);
    expect(atEnd(WAY, amos.pos)).toBe(true);
  });

  it('a drifter who goes a long way off and never comes back is not walked home without', () => {
    const { amos, player, played, wait } = road(WAY[0]!);
    wait(1);
    const from = amos.pos.clone();
    const [a, b] = [WAY[0]!, WAY[1]!];
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    player.pos.set(a.x - ((b.x - a.x) / L) * 400, 0, a.z - ((b.z - a.z) / L) * 400);
    wait(30);
    expect(played).toEqual([]);
    expect(amos.pos.distanceTo(from)).toBeLessThan(8);
  });
});

describe('after a stop or an ambush on the way he goes on, and the talk begins (quest 2, step 5)', () => {
  /** Half way with him; then whatever stops them. */
  const half = () => {
    const r = road(WAY[0]!);
    for (let s = 2; s < length(WAY) / 2; s += 2) r.go(pointAt(WAY, s), 3);
    return r;
  };
  const onward = (r: ReturnType<typeof half>) => {
    for (let s = length(WAY) / 2; s < length(WAY); s += 2) r.go(pointAt(WAY, s), 3);
    r.go(END, 3);
    r.wait(30);
  };
  /** On with him to the last twenty metres. */
  const upTo = (r: ReturnType<typeof half>) => {
    for (let s = length(WAY) / 2; s < length(WAY) - 20; s += 2) r.go(pointAt(WAY, s), 3);
  };
  const foe = (r: ReturnType<typeof half>, at: { x: number; z: number }) => {
    const m = { dead: false, gone: false, aggro: true, wpos: new Vector3(at.x, 0, at.z), def: { id: 'rattler' } };
    (r.mobs.list as unknown[]).push(m);
    r.mobs.inCombat = 1;
    return m;
  };

  it('a fight of a minute in one place, won', () => {
    const r = half();
    const m = foe(r, { x: r.player.pos.x + 6, z: r.player.pos.z });
    for (let t = 0; t < 60; t += DT) {
      if (Math.floor(t * 30) % 60 === 0) bus.emit('enemy:damaged', { uid: 1, defId: 'rattler', amount: 1, crit: false, pos: m.wpos, killed: false });
      r.frame();
    }
    m.dead = true;
    r.mobs.inCombat = 0;
    onward(r);
    expect(r.played).toEqual(['rim']);
  });

  it('something else took him by the arm on the way, and let him go', () => {
    const r = half();
    const at = r.amos.pos.clone();
    r.amos.led = () => ({ x: at.x, z: at.z, yaw: 0, speed: 0 });
    r.wait(10);
    expect(r.amos.pos.distanceTo(at)).toBeLessThan(0.1);
    r.amos.led = null;
    onward(r);
    expect(r.played).toEqual(['rim']);
  });

  it('a foe that can neither get at you nor be got at does not hold the talk up for good', () => {
    const r = half();
    upTo(r);
    foe(r, { x: END.x + 10, z: END.z });
    r.go(END, 3);
    for (let t = 0; t < 10; t += DT) r.frame();
    expect(r.played, 'a fight that has only just begun').toEqual([]);
    for (let t = 0; t < 10; t += DT) r.frame();
    expect(r.played).toEqual(['rim']);
  });

  it('but one that is still drawing blood does, however long it takes', () => {
    const r = half();
    upTo(r);
    const m = foe(r, { x: END.x + 10, z: END.z });
    r.go(END, 3);
    for (let t = 0; t < 90; t += DT) {
      if (Math.floor(t * 30) % 300 === 0) bus.emit(t < 45 ? 'player:damaged' : 'enemy:damaged', (t < 45 ? { amount: 2, source: 'rattler' } : { uid: 1, defId: 'rattler', amount: 1, crit: false, pos: m.wpos, killed: false }) as never);
      r.frame();
    }
    expect(r.played).toEqual([]);
  });
});

it('whoever is led is led before their body is there to be seen (a slow line, or 95 m off)', () => {
  const { npcs, player, frame } = road(WAY[0]!);
  const a = npcs.get('kessler')!;
  a.moveTo(0, 0, 0, 0, npcs['game']);
  let x = 0;
  a.led = (dt) => ({ x: (x += 1 * dt), z: 0, yaw: 0, speed: 1 });
  player.pos.set(97, 0, 0);
  for (let i = 0; i < 90; i++) frame();
  expect(a.human).toBeNull();
  expect(a.pos.x).toBeCloseTo(3, 0);
});

it('anybody who is led is, seen or not, and finds the floor again when the drifter is near', () => {
  const { npcs, player, frame } = road(WAY[0]!);
  for (const id of ['kessler', 'june', 'wen']) {
    const a = npcs.get(id)!;
    a.moveTo(0, 0, 0, 0, npcs['game']);
    let x = 0;
    a.led = (dt) => ({ x: (x += 2 * dt), z: 0, yaw: 0, speed: 2 });
    player.pos.set(500, 0, 0);
    for (let i = 0; i < 300; i++) frame();
    expect(a.pos.x, id).toBeCloseTo(20, 0);
    player.pos.set(a.pos.x + 10, 0, 5);
    for (let i = 0; i < 30; i++) frame();
    expect(a.isSettled, id).toBe(true);
    expect(a.pos.x, id).toBeGreaterThan(20.5);
    a.led = null;
  }
});
