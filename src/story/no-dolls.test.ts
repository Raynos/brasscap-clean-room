// Nobody is ever filmed in the old faceted body. Boiler Bess was, in her own entrance, one metre from the lens with her name across
// the picture: her files came while the scene was on, and a body is never changed while it is looked at.
import { existsSync, readFileSync } from 'node:fs';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

const files = vi.hoisted(() => ({ asked: [] as string[], lost: new Set<string>(), held: null as Promise<void> | null }));
vi.mock('../chars/folk/folk', async (own) => {
  const real = await own<typeof import('../chars/folk/folk')>();
  return { ...real, folkMaker: async (id: string) => {
    files.asked.push(id);
    await files.held;
    if (files.lost.has(id)) throw Error(`${id}: 404`);
    const { load } = await import('../chars/folk/rider.node');
    const { Texture } = await import('three');
    const file = { ...(await load(id)), base: '', astc: false, color: new Texture(), detail: new Texture(), locks: new Texture() };
    return (o: object) => new real.Folk(file as never, o);
  } };
});

import { bodyOf, isHere, letOthersGo } from '../chars/folk/cast';
import { bringLeaders } from '../chars/folk/leaders';
import { allHere, isKnown, sendFor, TOWN } from '../chars/folk/ready';
import { lookFor } from '../chars/looks';
import { getEnemy } from '../game/data/enemies';
import { HumanBody } from '../game/mobs/body';
import { PlayerState } from '../game/rules/player-state';
import { input } from '../input';
import { Cast } from './actors';
import { castAhead, castOf } from './ahead';
import { SceneDirector } from './director';
import { SCENES } from './scenes';
import { PEOPLE, Story } from './story';

vi.mock('./sets', () => ({ makeSet: () => null }));
vi.mock('./voices', () => ({ readyLines: () => {}, speak: () => {} }));

const gfx = { tier: { name: 'high' }, renderer: {}, camera: new PerspectiveCamera() };
const src = (f: string) => readFileSync(new URL(`./sets/${f}.ts`, import.meta.url), 'utf8');

/** which file each scene's set is written in: read from the table of sets itself, wherever it stands */
const table = ['index', 'rest'].filter((f) => existsSync(new URL(`./sets/${f}.ts`, import.meta.url))).map(src).join('\n');
const from = new Map([...table.matchAll(/import \{([^}]+)\} from '\.\/(\w+)'/g)].flatMap((m) => m[1]!.split(',').map((n) => [n.trim(), m[2]!] as const)));
const setOf = new Map([...table.matchAll(/(\w+): (\w+Set)\b/g)].map((m) => [m[1]!, from.get(m[2]!)!]));

