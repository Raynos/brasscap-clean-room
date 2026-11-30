// Versioned saves. localStorage in the browser, anything Storage-like in
// tests. Every write keeps the previous good save as a backup; a corrupt or
// unreadable main save falls back to it, then to nothing.

import { bus } from '../../core/events';
import type { SaveData } from '../defs';
import { MAX_LEVEL } from './leveling';
import { newGame, SAVE_VERSION } from './player-state';

export { SAVE_VERSION };

export const SAVE_KEY = 'brasscap.save';
const backupKey = (key: string) => `${key}.bak`;

/** The parts of the Web Storage API we use. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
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
      ls.setItem(probe, '1');
      ls.removeItem(probe);
      return ls;
    }
  } catch {
    // Blocked storage (Safari private mode etc).
  }
  return new MemoryStorage();
}

// ------------------------------------------------------------------ migration

/** MIGRATIONS[v] upgrades a version-v save object to version v+1. */
export const MIGRATIONS: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {};

export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  let data = raw;
  let v = typeof data.version === 'number' ? data.version : 0;
  if (v > SAVE_VERSION) throw new Error(`save is from a newer version (${v} > ${SAVE_VERSION})`);
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    data = step ? step(data) : { ...data };
    v += 1;
    data.version = v;
  }
  return data;
}

// ------------------------------------------------------------------ validation

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, fallback: number) => (typeof x === 'number' && Number.isFinite(x) ? x : fallback);

/**
 * Coerce a parsed object into a well-formed SaveData, filling anything
 * missing from a new game. Throws if it is not recognisably a save.
 */
export function normalizeSave(raw: unknown): SaveData {
  if (!isObj(raw)) throw new Error('save is not an object');
  if (typeof raw.level !== 'number' || !isObj(raw.equipped) || !Array.isArray(raw.bags)) {
    throw new Error('save is missing core fields');
  }
  const d = newGame();
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(num(raw.level, 1))));
  const eq = raw.equipped as Record<string, unknown>;
  const slot = (k: keyof SaveData['equipped']) => (typeof eq[k] === 'string' ? (eq[k] as string) : null);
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
    for (const [k, v] of Object.entries(raw.flags)) if (typeof v === 'number' || typeof v === 'string') flags[k] = v;
  }
  const quests: SaveData['quests'] = {};
  if (isObj(raw.quests)) {
    for (const [k, v] of Object.entries(raw.quests)) {
      if (!isObj(v)) continue;
      const state = v.state === 'active' || v.state === 'ready' || v.state === 'done' ? v.state : null;
      if (!state) continue;
      quests[k] = { state, objective: num(v.objective, 0), count: num(v.count, 0) };
    }
  }
  return {
    version: SAVE_VERSION,
    level,
    xp: Math.max(0, num(raw.xp, 0)),
    hp: Math.max(0, num(raw.hp, d.hp)),
    money: Math.max(0, Math.floor(num(raw.money, 0))),
    pos,
    bags: (raw.bags as unknown[])
      .filter((s): s is { id: string; count: number } => isObj(s) && typeof s.id === 'string' && typeof s.count === 'number' && s.count > 0)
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
    discovered: strArr(raw.discovered),
    collected: strArr(raw.collected),
    bests: numRec(raw.bests),
    playSeconds: Math.max(0, num(raw.playSeconds, 0)),
  };
}

function parse(text: string | null): SaveData | null {
  if (text === null) return null;
  const raw: unknown = JSON.parse(text);
  if (!isObj(raw)) throw new Error('save is not an object');
  return normalizeSave(migrate(raw));
}

// ------------------------------------------------------------------ read / write

export function writeSave(storage: StorageLike, data: SaveData, key = SAVE_KEY): void {
  const text = JSON.stringify({ ...data, version: SAVE_VERSION });
  const previous = storage.getItem(key);
  if (previous !== null) {
    // Only keep a backup that is itself readable.
    try {
      parse(previous);
      storage.setItem(backupKey(key), previous);
    } catch {
      // Leave the old backup alone.
    }
  }
  storage.setItem(key, text);
}

export interface LoadResult {
  data: SaveData | null;
  /** Where it came from: the main slot, the backup, or nowhere. */
  source: 'main' | 'backup' | 'none';
  /** Why the main save was not used, when it existed but failed. */
  error?: string;
}

export function readSave(storage: StorageLike, key = SAVE_KEY): LoadResult {
  let error: string | undefined;
  try {
    const main = parse(storage.getItem(key));
    if (main) return { data: main, source: 'main' };
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  try {
    const bak = parse(storage.getItem(backupKey(key)));
    if (bak) return { data: bak, source: 'backup', error };
  } catch {
    // Backup is no good either.
  }
  return { data: null, source: 'none', error };
}

/** The saved game, or a new one if there is none (or none readable). */
export function loadOrNew(storage: StorageLike, key = SAVE_KEY): SaveData {
  return readSave(storage, key).data ?? newGame();
}

export function deleteSave(storage: StorageLike, key = SAVE_KEY): void {
  storage.removeItem(key);
  storage.removeItem(backupKey(key));
}

// ------------------------------------------------------------------ autosave

export interface AutosaveOptions {
  storage: StorageLike;
  /** Returns the live save to write. */
  get: () => SaveData;
  /** Quiet time before a requested save is written (ms). */
  delayMs?: number;
  /** Longest a request may wait under constant requests (ms). */
  maxWaitMs?: number;
  key?: string;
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

  constructor(private readonly opts: AutosaveOptions) {
    this.delay = opts.delayMs ?? 2000;
    this.maxWait = opts.maxWaitMs ?? 15000;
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

  /** Write now (if anything is pending, or `force`). */
  flush(force = false): boolean {
    if (this.timer === null && !force) return false;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    try {
      writeSave(this.opts.storage, this.opts.get(), this.opts.key ?? SAVE_KEY);
    } catch {
      // Quota or blocked storage: the next request tries again.
      return false;
    }
    bus.emit('save:written', {});
    return true;
  }

  dispose(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
