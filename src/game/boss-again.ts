// Another try at a great one. Whoever falls to one of them finds it as they
// left it, near enough: a step back from the furthest they had it, not the
// whole of it over again, and two bottles if they have none. Nothing here
// changes anything for whoever does not fall. (Crowe has his own: crowe-room.ts.)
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
  boss_ma_hobb: { name: 'Ma Hobb', steps: [{ past: HOBB_AT.second, from: HOBB_AT.rolls - 0.02 }, { past: HOBB_AT.first, from: HOBB_AT.first + 0.08 }] },
  // (his stones come up again first: the ring is where all the rest of him happens)
  boss_old_thunder: { name: 'Old Thunder', steps: [{ past: THUNDER_AT.draws[0], from: THUNDER_AT.teeth + 0.04 }] },
  boss_deacon: { name: 'The Deacon', steps: [{ past: FALL.at, from: FALL.at + 0.06 }] },
  boss_bess: { name: 'Bess', steps: [{ past: BESS_AT.tears, from: BESS_AT.tears + 0.06 }] },
};

/** Where one stands for the next try who was had down to `low` of its health, or null: from the beginning. */
export function stepBack(id: string, low: number): Step | null {
  return AGAIN[id]?.steps.find((s) => low <= s.past + 0.005) ?? null;
}

export class BossAgain implements System {
  private readonly low = new Map<string, number>();
  private readonly fell = new Map<string, Step>();
  /** What else has to stand as it did, by boss. */
  private readonly stands = new Map<string, (s: Step) => void>();
  constructor(private readonly g: Game) {}

  also(id: string, f: (s: Step) => void): void {
    this.stands.set(id, f);
  }

  update(): void {
    const g = this.g;
    if (g.state.dead) {
      for (const [id, low] of this.low) {
        const s = stepBack(id, low);
        if (s) this.fell.set(id, s);
      }
      this.low.clear();
      return;
    }
    for (const m of g.mobs.list) {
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