/** Everybody a set's file brings, and whoever is brought by what it uses of the cab and the coach. */
function brings(file: string): Set<string> {
  const s = src(file), who = new Set<string>();
  for (const m of s.matchAll(/\.bring\(\s*([^,)]+)/g)) {
    const name = /^'(\w+)'$/.exec(m[1]!)?.[1];
    if (name) who.add(name === 'will' ? TOWN : name);
    // (by a list of the file's own: those named in it, or the town's)
    else {
      const listed = [...s.matchAll(/\bwho: '(\w+)'/g)].map((l) => l[1]!);
      for (const l of listed.length ? listed : [TOWN]) who.add(l);
      if (m[1]!.includes("'sam'")) who.add('sam');
    }
  }
  if (/bringSam\(/.test(s) && file !== 'cab') who.add('sam');
  if (/new Nine\(|new TownAtDusk\(|\bsomeone\(/.test(s)) who.add(TOWN);
  return who;
}

describe('the cast of every scene', () => {
  it.each(SCENES.map((s) => s.id))('%s begins only when everybody it brings can be made', (id) => {
    const file = setOf.get(id);
    if (!file) return expect(castOf(id)).toEqual([]);
    expect(castOf(id), `sets/${file}.ts brings them: name them in ahead.ts`).toEqual(expect.arrayContaining([...brings(file)]));
    // (a name nobody has a body for would be waited for in vain, or stand there in the old one)
    for (const who of castOf(id)) expect(isKnown(who), who).toBe(true);
  });
  it('finds the sets, and who is in them', () => {
    expect(setOf.size).toBeGreaterThan(20);
    expect([...brings('bess')]).toEqual(['bess']);
    expect(brings('hand')).toEqual(new Set(['bess', 'sam']));
    expect(brings('bell')).toEqual(new Set(['wicks', 'mags', 'doc', 'larkin']));
    expect(brings('river')).toEqual(new Set(['sato_bank', 'sam', TOWN]));
  });
  it('is sent for a step before the scene', () => {
    expect(castAhead('mq08.2')).toContain('bess');
    expect(castAhead('mq12.9')).toContain('sam');
    expect(castAhead('mq01.3')).toContain('jim');
  });
});

afterEach(() => {
  files.lost.clear();
  files.held = null;
  letOthersGo([]);
  input.take('scene', false);
});
const isDoll = (h: object) => !('forStage' in h);

it('stands everybody with a name in their own body from the first picture on, and never builds the old one for them', async () => {
  const names = [...new Set(SCENES.flatMap((s) => castOf(s.id)))].filter((w) => bodyOf(w));
  expect(names.length).toBeGreaterThan(10);
  await sendFor(names, gfx);
  for (const who of names) {
    const cast = new Cast(() => gfx), stage = new Group();
    const a = cast.bring(who, lookFor(who === 'bess' ? 'boss_bess' : 'sato'), 9, stage);
    expect(isDoll(a.human), who).toBe(false);
    expect(stage.children).toEqual([a.root]);
    cast.clear();
  }
});

it('puts the boss who waits for her entrance into her own body behind the black', async () => {
  bringLeaders(gfx);
  const bess = new HumanBody(getEnemy('boss_bess')!, 3);
  const weapon = bess.weapon!.mesh, { height } = bess;
  bess.dressNow();
  expect(isDoll(bess.human)).toBe(true);
  await sendFor(['bess'], gfx);
  // (in the middle of a swing, which kept her in the old one for as long as she was awake)
  bess.anim.play('heavy_1');
  bess.dressNow();
  expect(isDoll(bess.human)).toBe(false);
  expect(bess.height).toBe(height);
  expect(weapon.parent).toBe(bess.human.sockets.handR);
  const now = bess.human;
  bess.dressNow();
  expect(bess.human).toBe(now);
  bess.dispose();
});

function stage() {
  const noop = () => {};
  const state = new PlayerState(), black: number[] = [];
  const page = { dark: false, held: noop, subtitle: noop, hush: noop, closeSheet: noop, roll: noop, soft: noop, black: (to: number) => { black.push(to); page.dark = to === 1; } };
  const g = {
    state, player: { vel: new Vector3(), mode: 'move', iframes: 0 }, combat: { putAway: vi.fn() }, mobs: { calm: noop }, rpg: { panels: { close: noop }, npcs: { list: [] } },
    samples: { ready: () => true, hasten: () => true, show: () => true }, realDt: 0.1, gfx: { ...gfx, camera: { aspect: 1 } }, train: { loco: { model: { cab: [0, 0, 0] } }, toWorld: noop },
  };
  const st: Story = Object.assign(Object.create(Story.prototype), {
    g, page, crashes: new Map(), barks: [], queue: [], clock: 0, still: [], held: false, ending: 0, going: [], anchor: new Vector3(), cast: { update: noop }, opening: { on: true, update: noop }, rollFrom: -1,
    act: noop, say: noop, signal: noop, commit: (id: string) => state.setFlag(`script:scene:${id}`, 1),
  });
  Object.assign(st, { director: new SceneDirector({ release: noop, show: noop, clear: () => true }, st) });
  return { st, black, entered: g.combat.putAway, run: (n: number) => { for (let i = 0; i < n; i++) st.update(0.1); } };
}

it('holds the black, with the clock stopped, until she is here', async () => {
  const { st, black, entered, run } = stage();
  let come = () => {};
  files.held = new Promise((r) => (come = r));
  st.play('bess');
  // (well past the two seconds the props are given)
  run(60);
  expect([black, st.director.t, entered.mock.calls.length]).toEqual([[1], 0, 0]);
  come();
  await vi.waitFor(() => expect(isHere('bess')).toBe(true));
  run(6);
  expect(entered).toHaveBeenCalledOnce();
  expect(black).toEqual([1, 0]);
  expect(st.director.t).toBeGreaterThan(0);
});

it('asks again for a file that would not come, and tells the scene in words if it never does', async () => {
  const { st, black, entered, run } = stage();
  files.lost.add('bess-h');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const clock = vi.spyOn(performance, 'now');
  let t = performance.now();
  st.play('bess');
  const before = files.asked.length;
  for (let i = 0; i < PEOPLE * 10 - 5; i++) {
    clock.mockReturnValue((t += 100));
    run(1);
    await new Promise((r) => setImmediate(r));
  }
  expect(files.asked.length - before).toBeGreaterThan(3);
  expect(st.director.t).toBe(0);
  run(10);
  // her scene goes by behind the black, with its words, and is over like any other
  expect(st.director.scene?.shots).toEqual([]);
  expect(entered).not.toHaveBeenCalled();
  expect(black.every((b) => b === 1)).toBe(true);
  run(80);
  expect(st.director.scene).toBeNull();
  expect(st.director.last).toEqual({ id: 'bess', why: 'end' });
  clock.mockRestore();
  expect(allHere(['bess'], gfx)).toBe(false);
});
