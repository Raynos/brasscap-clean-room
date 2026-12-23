import { expect, it, vi } from 'vitest';
import { quitToTitle } from './front';
import type { Game } from './game';
import { Autosave, MemoryStorage, newGame, type StorageLike } from './rules';

function quit(storage: StorageLike) {
  const save = new Autosave({ storage, world: 'test', get: newGame });
  const close = vi.fn();
  const game = { rpg: { saveNow: () => save.saveNow(), panels: { close } } } as unknown as Game;
  const message = quitToTitle(game);
  expect(close).not.toHaveBeenCalled();
  return message;
}

it('keeps play available if the save would vanish on reload', () => {
  expect(quit(new MemoryStorage())).toMatch(/only.*tab/i);
});

it('keeps play available on quota failure and accepts a durable retry', () => {
  const store = new MemoryStorage();
  const storage = { getItem: store.getItem.bind(store), removeItem: store.removeItem.bind(store),
    setItem: vi.fn(store.setItem.bind(store)).mockImplementationOnce(() => { throw Error('quota'); }) };
  expect(quit(storage)).toMatch(/try again/i);
  expect(new Autosave({ storage, world: 'test', get: newGame }).saveNow()).toBeNull();
});
