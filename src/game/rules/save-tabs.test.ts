// Two tabs, one save. A title left open in a second tab wrote the game it had
// loaded over an evening's play as it was closed, twice, so that the backup
// went as well. Each "tab" here is an Autosave over the same storage, as
// rpg.ts makes one; a phone that freezes a page and wakes it is the same case.
import { beforeEach, describe, expect, it } from 'vitest';
import { bus } from '../../core/events';
import type { SaveData } from '../defs';
import { newGame } from './player-state';
import { Autosave, deleteSave, MemoryStorage, readMark, readSave, SAVE_KEY, SAVE_VERSION, writeSave } from './save';

const WORLD = 'v3';
const BACKUP = `${SAVE_KEY}.bak`;
beforeEach(() => bus.clear());

/** A page: it reads the save as it opens, and plays on from there. */
function open(store: MemoryStorage, o: { may?: () => boolean; onStale?: () => void } = {}) {
  const mark = readMark(store);
  const save: SaveData = readSave(store).data ?? { ...newGame(), money: 0 };
  const auto = new Autosave({ storage: store, world: WORLD, get: () => save, mark, ...o });
  return {
    save,
    auto,
    /** visibilitychange, then pagehide. */
    close: () => [auto.flush(true), auto.flush(true)],
    earn: (n: number) => {
      save.money += n;
      return auto.flush(true);
    },
  };
}
const money = (store: MemoryStorage) => readSave(store).data?.money;

describe('two tabs and one save', () => {
  it('an old tab closed later rolls back neither the save nor its backup', () => {
    const store = new MemoryStorage();
    const first = open(store);
    first.earn(10);
    const title = open(store);
    for (let i = 0; i < 5; i++) expect(first.earn(1000)).toBe(true);
    expect(title.auto.stale).toBe(true);
    expect(title.close()).toEqual([false, false]);
    expect(money(store)).toBe(5010);
    store.setItem(SAVE_KEY, '{ torn');
    expect(money(store)).toBe(4010);
    // the tab that was played goes on being saved
    const again = new MemoryStorage();
    const a = open(again);
    a.earn(1);
    open(again).close();
    expect(readSave(again).data?.money).toBe(1);
  });

  it('the title never writes, stale or not', () => {
    const store = new MemoryStorage();
    open(store).earn(10);
    const before = store.getItem(SAVE_KEY);
    let playing = false;
    const title = open(store, { may: () => playing });
    title.close();
    expect(store.getItem(SAVE_KEY)).toBe(before);
    expect(store.getItem(BACKUP)).toBeNull();
    playing = true; // Continue
    expect(title.earn(5)).toBe(true);
    expect(money(store)).toBe(15);
  });

  it('a page frozen in play and woken after another was played writes nothing, and says so', () => {
    const store = new MemoryStorage();
    let told = 0;
    const frozen = open(store, { onStale: () => told++ });
    frozen.earn(100);
    const other = open(store);
    other.earn(500);
    frozen.save.money = 7;
    expect(frozen.auto.flush(true)).toBe(false);
    expect(told).toBe(1);
    expect(money(store)).toBe(600);
    // reloaded, it has the newer game and saves again
    const woken = open(store);
    expect(woken.save.money).toBe(600);
    expect(woken.earn(1)).toBe(true);
  });

  it('a tab still in the game before New game never writes over the new one, even before its first save', () => {
    const store = new MemoryStorage();
    const old = open(store);
    for (let i = 0; i < 9; i++) old.earn(1000);
    deleteSave(store);
    expect(old.close()).toEqual([false, false]);
    expect(readSave(store).source).toBe('none');
    const fresh = open(store);
    expect(fresh.earn(3)).toBe(true);
    expect(old.close()).toEqual([false, false]);
    expect(money(store)).toBe(3);
    expect(fresh.earn(3)).toBe(true);
    expect(money(store)).toBe(6);
  });

  it('closing a page with nothing new writes nothing: the backup stays the save before', () => {
    const store = new MemoryStorage();
    const a = open(store);
    a.earn(10);
    a.earn(10);
    const bak = store.getItem(BACKUP);
    expect(JSON.parse(bak!).money).toBe(10);
    expect(a.close()).toEqual([true, true]);
    expect(store.getItem(BACKUP)).toBe(bak);
  });

  it('a first visit that never leaves the title makes no save to continue', () => {
    const store = new MemoryStorage();
    open(store, { may: () => false }).close();
    expect(readSave(store).source).toBe('none');
  });

  it('a save from before the count was kept is read, and written on from', () => {
    const store = new MemoryStorage();
    const env = { ...newGame(), v: SAVE_VERSION, version: SAVE_VERSION, world: WORLD, savedAt: 1, money: 44 };
    store.setItem(SAVE_KEY, JSON.stringify(env));
    const [a, b] = [open(store), open(store)];
    expect(a.save.money).toBe(44);
    expect(a.earn(1)).toBe(true);
    expect(b.earn(1)).toBe(false);
    expect(money(store)).toBe(45);
  });

  it('storage the browser itself has cleared is written again by whoever is playing', () => {
    const store = new MemoryStorage();
    const a = open(store);
    a.earn(10);
    for (const k of [SAVE_KEY, BACKUP, `${SAVE_KEY}.run`]) store.removeItem(k);
    expect(a.earn(10)).toBe(true);
    expect(money(store)).toBe(20);
  });

  it('the backup is only ever replaced by a newer save', () => {
    const store = new MemoryStorage();
    const a = open(store);
    for (let i = 0; i < 4; i++) a.earn(10);
    const bak = store.getItem(BACKUP)!;
    // an older copy put back in the main slot (a restored profile), then written over
    const old = { ...JSON.parse(bak), rev: 1, money: 10 };
    store.setItem(SAVE_KEY, JSON.stringify(old));
    writeSave(store, newGame(), WORLD);
    expect(store.getItem(BACKUP)).toBe(bak);
  });
});
