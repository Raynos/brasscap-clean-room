// Chat as a log: the wiring. People near the drifter pass a remark about once
// a minute (it shows over their head and goes in the log); quest-givers with
// something for the drifter call them over; quick replies and emotes are
// answered by whoever is nearest within ten seconds; loot and money go to a
// second tab instead of the toast feed. The HUD's chat button carries the
// badge: only lines meant for the drifter count.

import { bus } from '../../core/events';
import { npcName } from '../../story/names';
import { scriptLine } from '../../story/script';
import { ownTalk, voiceOfLook } from '../../story/small-talk';
import { idleOf } from '../data/npcs';
import type { Game } from '../game';
import type { NpcActor } from './npcs';
import type { Drifter } from './townlife';
import { AmbientClock, answer, ChatLog, earshot, HEAR, moneyText, pickSpeaker, QUICK, replyDelay, type Channel } from './chat-logic';

const rand = () => Math.random();
/** A quest-giver calls the drifter over at most this often, and only this close. */
const CALL_EVERY = 150;
const CALL_NEAR = 22;

interface Said {
  at: number;
  who: string;
  text: string;
  emote: boolean;
  channel: Channel;
  forYou: boolean;
  /** Put the words over the speaker's head as they land. */
  say?: (text: string) => void;
}

type Voice = { name: string; lines: readonly string[]; dist: number; say: (text: string) => void; /** Whose recordings are theirs (story/small-talk.ts). */ voice: string; bound?: string; street?: boolean; own?: true };

export class Chat {
  readonly log = new ChatLog();
  private readonly clock: AmbientClock;
  private readonly pending: Said[] = [];
  private readonly called = new Map<string, number>();
  private t = 0;
  private shownBadge = -1;
  /** Bumped on every new line (the panel redraws on it). */
  revision = 0;
  /** True while the log is open (lines are seen as they come). */
  open = false;

  constructor(
    private readonly game: Game,
    private readonly people: () => readonly NpcActor[],
  ) {
    this.clock = new AmbientClock(rand, 0);
    // whatever is called out near the drifter: a foe's shout, a warning, a remark in passing
    bus.on('heard', ({ who, text }) => this.hear(who, text));
    bus.on('remark', ({ id }) => {
      const l = scriptLine(id);
      this.hear(npcName(l.who), l.text);
    });
    // the ledger: money as it changes hands, loot as it is picked up
    bus.on('money:changed', (e) => {
      if (e.delta) this.add({ who: '', text: moneyText(e.delta), channel: 'money', forYou: false });
    });
    game.hud.takeToast = (t) => {
      if (t.kind !== 'loot') return false;
      this.add({ who: '', text: t.text, channel: 'loot', forYou: false, color: t.color });
      return true;
    };
  }

  private add(l: { who: string; text: string; channel: Channel; forYou: boolean; emote?: boolean; color?: string }): void {
    this.log.add({ ...l, at: this.t });
    if (this.open) this.log.markSeen();
    this.revision++;
  }

  private hear(who: string, text: string): void {
    if (!this.log.has(text, this.t - 2)) this.add({ who, text, channel: 'say', forYou: false });
  }

  /** Who is within earshot, in words. */
  get near(): string {
    return earshot(this.voices());
  }

