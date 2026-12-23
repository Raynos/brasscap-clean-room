import { expect, it } from 'vitest';
import { MemoryStorage, newGame, readSave, SAVE_KEY, SAVE_VERSION } from './index';
import { previewSlot } from './slot';

it('shows Continue for readable main and backup slots and never skips past a newer main', () => {
  const valid = JSON.stringify({ ...newGame(), world: 'w', v: SAVE_VERSION });
  const cases = [null, 'error', 'null', '{}', '{"v":3,"world":"w","level":1}', valid,
    JSON.stringify({ ...newGame(), world: 'w', v: 2 }), JSON.stringify({ ...newGame(), world: 'w', v: SAVE_VERSION + 1 })];
  for (const main of cases) for (const backup of cases) {
    const storage = new MemoryStorage();
    if (main) storage.setItem(SAVE_KEY, main);
    if (backup) storage.setItem(SAVE_KEY + '.bak', backup);
    expect(previewSlot([main, backup])).toBe(!!readSave(storage).data);
  }
});
