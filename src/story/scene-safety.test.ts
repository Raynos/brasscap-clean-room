import { afterEach, expect, it, vi } from 'vitest';
import { Group, Mesh, PointLight, Vector3 } from 'three';
import * as THREE from 'three';
import { input } from '../input';
import { PlayerState } from '../game/rules/player-state';
import { MemoryStorage, readSave, writeSave } from '../game/rules/save';
import { SceneDirector } from './director';
import { getScene, SCENES } from './scenes';
import { CRASHES, Story } from './story';

vi.mock('./sets', () => ({ makeSet: () => null }));
// (who is in them: no-dolls.test.ts)
vi.mock('../chars/folk/ready', () => ({ TOWN: 'town', allHere: () => true, sendFor: async () => {} }));
const spoken: unknown[] = [];
vi.mock('./voices', () => ({ readyLines: () => {}, speak: (id: unknown) => spoken.push(id) }));

// Real calls, input, damage, clock and save. Stand-ins for the picture and sound.
function stage(state = new PlayerState()) {
  const noop = () => {};
  const g = {
    state, player: { vel: new Vector3(), mode: 'move' }, combat: { putAway: noop },
    mobs: { calm: noop }, rpg: { panels: { close: noop }, npcs: { list: [] } },
  };
  const st: Story = Object.assign(Object.create(Story.prototype), {
    g, page: { held: noop, subtitle: noop, hush: noop, black: noop, closeSheet: noop, roll: noop },
    crashes: new Map(),
    barks: [], queue: [], clock: 0, still: [], held: false, ending: 0,
    act: noop, say: noop, signal: noop, commit: (id: string) => state.setFlag('script:' + (id === 'hand' ? 'opening:hand' : id === 'catch' ? 'foreman:caught' : 'scene:' + id), 1),
  });
  Object.assign(st, { director: new SceneDirector({ release: noop, show: noop, clear: () => true }, st) });
  return { st, state };
}

afterEach(() => {
  input.take('scene', false);
  vi.restoreAllMocks();
});

it.each(SCENES)('$id cannot be lost at the call, in a fade or on reload', def => {
  const { st, state } = stage();
  state.damage(state.hp);
  expect(st.play(def.id)).toBe(false);
  expect(st.seen(def.id)).toBe(false);
  expect(input.heldBy('scene')).toBe(false);
  state.revive();
  expect(st.fadeTo(def.id, 1, () => {})).toBe(true);
  expect(input.heldBy('scene')).toBe(true);
  expect(state.damage(state.hp, 'train')).toBe(0);
  const disk = new MemoryStorage();
  writeSave(disk, state.save, 'test');
  // Force death independently of damage to test refusal at the end of the fade.
  state.save.hp = 0;
  st['advance'](1.1);
  expect(st.director.scene).toBeNull();
  expect(st.seen(def.id)).toBe(false);
  expect(input.heldBy('scene')).toBe(false);
  state.revive();
  expect(st.play(def.id)).toBe(true);
  st.director.stop('skip');
  expect(st.seen(def.id)).toBe(true);
  expect(state.damage(1)).toBe(1);

  const back = stage(new PlayerState(readSave(disk).data!));
  expect(back.state.damage(1)).toBe(1);
  expect(back.st.seen(def.id)).toBe(false);
  expect(back.st.fadeTo(def.id, 1, () => {})).toBe(true);
  back.st['advance'](1.1);
  expect(back.st.director.scene?.id).toBe(def.id);
  expect(input.heldBy('scene')).toBe(!def.free);
  expect(back.state.damage(1)).toBe(def.free ? 1 : 0);
  back.st.director.stop('skip');
  expect(input.heldBy('scene')).toBe(false);
  expect(back.state.damage(1)).toBe(1);
  expect(back.st.play(def.id)).toBe(false);
});

