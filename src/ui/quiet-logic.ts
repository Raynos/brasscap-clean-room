// A quiet HUD: the logic half. What the HUD shows when, from plain facts
// about the moment. At rest: the minimap, one objective line, the chat
// button and the thumb buttons. Health and dodge pips only in a fight, when
// not full, or a moment after either. (What is said, and when: messages-logic.ts.)
// hud.ts turns these into classes on #ui; the look of each piece is unchanged.

export interface HudFacts {
  /** Foes are after the drifter. */
  fight: boolean;
  hp: number;
  hpMax: number;
  /** Dodge charges, 0..3. */
  stamina: number;
  staminaMax: number;
  /** Seconds since the last fight ended, or the last hit or heal (Infinity if never). */
  sinceStir: number;
  /** Seconds since a quest moved (accepted, progressed, handed in). */
  sinceQuest: number;
  /** The gun is out (its rounds are on the hotbar). */
  armed?: boolean;
}

export interface HudShow {
  /** Health bar and dodge pips (and on a desktop the hotbar and the plate with them). */
  bars: boolean;
  /** Tracker: the full card (quest names and objectives) or one objective line. */
  tracker: 'full' | 'line';
}

/** Bars stay up this long after things settle; the tracker opens out this long after a quest moves. */
export const LINGER = 4;
export const QUEST_OPEN = 8;

/** A gun at the ready or a wound keeps the plate, but the shortcuts can
 * still retire. An active cooldown resets sinceStir in Hud.cooldown. */
export function deskIdle(now: number, awakeUntil: number, fight: boolean, sinceStir: number): boolean {
  return !fight && now >= awakeUntil && sinceStir >= LINGER;
}

export function hudShow(f: HudFacts): HudShow {
  const hurt = f.hp < f.hpMax - 0.5;
  const winded = f.stamina < f.staminaMax - 0.01;
  const bars = f.fight || hurt || winded || !!f.armed || f.sinceStir < LINGER;
  const tracker = f.fight || f.sinceQuest < QUEST_OPEN ? 'full' : 'line';
  return { bars, tracker };
}
