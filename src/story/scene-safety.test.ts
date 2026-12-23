import { afterEach, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { input } from '../input';
import { PlayerState } from '../game/rules/player-state';
import { MemoryStorage, readSave, writeSave } from '../game/rules/save';
import { SceneDirector } from './director';
import { SCENES } from './scenes';
import { Story } from './story';

vi.mock('./sets', () => ({ makeSet: () => null }));
vi.mock('./voices', () => ({ readyLines: () => {} }));

// Real calls, input, damage, clock and save. Stand-ins for the picture and sound.
function stage(state = new PlayerState()) {
  const noop = () => {};
  const g = {
    state, player: { vel: new Vector3(), mode: 'move' }, combat: { putAway: noop },
    mobs: { calm: noop }, rpg: { panels: { close: noop }, npcs: { list: [] } },
  };
  const st: Story = Object.assign(Object.create(Story.prototype), {
    g, page: { held: noop, subtitle: noop, hush: noop, black: noop },
    barks: [], queue: [], clock: 0, still: [], held: false, ending: 0,
    act: noop, say: noop, signal: noop, commit: (id: string) => state.setFlag('script:' + (id === 'hand' ? 'opening:hand' : 'scene:' + id), 1),
  });
  Object.assign(st, { director: new SceneDirector({ release: noop, show: noop, clear: () => true }, st) });
  return { st, state };
}

afterEach(() => { input.take('scene', false); });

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
  expect(() => st['advance'](1)).toThrow('placement');
  expect(st.seen('count')).toBe(false);
  expect(input.heldBy('scene')).toBe(false);
  expect(state.damage(1)).toBe(1);
});

it('releases damage and movement even when scene setup throws', () => {
  const { st, state } = stage();
  st.page.hush = () => { throw Error('setup'); };
  expect(() => st.play('count')).toThrow('setup');
  expect(st.seen('count')).toBe(false);
  expect(st.director.scene).toBeNull();
  expect(input.heldBy('scene')).toBe(false);
  expect(state.damage(1)).toBe(1);
});
