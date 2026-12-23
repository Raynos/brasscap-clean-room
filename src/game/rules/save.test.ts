import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../../core/events';
import { newGame, PlayerState } from './player-state';
import {
  Autosave,
  defaultStorage,
  deleteSave,
  LEGACY_KEYS,
  loadOrNew,
  MemoryStorage,
  MIGRATIONS,
  migrate,
  nukeLegacySaves,
  readSave,
  SAVE_KEY,
  SAVE_VERSION,
  SaveDropped,
  SaveNewer,
  writeSave,
} from './save';

beforeEach(() => bus.clear());

const WORLD = 'c198a87d3ec986d4';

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
    writeSave(store, p.save, WORLD);
    const back = readSave(store, SAVE_KEY, WORLD);
    expect(back.source).toBe('main');
    expect(back.data).toEqual(p.save);
    expect(back.spot).toEqual([1, 2, 3]);
    expect(back.stale).toBe(false);
  });

  it('stores the envelope: version, world stamp, when', () => {
    const store = new MemoryStorage();
    writeSave(store, newGame(), WORLD);
    const env = JSON.parse(store.getItem(SAVE_KEY)!);
    expect(env.v).toBe(SAVE_VERSION);
    expect(env.world).toBe(WORLD);
    expect(typeof env.savedAt).toBe('number');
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
    writeSave(store, a, WORLD);
    const b = newGame();
    b.money = 222;
    writeSave(store, b, WORLD); // a becomes the backup
    store.setItem(SAVE_KEY, '{"level": 3, "bags": [');
    const r = readSave(store);
    expect(r.source).toBe('backup');
    expect(r.data?.money).toBe(111);
    expect(r.error).toBeTruthy();
    // the corrupt one is gone, not kept to fail on every boot
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });

  it('never backs up a corrupt save over a good one', () => {
    const store = new MemoryStorage();
    const a = newGame();
    a.money = 111;
    writeSave(store, a, WORLD);
    writeSave(store, a, WORLD);
    store.setItem(SAVE_KEY, 'garbage');
    const b = newGame();
    b.money = 333;
    writeSave(store, b, WORLD);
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
        v: SAVE_VERSION,
        world: WORLD,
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

  it('drops ids this build does not know: items, quests, places', () => {
    const store = new MemoryStorage();
    const s = newGame();
    s.bags.push({ id: 'item_cut_in_a_remaster', count: 3 });
    s.equipped.hat = 'hat_cut_in_a_remaster';
    s.quests.mq01 = { state: 'active', objective: 99, count: 0 };
    s.quests.quest_cut_in_a_remaster = { state: 'active', objective: 0, count: 0 };
    s.discovered.push('brasscap', 'place_cut_in_a_remaster');
    writeSave(store, s, WORLD);
    const d = readSave(store).data!;
    expect(d.bags.some((b) => b.id === 'item_cut_in_a_remaster')).toBe(false);
    expect(d.equipped.hat).toBeNull();
    expect(Object.keys(d.quests)).toEqual(['mq01']);
    expect(d.quests.mq01!.objective).toBeLessThan(99);
    expect(d.discovered).toEqual(['brasscap']);
  });
});

describe('the world stamp', () => {
  it('a save from another world loads its progress, not its spot', () => {
    const store = new MemoryStorage();
    const s = newGame();
    s.money = 77;
    s.pos = [120, 250, 40];
    writeSave(store, s, 'the-world-before-the-remaster');
    const r = readSave(store, SAVE_KEY, WORLD);
    expect(r.data?.money).toBe(77);
    expect(r.stale).toBe(true);
    expect(r.spot).toBeNull();
  });

  it('a save from this world gives its spot (still to be checked for open ground)', () => {
    const store = new MemoryStorage();
    const s = newGame();
    s.pos = [120, 250, 40];
    writeSave(store, s, WORLD);
    expect(readSave(store, SAVE_KEY, WORLD).spot).toEqual([120, 250, 40]);
  });

  it('a save with no stamp is dropped and its key removed', () => {
    const store = new MemoryStorage();
    store.setItem(SAVE_KEY, JSON.stringify({ ...newGame(), v: SAVE_VERSION }));
    const r = readSave(store, SAVE_KEY, WORLD);
    expect(r.data).toBeNull();
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });
});

