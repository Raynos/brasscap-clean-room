// What the HUD says, and when: the logic half. One queue for the centre
// banner, the toast line and the coach's hints, so that one thing is said at
// a time and each thing is said once. hud.ts draws what `now` holds; the
// coach (game/coach.ts) asks for the slot before it speaks.
//
// The rules, in short:
// - One message on screen at a time. A banner goes first, then toasts in
//   turn; a hint only speaks into silence and gives way to what waits.
// - Said once: the same banner twice in a while, the same toast twice, or a
//   toast that only repeats a banner's title, is dropped. A count that ticks
//   (6/8, 7/8) is one line whose words change, not a line a kill.
// - Things that land in the same breath fold together: a level up rides on
//   the quest that gave it; a second quest card becomes a line in the feed.
// - A talk takes down whatever is up at once (no ghost over the speaker's
//   face); nothing comes up until it closes, and a place card is dropped.
// - A place card waits for quiet, steps aside for a fight and never comes up
//   in one.

export interface Banner {
  title: string;
  sub?: string;
  /** A place card: scenery, which gives way to anything else. */
  soft?: boolean;
  /** To the front of the queue, taking down a toast, hint or place card on screen. */
  now?: boolean;
  /** A level up: it folds into another banner that comes with it. */
  level?: boolean;
}

export interface Toast {
  text: string;
  kind: string;
  color?: string;
  /** Lines with one key are one line: a newer one takes the older one's place. */
  key?: string;
}

export type Shown = { kind: 'banner'; banner: Banner } | { kind: 'toast'; toast: Toast; same?: boolean } | { kind: 'hint' };

/** How the last thing on screen went: its own fade, cut short (a fight), or gone at once (a talk, a wake). */
export type Ending = 'fade' | 'cut' | 'gone';

export interface MsgFacts {
  /** A conversation is open (the speaker's face fills the screen). */
  talk: boolean;
  fight: boolean;
  /** The loading screen or a spoken line still has the player's attention. */
  holdBanners?: boolean;
}

/** A banner holds the middle this long (it fades over its last 0.75 s: hud.css `banner`). */
export const BANNER_HOLD = 3.9;
/** Each toast holds the slot this long; with a queue behind it, a shorter time. */
export const TOAST_HOLD = 2.8;
export const TOAST_HURRY = 1.4;
/** A breath between two messages, so one is gone before the next comes. */
export const GAP = 0.35;
/** A hint speaks only after this long with nothing said, and is read this long before what waits takes its place. */
export const HINT_QUIET = 2;
export const HINT_MIN = 3;
/** A banner (title and line) is not said twice in this long; a toast's words not twice in this long. */
export const SAID_BANNER = 120;
export const SAID_TOAST = 25;
/** A toast that names a banner's title within this long of it says nothing new. */
export const ECHO = 15;
/** A line with a key (a running count) comes up at most this often; between, the newest waits. */
export const KEY_GAP = 12;
/** A place card waits this long after another banner. */
export const SOFT_QUIET = 5;
/** Waiting toasts kept; past this the oldest plain ones are dropped. */
export const TOAST_KEEP = 4;

/** The key a line carries without being given one: the name before a running count ("Coyotes 6/8"). */
export function toastKey(text: string): string | undefined {
  const m = /^(.+?)\s+\d+\s*\/\s*\d+$/.exec(text);
  if (m) return m[1];
  const c = /^(.+?): done\b/.exec(text);
  return c ? c[1] : undefined;
}

/** Does the line name this title (case aside)? Titles under four letters name nothing. */
export function names(text: string, title: string): boolean {
  return title.length >= 4 && text.toLowerCase().includes(title.toLowerCase());
}

export class Messages {
  /** What is on screen now, if anything. */
  now: Shown | null = null;
  /** Seconds it has been up, and has left (a hint's time is the coach's). */
  age = 0;
  left = 0;
  /** Bumped whenever `now` changes, or its words do. */
  rev = 0;
  /** How the last thing went. */
  ended: Ending = 'fade';
  /** Toast lines put up, and banners (for the feed's count). */
  lines = 0;
  banners = 0;
  /** Told of each thing put up (the HUD keeps a log for the look tools). */
  onShow: ((kind: Shown['kind'], text: string) => void) | null = null;

