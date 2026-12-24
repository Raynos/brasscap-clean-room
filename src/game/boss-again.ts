// Another try at a great one. Whoever falls to one of them finds it as they
// left it, near enough: a step back from the furthest they had it, not the
// whole of it over again, and two bottles if they have none. Nothing here
// changes anything for whoever does not fall. (Crowe has his own: crowe-room.ts.)
//
// Whoever falls to the same one a third time, and every time after, finds a
// bottle where they get up, and says to themselves what they have learnt: the
// one thing to do. That is for all seven, and it is remembered in the save.
import { bus } from '../core/events';
import { BESS_AT } from './bess-logic';
import { FALL } from './deacon-fall';
import { tonicOf } from './data/kit';
import type { Game, System } from './game';
import { HOBB_AT } from './hobb-logic';
import type { Mob } from './mobs/mob';
import { THUNDER_AT } from './thunder-logic';

/** Had below `past` of its health, it stands at `from` for the next try. The furthest first. */
export interface Step { past: number; from: number }

export const AGAIN: Record<string, { name: string; steps: readonly Step[] }> = {
  // (from the keg on the ankle on, both strips have burnt: whoever had her nearly down does not fight half of it again)
  boss_ma_hobb: { name: 'Ma Hobb', steps: [{ past: HOBB_AT.chain, from: HOBB_AT.chain + 0.08 }, { past: HOBB_AT.second, from: HOBB_AT.rolls - 0.02 }, { past: HOBB_AT.first, from: HOBB_AT.first + 0.08 }] },
  // (his stones come up again first: the ring is where all the rest of him happens)
  boss_old_thunder: { name: 'Old Thunder', steps: [{ past: THUNDER_AT.draws[0], from: THUNDER_AT.teeth + 0.04 }] },
  boss_deacon: { name: 'The Deacon', steps: [{ past: FALL.at, from: FALL.at + 0.06 }] },
  boss_bess: { name: 'Bess', steps: [{ past: BESS_AT.tears, from: BESS_AT.tears + 0.06 }] },
};

/** Where one stands for the next try who was had down to `low` of its health, or null: from the beginning. */
export function stepBack(id: string, low: number): Step | null {
  return AGAIN[id]?.steps.find((s) => low <= s.past + 0.005) ?? null;
}

/** What the drifter has learnt of each: one line, the one thing to do (script.ts, 58). */
export const LEARNT: Record<string, string> = {
  boss_bess: '58.01',
  boss_old_thunder: '58.02',
  boss_ma_hobb: '58.03',
  boss_deacon: '58.04',
  elite_lariat_lou: '58.05',
  boss_crowe: '58.06',
  boss_silver_queen: '58.07',
};
/** From which fall on; and seconds after getting up at which it is said. */
export const HELP = { from: 3, says: 1.6 } as const;
const fellKey = (id: string): string => `fell:${id}`;

export class BossAgain implements System {
  private wasDead = false;
  /** Who is at the drifter, or was when they fell; when it is time to say something about it, and what. */
  private to: string | null = null;
  private sayAt = Infinity;
  private learnt = '';
  private readonly low = new Map<string, number>();
  private readonly fell = new Map<string, Step>();
  /** What else has to stand as it did, by boss. */
  private readonly stands = new Map<string, (s: Step) => void>();
  constructor(private readonly g: Game) {}

  also(id: string, f: (s: Step) => void): void {
    this.stands.set(id, f);
  }

  /** How often the drifter has fallen to one who is still alive. */
  falls(id: string): number {
    return Number(this.g.state.getFlag(fellKey(id)) ?? 0);
  }

  /** Who of them is at the drifter, the nearest. (Asked while the drifter lives: some are taken away the moment they do not.) */
  private atThem(): string | null {
    let near: Mob | null = null;
    const p = this.g.player.pos;
    for (const m of this.g.mobs.list) {
      if (!LEARNT[m.def.id] || m.dead || !m.aggro) continue;
      if (!near || m.wpos.distanceToSquared(p) < near.wpos.distanceToSquared(p)) near = m;
    }
    return near && near.def.id;
  }

  update(): void {
    const g = this.g;
    const st = g.state;
    if (st.dead !== this.wasDead) {
      this.wasDead = st.dead;
      const id = this.to;
      if (id && st.dead) st.setFlag(fellKey(id), this.falls(id) + 1);
      else if (id && this.falls(id) >= HELP.from) {
        this.learnt = LEARNT[id]!;
        this.sayAt = g.time + HELP.says;
      }
    }
    if (!st.dead) this.to = this.atThem();
    // (not in the first moment: whoever puts them back on their feet may give them back what they had)
    if (!st.dead && g.time >= this.sayAt) {
      this.sayAt = Infinity;
      st.giveItem(tonicOf(st.save.level), 1);
      bus.emit('toast', { text: 'A bottle, left beside you', kind: 'loot' });
      bus.emit('script', { key: 'shout', value: this.learnt });
    }
    if (g.state.dead) {
      for (const [id, low] of this.low) {
        const s = stepBack(id, low);
        if (s) this.fell.set(id, s);
      }
      this.low.clear();
      return;
    }
    for (const m of g.mobs.list) {
      if (m.dead && LEARNT[m.def.id] && this.falls(m.def.id)) g.state.setFlag(fellKey(m.def.id), 0);
      if (!m.def.boss || !AGAIN[m.def.id]) continue;
      const id = m.def.id;
      if (m.dead) {
        this.low.delete(id);
        this.fell.delete(id);
        continue;
      }
      if (!m.aggro) continue;
      const s = this.fell.get(id);
      if (s && m.hp >= m.maxHp * 0.9) this.begins(m, s);
      this.low.set(id, Math.min(this.low.get(id) ?? 1, m.hp / m.maxHp));
    }
  }

  private begins(m: Mob, s: Step): void {
    const id = m.def.id;
    const st = this.g.state;
    this.fell.delete(id);
    m.hp = Math.ceil(m.maxHp * s.from);
    this.stands.get(id)?.(s);
    bus.emit('toast', { text: `${AGAIN[id]!.name} has not mended since the last time`, kind: 'info' });
    if (st.bestTonic()) return;
    st.giveItem(tonicOf(st.save.level), 2);
    bus.emit('toast', { text: 'Two bottles, left where you fell', kind: 'loot' });
  }
}
