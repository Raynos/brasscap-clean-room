// A person's hands for the arena (arena.node.ts): late to see a turn, two shots in five wide, one dodge in four
// missed, and slow to read what the glass says to do. The same habits as tools/bots/fight.js `person`, without a
// browser, so a boss's length can be held by a test at every level.
import * as THREE from 'three';
import { input } from '../input';
import type { Arena } from './arena.node';
import type { Mob } from './mobs/mob';

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const _c = new THREE.Vector3();

export interface Person {
  /** Bottles drunk, times it would have died, and the longest stretch with nobody to hit, s. */
  drunk: number;
  deaths: number;
  shots: number;
  tick(): void;
}

/** `goal`: where the line on the glass sends them now, if it does (they take 2.5 s to read it). */
export function person(a: Arena, o: { boss: () => Mob | undefined; goal?: () => { x: number; z: number } | null; seed?: number; tonic?: string; blade?: boolean; room?: { x: number; z: number; r: number }; others?: () => boolean }): Person {
  let rnd = (o.seed ?? 7) * 7919 + 13;
  const rand = (): number => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  const trail: { t: number; x: number; y: number; z: number }[] = [];
  let foe: Mob | null = null;
  let n = 0;
  let side = 1;
  let wide = 0;
  let slow = 0.42;
  let warnT = 0;
  let react = 0.4;
  let rolled = -9;
  let read = 0;
  let healAt = 0;
  let had = 0;
  const P: Person = { drunk: 0, deaths: 0, shots: 0, tick };
  const st = a.state;
  function tick(): void {
    n++;
    const p = a.player.pos;
    const cam = a.cam as unknown as { yaw: number; pitch: number };
    const now = a.g.time as number;
    // (what is gone from the bag: a press while the last one is still going down is not a bottle)
    const left = o.tonic ? st.inv.count(o.tonic) : 0;
    if (left < had) P.drunk++;
    had = left;
    if (st.hp <= 0 || st.dead) {
      P.deaths++;
      st.revive(1);
    }
    let best = 1e9;
    let to: Mob | null = null;
    const boss = o.boss();
    for (const m of a.mobs.list) {
      if (m.dead || m.burrowed || m.invulnerable || (!m.aggro && m !== boss)) continue;
      const d = m.wpos.distanceTo(p) + (m === boss ? (o.others?.() ? 50 : 0) : 5);
      if (d < best) [best, to] = [d, m];
    }
    if (to !== foe) {
      foe = to;
      trail.length = 0;
    }
    if (foe) {
      foe.center(_c);
      trail.push({ t: now, x: _c.x, y: _c.y, z: _c.z });
      while (trail.length > 1 && trail[1]!.t <= now - slow) trail.shift();
      const [t0, t1] = [trail[0]!, trail[Math.min(6, trail.length - 1)]!];
      const on = t1.t > t0.t ? (now - t0.t) / (t1.t - t0.t) : 0;
      const x = t0.x + (t1.x - t0.x) * on;
      const z = t0.z + (t1.z - t0.z) * on;
      const e = a.g.gfx.camera.position as THREE.Vector3;
      const d = Math.max(1, Math.hypot(x - p.x, z - p.z));
      const off = (wide * ((foe.radius ?? 0.5) + 0.8)) / d + (now % 10 < 0.9 ? 1.2 : 0);
      const yaw = Math.atan2(x - e.x, z - e.z) + off;
      const pitch = Math.atan2(t0.y - e.y, Math.hypot(x - e.x, z - e.z));
      const lim = 0.12;
      input.inject.look(-Math.max(-lim, Math.min(lim, wrap(yaw - cam.yaw))), Math.max(-lim, Math.min(lim, pitch - cam.pitch)));
    }
    if (n % 6) return;
    const y = cam.yaw;
    const go = (wx: number, wz: number): void => input.inject.move(-(wx * Math.cos(y) - wz * Math.sin(y)), wx * Math.sin(y) + wz * Math.cos(y));
    let soon = a.mobs.underBlow ? 0.5 : 9;
    for (const m of a.mobs.list) {
      if (m.dead || !m.aggro) continue;
      const t = m.landsIn();
      const far = m.blow && /spit|shot|throw|leap|swoop|charge/.test(m.blow.kind);
      if (t < 0.6 && (far || m.wpos.distanceTo(p) < Math.max((m.def.range || 2) + 2.5, 4))) soon = Math.min(soon, t);
    }
    warnT = soon < 9 ? warnT + 0.1 : 0;
    if (!warnT) react = 0.35 + rand() * 0.15;
    if (soon < 9 && warnT > react && now > rolled + 0.7) {
      rolled = now;
      if (rand() < 0.75) {
        side = -side;
        go(Math.sin(y + (side * Math.PI) / 2), Math.cos(y + (side * Math.PI) / 2));
        a.tap('dodge');
        return;
      }
    }
    if (a.player.mode === 'roll') return;
    if (st.hp < st.maxHp * 0.5 && now > healAt) {
      healAt = now + 1.5;
      if (o.tonic && st.inv.count(o.tonic) > 0) a.tap('heal');
    }
    const goal = o.goal?.() ?? null;
    read = goal ? read + 0.1 : 0;
    if (goal && read > 2.5) {
      const k = Math.hypot(goal.x - p.x, goal.z - p.z);
      if (k > 0.5) go((goal.x - p.x) / k, (goal.z - p.z) / k);
      else input.inject.move(0, 0);
      if (!foe) return;
    }
    if (!foe) return input.inject.move(0, 0);
    const d = foe.wpos.distanceTo(p);
    const gun = (a.combat as unknown as { stance: string }).stance === 'gun';
    if (!gun && !o.blade) return void (n % 30 === 0 && a.tap('ranged'));
    if (!(goal && read > 2.5)) {
      if (rand() < 0.06) side = -side;
      if (o.blade) input.inject.move(0, d > 1.9 ? 0.95 : 0);
      else input.inject.move(side * 0.6, d > 18 ? 0.8 : d < 7 ? -0.8 : 0);
      const k = o.room ? Math.hypot(o.room.x - p.x, o.room.z - p.z) : 0;
      if (o.room && k > o.room.r) go((o.room.x - p.x) / k, (o.room.z - p.z) / k);
    }
    if ((a.combat as unknown as { loading: boolean }).loading || now % 10 < 0.9) return;
    if (o.blade ? d < 3.2 + (foe.radius ?? 0) : n % 24 === 0) {
      a.tap('attack');
      P.shots++;
      wide = rand() < 0.4 ? (rand() < 0.5 ? -1 : 1) : 0;
      slow = 0.35 + rand() * 0.15;
    }
    if (foe === boss && n % 60 === 0) a.tap(n % 120 ? 'skill1' : 'skill2');
  }
  return P;
}
