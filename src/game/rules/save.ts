// Versioned saves (docs/SAVES.md). localStorage in the browser, anything
// Storage-like in tests. Every write keeps the previous good save as a backup;
// a corrupt or unreadable main save falls back to it, then to nothing.
//
// A save is an envelope: { v, world, savedAt, ...progress }. `v` is
// SAVE_VERSION: a save of another version is migrated by MIGRATIONS if a step
// exists for every version between, else dropped (its key removed), never half
// loaded. A save of a NEWER version (written by a newer build: nine rooms share
// one origin, and an older cached build can still run) is left alone: not
// loaded, not removed, never written over, and Continue does not offer it.
//
// Two tabs (or one a phone froze and woke) share the slot. Every write counts
// one up (`rev`) in this run of the game (`run`, a new one with each New game),
// and a tab writes only over the save it read or wrote itself: one that has
// fallen behind writes nothing (SaveMark). `world` is the world stamp (physics/stamp.ts) of the world it was
// written in: under any other stamp the progress loads but the saved spot does
// not (the drifter wakes at a hitching post instead).

import { bus } from '../../core/events';
import { POIS } from '../../world/pois';
import { getDef } from '../data';
import { getQuest } from '../data/quests';
import type { SaveData } from '../defs';
import { MAX_LEVEL } from './leveling';
import { toV3 } from './migrate-v3';
import { newGame, SAVE_VERSION } from './player-state';

export { SAVE_VERSION };

/** The save's key. The version in it moved with the envelope: no save from before the world stamp is ever read. */
import { SAVE_KEY } from './slot';
export { SAVE_KEY };
const backupKey = (key: string) => `${key}.bak`;

/**
 * Keys the builds before the world stamp wrote, holding a raw position and
 * the progress made in that world: removed on boot, before anything reads a
 * save, so every player starts clean once. (brasscap.prefs is preferences
 * only and stays.)
 */
export const LEGACY_KEYS = ['brasscap.save', 'brasscap.save.bak'] as const;

/** The parts of the Web Storage API we use. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Remove this room's pre-stamp saves (only its own keys: nine rooms share one origin). Returns what was removed. */
export function nukeLegacySaves(storage: StorageLike): string[] {
  const gone: string[] = [];
  for (const k of LEGACY_KEYS) {
    try {
      if (storage.getItem(k) === null) continue;
      storage.removeItem(k);
      gone.push(k);
    } catch {
      // blocked storage: nothing to remove
    }
  }
  return gone;
}

/** In-memory storage (tests, private browsing, server-side). */
export class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

/** localStorage when it works, else memory. */
export function defaultStorage(): StorageLike {
  try {
    const ls = (globalThis as { localStorage?: StorageLike }).localStorage;
    if (ls) {
      const probe = '__brasscap_probe__';
      try {
        ls.setItem(probe, '1');
        ls.removeItem(probe);
        return ls;
      } catch {
        // A full store can still be read. Continue from the same slots the
        // title saw. Cleanup and autosaves must only change the tab's copy.
        const copy = new MemoryStorage();
        for (const key of [SAVE_KEY, backupKey(SAVE_KEY), runKey(SAVE_KEY)]) {
          const value = ls.getItem(key);
          if (value !== null) copy.setItem(key, value);
        }
        return copy;
      }
    }
  } catch {
    // Blocked storage (Safari private mode etc).
  }
  return new MemoryStorage();
}

// ------------------------------------------------------------------ migration

/** A save that is not loaded and does not stay: unreadable, no envelope, or an older version with no migration. */
export class SaveDropped extends Error {}

/** A save from a newer build: not loaded, and left where it is (this build neither removes nor overwrites it). */
export class SaveNewer extends Error {}

/** Is `text` a save written by a newer build than this one? */
export function isNewerSave(text: string | null): boolean {
  if (text === null) return false;
  try {
    const raw = JSON.parse(text) as Record<string, unknown> | null;
    const v = raw && typeof raw === 'object' ? (typeof raw.v === 'number' ? raw.v : raw.version) : NaN;
    return typeof v === 'number' && v > SAVE_VERSION;
  } catch {
    return false;
  }
}

