// Reasons to ride back, wired in: today's three posters are read at the
// bounty board and paid there once done; kills count toward them as they
// fall; a daily dungeon, once the story has cleared it, opens once a day,
// names its rule for the day on the way in and pays its reward when its boss
// falls. The logic is in daily-logic.ts.
//
// The spawner (mobs/mobs.ts) asks reopens() whether a boss and his own stand
// again today, and ruleOverCamp() for the numbers it puts on them.

import { bus } from '../../core/events';
import { getEnemy } from '../data';
import { xpToNext } from '../rules/leveling';
import type { Conversation } from '../quests/types';
import type { Game } from '../game';
import {
  AS_BUILT,
  claimDungeon,
  claimPoster,
  countPoster,
  countsFor,
  DAILY_DUNGEONS,
  dailyOpen,
  dailyPosters,
  dayKey,
  dungeonPaidKey,
  dungeonPay,
  dungeonRule,
  posterCount,
  posterPaidKey,
  reopensToday,
  rollDay,
  ruleOver,
  storyCleared,
  type DailyPoster,
  type DungeonRule,
} from './daily-logic';

export class Daily {
  private day = '';

  constructor(private readonly game: Game) {
    this.today();
    bus.on('enemy:killed', (e) => this.killed(e.defId, e.camp));
    bus.on('region:entered', ({ regionId }) => this.entered(regionId));
  }

  private get flags(): Record<string, string | number> {
    return this.game.state.save.flags;
  }

  /** Today, by the drifter's clock; a new day wipes yesterday's counts and claims. */
  today(): string {
    const d = dayKey(new Date());
    if (d !== this.day) {
      this.day = d;
      rollDay(this.flags, d);
    }
    return d;
  }

  /** Today's three posters for the drifter's level. */
  posters(): DailyPoster[] {
    return dailyPosters(this.today(), this.game.state.level);
  }

  /** A daily dungeon's rule today (for the spawner and the way in). */
  ruleFor(dungeonId: string): DungeonRule {
    return dungeonRule(this.today(), dungeonId);
  }

  /** For the spawner: does a spawn the story put away for good stand again today? */
  reopens(s: { camp?: string; unlessFlag?: string }): boolean {
    this.today();
    return reopensToday(s, this.flags);
  }

  /** Is the day's run of a stronghold the story has won open: do its foes stand there again? */
  open(dungeonId: string): boolean {
    this.today();
    const d = DAILY_DUNGEONS.find((x) => x.id === dungeonId);
    return !!d && dailyOpen(this.flags, d);
  }

  /** For the spawner: the rule over a camp's foes right now (a daily dungeon the story has cleared), or null. */
  ruleOverCamp(camp: string | undefined): DungeonRule | null {
    this.today();
    const d = ruleOver(camp, this.flags);
    return d ? this.ruleFor(d.id) : null;
  }

  private killed(defId: string, camp?: string): void {
    const look = getEnemy(defId)?.look;
    for (const p of this.posters()) {
      if (!countsFor(p, defId, look, camp) || posterCount(this.flags, p) >= p.need) continue;
      const n = countPoster(this.flags, p);
      if (n >= p.need) bus.emit('toast', { text: `${p.name}: done. The board pays.`, kind: 'quest' });
      else if (!this.game.rpg.quests.counting(defId)) bus.emit('toast', { text: `${p.name} ${n}/${p.need}`, kind: 'quest' });
    }
    const dg = DAILY_DUNGEONS.find((d) => d.boss === defId);
    if (dg && claimDungeon(this.flags, dg.id)) {
      // the story clear pays as built; a daily run (the story flag already set) under the day's rule
      const daily = storyCleared(this.flags, dg);
      const rule = daily ? this.ruleFor(dg.id) : AS_BUILT;
      this.pay(dungeonPay(dg, rule), daily ? `${dg.name} (${rule.name})` : `${dg.name}, first clear`);
      if (daily) bus.emit('toast', { text: `${dg.name}: cleared for today. They are back tomorrow.`, kind: 'info' });
    }
  }

  private pay(p: { money: number; xpShare: number }, what: string): void {
    const s = this.game.state;
    s.addMoney(p.money);
    s.gainXp(Math.round(xpToNext(s.level) * p.xpShare));
    bus.emit('toast', { text: `${what}: +$${p.money}`, kind: 'quest' });
  }

  private entered(regionId: string): void {
    const dg = DAILY_DUNGEONS.find((d) => d.id === regionId);
    // the story run is fought as built: the rule is for the daily runs after it
    // (and a train running past the dungeon's rock is not a way in)
    if (!dg || !storyCleared(this.flags, dg) || this.game.trainFight?.aboard) return;
    const r = this.ruleFor(dg.id);
    const paid = this.flags[dungeonPaidKey(dg.id)] ? ' Cleared today: back tomorrow.' : '';
    bus.emit('toast', { text: `Today: ${r.name}. ${r.text}${paid}`, kind: 'info' });
  }

  /** The board's words about today's posters; a finished one is paid as it is read. */
  atBoard(c: Conversation): Conversation {
    const lines = [...c.lines];
    for (const p of this.posters()) {
      const n = posterCount(this.flags, p);
      if (claimPoster(this.flags, p)) {
        this.pay(p, p.name);
        lines.push({ who: 'board', text: `PAID: ${p.name}. $${p.money} by order of the County.` });
      } else if (this.flags[posterPaidKey(p.id)]) {
        lines.push({ who: 'board', text: `${p.name}: paid today. Fresh paper tomorrow.` });
      } else {
        lines.push({ who: 'board', text: `TODAY: ${p.text} ${n}/${p.need}. $${p.money}.` });
      }
    }
    return { ...c, lines };
  }
}