it('a scene whose things are not made waits for them behind black, with its clock stopped, and not for ever', () => {
  const { st } = stage();
  const noop = () => {};
  let made = false;
  let asked = 0;
  const black: number[] = [];
  const begun = vi.fn();
  Object.assign(st['g'], { samples: { ready: () => made, hasten: () => (asked++, made), show: () => true }, realDt: 0.1, gfx: { camera: { aspect: 1 } }, train: { loco: { model: { cab: [0, 0, 0] } }, toWorld: noop } });
  Object.assign(st['g'].player, { iframes: 0 });
  Object.assign(st.page, { hush: begun, soft: noop, black: (to: number) => { black.push(to); Object.assign(st.page, { dark: to === 1 }); } });
  Object.assign(st, { going: [], anchor: new Vector3(), cast: { update: noop }, opening: { on: true, update: noop }, rollFrom: -1 });
  const run = (n: number) => { for (let i = 0; i < n; i++) st.update(0.1); };
  expect(st.play('wakes')).toBe(true);
  expect(input.heldBy('scene')).toBe(true);
  run(5);
  expect([black, asked, st.director.t, begun.mock.calls.length]).toEqual([[1], 5, 0, 0]);
  made = true;
  // (built, put on its marks, and two pictures of it with its clock stopped, all behind black)
  run(4);
  expect(begun).toHaveBeenCalledOnce();
  expect([black, st.director.t]).toEqual([[1], 0]);
  run(1);
  expect(black).toEqual([1, 0]);
  expect(st.director.t).toBeCloseTo(0.1);
  st.director.stop('skip');

  // never made: it begins all the same
  made = false;
  st.play('crowe');
  run(30);
  expect(st.director.t).toBeGreaterThan(0);
  st.director.stop('skip');

  // skipped in the dark: the picture comes back, and nothing of it begins later
  begun.mockClear();
  st.play('aboard');
  run(1);
  st['after']('knock-off');
  expect(black.at(-1)).toBe(0);
  run(30);
  expect(begun).not.toHaveBeenCalled();
  st.director.stop('skip');
});

it('shows all that a scene has put up for one picture behind the black, and then each as it was', async () => {
  const { SceneSet } = await import('./sets/set');
  class Two extends SceneSet { enter(): void {} update(): void {} }
  const set = new Two({} as never, {} as never, {} as never);
  const [seen, hidden, light] = [new Group(), new Mesh(), new PointLight()];
  hidden.visible = light.visible = false;
  hidden.frustumCulled = true;
  set.up.push(seen);
  seen.add(hidden, light);
  const now = () => [hidden.visible, hidden.frustumCulled, light.visible];
  set.all(true);
  expect(now()).toEqual([true, false, false]);
  set.all(true);
  set.all(false);
  expect(now()).toEqual([false, true, false]);
  set.all(false);
  expect(now()).toEqual([false, true, false]);
});

it('leaves what stands on a place of the scene to itself: a lantern is not worn by the people drawn as one beside it', async () => {
  const { SceneSet } = await import('./sets/set');
  const { boundMovers } = await import('../render/movers');
  class Row extends SceneSet { enter(): void {} update(): void {} }
  const scene = new THREE.Scene();
  const set = new Row({ gfx: { scene } } as never, {} as never, {} as never);
  const halt = set.space('halt', 0, 0, 0, 0);
  const bone = new THREE.Bone();
  const four = new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  four.add(bone);
  four.bind(new THREE.Skeleton([bone]));
  set.add(four, halt);
  four.position.x = 90;
  const tag = set.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1)), halt);
  const flame = set.add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial(), 11), halt);
  flame.frustumCulled = false;
  const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().makeOrthographic(-9, 9, 9, -9, -9, 9));
  // (they are looked for one frame in thirty: whichever it is, before the picture behind the black, in it or after it)
  let frame = 5000;
  for (const on of [false, true, false, false]) {
    set.all(on);
    scene.updateMatrixWorld();
    boundMovers(scene, (frame += 31));
    if (on) expect(!four.frustumCulled || view.intersectsObject(four)).toBe(true);
  }
  expect([four, tag, flame].map((o) => o.frustumCulled)).toEqual([true, true, false]);
  expect(view.intersectsObject(tag)).toBe(true);
  expect((tag as { boundingSphere?: unknown }).boundingSphere).toBeUndefined();
  expect(flame.boundingSphere).toBeNull();
  expect(four.boundingSphere).toBeNull();
});

it('protects the actual Count fade and never records a failed start', () => {
  const { st, state } = stage();
  st['count'](3.1);
  expect(state.damage(state.hp, 'fall')).toBe(0);
  state.save.hp = 0;
  st['advance'](3.5);
  expect(st.seen('count')).toBe(false);
  expect(input.heldBy('scene')).toBe(false);
  state.revive();
  st['count'](3.1);
  expect(input.heldBy('scene')).toBe(true);
});

