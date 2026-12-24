// A quiet HUD: the logic half. What the HUD shows when, from plain facts
// about the moment. At rest: the minimap, one objective line, the chat
// button and the thumb buttons. Health and dodge pips only in a fight, when
// not full, or a moment after either. (What is said, and when: messages-logic.ts.)
// hud.ts turns these into classes on #ui; the look of each piece is unchanged.
//
// The moves (the bar at a desk, the discs on a phone) and the six sheet buttons
// come when they are of use and go again: barShown, sheetsShown. moves.ts puts
// them on the glass; moves-logic.ts says whose name stands by it.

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

export interface BarFacts {
  /** Settings: the bar never leaves. */
  always: boolean;
  /** In the first quest, with something on the bar not tried yet (moves-logic.ts `learning`). */
  learning: boolean;
  /** Foes after them, or one that has just looked up. */
  fight: boolean;
  /** Seconds since a move's key, a weapon drawn, a blow taken, a fight, or a skill still coming back. */
  sinceMove: number;
  /** Seconds since a sheet's key, or the mouse was by the sheet buttons. */
  sinceSheet: number;
}

/** On the road with nobody near there is nothing to press: walking, riding and looking round do not bring the
 * moves back. A gun at the ready or a wound keeps the plate, but the moves still retire. */
export function barShown(f: BarFacts): boolean {
  return f.always || f.learning || f.fight || f.sinceMove < LINGER;
}

export function sheetsShown(f: BarFacts): boolean {
  return f.always || f.learning || f.sinceSheet < LINGER;
}

/** Is a loose mouse by the bar (bottom middle) or the sheet buttons (bottom right)? By the window's size and the
 * desk's scale alone: asking the page where they stand would lay it out on every move of the mouse. */
export function mouseBy(x: number, y: number, w: number, h: number, k: number): 'bar' | 'sheets' | null {
  // (a narrow window stacks the sheet buttons in two rows, then three: play.css)
  const rows = w <= 1000 ? 3 : w <= 1240 ? 2 : 1;
  const wide = (rows === 1 ? 6 : 6 / rows) * 57 + 60;
  const tall = (w <= 1000 ? 105 : 24) + rows * 57 + 40;
  if (x > w - wide * k && y > h - tall * k) return 'sheets';
  if (Math.abs(x - w / 2) < 330 * k && y > h - 110 * k) return 'bar';
  return null;
}

export function hudShow(f: HudFacts): HudShow {
  const hurt = f.hp < f.hpMax - 0.5;
  const winded = f.stamina < f.staminaMax - 0.01;
  const bars = f.fight || hurt || winded || !!f.armed || f.sinceStir < LINGER;
  const tracker = f.fight || f.sinceQuest < QUEST_OPEN ? 'full' : 'line';
  return { bars, tracker };
}
