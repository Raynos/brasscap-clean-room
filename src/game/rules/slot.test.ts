import { expect, it, vi } from 'vitest';
import { Autosave, defaultStorage, readMark, MemoryStorage, newGame, readSave, SAVE_KEY, SAVE_VERSION } from './index';
import { previewSlot, slotSnapshot, titleSlot } from './slot';

it('explains a newer main or the only surviving newer backup at the title', () => {
  const future = JSON.stringify({ ...newGame(), v: SAVE_VERSION + 1, world: 'future' });
  for (const pair of [[future, null], ['{bad', future]]) {
    expect(titleSlot(pair)).toMatchObject({ hasSave: false, msg: expect.stringMatching(/newer version.*reload/i) });
  }
});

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

it.each(['main', 'backup'])('continues from the readable %s when the storage quota is full', source => {
  const disk = new MemoryStorage();
  const valid = JSON.stringify({ ...newGame(), level: 6, world: 'w', v: SAVE_VERSION, rev: 8 });
  disk.setItem(SAVE_KEY, source === 'main' ? valid : '{bad');
  disk.setItem(SAVE_KEY + '.bak', valid);
  disk.setItem(SAVE_KEY + '.run', 'my-run');
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => disk.getItem(key),
    setItem() { throw new DOMException('Full', 'QuotaExceededError'); },
    removeItem: (key: string) => disk.removeItem(key),
  });
  try {
    const before = slotSnapshot();
    expect(previewSlot(before)).toBe(true);
    const storage = defaultStorage();
    const result = readSave(storage);
    expect(result.source).toBe(source);
    expect(result.data?.level).toBe(6);
    expect(readMark(storage)).toEqual({ run: 'my-run', rev: 8 });
    const auto = new Autosave({ storage, world: 'w', get: () => result.data! });
    expect(auto.saveNow()).toMatch(/only in this tab/);
    expect(slotSnapshot()).toEqual(before);
  } finally {
    vi.unstubAllGlobals();
  }
});
