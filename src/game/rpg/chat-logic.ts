// Chat as a log: the pure half. Lines come from people near the drifter
// (about one a minute), from answers to the drifter's quick replies and
// emotes (within ten seconds), from quest-givers with something for them,
// and from loot and money on a second tab. The badge counts only lines meant
// for the drifter. The wiring is in chat.ts.

export type Channel = 'say' | 'quest' | 'loot' | 'money';
export type ChatTab = 'talk' | 'ledger';

export const tabOf = (c: Channel): ChatTab => (c === 'loot' || c === 'money' ? 'ledger' : 'talk');

export interface ChatLine {
  id: number;
  /** Seconds of play when it was said. */
  at: number;
  who: string;
  text: string;
  channel: Channel;
  /** Said to the drifter (an answer, a quest-giver calling them over): these count on the badge. */
  forYou: boolean;
  /** An action, not words ("tips his hat"). */
  emote?: boolean;
  /** Tint for loot (by rarity). */
  color?: string;
}

/** About one passing remark a minute: never closer together than 45 s, never more than 75 s apart. */
export const AMBIENT_EVERY = 60;
export const AMBIENT_SPREAD = 0.25;
/** People further off than this are not heard. */
export const HEAR = 30;
/** Answers to quick replies come in this window (seconds). */
export const REPLY_MIN = 1.5;
export const REPLY_MAX = 6;
/** Lines kept. */
export const KEEP = 150;

export function ambientGap(rand: () => number): number {
  return AMBIENT_EVERY * (1 - AMBIENT_SPREAD + 2 * AMBIENT_SPREAD * rand());
}

export function replyDelay(rand: () => number): number {
  return REPLY_MIN + rand() * (REPLY_MAX - REPLY_MIN);
}

export class ChatLog {
  readonly lines: ChatLine[] = [];
  private nextId = 1;
  /** Highest id the drifter has seen with the log open. */
  private seen = 0;

  add(line: Omit<ChatLine, 'id'>): ChatLine {
    const l = { ...line, id: this.nextId++ };
    this.lines.push(l);
    if (this.lines.length > KEEP) this.lines.splice(0, this.lines.length - KEEP);
    return l;
  }

  /** Were these words written down a moment ago? (One remark comes by two ways: from whoever chose it, and from whoever heard it.) */
  has(text: string, since: number): boolean {
    for (let i = this.lines.length - 1; i >= 0 && this.lines[i]!.at >= since; i--) if (this.lines[i]!.text === text) return true;
    return false;
  }

  /** Lines meant for the drifter that came in since they last looked. */
  get badge(): number {
    let n = 0;
    for (const l of this.lines) if (l.forYou && l.id > this.seen) n++;
    return n;
  }

  /** The log was opened: everything in it has been seen. */
  markSeen(): void {
    this.seen = this.nextId - 1;
  }

  /** One tab's lines, newest last. */
  tab(t: ChatTab): ChatLine[] {
    return this.lines.filter((l) => tabOf(l.channel) === t);
  }
}

/** Who can be spoken to from here, nearest first, for the sheet's second line. */
export function earshot(people: readonly { name: string; dist: number }[], room = 30): string {
  const names = [...new Set([...people].filter((p) => p.dist < HEAR).sort((a, b) => a.dist - b.dist).map((p) => p.name))];
  if (!names.length) return 'Nobody within earshot';
  // (two names if they are all, and short: the line shares its row with the sheets' buttons)
  if (names.length === 1 || (names.length === 2 && names.join(', ').length <= room)) return `Near you: ${names.join(', ')}`;
  return `Near you: ${names[0]} and ${names.length - 1} more`;
}

/** When the next passing remark is due; one at most per gap. */
export class AmbientClock {
  next: number;
  constructor(
    private readonly rand: () => number,
    now = 0,
  ) {
    this.next = now + ambientGap(rand);
  }

  /** True once per gap: the caller says a line (or, if nobody is near, the chance passes). */
  due(now: number): boolean {
    if (now < this.next) return false;
    this.next = now + ambientGap(this.rand);
    return true;
  }
}

export interface Speaker {
  name: string;
  lines: readonly string[];
  /** Metres from the drifter. */
  dist: number;
}

/** Someone near enough to be heard, the nearer the likelier; null if nobody is. */
export function pickSpeaker<S extends Speaker>(people: readonly S[], rand: () => number, hear = HEAR): S | null {
  const near = people.filter((p) => p.dist < hear && p.lines.length);
  if (!near.length) return null;
  const w = near.map((p) => 1 / Math.max(2, p.dist));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < near.length; i++) {
    r -= w[i]!;
    if (r <= 0) return near[i]!;
  }
  return near[near.length - 1]!;
}

// ------------------------------------------------------------------ quick replies and emotes

export interface Quick {
  id: string;
  /** On the button. */
  label: string;
  /** What the drifter says or does. */
  text: string;
  emote: boolean;
}

export const QUICK: Quick[] = [
  { id: 'howdy', label: 'Howdy', text: 'Howdy.', emote: false },
  { id: 'news', label: 'News?', text: 'Any news?', emote: false },
  { id: 'where', label: 'Where to?', text: 'Where you headed?', emote: false },
  { id: 'hat', label: 'Tip hat', text: 'tips their hat', emote: true },
];

const ANSWERS: Record<string, { text: string; emote: boolean }[]> = {
  howdy: [
    { text: 'Howdy yourself.', emote: false },
    { text: 'Afternoon.', emote: false },
    { text: 'nods back', emote: true },
  ],
  news: [
    { text: 'Board by the jail had fresh paper this morning.', emote: false },
    { text: 'Stage was late again. Tin Hand on the road, they say.', emote: false },
    { text: 'Nothing that would interest you, I expect.', emote: false },
  ],
  where: [
    { text: 'Wherever the road goes.', emote: false },
    { text: 'Just about the town, same as always.', emote: false },
  ],
  hat: [
    { text: 'touches a hat brim', emote: true },
    { text: 'Ma’am. Sir. Whichever.', emote: false },
  ],
  wave: [
    { text: 'waves back', emote: true },
    { text: 'raises a hand', emote: true },
  ],
};

/** The answer someone gives to a quick reply; a drifter on the road says where they are bound. */
export function answer(quickId: string, rand: () => number, bound?: string): { text: string; emote: boolean } {
  if (quickId === 'where' && bound) return { text: `Riding for ${bound}.`, emote: false };
  const a = ANSWERS[quickId] ?? ANSWERS.howdy!;
  return a[Math.min(a.length - 1, Math.floor(rand() * a.length))]!;
}

// ------------------------------------------------------------------ the ledger

/** A money line: "+$12" or "-$5". */
export function moneyText(delta: number): string {
  return `${delta >= 0 ? '+' : '-'}$${Math.abs(Math.round(delta))}`;
}