  /** Everyone near enough to be heard, with a way to put words over their head. */
  private voices(): Voice[] {
    const out: Voice[] = [];
    for (const a of this.people()) {
      if (!a.built || !a.free || a.talking || a.dist >= HEAR) continue;
      out.push({ name: a.def.name, lines: idleOf(a.def, this.game.rpg.quests.past), dist: a.dist, say: (text) => a.say(text), voice: a.def.id });
    }
    // (a first ride sets out before there is a street, or anybody in it)
    const { town } = this.game.rpg;
    if (!town) return out;
    for (const d of town.drifters) {
      if (!d.shown || d.dist >= HEAR) continue;
      out.push({ name: d.def.name, lines: d.def.idle, dist: d.dist, say: (text) => town.sayFor(d as Drifter, text), voice: voiceOfLook(d.def.look), bound: d.def.bound });
    }
    const p = this.game.player.pos;
    for (const f of town.folk) {
      // (a child has nobody's recorded voice, and what these say is said on Main Street)
      if (!f.out || f.part?.child || (f.part?.place ?? 'street') !== 'street') continue;
      const dist = Math.hypot(f.pos.x - p.x, f.pos.z - p.z);
      if (dist >= HEAR) continue;
      const own = f.part && ownTalk(f.part.id, this.game.world.dresser.stages[f.part.place ?? 'street']);
      if (own && !this.game.extras.talk.said(own.text)) {
        out.push({ name: own.name, lines: [own.text], dist, own: true, voice: voiceOfLook(f.look), say: text => town.sayInStreet(f, text) });
        continue;
      }
      out.push({ name: f.look.includes('woman') ? 'A townswoman' : f.look === 'miner' ? 'A miner' : 'A townsman',
        lines: this.game.extras.talk.lines, dist, street: true, voice: voiceOfLook(f.look), say: text => town.sayInStreet(f, text) });
    }
    return out;
  }

  /** The world's tick (not while paused): passing remarks and people calling the drifter over. */
  update(_dt: number): void {
    // about one passing remark a minute, from someone near enough to hear
    if (this.clock.due(this.t) && !this.game.story?.hushed && !this.game.rpg.quests.quiet) {
      const near = this.voices();
      // (whoever has something of their own to say goes first, half the time: there are few of them in a crowd)
      const v = (rand() < 0.5 && pickSpeaker(near.filter((n) => n.own), rand)) || pickSpeaker(near, rand);
      if (v) {
        const talk = this.game.extras?.talk;
        const text = !talk ? undefined : v.street ? talk.street(this.game.train, rand, v.voice) : talk.say(v.lines, rand, v.voice);
        if (text) {
          this.add({ who: v.name, text, channel: 'say', forYou: false });
          v.say(text);
        }
      }
    }
    // someone with work for the drifter calls them over
    for (const a of this.people()) {
      if (!a.beckon || !a.built || a.talking || a.dist > CALL_NEAR || a.dist < 3) continue;
      const last = this.called.get(a.def.id) ?? -Infinity;
      if (this.t - last < CALL_EVERY) continue;
      this.called.set(a.def.id, this.t);
      this.add({ who: a.def.name, text: 'You there, drifter. A word, when you have one.', channel: 'quest', forYou: true });
    }
  }

  /**
   * The UI's tick, on real time and while paused too (the log is read with
   * the game paused under it): answers land, and the badge keeps count.
   */
  tick(dt: number): void {
    this.t += dt;
    // answers come in their own time
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const s = this.pending[i]!;
      if (this.t < s.at) continue;
      this.pending.splice(i, 1);
      this.add({ who: s.who, text: s.text, channel: s.channel, forYou: s.forYou, emote: s.emote });
      if (!s.emote) s.say?.(s.text);
    }
    // the badge on the chat button
    const n = this.log.badge;
    if (n !== this.shownBadge) {
      this.shownBadge = n;
      this.game.hud.chatBadge(n);
    }
  }

  /** The drifter says a quick reply or makes an emote; the nearest person answers. */
  quick(id: string): void {
    const q = QUICK.find((x) => x.id === id);
    if (!q) return;
    this.add({ who: 'You', text: q.text, channel: 'say', forYou: false, emote: q.emote });
    const near = this.voices().sort((a, b) => a.dist - b.dist)[0];
    if (!near) {
      this.add({ who: '', text: 'Nobody is near enough to hear.', channel: 'say', forYou: false });
      return;
    }
    const a = answer(id, rand, near.bound);
    const at = this.t + replyDelay(rand);
    this.pending.push({ at, who: near.name, text: a.text, emote: a.emote, channel: 'say', forYou: true, say: near.say });
  }

  /** The log was opened (or closed). */
  setOpen(on: boolean): void {
    this.open = on;
    if (on) {
      this.log.markSeen();
      this.revision++;
    }
  }
}
