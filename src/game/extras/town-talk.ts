import { bus } from '../../core/events';
import type { Stage } from '../data/town-stages';
import type { SaveData } from '../defs';
import { dayKey } from '../rpg/daily-logic';
import { numberOf } from '../../story/small-talk';
import { nextRumour } from './trails';
import { AFTER, BEFORE, TALES, type Deed } from './town-lines';

type TrainClock = { s: number; speed: number; length: number; haltS: number; path: { length: number } };
type Hour = 'due' | 'passing' | 'gone' | 'quiet';

// Distance round the actual loop, including when the Halt straddles its seam.
export function hour(train: TrainClock): Hour {
  const loop = train.path.length;
  const past = (train.s - train.haltS + loop) % loop;
  if (past <= train.length) return 'passing';
  if (train.speed < 0.1) return 'quiet';
  if (loop - past <= Math.min(180, train.speed * 18)) return 'due';
  return past - train.length < Math.min(140, train.speed * 14) ? 'gone' : 'quiet';
}

/** How many may be about: a train brings them out, and so does a town that has something to come out for. */
export function streetLimit(train: TrainClock, stage: Stage = 1): number {
  const phase = hour(train);
  return Math.min(8, (phase === 'quiet' ? 3 : phase === 'gone' ? 5 : 8) + stage - 1);
}

const SAID = 'town:heard';
const DAY = 'town:day';
const DEED = 'town:deed';
const TALE = 'town:tale';
const AGAIN = 600;

export class TownTalk {
  private heard = new Map<string, number>();

  constructor(private readonly save: SaveData, private readonly today = () => dayKey(new Date())) {
    const raw = save.flags[SAID];
    if (typeof raw === 'string') {
      try {
        const list: unknown = JSON.parse(raw);
        if (Array.isArray(list)) for (const pair of list) {
          if (Array.isArray(pair) && typeof pair[0] === 'string' && Number.isFinite(pair[1]) && pair[1] <= save.playSeconds)
            this.heard.set(pair[0], pair[1]);
        }
      } catch { /* An old or damaged notebook starts empty. */ }
    }
  }

  listen(): void {
    bus.on('quest:completed', ({ questId }) => {
      if (questId.startsWith('bounty_')) this.record('bounty');
      if (questId === 'mq07') this.record('rope');
    });
    bus.on('happening:ended', e => { if (e.success && e.id === 'hap_raid') this.record('raid'); });
    bus.on('activity:finished', e => { if (e.activityId === 'act_horse_race') this.record('race'); });
  }

  private roll(): void {
    const day = this.today(), f = this.save.flags;
    if (f[DAY] === day) return;
    if (f[DEED]) f[TALE] = f[DEED];
    delete f[DEED];
    f[DAY] = day;
  }

  record(deed: Deed): void {
    this.roll();
    this.save.flags[DEED] = deed;
  }

  get lines(): readonly string[] {
    return this.save.quests.mq07?.state === 'done' ? AFTER : BEFORE;
  }

  /** `voice`: whose mouth it is for (small-talk.ts); a line is recorded in one voice, and is left for that one while it can be. */
  street(train: TrainClock, rand: () => number, voice?: string): string | undefined {
    this.roll();
    const f = this.save.flags;
    const tale = TALES[f[TALE] as Deed];
    // (a tale waits for whoever has it: it is good for a day)
    if (typeof tale === 'string' && (!voice || numberOf(voice, tale))) {
      const line = this.say([tale], rand);
      if (line) {
        delete f[TALE];
        return line;
      }
    }
    const news = this.rumour();
    if (news) return news;
    const when = hour(train);
    const set = this.lines;
    const topical = when === 'due' ? set.slice(0, 4) : when === 'gone' ? set.slice(4, 8) : [];
    return this.say(topical, rand, voice) ?? this.say(set.slice(8), rand, voice);
  }

  /** Has this been said in the last ten minutes? */
  said(line: string): boolean {
    const at = this.heard.get(line);
    return at !== undefined && this.save.playSeconds - at < AGAIN;
  }

  rumour(): string | undefined {
    const clue = nextRumour(this.save);
    if (!clue) return;
    const line = this.say([clue.text], () => 0);
    if (line) this.save.flags[clue.flag] = 'heard';
    return line;
  }

  // The chat log and speech bubbles share a clock. Pausing and reloading
  // must not bring a line back. Silence beats saying it twice.
  say(lines: readonly string[], rand: () => number, voice?: string): string | undefined {
    const now = this.save.playSeconds;
    for (const [text, at] of this.heard) if (now - at >= AGAIN) this.heard.delete(text);
    const fresh = lines.filter(line => !this.heard.has(line));
    const mine = voice ? fresh.filter(line => numberOf(voice, line)) : [];
    const choices = mine.length ? mine : fresh;
    if (!choices.length) return;
    const line = choices[Math.floor(rand() * choices.length)]!;
    this.heard.set(line, now);
    this.save.flags[SAID] = JSON.stringify([...this.heard]);
    return line;
  }
}
