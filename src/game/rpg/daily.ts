// Reasons to ride back, wired in: today's three posters are read at the
// bounty board and paid there once done; kills count toward them as they
// fall; a daily dungeon names its rule for the day on the way in and pays
// its reward once a day when its boss falls. The logic is in daily-logic.ts.
//
// Not here: the rule's numbers on the dungeon's foes and the boss coming
// back for a second day. Both are the spawner's (src/game/mobs/), which reads
// dungeonRule() and DAILY_DUNGEONS when it takes them up.

import { bus } from '../../core/events';
import { getEnemy } from '../data';
import { xpToNext } from '../rules/leveling';
import type { Conversation } from '../quests/types';
import type { Game } from '../game';
import {
  claimDungeon,
  claimPoster,
  countPoster,
  countsFor,
  DAILY_DUNGEONS,
  dailyPosters,
  dayKey,
  dungeonPaidKey,
  dungeonPay,
  dungeonRule,
  posterCount,
  posterPaidKey,
  rollDay,
  type DailyPoster,
  type DungeonRule,
} from './daily-logic';

export class Daily {
  private day = '';

  constructor(private readonly game: Game) {
    this.today();
    bus.on('enemy:killed', (e) => this.killed(e.defId));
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

  private killed(defId: string): void {
    const look = getEnemy(defId)?.look;
    for (const p of this.posters()) {
      if (!countsFor(p, defId, look) || posterCount(this.flags, p) >= p.need) continue;
      const n = countPoster(this.flags, p);
      bus.emit('toast', { text: n >= p.need ? `${p.name}: done. The board pays.` : `${p.name} ${n}/${p.need}`, kind: 'quest' });
    }
    const dg = DAILY_DUNGEONS.find((d) => d.boss === defId);
    if (dg && claimDungeon(this.flags, dg.id)) {
      const rule = this.ruleFor(dg.id);
      this.pay(dungeonPay(dg, rule), `${dg.name} (${rule.name})`);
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
    if (!dg) return;
    const r = this.ruleFor(dg.id);
    const paid = this.flags[dungeonPaidKey(dg.id)] ? ' Paid out today.' : '';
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