/**
 * MIGRATIONS[v] upgrades a version-v save object to version v+1. Change the
 * progress schema: bump SAVE_VERSION and add the step, or add none and every
 * older save is dropped.
 */
export const MIGRATIONS: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {
  // The Count: the quests' steps moved, four errands went (migrate-v3.ts)
  2: toV3,
};

/** Bring a save up to SAVE_VERSION, or throw SaveDropped when no chain of steps does. */
export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  let data = raw;
  let v = typeof data.v === 'number' ? data.v : typeof data.version === 'number' ? data.version : NaN;
  if (!Number.isInteger(v)) throw new SaveDropped('save has no version');
  if (v > SAVE_VERSION) throw new SaveNewer(`save is from a newer version (${v} > ${SAVE_VERSION})`);
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) throw new SaveDropped(`no migration from save version ${v}`);
    data = step(data);
    v += 1;
    data.v = v;
    data.version = v;
  }
  return data;
}

// ------------------------------------------------------------------ validation

const POI_IDS = new Set(POIS.map((p) => p.id));
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, fallback: number) => (typeof x === 'number' && Number.isFinite(x) ? x : fallback);

/**
 * Coerce a parsed object into a well-formed SaveData, filling anything
 * missing from a new game and dropping ids this build does not know (an
 * item, a quest, a place). Throws if it is not recognisably a save.
 */
export function normalizeSave(raw: unknown): SaveData {
  if (!isObj(raw)) throw new Error('save is not an object');
  if (typeof raw.level !== 'number' || !isObj(raw.equipped) || !Array.isArray(raw.bags)) {
    throw new Error('save is missing core fields');
  }
  const d = newGame();
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(num(raw.level, 1))));
  const eq = raw.equipped as Record<string, unknown>;
  // an item this build no longer has is dropped, worn or carried
  const slot = (k: keyof SaveData['equipped']) => (typeof eq[k] === 'string' && getDef(eq[k] as string) ? (eq[k] as string) : null);
  const pos = Array.isArray(raw.pos) && raw.pos.length === 3 && raw.pos.every((n) => typeof n === 'number' && Number.isFinite(n))
    ? (raw.pos as [number, number, number])
    : d.pos;
  const strArr = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
  const numRec = (x: unknown) => {
    const out: Record<string, number> = {};
    if (isObj(x)) for (const [k, v] of Object.entries(x)) if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    return out;
  };
  const flags: SaveData['flags'] = {};
  if (isObj(raw.flags)) {
    for (const [k, v] of Object.entries(raw.flags)) if ((typeof v === 'number' && Number.isFinite(v)) || typeof v === 'string') flags[k] = v;
  }
  const quests: SaveData['quests'] = {};
  if (isObj(raw.quests)) {
    for (const [k, v] of Object.entries(raw.quests)) {
      // a quest this build no longer has is dropped, and a step past its last is its last
      const def = getQuest(k);
      if (!isObj(v) || !def) continue;
      const state = v.state === 'active' || v.state === 'ready' || v.state === 'done' ? v.state : null;
      if (!state) continue;
      const objective = Math.max(0, Math.min(def.objectives.length, Math.floor(num(v.objective, 0))));
      quests[k] = { state, objective, count: Math.max(0, num(v.count, 0)) };
    }
  }
  return {
    version: SAVE_VERSION,
    level,
    xp: Math.max(0, num(raw.xp, 0)),
    // (nobody is saved dead: with no health in it he would lie there for good)
    hp: Math.max(1, num(raw.hp, d.hp)),
    money: Math.max(0, Math.floor(num(raw.money, 0))),
    pos,
    bags: (raw.bags as unknown[])
      .filter(
        (s): s is { id: string; count: number } =>
          isObj(s) && typeof s.id === 'string' && !!getDef(s.id) && typeof s.count === 'number' && Number.isFinite(s.count) && s.count > 0,
      )
      .map((s) => ({ id: s.id, count: Math.floor(s.count) })),
    equipped: {
      melee: slot('melee'),
      ranged: slot('ranged'),
      ranged2: slot('ranged2'),
      thrown: slot('thrown'),
      tool: slot('tool'),
      hat: slot('hat'),
      coat: slot('coat'),
      boots: slot('boots'),
      charm: slot('charm'),
    },
    ammo: numRec(raw.ammo),
    quests,
    flags,
    discovered: strArr(raw.discovered).filter((id) => POI_IDS.has(id)),
    collected: strArr(raw.collected),
    bests: numRec(raw.bests),
    playSeconds: Math.max(0, num(raw.playSeconds, 0)),
  };
}

