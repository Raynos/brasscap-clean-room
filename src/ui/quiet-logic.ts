// A quiet HUD: the logic half. What the HUD shows when, from plain facts
// about the moment. At rest: the minimap, one objective line, the chat
// button and the thumb buttons. Health and dodge pips only in a fight, when
// not full, or a moment after either. One toast at a time, the rest queued.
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
}

export interface HudShow {
  /** Health bar and dodge pips. */
  bars: boolean;
  /** Tracker: the full card (quest names and objectives) or one objective line. */
  tracker: 'full' | 'line';
}

/** Bars stay up this long after things settle; the tracker opens out this long after a quest moves. */
export const LINGER = 4;
export const QUEST_OPEN = 8;

export function hudShow(f: HudFacts): HudShow {
  const hurt = f.hp < f.hpMax - 0.5;
  const winded = f.stamina < f.staminaMax - 0.01;
  const bars = f.fight || hurt || winded || f.sinceStir < LINGER;
  const tracker = f.fight || f.sinceQuest < QUEST_OPEN ? 'full' : 'line';
  return { bars, tracker };
}

// ------------------------------------------------------------------ one toast slot

export interface Toast {
  text: string;
  kind: string;
  color?: string;
}

/** Each toast holds the slot this long; with a queue behind it, a shorter time. */
export const TOAST_HOLD = 2.8;
export const TOAST_HURRY = 1.4;
/** Waiting toasts kept; past this the oldest plain ones are dropped. */
export const TOAST_KEEP = 4;

export class ToastQueue {
  private readonly waiting: Toast[] = [];
  /** The toast in the slot, and how long it has left. */
  now: Toast | null = null;
  left = 0;

  push(t: Toast): void {
    // the same words twice in a row say it once
    if ((this.now && this.now.text === t.text && this.left > 0) || this.waiting.some((w) => w.text === t.text)) return;
    this.waiting.push(t);
    while (this.waiting.length > TOAST_KEEP) {
      // drop the oldest that is only information; warnings and level-ups keep their place
      const i = this.waiting.findIndex((w) => w.kind === 'info' || w.kind === 'loot');
      this.waiting.splice(i >= 0 ? i : 0, 1);
    }
  }

  get queued(): number {
    return this.waiting.length;
  }

  /** Advance the clock; returns the toast that takes the slot this frame, if one does. */
  tick(dt: number): Toast | null {
    this.left -= dt;
    // a queue behind it hurries the one showing
    if (this.waiting.length && this.left > TOAST_HURRY) this.left = Math.min(this.left, TOAST_HURRY);
    if (this.left > 0) return null;
    const next = this.waiting.shift() ?? null;
    this.now = next;
    this.left = next ? TOAST_HOLD : 0;
    return next;
  }
}