it('releases the controls when placement fails before the first shot', () => {
  const { st, state } = stage();
  st.fadeTo('count', 1, () => { throw Error('placement'); });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => st['advance'](1)).toThrow('placement');
  expect(st.seen('count')).toBe(false);
  expect(input.heldBy('scene')).toBe(false);
  expect(state.damage(1)).toBe(1);
});

it('releases damage and movement even when scene setup throws', () => {
  const { st, state } = stage();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  st.page.hush = () => { throw Error('setup'); };
  expect(() => st.play('count')).toThrow('setup');
  // (nor does its voice go on)
  expect(spoken.at(-1)).toBeNull();
  expect(st.seen('count')).toBe(false);
  expect(st.director.scene).toBeNull();
  expect(input.heldBy('scene')).toBe(false);
  expect(state.damage(1)).toBe(1);
});

it.each(SCENES)('$id, if it throws every time, is told in words the fourth time and its quest goes on', def => {
  const { st, state } = stage();
  const loud = vi.spyOn(console, 'error').mockImplementation(() => {});
  const said: string[] = [];
  const black: number[] = [];
  st.say = (id: string | null) => { if (id) said.push(id); };
  st.page.black = (to: number) => { black.push(to); };
  // everything it is played with is broken: putting it on, its lens and its marks
  // Even a free shot that leaves a drawn gun alone needs the cast.
  Object.defineProperty(st['g'].rpg.npcs, 'list', { get() { throw Error('broken'); } });
  st.mark = () => { throw Error('broken'); };
  for (let n = 1; n <= CRASHES; n++) {
    expect(() => st.play(def.id)).toThrow('broken');
    expect(st.seen(def.id), 'not counted as seen').toBe(false);
    expect(input.heldBy('scene')).toBe(false);
    expect(String(loud.mock.calls.at(-1)![0])).toContain(`SCENE CRASH ${def.id}, ${n} of ${CRASHES}`);
  }
  black.length = 0;
  expect(st.play(def.id)).toBe(true);
  expect(input.heldBy('scene')).toBe(!def.free);
  if (!def.free) expect(black).toEqual([1]);
  const d = st.director;
  for (let t = 0; t < 400 && d.scene; t += 0.1) {
    d.update(0.1, 0.5);
    // the one tap is still asked for, and nothing goes past it
    if (d.waiting) {
      d.update(5, 0.5);
      expect(d.scene?.id).toBe(def.id);
      d.tap();
    }
  }
  expect(d.scene).toBeNull();
  expect(d.tapped).toBe(!!def.tap);
  expect(said).toEqual((def.lines ?? []).map((l) => l.id));
  expect(st.seen(def.id)).toBe(true);
  expect(input.heldBy('scene')).toBe(false);
  expect(state.damage(1)).toBe(1);
});

it('a scene told in words can be skipped, up to its one tap', () => {
  const { st } = stage();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  st['g'].combat.putAway = () => { throw Error('broken'); };
  for (let n = 0; n < CRASHES; n++) expect(() => st.play('count')).toThrow();
  st.play('count');
  st.director.hold(true, 1);
  expect(st.director.scene?.id).toBe('count');
  st.director.update(0.1, 1);
  expect(st.director.waiting).toBe(true);
  st.director.tap();
  st.director.hold(true, 1);
  expect(st.seen('count')).toBe(true);
});

it('the cage in quest 10 is let go again when its scene throws', () => {
  const { st } = stage();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const cage = { riding: true, v: -3, y: 10, stuck: false, def: { stops: [0, 40] } };
  Object.assign(st['g'], { rides: { lift: (id: string) => (id === 'consolidated_cage' ? cage : null) } });
  Object.assign(st, { jim: () => {}, bark: () => {}, step: (q: string) => (q === 'mq10' ? 1 : -1), play: () => { throw Error('broken'); } });
  expect(() => st['triggers'](0.1)).toThrow('broken');
  expect(cage.stuck).toBe(false);
});