/** A save as stored: the progress, its version, the stamp of the world it was written in, and when. */
export type SaveEnvelope = SaveData & { v: number; world: string; savedAt: number; rev: number; run: string };

/** Which save a tab holds: the run of the game, and how many times it had been written when the tab last read or wrote it. */
export interface SaveMark {
  run: string;
  rev: number;
}

/** The run being played: a key of its own, so that a wiped slot still says which run wiped it. */
const runKey = (key: string) => `${key}.run`;

/** The count and the run of a stored save, whatever else is wrong with it (0 and '' for one from before they were kept). */
function markOf(text: string | null): SaveMark | null {
  if (text === null) return null;
  try {
    const raw = JSON.parse(text) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') return null;
    return { run: typeof raw.run === 'string' ? raw.run : '', rev: Math.max(0, Math.floor(num(raw.rev, 0))) };
  } catch {
    return null;
  }
}

/** What the slot holds now. */
export function readMark(storage: StorageLike, key = SAVE_KEY): SaveMark {
  const at = markOf(storage.getItem(key)) ?? markOf(storage.getItem(backupKey(key)));
  return { run: storage.getItem(runKey(key)) ?? at?.run ?? '', rev: at?.rev ?? 0 };
}

/** Has the game gone on somewhere else since `mark` was taken: another tab wrote, or began a new game? */
export function isStale(storage: StorageLike, mark: SaveMark, key = SAVE_KEY): boolean {
  const now = readMark(storage, key);
  // (a slot emptied by the browser itself says nothing about a newer game)
  if (storage.getItem(runKey(key)) === null && storage.getItem(key) === null && storage.getItem(backupKey(key)) === null) return false;
  return now.run !== mark.run || now.rev > mark.rev;
}

interface Parsed {
  data: SaveData;
  world: string;
}

function parse(text: string | null): Parsed | null {
  if (text === null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SaveDropped('save is not JSON');
  }
  if (!isObj(raw)) throw new SaveDropped('save is not an object');
  if (typeof raw.world !== 'string' || !raw.world) throw new SaveDropped('save has no world stamp');
  const world = raw.world;
  const up = migrate(raw);
  try {
    return { data: normalizeSave(up), world };
  } catch (e) {
    throw new SaveDropped(e instanceof Error ? e.message : String(e));
  }
}

// ------------------------------------------------------------------ read / write

/**
 * Write `data` as written in the world stamped `world`. Its pos must be open
 * ground (game/unstuck.ts gives it). False, and nothing written, when the slot
 * holds a newer build's save, or one written since `mark` was taken; written,
 * `mark` moves on with it. (No mark: a tool that means to write whatever is there.)
 */
export function writeSave(storage: StorageLike, data: SaveData, world: string, key = SAVE_KEY, mark: SaveMark = readMark(storage, key)): boolean {
  if (isNewerSave(storage.getItem(key)) || isStale(storage, mark, key)) return false;
  const env: SaveEnvelope = { ...data, version: SAVE_VERSION, v: SAVE_VERSION, world, savedAt: Date.now(), run: mark.run, rev: mark.rev + 1 };
  const text = JSON.stringify(env);
  const previous = storage.getItem(key);
  if (previous !== null) {
    // Only keep a backup that is itself readable, and never an older one than it holds.
    try {
      parse(previous);
      const backup = storage.getItem(backupKey(key));
      const [was, bak] = [markOf(previous)!, markOf(backup)];
      if (backup && isNewerSave(backup)) {
        // One protected copy per slot. If it is occupied or the copy fails,
        // leave the newer data in .bak and only update the main slot.
        const archive = key + '.newer';
        const kept = storage.getItem(archive);
        if (kept === null) storage.setItem(archive, backup);
        if (kept === null || kept === backup) storage.setItem(backupKey(key), previous);
      } else if (!bak || bak.run !== was.run || was.rev >= bak.rev) storage.setItem(backupKey(key), previous);
    } catch {
      // Leave the old backup alone.
    }
  }
  storage.setItem(key, text);
  mark.rev = env.rev;
  return true;
}

