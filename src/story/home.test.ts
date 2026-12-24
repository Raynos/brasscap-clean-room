import { FarmRaid } from './raid';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { getNpc } from '../game/data';
import { QUESTS } from '../game/data/quests';
import { npcSpot } from '../game/rpg/logic';
import { newGame, PlayerState } from '../game/rules/player-state';
import { POIS } from '../world/pois';
import { Fight } from './calm';
import { SceneDirector } from './director';
import { Story } from './story';
import { atEnd, HOME_BY_THE_RIM as WAY, length, nearestOn, pointAt, stepWalk } from './walk';

vi.mock('./sets', () => ({ makeSet: () => null }));
vi.mock('./voices', () => ({ readyLines: () => {}, speak: () => {} }));

// Step 5 of "Fences and Neighbours" through story.ts itself: its triggers, its
// walk, its calm, its quest log's step. Stand-ins for the picture and the cast.
const STEP = 5;
const DT = 1 / 30;
const spot = (place: string) => npcSpot(getNpc('amos')!, place, (id) => POIS.find((p) => p.id === id), ['amos'])!;

function yard(you: { x: number; z: number }) {
  const noop = () => {};
  const save = newGame();
  save.quests.mq01 = { state: 'done', objective: 9, count: 0 };
  save.quests.mq02 = { state: 'active', objective: STEP, count: 0 };
  const state = new PlayerState(save);
  const at = spot('amos_home');
  const amos = {
    def: getNpc('amos')!, place: 'amos_home', pos: new Vector3(at.x, 0, at.z), dist: 0,
    led: null as null | ((dt: number) => ReturnType<typeof stepWalk>),
  };
  const player = { pos: new Vector3(you.x, 0, you.z), vel: new Vector3(), yaw: 0, mode: 'move', grounded: true };
  const camera = new PerspectiveCamera();
  const g = {
    state, player, gfx: { camera }, combat: { putAway: noop }, duels: { active: null },
    mobs: { calm: noop, list: [] as unknown[] }, rides: { lift: () => undefined },
    train: { riding: null, haltS: 100, jump: vi.fn() },
    rpg: { panels: { close: noop, isOpen: false }, npcs: { list: [amos] }, quests: { def: (id: string) => QUESTS.find((q) => q.id === id) } },
  };
  const st: Story = Object.assign(Object.create(Story.prototype), {
    g, page: { held: noop, subtitle: noop, hush: noop, black: noop, closeSheet: noop, roll: noop, sheetUp: false },
    crashes: new Map(), barks: [], queue: [], clock: 0, still: [], held: false, ending: 0, quiet: 0, fight: new Fight(), raid: new FarmRaid(),
    walk: null, chair: false, lying: null, jimShown: false, fading: false, wantRecap: false, wantName: false,
    act: noop, say: noop, signal: noop,
  });
  Object.assign(st, { director: new SceneDirector({ release: noop, show: noop, clear: () => true }, st) });
  const played: { id: string; at: { x: number; z: number } }[] = [];
  st.play = (id: string) => (played.push({ id, at: { x: player.pos.x, z: player.pos.z } }), true);
  const frame = (dt = DT) => {
    amos.dist = amos.pos.distanceTo(player.pos);
    st['triggers'](dt);
    // (what npcs.ts does with somebody who is led)
    const s = amos.led?.(dt);
    if (s) amos.pos.set(s.x, 0, s.z);
  };
  return { st, amos, player, played, frame, g };
}

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

describe('from the yard to the rim with Amos (quest 2, step 5)', () => {
  it('is the step that waits for the talk at the rim', () => {
    const o = QUESTS.find((q) => q.id === 'mq02')!.objectives[STEP]!;
    expect(o.type === 'event' && o.key).toBe('scene:rim');
  });

  it('does not begin the talk in the yard, however long you stand by him', () => {
    const at = spot('amos_home');
    const { played, frame, amos } = yard({ x: at.x + 2, z: at.z });
    for (let t = 0; t < 30; t += DT) frame();
    expect(played).toEqual([]);
    expect(amos.led, 'he is walking you home').not.toBeNull();
  });

  it.each([[2.5, 'a stroll'], [5.6, 'a run']])('walked beside at %f m/s (%s), it begins once, at the rim', (v) => {
    const { played, frame, player, amos } = yard(WAY[0]!);
    const end = length(WAY);
    let s = 0;
    for (let t = 0; t < 400 && !played.length; t += DT) {
      s = Math.min(end, s + v * DT);
      const p = pointAt(WAY, s);
      player.pos.set(p.x + Math.cos(p.yaw) * 1.5, 0, p.z - Math.sin(p.yaw) * 1.5);
      frame();
    }
    expect(played.map((p) => p.id)).toEqual(['rim']);
    expect(atEnd(WAY, amos.pos)).toBe(true);
    // (nearly all of the way was walked, not skipped)
    expect(nearestOn(WAY, played[0]!.at).s).toBeGreaterThan(end - 12);
  });

  it('run on ahead to the rim, and the talk still waits for him to come up', () => {
    const e = WAY.at(-1)!;
    const { played, frame, amos, player } = yard(WAY[0]!);
    frame();
    player.pos.set(e.x + 1, 0, e.z);
    let t = 0;
    for (; t < 200 && !played.length; t += DT) {
      frame();
      if (played.length) break;
      expect(atEnd(WAY, amos.pos) && amos.pos.distanceTo(player.pos) < 5 && t > 60, 'he is there and says nothing').toBe(false);
    }
    expect(played.map((p) => p.id)).toEqual(['rim']);
    expect(atEnd(WAY, amos.pos)).toBe(true);
  });

  it('a save opened at the rim goes straight into it', () => {
    const e = WAY.at(-1)!;
    const { played, frame } = yard({ x: e.x + 2, z: e.z });
    for (let t = 0; t < 12 && !played.length; t += DT) frame();
    expect(played.map((p) => p.id)).toEqual(['rim']);
  });

  it('holds while somebody is still shooting at you', () => {
    const e = WAY.at(-1)!;
    const { played, frame, g, player } = yard({ x: e.x + 2, z: e.z });
    g.mobs.list.push({ dead: false, aggro: true, wpos: player.pos.clone().add(new Vector3(8, 0, 0)), def: { id: 'tin_hand_gunman' } });
    for (let t = 0; t < 12; t += DT) frame();
    expect(played).toEqual([]);
    g.mobs.list.length = 0;
    for (let t = 0; t < 12 && !played.length; t += DT) frame();
    expect(played.length).toBe(1);
  });
});
