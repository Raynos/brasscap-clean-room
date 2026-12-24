// The rustlers come to the farm (quest 2, once the bottles are shot). They have their two camps west of it, 17 and
// 40 m out, and used to stay there: the warning was called, and then for half a minute nothing came, and whoever
// went to look found six men strolling. Now the first three ride in on the warning, and the other three when those are
// nearly done, or a while after. Nothing about it is saved: loaded in the middle, those who are left come again.
import type { Game } from '../game/game';

/** The yard they come to: the middle of it, and how near the drifter must be for them to come (m). */
export const YARD = { x: 142, z: 78 } as const;
export const NEAR = 45;
/** Each camp, and where in the yard it makes for: its ground from then on, so that it does not turn back half way. */
export const PACKS = [
  { camp: 'telegraph_hill.pruitt_rustlers', to: { x: 137, z: 89 } },
  { camp: 'telegraph_hill.road_rustlers', to: { x: 134, z: 75 } },
] as const;
/** The first come this long after the step begins (Amos's warning is at 4.5 s); the others this long after them, at the most. */
export const FIRST = 5;
export const THEN = 26;

export class FarmRaid {
  private t = 0;
  private sent = 0;
  private sentAt = 0;
  private beat = 0;

  /** `on`: quest 2 stands at the step. */
  update(g: Pick<Game, 'mobs' | 'player' | 'terrain'>, on: boolean, dt: number): void {
    if (!on) {
      this.t = this.sent = this.beat = 0;
      return;
    }
    const p = g.player.pos;
    if (Math.hypot(p.x - YARD.x, p.z - YARD.z) > NEAR) return;
    this.t += dt;
    const left = (camp: string): number => g.mobs.list.reduce((n, m) => n + (m.camp === camp && !m.dead ? 1 : 0), 0);
    if (!this.sent && this.t >= FIRST) this.send();
    else if (this.sent === 1 && (this.t - this.sentAt > THEN || (this.t - this.sentAt > 2 && left(PACKS[0].camp) <= 1))) this.send();
    // (called again each second: one who was hushed, or not up yet, comes a little after)
    if ((this.beat -= dt) > 0) return;
    this.beat = 1;
    for (const { camp, to } of PACKS.slice(0, this.sent))
      for (const m of g.mobs.list) {
        if (m.camp !== camp || m.dead || m.aggro) continue;
        m.home.set(to.x, g.terrain.heightAt(to.x, to.z), to.z);
        m.alerted = true;
      }
  }

  private send(): void {
    this.sent++;
    this.sentAt = this.t;
    this.beat = 0;
  }
}
