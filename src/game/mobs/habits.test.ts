// Each kind of man is known by one thing he does. Measured on flat ground against a drifter who stands.
import { describe, expect, it } from 'vitest';
import { arena, type Arena } from '../arena.node';
import { ENEMIES } from '../data';
import { getEnemy } from '../data/enemies';
import { habitOf, lookedAt } from './habits';
import type { Mob } from './mob';

interface Row { t: number; d: number; x: number; z: number; v: number; state: string }
/** `id` alone at `z` metres for `s` seconds; he cannot die and nor can they. `each` sees every frame. */
async function watch(id: string, z: number, s: number, each?: (m: Mob, a: Arena, t: number) => void): Promise<{ rows: Row[]; m: Mob; a: Arena }> {
  const a = await arena({ level: 10 });
  a.game.cam.yaw = 0;
  const m = a.foe(id, 0, z);
  m.setAggro(true);
  m.alerted = true;
  const rows: Row[] = [];
  let [px, pz, t] = [m.pos.x, m.pos.z, 0];
  a.run(s, () => {
    a.state.save.hp = a.state.maxHp;
    t += 1 / 60;
    each?.(m, a, t);
    rows.push({ t, d: Math.hypot(m.pos.x - a.player.pos.x, m.pos.z - a.player.pos.z), x: m.pos.x, z: m.pos.z, v: Math.hypot(m.pos.x - px, m.pos.z - pz) * 60, state: m.state });
    [px, pz] = [m.pos.x, m.pos.z];
  });
  return { rows, m, a };
}
/** Share of the frames beyond `far` metres in which he stood. */
const stood = (rows: Row[], far: number): number => {
  const r = rows.filter((q) => q.d > far && q.t > 0.7);
  return r.filter((q) => q.v < 0.3).length / Math.max(1, r.length);
};

describe('habits', () => {
  it('every common man has one, no two with the same weapon in hand have the same, and no boss or named man has any', () => {
    const men = ENEMIES.filter((d) => d.rig === 'humanoid' && ['melee', 'gunner', 'thrower'].includes(d.brain) && !d.boss && !d.elite && !d.rareOf);
    const seen = new Map<string, string>();
    for (const d of men) {
      const h = habitOf(d);
      expect(h, d.id).toBeTruthy();
      expect(seen.get(h!.way), `${d.id} and ${seen.get(h!.way)}`).toBeUndefined();
      seen.set(h!.way, d.id);
    }
    for (const d of ENEMIES) if (d.boss || d.elite) expect(habitOf(d)).toBeNull();
    // the mean one of a kind fights like his kind, and does not run
    expect(habitOf(getEnemy('rustler_foreman')!)).toEqual({ way: 'dart', raves: undefined });
  });

  it('a guard comes halt, step, halt; an acolyte never stops', async () => {
    const guard = stood((await watch('tinplate_guard', 16, 4)).rows, 4);
    expect(guard).toBeGreaterThan(0.15);
    expect(guard).toBeLessThan(0.55);
    expect(stood((await watch('acolyte', 16, 4)).rows, 4)).toBeLessThan(0.05);
  });

  it('a grave robber stands while he is looked at, and comes when he is not', async () => {
    expect(lookedAt(0, 10, 0, 0, 0)).toBe(true);
    expect(lookedAt(0, 10, 0, 0, Math.PI)).toBe(false);
    const seen = await watch('grave_robber', 12, 2.6, (_m, a) => (a.game.cam.yaw = 0));
    const unseen = await watch('grave_robber', 12, 2.6, (_m, a) => (a.game.cam.yaw = Math.PI));
    expect(unseen.rows.at(-1)!.d).toBeLessThan(seen.rows.at(-1)!.d - 2);
    // but he does come
    const end = await watch('grave_robber', 12, 14, (_m, a) => (a.game.cam.yaw = 0));
    expect(Math.min(...end.rows.map((r) => r.d))).toBeLessThan(3);
  });

  it('a rustler cuts and is out of reach again; a cutthroat keeps a lunge away', async () => {
    const r = (await watch('rustler', 6, 16)).rows;
    const out = r.findIndex((q) => q.state === 'out');
    expect(out).toBeGreaterThan(0);
    expect(Math.max(...r.slice(out, out + 100).map((q) => q.d))).toBeGreaterThan(4);
    const c = (await watch('tin_cutthroat', 8, 16)).rows.filter((q) => q.t > 3);
    const mid = c.map((q) => q.d).sort((p, q) => p - q)[c.length >> 1]!;
    expect(mid).toBeGreaterThan(2.2);
    expect(mid).toBeLessThan(5);
  });

  it('with a gun: one runs after his shot, one walks on, one falls back, one stays', async () => {
    const run = (await watch('rustler_gun', 10, 12)).rows;
    expect(run.some((q) => q.state === 'scatter')).toBe(true);
    const on = (await watch('tin_gunhand', 13, 12)).rows;
    expect(on.at(-1)!.d).toBeLessThan(9);
    const stay = (await watch('tinplate_marksman', 20, 12)).rows;
    expect(Math.hypot(stay.at(-1)!.x - stay[0]!.x, stay.at(-1)!.z - stay[0]!.z)).toBeLessThan(1);
    const back = (await watch('tin_rifleman', 8, 5)).rows;
    expect(back.at(-1)!.d).toBeGreaterThan(11);
  });

  it('some have had enough and run, once; a guard and an acolyte do not', async () => {
    for (const [id, runs] of [['rustler', true], ['claim_jumper', true], ['tinplate_guard', false], ['acolyte', false], ['tin_bruiser', false]] as const) {
      let from = -1;
      let turns = 0;
      let was = '';
      let far = 0;
      await watch(id, 5, 14, (m, a, t) => {
        if (t > 3) m.hp = m.maxHp * 0.2;
        if (m.state === 'rout' && was !== 'rout') {
          turns++;
          from = m.dist;
        }
        if (m.state === 'rout') far = Math.max(far, m.dist - from);
        was = m.state;
        void a;
      });
      expect(turns, id).toBe(runs ? 1 : 0);
      if (runs) expect(far, id).toBeGreaterThan(5);
    }
  });

  it('a sapper who runs leaves a stick where he stood, and it is painted a full second first', async () => {
    const a = await arena({ level: 14 });
    const m = a.foe('blast_sapper', 0, 5);
    m.setAggro(true);
    const at: { x: number; z: number; delay: number }[] = [];
    const lay = a.mobs.hazard.bind(a.mobs);
    a.mobs.hazard = (q, h) => {
      at.push({ x: h.x - q.pos.x, z: h.z - q.pos.z, delay: h.delay });
      lay(q, h);
    };
    a.run(6, () => (a.state.save.hp = a.state.maxHp));
    expect(at.length).toBeGreaterThan(0);
    expect(Math.hypot(at[0]!.x, at[0]!.z)).toBeLessThan(0.1);
    expect(at[0]!.delay).toBeGreaterThanOrEqual(1);
  });
});