describe('the saves from before the stamp', () => {
  // as every shipped build from V1 (c374dea) to V2 (56b7058) wrote it: no envelope, a raw spot
  const v1 = () => JSON.stringify({ ...newGame(), version: 1, level: 6, money: 300, pos: [228, 251, 60] });

  it('are removed on boot, both keys, and nothing else', () => {
    const store = new MemoryStorage();
    store.setItem('brasscap.save', v1());
    store.setItem('brasscap.save.bak', v1());
    store.setItem('brasscap.prefs', '{"music":0.2}');
    store.setItem('driftwood-save-v1', '{"x":1}'); // another room on the same origin
    expect(nukeLegacySaves(store)).toEqual([...LEGACY_KEYS]);
    expect(store.getItem('brasscap.save')).toBeNull();
    expect(store.getItem('brasscap.save.bak')).toBeNull();
    expect(store.getItem('brasscap.prefs')).toBe('{"music":0.2}');
    expect(store.getItem('driftwood-save-v1')).toBe('{"x":1}');
    // so the title has nothing to Continue
    expect(readSave(store).source).toBe('none');
  });

  it('under the new key are dropped too (version 1, no migration), the key removed', () => {
    const store = new MemoryStorage();
    store.setItem(SAVE_KEY, v1());
    const r = readSave(store, SAVE_KEY, WORLD);
    expect(r.source).toBe('none');
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });
});