it.each(['skip', 'end', 'dead'] as const)('4.19 is said however the scene at the table ends (%s)', (why) => {
  const said: string[] = [];
  const st: any = Object.assign(Object.create(Story.prototype), {
    g: { state: { getFlag: () => 0 } }, still: [], set: null, cast: { off() {} }, jimShown: true, director: { last: { id: 'dollar', why } },
    later: (_s: number, fn: () => void) => fn(), bark: (id: string) => said.push(id),
  });
  st.after('dollar');
  // (watched to the end, the scene says it itself, once it has that line)
  const own = why === 'end' && getScene('dollar')!.lines!.some((l) => l.id === '4.19');
  expect(said).toEqual(own ? [] : ['4.19']);
});

const entrances = [
  ['deacon', 'mq05', 5], ['bess', 'mq08', 3], ['hobb', 'mq09', 3], ['scales', 'mq11', 5],
  ['crowe', 'mq12', 7], ['wakes', 'mq12', 10], ['aboard', 'mq13', 2], ['rises', 'mq13', 4], ['falls', 'mq13', 5],
] as const;

it.each(entrances)('%s cannot hold up %s if its set fails', (id, quest, step) => {
  const { st, state } = stage();
  const p = id === 'deacon' ? [90, 336.15, 219.2] : id === 'hobb' ? [90, 18.3, 331] : [386, 6, 422];
  const tender = {};
  Object.assign(st['g'].player, { pos: new Vector3(...p), grounded: true });
  Object.assign(st['g'].mobs, { list: ['boss_deacon', 'boss_bess', 'boss_ma_hobb', 'boss_crowe'].map(id => ({ def: { id } })) });
  Object.assign(st['g'], { train: { riding: tender, vehicles: [{}, tender] }, queen: { atStand: true, mob: { dead: step === 5 } } });
  state.save.quests[quest] = { state: 'active', objective: step, count: 0 };
  if (id === 'aboard') {
    const boarding = { pending: false };
    Object.assign(st, { boarding });
    expect(st['entrance']()).toBeUndefined(); // second step loaded from disk
    boarding.pending = true;
  }
  expect(st['entrance']()).toBe(id);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  st.page.hush = () => { throw Error('setup'); };
  const released = vi.spyOn(st.director['lens'], 'release');
  st['insert'](id);
  expect(st.seen(id)).toBe(true);
  expect(st.director.scene).toBeNull();
  expect(st.step(quest)).toBe(step);
  expect(input.heldBy('scene')).toBe(false);
  expect(released).toHaveBeenCalledOnce();
  expect(state.damage(1)).toBe(1);
  expect(st.play(id)).toBe(false);
});

it('the killing blow cannot stretch the roof shot or delay the four notes', () => {
  const { st } = stage();
  const noop = () => {};
  const at: number[] = [];
  Object.assign(st['g'], {
    realDt: 1 / 60, gfx: { camera: { aspect: 402 / 874 } },
    train: { loco: { model: { cab: [0, 0, 0] } }, toWorld: noop },
  });
  Object.assign(st, {
    going: [], anchor: new Vector3(), cast: { update: noop }, opening: { on: true, update: noop },
    signal: () => at.push(st.director.t),
  });
  Object.assign(st.page, { soft: noop });
  expect(st.play('falls')).toBe(true);
  for (let i = 0; i < 60; i++) st.update(1 / 240);
  expect(st.director.t).toBeCloseTo(1);
  for (let i = 60; i <= 700; i++) st.update(i < 90 ? 1 / 240 : 1 / 60);
  expect(at).toHaveLength(1);
  expect(at[0]).toBeCloseTo(7.4, 1);
  expect(st.director.last).toEqual({ id: 'falls', why: 'end' });
});

it.each(SCENES)('$id keeps the clock its sound is on when play is slowed', def => {
  const { st } = stage();
  const noop = () => {};
  Object.assign(st['g'], {
    realDt: 1 / 60, gfx: { camera: { aspect: 402 / 874 } }, train: { loco: { model: { cab: [0, 0, 0] } }, toWorld: noop },
  });
  Object.assign(st['g'].player, { pos: new Vector3() });
  Object.assign(st, { going: [], anchor: new Vector3(), cast: { update: noop, get: () => undefined }, opening: { on: true, update: noop }, npcAt: () => undefined });
  Object.assign(st.page, { soft: noop });
  expect(st.play(def.id)).toBe(true);
  for (let i = 0; i < 60; i++) st.update(1 / 240);
  // (a free one goes with the cage or the walk it is about: on the game's time)
  expect(st.director.t).toBeCloseTo(def.free ? 0.25 : 1);
});
