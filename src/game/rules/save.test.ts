import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../../core/events';
import { newGame, PlayerState } from './player-state';
import {
  Autosave,
  deleteSave,
  loadOrNew,
  MemoryStorage,
  MIGRATIONS,
  migrate,
  readSave,
  SAVE_KEY,
  SAVE_VERSION,
  writeSave,
} from './save';

beforeEach(() => bus.clear());

describe('save round trip', () => {
  it('writes and reads back the same game', () => {
    const store = new MemoryStorage();
    const p = new PlayerState();
    p.gainXp(1000);
    p.addMoney(42);
    p.giveItem('coyote_pelt', 4);
    p.setFlag('mq01', 'done');
    p.setBest('act_bottles', 12);
    p.save.quests.mq01 = { state: 'done', objective: 3, count: 0 };
    p.save.discovered.push('brasscap');
    p.save.collected.push('brass_cap_03');
    p.save.pos = [1, 2, 3];
    writeSave(store, p.save);
    const back = readSave(store);
    expect(back.source).toBe('main');
    expect(back.data).toEqual(p.save);
  });

  it('starts fresh when there is nothing', () => {
    const store = new MemoryStorage();
    expect(readSave(store)).toEqual({ data: null, source: 'none', error: undefined });
    expect(loadOrNew(store)).toEqual(newGame());
  });

  it('falls back to the backup when the main save is corrupt', () => {
    const store = new MemoryStorage();
    const a = newGame();
    a.money = 111;
    writeSave(store, a);
    const b = newGame();
    b.money = 222;
    writeSave(store, b); // a becomes the backup
    store.setItem(SAVE_KEY, '{"level": 3, "bags": [');
    const r = readSave(store);
    expect(r.source).toBe('backup');
    expect(r.data?.money).toBe(111);
    expect(r.error).toBeTruthy();
  });

  it('never backs up a corrupt save over a good one', () => {
    const store = new MemoryStorage();
    const a = newGame();
    a.money = 111;
    writeSave(store, a);
    writeSave(store, a);
    store.setItem(SAVE_KEY, 'garbage');
    const b = newGame();
    b.money = 333;
    writeSave(store, b);
    store.setItem(SAVE_KEY, 'garbage again');
    expect(readSave(store).data?.money).toBe(111);
  });

  it('gives up cleanly when everything is corrupt', () => {
    const store = new MemoryStorage();
    store.setItem(SAVE_KEY, 'not json');
    expect(readSave(store).source).toBe('none');
    expect(loadOrNew(store).level).toBe(1);
    deleteSave(store);
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });

  it('repairs missing and malformed fields', () => {
    const store = new MemoryStorage();
    store.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: SAVE_VERSION,
        level: 99,
        bags: [{ id: 'jerky', count: 2 }, { id: 5 }, null],
        equipped: { melee: 'knife_bowie' },
        money: 'lots',
      }),
    );
    const d = readSave(store).data!;
    expect(d.level).toBe(20);
    expect(d.money).toBe(0);
    expect(d.bags).toEqual([{ id: 'jerky', count: 2 }]);
    expect(d.equipped.ranged).toBeNull();
    expect(d.equipped.thrown).toBeNull();
    expect(d.flags).toEqual({});
  });
});

describe('migration', () => {
  afterEach(() => {
    for (const k of Object.keys(MIGRATIONS)) delete MIGRATIONS[Number(k)];
  });

  it('runs registered steps up to the current version', () => {
    MIGRATIONS[0] = (old) => ({ ...old, money: 7 });
    const out = migrate({ level: 2, bags: [], equipped: {} });
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.money).toBe(7);
  });

  it('rejects saves from the future', () => {
    expect(() => migrate({ version: SAVE_VERSION + 1 })).toThrow();
    const store = new MemoryStorage();
    store.setItem(SAVE_KEY, JSON.stringify({ ...newGame(), version: SAVE_VERSION + 1 }));
    expect(readSave(store).source).toBe('none');
  });
});

describe('autosave', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('debounces writes and emits save:written', () => {
    const store = new MemoryStorage();
    const s = newGame();
    let written = 0;
    bus.on('save:written', () => written++);
    const auto = new Autosave({ storage: store, get: () => s, delayMs: 1000, maxWaitMs: 5000 });
    auto.request();
    vi.advanceTimersByTime(500);
    s.money = 50;
    auto.request();
    vi.advanceTimersByTime(900);
    expect(written).toBe(0);
    expect(store.getItem(SAVE_KEY)).toBeNull();
    vi.advanceTimersByTime(200);
    expect(written).toBe(1);
    expect(readSave(store).data?.money).toBe(50);
  });

  it('writes within maxWait under constant requests', () => {
    const store = new MemoryStorage();
    let written = 0;
    bus.on('save:written', () => written++);
    const auto = new Autosave({ storage: store, get: () => newGame(), delayMs: 1000, maxWaitMs: 3000 });
    for (let t = 0; t < 3500; t += 500) {
      auto.request();
      vi.advanceTimersByTime(500);
    }
    expect(written).toBeGreaterThanOrEqual(1);
    auto.dispose();
  });

  it('flushes on demand', () => {
    const store = new MemoryStorage();
    const auto = new Autosave({ storage: store, get: () => newGame() });
    expect(auto.flush()).toBe(false);
    auto.request();
    expect(auto.pending).toBe(true);
    expect(auto.flush()).toBe(true);
    expect(auto.pending).toBe(false);
    expect(store.getItem(SAVE_KEY)).not.toBeNull();
  });
});