describe('migration', () => {
  const shipped = { ...MIGRATIONS };
  afterEach(() => {
    for (const k of Object.keys(MIGRATIONS)) delete MIGRATIONS[Number(k)];
    Object.assign(MIGRATIONS, shipped);
  });

  it('runs registered steps up to the current version', () => {
    MIGRATIONS[SAVE_VERSION - 1] = (old) => ({ ...old, money: 7 });
    const out = migrate({ v: SAVE_VERSION - 1, level: 2, bags: [], equipped: {} });
    expect(out.v).toBe(SAVE_VERSION);
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.money).toBe(7);
  });

  it('drops a save of another version with no migration: never half-loaded', () => {
    delete MIGRATIONS[SAVE_VERSION - 1];
    expect(() => migrate({ v: SAVE_VERSION - 1 })).toThrow(SaveDropped);
    const store = new MemoryStorage();
    store.setItem(SAVE_KEY, JSON.stringify({ ...newGame(), v: SAVE_VERSION - 1, version: SAVE_VERSION - 1, world: WORLD }));
    expect(readSave(store, SAVE_KEY, WORLD).data).toBeNull();
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });

  it('leaves a save from a newer build alone: not loaded, not removed, never written over, not offered', () => {
    expect(() => migrate({ v: SAVE_VERSION + 1 })).toThrow(SaveNewer);
    const store = new MemoryStorage();
    const newer = JSON.stringify({ ...newGame(), money: 999, v: SAVE_VERSION + 1, world: WORLD });
    store.setItem(SAVE_KEY, newer);
    // an older backup is not loaded in its place either: a write would put it over the newer save
    store.setItem(`${SAVE_KEY}.bak`, JSON.stringify({ ...newGame(), money: 5, v: SAVE_VERSION, version: SAVE_VERSION, world: WORLD }));
    const r = readSave(store, SAVE_KEY, WORLD);
    expect(r.data).toBeNull();
    expect(r.newer).toBe(true);
    expect(r.source).toBe('none'); // (the title's Continue is shown only for a source other than none)
    expect(store.getItem(SAVE_KEY)).toBe(newer);
    expect(writeSave(store, newGame(), WORLD)).toBe(false);
    expect(new Autosave({ storage: store, get: () => newGame(), world: WORLD }).flush(true)).toBe(false);
    deleteSave(store); // New game
    expect(store.getItem(SAVE_KEY)).toBe(newer);
    expect(store.getItem(`${SAVE_KEY}.bak`)).toBeNull(); // the older backup goes
  });

  it('still drops an older save with no migration', () => {
    delete MIGRATIONS[SAVE_VERSION - 1];
    const store = new MemoryStorage();
    store.setItem(SAVE_KEY, JSON.stringify({ ...newGame(), v: SAVE_VERSION - 1, version: SAVE_VERSION - 1, world: WORLD }));
    expect(readSave(store).source).toBe('none');
    expect(store.getItem(SAVE_KEY)).toBeNull();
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
    const auto = new Autosave({ storage: store, get: () => s, world: WORLD, delayMs: 1000, maxWaitMs: 5000 });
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
    expect(JSON.parse(store.getItem(SAVE_KEY)!).world).toBe(WORLD);
  });

  it('writes within maxWait under constant requests', () => {
    const store = new MemoryStorage();
    let written = 0;
    bus.on('save:written', () => written++);
    const auto = new Autosave({ storage: store, get: () => newGame(), world: WORLD, delayMs: 1000, maxWaitMs: 3000 });
    for (let t = 0; t < 3500; t += 500) {
      auto.request();
      vi.advanceTimersByTime(500);
    }
    expect(written).toBeGreaterThanOrEqual(1);
    auto.dispose();
  });

  it('warns once when a probe fits but autosaving fails and withdraws the warning on recovery', () => {
    const disk = new MemoryStorage();
    let full = true;
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => disk.getItem(k),
      removeItem: (k: string) => disk.removeItem(k),
      setItem(k: string, value: string) {
        if (full && value.length > 10) throw new DOMException('Full', 'QuotaExceededError');
        disk.setItem(k, value);
      },
    });
    try {
      const notice = vi.fn();
      const save = newGame();
      const auto = new Autosave({ storage: defaultStorage(), world: WORLD, get: () => save, onStorageWarning: notice });
      const attempt = () => {
        save.money++;
        auto.request();
        vi.advanceTimersByTime(2500);
      };
      attempt();
      attempt();
      expect(notice.mock.calls).toEqual([[true]]);
      expect(readSave(disk).data).toBeNull();
      full = false;
      attempt();
      expect(readSave(disk).data?.money).toBe(save.money);
      expect(notice.mock.calls).toEqual([[true], [false]]);
      full = true;
      attempt();
      expect(notice).toHaveBeenCalledTimes(2);
      expect(auto.saveNow()).toMatch(/Could not save/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(['free', 'occupied', 'full'])('protects the only newer backup with a %s archive', (room) => {
    const store = new MemoryStorage();
    const future = JSON.stringify({ ...newGame(), v: SAVE_VERSION + 1, world: WORLD });
    const olderArchive = JSON.stringify({ ...newGame(), v: SAVE_VERSION + 2, world: WORLD });
    const archive = SAVE_KEY + '.newer';
    store.setItem(SAVE_KEY, '{bad');
    store.setItem(SAVE_KEY + '.bak', future);
    if (room === 'occupied') store.setItem(archive, olderArchive);
    const put = store.setItem.bind(store);
    store.setItem = (k, v) => {
      if (room === 'full' && k === archive) throw Error('full');
      put(k, v);
    };
    deleteSave(store);
    expect(store.getItem(SAVE_KEY + '.bak')).toBe(future);
    for (const money of [1, 2, 3]) expect(writeSave(store, { ...newGame(), money }, WORLD)).toBe(true);
    expect(store.getItem(archive)).toBe(room === 'free' ? future : room === 'occupied' ? olderArchive : null);
    if (room === 'free') expect(JSON.parse(store.getItem(SAVE_KEY + '.bak')!).money).toBe(2);
    else expect(store.getItem(SAVE_KEY + '.bak')).toBe(future);
  });

  it('warns once on refused writes and leaves the newer main intact', () => {
    const store = new MemoryStorage();
    const future = JSON.stringify({ ...newGame(), v: SAVE_VERSION + 1, world: WORLD });
    store.setItem(SAVE_KEY, future);
    deleteSave(store);
    const notice = vi.fn();
    const auto = new Autosave({ storage: store, world: WORLD, get: newGame, onStorageWarning: notice });
    for (let i = 0; i < 2; i++) { auto.request(); vi.advanceTimersByTime(2500); }
    expect(notice.mock.calls).toEqual([[true]]);
    expect(store.getItem(SAVE_KEY)).toBe(future);
  });

  it('waits for the player to return after pagehide and visibility failures', () => {
    const store = new MemoryStorage();
    const put = store.setItem.bind(store);
    const notice = vi.fn();
    const auto = new Autosave({ storage: store, world: WORLD, get: newGame, onStorageWarning: notice });
    store.setItem = () => { throw Error('quota'); };
    auto.hide();
    auto.hide();
    expect(notice).not.toHaveBeenCalled();
    auto.resume();
    auto.resume();
    expect(notice.mock.calls).toEqual([[true]]);
    store.setItem = put;
    auto.hide();
    auto.resume();
    expect(notice.mock.calls).toEqual([[true], [false]]);
  });

  it('flushes on demand', () => {
    const store = new MemoryStorage();
    const auto = new Autosave({ storage: store, get: () => newGame(), world: WORLD });
    expect(auto.flush()).toBe(false);
    auto.request();
    expect(auto.pending).toBe(true);
    expect(auto.flush()).toBe(true);
    expect(auto.pending).toBe(false);
    expect(store.getItem(SAVE_KEY)).not.toBeNull();
  });
});

describe('the chapters (public/chapters)', () => {
  const dir = join(process.cwd(), 'public/chapters');
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

  it('open where they were saved, whatever this world is', () => {
    expect(files.length).toBe(17);
    for (const f of files) {
      const text = readFileSync(join(dir, f), 'utf8');
      const r = readSave({ getItem: (k) => (k === SAVE_KEY ? text : null), setItem: () => {}, removeItem: () => {} }, undefined, 'some-other-world');
      expect(r.error, f).toBeUndefined();
      expect(r.data, f).toBeTruthy();
      expect(r.stale, f).toBe(false);
      expect(r.spot, f).toEqual(JSON.parse(text).pos);
    }
  });
});