  private readonly bq: Banner[] = [];
  private readonly tq: Toast[] = [];
  private clock = 0;
  private gap = 0;
  private bannerGap = 0;
  get bannersHeld(): boolean {
    return this.bannerGap > 0;
  }
  /** Seconds with nothing on screen. */
  private quiet = 0;
  private lastBannerEnd = -Infinity;
  private talking = false;
  /** When a thing was last said, by its words (b: banners, t: toasts, k: keys, n: banner titles, s: any card's title). */
  private readonly said = new Map<string, number>();

  private saidWithin(key: string, secs: number): boolean {
    const t = this.said.get(key);
    return t !== undefined && this.clock - t < secs;
  }

  /** A death cuts through even a quest card or the gap left by closing a
   * panel. Two falls in quick succession both need their card. */
  fall(b: Banner): void {
    this.clear();
    this.gap = 0;
    this.bannerGap = 0;
    this.bq.push(b);
  }

  private say(key: string): void {
    this.said.set(key, this.clock);
    if (this.said.size > 400) for (const [k, t] of this.said) if (this.clock - t > SAID_BANNER) this.said.delete(k);
  }

  /** A banner up, waiting, or just said, whose title the line names. */
  private echoes(text: string): boolean {
    // (place cards do not count: "Brasscap" is not said again by "Discovered: Brasscap Depot")
    if (this.now?.kind === 'banner' && !this.now.banner.soft && names(text, this.now.banner.title)) return true;
    if (this.bq.some((b) => !b.soft && names(text, b.title))) return true;
    for (const [k, t] of this.said) if (k.startsWith('n:') && this.clock - t < ECHO && names(text, k.slice(2))) return true;
    return false;
  }

  get waiting(): number {
    return this.bq.length + this.tq.length;
  }

  banner(b: Banner): void {
    const key = `b:${b.title}|${b.sub ?? ''}`;
    if (this.saidWithin(key, SAID_BANNER) || this.bq.some((x) => x.title === b.title && (x.soft || x.sub === b.sub))) return;
    // (the same card, or a place's. "Done, paid" under a name still on screen is news: it was lost with the rest)
    if (this.now?.kind === 'banner' && this.now.banner.title === b.title && (b.soft || this.now.banner.sub === b.sub)) return;
    // A single payout emits a level event for every threshold crossed.
    // Only its final level belongs beside the quest on the card.
    if (b.level) {
      for (let i = this.bq.length - 1; i >= 0; i--) if (this.bq[i]!.level) this.bq.splice(i, 1);
      if (this.now?.kind === 'banner' && this.now.banner.level) this.end('gone');
    }
    // a place card for a place already named (its region card, then its discovery card) says it once
    if (b.soft && this.saidWithin(`s:${b.title}`, SAID_BANNER)) return;
    // the line in the feed that says the same thing goes
    if (!b.soft) for (let i = this.tq.length - 1; i >= 0; i--) if (names(this.tq[i]!.text, b.title)) this.tq.splice(i, 1);
    if (b.now) {
      this.bq.unshift(b);
      // a card that lands on its cut takes the place of a line, a hint or a place card
      const n = this.now;
      if (n && (n.kind !== 'banner' || n.banner.soft)) this.end('cut');
    } else this.bq.push(b);
  }