export interface LoadResult {
  data: SaveData | null;
  /** Where it came from: the main slot, the backup, or nowhere. */
  source: 'main' | 'backup' | 'none';
  /** Why the main save was not used, when it existed but failed. */
  error?: string;
  /**
   * The saved spot, when the save was written in this very world (its stamp
   * matches `world`); still to be checked for open ground. Null when the world
   * has changed since, or no stamp was asked about.
   */
  spot?: [number, number, number] | null;
  /** Written in another world (a remaster since): the progress loads, the spot does not. */
  stale?: boolean;
  /** The slot holds a newer build's save: nothing loads, and it is left alone. */
  newer?: boolean;
}

/** The stamp of a save that belongs to any world: the chapters' (public/chapters), whose places are checked by hand. The next save writes the real one. */
export const ANY_WORLD = 'any';

/** Read the save; `world` is the stamp of the world just built (leave it out to ask only whether there is one). */
export function readSave(storage: StorageLike, key = SAVE_KEY, world?: string): LoadResult {
  let error: string | undefined;
  const found = (p: Parsed, source: 'main' | 'backup'): LoadResult => {
    const same = world !== undefined && (p.world === world || p.world === ANY_WORLD);
    return { data: p.data, source, error, spot: same ? p.data.pos : null, stale: world !== undefined && !same };
  };
  // a save that cannot be read is removed, not kept to fail again on every boot
  const drop = (k: string, e: unknown) => {
    try {
      storage.removeItem(k);
    } catch {
      // blocked storage
    }
    return e instanceof Error ? e.message : String(e);
  };
  try {
    const main = parse(storage.getItem(key));
    if (main) return found(main, 'main');
  } catch (e) {
    // (a newer build's save: not ours to read, nor to remove; and not the backup either, which a write would put over it)
    if (e instanceof SaveNewer) return { data: null, source: 'none', error: e.message, newer: true };
    error = drop(key, e);
  }
  try {
    const bak = parse(storage.getItem(backupKey(key)));
    if (bak) return found(bak, 'backup');
  } catch (e) {
    if (!(e instanceof SaveNewer)) drop(backupKey(key), e);
  }
  return { data: null, source: 'none', error };
}

/** Progress carried from page to page because it could not be stored (game/here.ts): read as a save is, or null. */
export function readKept(kept: { world: string; save: unknown }, world: string): LoadResult | null {
  try {
    const data = normalizeSave(kept.save);
    return { data, source: 'main', spot: kept.world === world ? data.pos : null, stale: kept.world !== world };
  } catch {
    return null;
  }
}

/** The saved game, or a new one if there is none (or none readable). */
export function loadOrNew(storage: StorageLike, key = SAVE_KEY): SaveData {
  return readSave(storage, key).data ?? newGame();
}

/** Remove the save and its backup (New game), but never a newer build's. A new run begins: no tab still in the old one writes again. */
export function deleteSave(storage: StorageLike, key = SAVE_KEY): void {
  storage.setItem(runKey(key), Math.random().toString(36).slice(2, 10));
  for (const k of [key, backupKey(key)]) if (!isNewerSave(storage.getItem(k))) storage.removeItem(k);
}

// ------------------------------------------------------------------ autosave

