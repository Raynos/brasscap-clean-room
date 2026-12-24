// Who may fight the drifter right now. However many are roused, only two
// hold an attack slot at a time; the rest hang back 10 to 15 m off, facing
// them, and step in when a slot frees (a holder falls, gives up the chase or
// drifts too far off). Pure, so the rule is tested without a world.
//
// Bosses: a boss never waits. One in the fight (within BOSS_ENGAGE) takes one
// of the two slots for itself, so its scripted crew (Bess's train hands, the
// Deacon's acolytes, Voss's Tinplates) bring one at a time beside it. A boss
// far down the train or across the nave does not count until it closes in.
import type { Attack } from './types';

/** Attackers on the drifter at once. */
export const ATTACKERS = 2;
/** Where those without a slot hold, metres from the drifter. */
export const HOLD_NEAR = 10;
export const HOLD_FAR = 15;
/** A boss this near takes one of the slots. */
export const BOSS_ENGAGE = 30;
/** A holder this far off gives its slot up to someone nearer. */
export const SLOT_DROP = 30;
/**
 * A holder that has not swung, fired or thrown for this long (it cannot reach:
 * another car of the train, no line, a wall) gives its slot up when someone
 * is waiting.
 */
export const SLOT_IDLE = 6;
/** A waiting one the drifter has hit this recently is first in line for a free slot. */
export const HIT_FIRST = 3;
/** Seconds before a blow lands that an off-screen attacker is shown at the edge: the full second, since it is the first the drifter sees of it. */
export const WARN_LEAD = 1.0;

export interface SlotCandidate {
  uid: number;
  /** Horizontal metres to the drifter. */
  dist: number;
  boss: boolean;
  /** Held a slot last time. */
  held: boolean;
  /** Seconds since it last began an attack, or took its slot, whichever is later (holders). */
  idle?: number;
  /** Seconds since the drifter last hit it. */
  hitAgo?: number;
}

/**
 * The uids that may attack. Bosses always may (and use up a slot when near);
 * then whoever held one already, is still close and still at work (an idle
 * holder keeps it only while nobody waits); then whoever the drifter has just
 * hit; then the nearest.
 */
export function assignSlots(cands: readonly SlotCandidate[], cap = ATTACKERS): Set<number> {
  const out = new Set<number>();
  let used = 0;
  for (const c of cands) {
    if (!c.boss) continue;
    out.add(c.uid);
    if (c.dist < BOSS_ENGAGE) used++;
  }
  const rest = cands.filter((c) => !c.boss).sort((a, b) => a.dist - b.dist);
  const waiting = rest.some((c) => !c.held);
  for (const c of rest) {
    if (used >= cap) break;
    if (c.held && c.dist < SLOT_DROP && (!waiting || (c.idle ?? 0) < SLOT_IDLE)) {
      out.add(c.uid);
      used++;
    }
  }
  for (const c of rest) {
    if (used >= cap) break;
    if (out.has(c.uid) || c.held || (c.hitAgo ?? Infinity) > HIT_FIRST) continue;
    out.add(c.uid);
    used++;
  }
  // (an idle holder steps back behind the others who wait, not in front of them)
  const order = [...rest.filter((c) => !c.held), ...rest.filter((c) => c.held)];
  for (const c of order) {
    if (used >= cap) break;
    if (out.has(c.uid)) continue;
    out.add(c.uid);
    used++;
  }
  return out;
}

/**
 * Seconds from now until an attack `t` seconds in does its harm (negative once
 * it has). Thrown sticks land when the fuse burns down; spit and swoops take a
 * moment to arrive after they leave.
 */
export function landsIn(a: Attack, t: number): number {
  switch (a.kind) {
    case 'leap':
      return a.windup + a.air - t;
    case 'throw':
      return a.windup + a.fuse - t;
    case 'spit':
      return a.windup + 0.4 - t;
    case 'rope':
      return a.windup + a.fly - t;
    case 'swoop':
      // (a bat stoops from five metres: it is on them in a fifth of a second)
      return a.windup + 0.2 - t;
    default:
      return a.windup - t;
  }
}

/** Should the edge show this attacker now? */
export function edgeWarn(lands: number, onScreen: boolean, lead: number = WARN_LEAD): boolean {
  return !onScreen && lands >= 0 && lands <= lead;
}

/**
 * Who takes up a fight at all: a foe on the ground does not see a drifter the
 * train carries past (canyon camps along the Sorrow would otherwise all come
 * to a fight on the train). The crew on the cars do, and so does one already
 * fighting them (it lost them once the train has gone, as anyone does).
 */
export function blindToTrain(o: { onFrame: boolean; aboard: boolean; aggro: boolean }): boolean {
  return !o.onFrame && o.aboard && !o.aggro;
}