  toast(t: Toast): void {
    const key = t.key ?? toastKey(t.text);
    const line: Toast = key ? { ...t, key } : { ...t };
    if (this.saidWithin(`t:${t.text}`, SAID_TOAST) || this.tq.some((w) => w.text === t.text)) return;
    if (this.now?.kind === 'toast' && this.now.toast.text === t.text) return;
    if (this.echoes(t.text)) return;
    if (key) {
      // a newer count takes the place of an older one still waiting
      const i = this.tq.findIndex((w) => w.key === key);
      if (i >= 0) {
        this.tq[i] = line;
        return;
      }
      // or of the one on screen: the same line with new words
      if (this.now?.kind === 'toast' && this.now.toast.key === key) {
        this.now = { kind: 'toast', toast: line, same: true };
        this.left = Math.max(this.left, TOAST_HOLD * 0.7);
        this.rev++;
        this.say(`t:${t.text}`);
        this.say(`k:${key}`);
        return;
      }
    }
    this.tq.push(line);
    while (this.tq.length > TOAST_KEEP) {
      // drop the oldest that is only information; warnings and quest lines keep their place
      const i = this.tq.findIndex((w) => w.kind === 'info' || w.kind === 'loot');
      this.tq.splice(i >= 0 ? i : 0, 1);
    }
  }

  /** Take back banners that no longer fit (a place left behind): waiting ones go, one on screen is cut short. */
  drop(stale: (b: Banner) => boolean): void {
    for (let i = this.bq.length - 1; i >= 0; i--) if (stale(this.bq[i]!)) this.bq.splice(i, 1);
    if (this.now?.kind === 'banner' && this.age > 0.5 && this.left > 0.32 && stale(this.now.banner)) this.end('cut');
  }

  /** A fresh start (waking after a death): what is up goes at once, and every card and line still waiting (they belong to
   * the fall: "A long way down." was said over the town he woke in). */
  clear(): void {
    if (this.now && this.now.kind !== 'hint') this.end('gone');
    this.bq.length = 0;
    this.tq.length = 0;
  }

  /** A line whose moment is over: off the screen, or never put up if it was still waiting. */
  unsay(text: string): void {
    for (let i = this.tq.length - 1; i >= 0; i--) if (this.tq[i]!.text === text) this.tq.splice(i, 1);
    if (this.now?.kind === 'toast' && this.now.toast.text === text) this.end('cut');
  }

  /** Make way: a line, a hint or a place card on screen goes now, so what comes next (a death's card) is up at once. */
  hush(): void {
    for (let i = this.bq.length - 1; i >= 0; i--) if (this.bq[i]!.soft) this.bq.splice(i, 1);
    if (this.now && (this.now.kind !== 'banner' || this.now.banner.soft)) {
      this.end('cut');
      this.gap = 0;
    }
  }

  /** The coach asks to speak: yes into silence, with nothing waiting and not in a talk. `first`: ahead of the lines and the
   *  place cards, which wait till it is read; a quest's card it lets pass. */
  hintStart(first = false): boolean {
    if (this.talking) return false;
    if (first) {
      if (this.bq.some((b) => !b.soft) || (this.now?.kind === 'banner' && !this.now.banner.soft)) return false;
      if (this.now) this.end('cut');
    } else if (this.now || this.waiting || this.quiet < HINT_QUIET) return false;
    this.hintFirst = first;
    this.put({ kind: 'hint' }, Infinity);
    this.onShow?.('hint', '');
    return true;
  }

  /** The coach's line is still up (false once something waiting has taken its place). */
  get hintUp(): boolean {
    return this.now?.kind === 'hint';
  }

  hintEnd(): void {
    if (this.now?.kind === 'hint') this.end('fade');
  }

  private hintFirst = false;
  private put(s: Shown, secs: number): void {
    this.now = s;
    this.age = 0;
    this.left = secs;
    this.rev++;
  }

  private end(how: Ending): void {
    if (this.now?.kind === 'banner') this.lastBannerEnd = this.clock;
    this.now = null;
    this.ended = how;
    this.gap = GAP;
    this.quiet = 0;
    this.rev++;
  }