export interface AutosaveOptions {
  storage: StorageLike;
  /** Returns the live save to write (its pos open ground: game/unstuck.ts). */
  get: () => SaveData;
  /** The stamp of the world the game runs in (physics/stamp.ts). */
  world: string;
  /** Quiet time before a requested save is written (ms). */
  delayMs?: number;
  /** Longest a request may wait under constant requests (ms). */
  maxWaitMs?: number;
  key?: string;
  /** The save the running game was read from (readMark at that moment); else what the slot holds now. */
  mark?: SaveMark;
  /** May this page write at all now? (The title may not: it only shows a save.) */
  may?: () => boolean;
  /** A write was refused: the game has gone on in another tab. */
  onStale?: () => void;
  /** One quiet warning per session, withdrawn after a successful write. */
  onStorageWarning?: (show: boolean) => void;
}

/**
 * Debounced autosave: call `request()` whenever something worth saving
 * happens; the write lands once things go quiet (or after maxWait). Emits
 * `save:written` on the bus.
 */
export class Autosave {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private firstRequest = 0;
  private readonly delay: number;
  private readonly maxWait: number;
  private readonly mark: SaveMark;
  /** The progress as it was last written: closing a page tells it twice, and the second time there is nothing new. */
  private wrote = '';
  private warning: 'unused' | 'pending' | 'shown' | 'cleared' = 'unused';
  private hidden = false;

  constructor(private readonly opts: AutosaveOptions) {
    this.delay = opts.delayMs ?? 2000;
    this.maxWait = opts.maxWaitMs ?? 15000;
    this.mark = opts.mark ?? readMark(opts.storage, opts.key);
  }

  /** Has the game gone on in another tab since this one last read or wrote it? */
  get stale(): boolean {
    return isStale(this.opts.storage, this.mark, this.opts.key);
  }

  get pending(): boolean {
    return this.timer !== null;
  }

  request(): void {
    const now = Date.now();
    if (this.timer === null) this.firstRequest = now;
    else clearTimeout(this.timer);
    const waited = now - this.firstRequest;
    const wait = Math.max(0, Math.min(this.delay, this.maxWait - waited));
    this.timer = setTimeout(() => this.flush(), wait);
  }

  /** A page may close only after a persistent save. Leave play open on failure. */
  saveNow(): string | null {
    if (this.opts.storage instanceof MemoryStorage) return 'Progress lives only in this tab. Reloading will lose it.';
    if (this.write(true, true)) return null;
    try {
      if (this.stale) return 'Another tab saved first. Reload to use that save.';
    } catch {
      // Storage itself is unavailable.
    }
    return 'Could not save. Check browser storage and try again.';
  }

  /** A hidden page can still write, but nobody can see the warning yet. */
  hide(): void {
    this.hidden = true;
    this.flush(true);
  }

  resume(): void {
    this.hidden = false;
    if (this.warning === 'pending') {
      this.warning = 'shown';
      this.opts.onStorageWarning?.(true);
    }
  }

  /** The last write did not reach a store that outlives the page: full since, or forbidden from the start. */
  get unsaved(): boolean {
    return this.opts.storage instanceof MemoryStorage || this.refused;
  }
  private refused = false;

  /** Write now (if anything is pending, or `force`). */
  flush(force = false): boolean {
    return this.write(force, false);
  }

  private failed(manual: boolean): false {
    this.refused = true;
    if (!manual && this.warning === 'unused') {
      this.warning = 'pending';
      if (!this.hidden) this.resume();
    }
    return false;
  }

  private write(force: boolean, manual: boolean): boolean {
    if (this.timer === null && !force) return false;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    if (this.opts.may && !this.opts.may()) return false;
    try {
      if (this.stale) {
        this.opts.onStale?.();
        return false;
      }
      const key = this.opts.key ?? SAVE_KEY;
      const data = this.opts.get();
      const text = JSON.stringify(data);
      if (text === this.wrote && this.opts.storage.getItem(key) !== null) return true;
      if (!writeSave(this.opts.storage, data, this.opts.world, key, this.mark)) return this.failed(manual);
      this.wrote = text;
      this.refused = false;
    } catch {
      return this.failed(manual);
    }
    if (this.warning === 'pending') this.warning = 'unused';
    if (this.warning === 'shown') {
      this.warning = 'cleared';
      this.opts.onStorageWarning?.(false);
    }
    bus.emit('save:written', {});
    return true;
  }

  dispose(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
