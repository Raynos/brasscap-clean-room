// The eight rooms one can walk into off Main Street, as the game uses them: who is in each, what can be had there for
// money and what comes of it. Money late in the game has somewhere to go, and none of it wins a fight: a bath, a night's
// sleep, five debts off the wall of the bank, the survey's sheets. Pure: no three.js, nothing of the world.
import { FINDS, TELLERS, type Noticed, type Room } from '../../story/door-talk';
import type { SaveData } from '../defs';
import { COLLECTIBLES, type CollectSpot } from './collectibles';
import type { Stage } from './town-stages';

type Flags = SaveData['flags'];
type Held = Pick<SaveData, 'flags' | 'quests' | 'collected' | 'playSeconds'>;

// ------------------------------------------------------------------ a bath and a bed

/** Prices, in dollars, and how long each lasts, in seconds of play. */
export const BATH = { cost: 15, lasts: 20 * 60, flag: 'door:soaked' } as const;
export const BED = { cost: 40, lasts: 30 * 60, flag: 'door:rested' } as const;
/** Out of a fight, somebody who has had a bath mends by this much of their health a second. */
export const SOAK = 0.006;

export const lasting = (save: Held, of: { flag: string }): number => Math.max(0, (Number(save.flags[of.flag]) || 0) - save.playSeconds);
/** Whether it is worth paying for again: not while most of the last one is still to come. */
export const worth = (save: Held, of: { flag: string; lasts: number }): boolean => lasting(save, of) < of.lasts / 2;
export function begin(save: Held, of: { flag: string; lasts: number }): void {
  save.flags[of.flag] = Math.round(save.playSeconds + of.lasts);
}

// ------------------------------------------------------------------ five debts on the wall of the bank

export interface Debt {
  id: 'livery' | 'doctor' | 'telegraph' | 'store' | 'saloon';
  whose: string;
  owed: number;
  /** What its owner leaves for the drifter at the bank each day from then on. */
  sends: { id: string; from: string };
}
/** In the order they hang (world/places/held-rooms.ts), the smallest by the door. */
export const DEBTS: readonly Debt[] = [
  { id: 'livery', whose: 'the livery', owed: 400, sends: { id: 'jerky', from: 'Tobias' } },
  { id: 'doctor', whose: 'the doctor', owed: 600, sends: { id: 'tonic', from: 'the doctor' } },
  { id: 'telegraph', whose: 'the telegraph', owed: 800, sends: { id: 'coffee', from: 'Mr. Wicks' } },
  { id: 'store', whose: 'the Mercantile', owed: 1000, sends: { id: 'beans', from: 'Odalys' } },
  { id: 'saloon', whose: 'the Brass Bell', owed: 1500, sends: { id: 'whiskey_rye', from: 'Mags' } },
];
export const debtFlag = (id: Debt['id']): string => `door:paid:${id}`;
export const paid = (flags: Flags): Debt[] => DEBTS.filter((d) => flags[debtFlag(d.id)]);
/** The next one to be bought: they come off the wall in order. */
export const nextDebt = (flags: Flags): Debt | undefined => DEBTS.find((d) => !flags[debtFlag(d.id)]);
const SENT = 'door:sent';
/** What waits at the bank today, once a day. */
export const waiting = (flags: Flags, today: string): Debt[] => (flags[SENT] === today ? [] : paid(flags));
export function fetched(flags: Flags, today: string): void {
  flags[SENT] = today;
}

// ------------------------------------------------------------------ the survey's sheets

/** A sheet marks on the map whatever of its set has not been found. */
export const SHEETS: readonly { set: string; name: string; cost: number; from: Stage }[] = [
  { set: 'brass_cap', name: 'the benchmarks', cost: 300, from: 2 },
  { set: 'bone', name: 'the old bones', cost: 250, from: 3 },
  { set: 'vista', name: 'the tripods', cost: 200, from: 3 },
];
export const sheetFlag = (set: string): string => `door:sheet:${set}`;
export const sheets = (flags: Flags): string[] => SHEETS.filter((s) => flags[sheetFlag(s.set)]).map((s) => s.set);
/** What the sheets show that nobody has picked up. */
export function sheeted(save: Pick<SaveData, 'flags' | 'collected'>): CollectSpot[] {
  const have = sheets(save.flags);
  if (!have.length) return [];
  const found = new Set(save.collected);
  return COLLECTIBLES.filter((c) => have.includes(c.set) && !found.has(c.id));
}
export const nextSheet = (flags: Flags, stage: Stage) => SHEETS.find((s) => stage >= s.from && !flags[sheetFlag(s.set)]);

// ------------------------------------------------------------------ the rest

export const ROUND = { cost: 50, flag: 'door:round' } as const;
export const WIRE = 5;
/** Amos's coffee, a cup a day. */
export const CUP = 'door:cup';

// ------------------------------------------------------------------ who says what

export const findFlag = (room: Room): string => `door:found:${room}`;

/** Has the drifter done that? */
export function noticed(save: Held, what: Noticed): boolean {
  const f = save.flags;
  switch (what) {
    case 'bath': return !!f[BATH.flag];
    case 'bed': return !!f[BED.flag];
    case 'letter': return !!f[findFlag('hotel')] && save.quests.mq13?.state !== 'done';
    case 'account': return !!f[findFlag('bank')];
    case 'sample': return !!f[findFlag('assay')];
    case 'note': return paid(f).length > 0 && paid(f).length < DEBTS.length;
    case 'notes': return paid(f).length === DEBTS.length;
    case 'sheet': return SHEETS.some((s) => f[sheetFlag(s.set)] && save.collected.some((id) => id.startsWith(s.set)));
    case 'round': return !!f[ROUND.flag];
    case 'raid': return !!f['hap_done:hap_raid'];
    default: return save.quests[what]?.state === 'done';
  }
}

const said = (room: Room, stage: Stage) => `door:said:${room}:${stage}`;
const told = (room: Room, what: Noticed) => `door:told:${room}:${what}`;

/**
 * What whoever is in a room says now: the first time at a stage, how things stand (two lines); then what they have
 * noticed, each once; then the rest, in turn. Nothing if nobody is there.
 */
export function speak(save: Held, room: Room, stage: Stage): string[] {
  const { at, noticed: seen = [] } = TELLERS[room];
  const lines = at[stage].map(([, text]) => text);
  if (!lines.length) return [];
  const k = said(room, stage);
  const n = Number(save.flags[k]) || 0;
  if (n > 0) for (const [what, , text] of seen) if (!save.flags[told(room, what)] && noticed(save, what)) {
    save.flags[told(room, what)] = 1;
    return [text];
  }
  save.flags[k] = n + 1;
  return n === 0 ? lines.slice(0, 2) : [lines[(n + 1) % lines.length]!];
}

/** What they would say if they were spoken to now: `speak`, and nothing is written down. */
export const wouldSay = (save: Held, room: Room, stage: Stage): string[] => speak({ ...save, flags: { ...save.flags } }, room, stage);

/** What is read at the thing to be found. */
export function reads(save: Held, room: Room): string {
  const { text, then } = FINDS[room];
  return then && save.quests[then.after]?.state === 'done' ? then.text : text;
}