  tick(dt: number, f: MsgFacts): void {
    this.clock += dt;
    this.bannerGap = f.holdBanners ? GAP : Math.max(0, this.bannerGap - dt);
    if (f.talk) {
      // what is up goes at once, place cards waiting go, and the rest waits for the talk to close
      if (!this.talking) {
        this.talking = true;
        if (this.now && this.now.kind !== 'hint') this.end('gone');
        for (let i = this.bq.length - 1; i >= 0; i--) if (this.bq[i]!.soft) this.bq.splice(i, 1);
      }
      return;
    }
    this.talking = false;
    if (f.fight) {
      // a place card is scenery: it steps aside when a fight starts, and does not come up in one
      const n = this.now;
      if (n?.kind === 'banner' && n.banner.soft) this.end('cut');
      if (n?.kind === 'toast' && n.toast.text.startsWith('Discovered:')) this.end('gone');
      for (let i = this.bq.length - 1; i >= 0; i--) if (this.bq[i]!.soft) this.bq.splice(i, 1);
    }
    // Speech can start partway through a card. Save the remaining reading
    // time and resume the same card without announcing it a second time.
    if (this.bannersHeld && this.now?.kind === 'banner') return;
    if (this.now) {
      this.age += dt;
      this.left -= dt;
      if (this.now.kind === 'hint') {
        // a hint is the least of these: a banner waiting takes its place, a line once it has been read
        // (one that goes first is read by then, and only a quest's card is worth more)
        const out = this.hintFirst ? this.age >= HINT_MIN && this.bq.some((b) => !b.soft) : this.bq.length || (this.tq.length && this.age >= HINT_MIN);
        if (out) this.end('cut');
        else return;
      } else {
        if (this.now.kind === 'toast' && this.waiting && this.left > TOAST_HURRY) this.left = TOAST_HURRY;
        if (this.left > 0) return;
        this.end('fade');
      }
    }
    this.quiet += dt;
    this.gap -= dt;
    if (this.gap > 0 || (this.bannersHeld && this.bq.length)) return;
    const b = this.takeBanner();
    if (b) {
      this.put({ kind: 'banner', banner: b }, BANNER_HOLD);
      this.banners++;
      this.say(`b:${b.title}|${b.sub ?? ''}`);
      this.say(`s:${b.title}`);
      if (!b.soft) this.say(`n:${b.title}`);
      this.onShow?.('banner', b.sub ? `${b.title} / ${b.sub}` : b.title);
      return;
    }
    const t = this.takeToast(f.fight);
    if (t) {
      this.put({ kind: 'toast', toast: t }, TOAST_HOLD);
      this.lines++;
      this.say(`t:${t.text}`);
      if (t.key) this.say(`k:${t.key}`);
      this.onShow?.('toast', t.text);
    }
  }

  private takeBanner(): Banner | null {
    // a place card waits for a little quiet after another banner; anything else goes first
    const soon = this.clock - this.lastBannerEnd < SOFT_QUIET;
    const i = this.bq.findIndex((b) => !b.soft || !soon);
    if (i < 0) return null;
    const b = this.bq.splice(i, 1)[0]!;
    if (b.soft) return b;
    // what came in the same breath folds into this one: a level up into the quest that gave it, and a
    // second quest card into a line in the feed
    let main = b.level ? null : b;
    let level = b.level ? b : null;
    for (let j = 0; j < this.bq.length; ) {
      const o = this.bq[j]!;
      if (o.soft) {
        j++;
        continue;
      }
      this.bq.splice(j, 1);
      if (o.level) level = o;
      else if (!main) main = o;
      else this.tq.unshift({ text: o.sub ? `${o.title}: ${o.sub.toLowerCase()}` : o.title, kind: 'quest' });
    }
    if (main && level) return { ...main, sub: main.sub ? `${main.sub} · ${level.title}` : level.title };
    return main ?? level;
  }

  private takeToast(fight: boolean): Toast | null {
    // a running count says itself at most every KEY_GAP seconds: the newest waits its turn
    const i = this.tq.findIndex((t) => !(fight && t.text.startsWith('Discovered:')) &&
      (!t.key || !this.saidWithin(`k:${t.key}`, KEY_GAP)));
    return i < 0 ? null : this.tq.splice(i, 1)[0]!;
  }
}
