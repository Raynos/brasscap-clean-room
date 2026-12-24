// Enemy brains: the decisions behind every mob kind, pure logic over the
// MobView contract in ./types.ts. All share one skeleton (idle -> notice ->
// fight -> return home) and differ in how they fight. Windups are the
// telegraph: basic 0.45-0.8 s, heavy 0.9-1.3 s, so a phone player can read
// and roll. brainFor(def) hands out a fresh brain per mob.
import type { EnemyDef } from '../defs';
import { BRASS, QUEEN_LAST } from '../queen-logic';
import { throughLanding } from '../siege-logic';
import { HALL, LAST, LASTS, MEN, NEED, PAR, PIPES, roundsAt, STEP, STEPS } from '../crowe-logic';
import { WARN } from './fair-logic';
import { habitOf, lookedAt, MARCH, MINE, PLOD, RAVES, ROUT, type Habit } from './habits';
import { HOLD_FAR, HOLD_NEAR } from './slots-logic';
import { inVoice, leaveLines, spotLines } from './shouts';
import type { Attack, Hazard, MobBrain, MobView } from './types';

type Fight = (m: MobView, dt: number) => void;
type MeleeAttack = Extract<Attack, { kind: 'melee' }>;
type IdleStyle = 'wander' | 'still' | 'sentry' | 'fly' | 'burrow';

const IDLE = 'idle';
const NOTICE = 'notice';
const RETURN = 'return';

// ------------------------------------------------------------------ small helpers

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function rand(m: MobView, lo: number, hi: number): number {
  return lo + (hi - lo) * m.rng();
}

function chance(m: MobView, p: number): boolean {
  return m.rng() < p;
}

function pick<T>(m: MobView, list: readonly T[]): T {
  return list[Math.min(list.length - 1, Math.floor(m.rng() * list.length))];
}

/** Unit vector from the mob to the player. */
function toPlayer(m: MobView): [number, number] {
  const dx = m.player.x - m.x;
  const dz = m.player.z - m.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) return [Math.sin(m.yaw), Math.cos(m.yaw)];
  return [dx / d, dz / d];
}

function homeDist(m: MobView): number {
  return Math.hypot(m.x - m.homeX, m.z - m.homeZ);
}

function side(m: MobView): number {
  return m.mem.side === -1 ? -1 : 1;
}

/** Flip the strafe side now and then, and whenever a wall stops us. */
function maybeFlip(m: MobView, lo = 1, hi = 2.5): void {
  const mem = m.mem;
  if (m.time >= (mem.flip ?? 0) || (m.blocked && m.time >= (mem.bflip ?? 0))) {
    mem.side = -side(m);
    mem.flip = m.time + rand(m, lo, hi);
    mem.bflip = m.time + 0.5;
  }
}

function approach(m: MobView, speed: number, weave = 0): void {
  const [ux, uz] = toPlayer(m);
  const s = side(m) * weave;
  m.move(ux - uz * s, uz + ux * s, speed);
  m.facePlayer();
}

function retreat(m: MobView, speed: number, weave = 0): void {
  const [ux, uz] = toPlayer(m);
  const s = side(m) * weave;
  m.move(-ux - uz * s, -uz + ux * s, speed);
  m.facePlayer();
}

function strafe(m: MobView, speed: number): void {
  const [ux, uz] = toPlayer(m);
  const s = side(m);
  m.move(-uz * s, ux * s, speed);
  m.facePlayer();
}

/** Run away, facing where we run. */
function flee(m: MobView, speed: number): void {
  const [ux, uz] = toPlayer(m);
  m.move(-ux, -uz, speed);
}

/** Circle the player at radius r: the tangent plus a pull back onto the ring. */
function orbit(m: MobView, r: number, speed: number, facePlayer = true): void {
  const [ux, uz] = toPlayer(m);
  const s = side(m);
  const err = clamp((m.dist - r) / Math.max(1, r * 0.4), -1, 1);
  m.move(-uz * s + ux * err * 1.5, ux * s + uz * err * 1.5, speed);
  if (facePlayer) m.facePlayer();
}

/** Keep between lo and hi metres with line of sight; strafe when in band. */
function holdRange(m: MobView, lo: number, hi: number, speed: number, strafeSpeed: number): void {
  maybeFlip(m);
  if (!m.los || m.dist > hi) approach(m, speed, 0.3);
  // never back out past the leash; sidestep instead
  else if (m.dist < lo && homeDist(m) < m.def.leash * 0.75) retreat(m, speed * 0.85, 0.4);
  else if (strafeSpeed > 0) strafe(m, strafeSpeed);
  else m.facePlayer();
}

/** Free to start an attack (cooldown elapsed, not tied up, target alive). */
function ready(m: MobView): boolean {
  return !m.busy && !m.staggered && !m.player.dead && m.time >= (m.mem.cd ?? 0);
}

/** Start an attack and roll the next cooldown off def.attackEvery. */
function fire(m: MobView, a: Attack, cdScale = 1): boolean {
  if (m.busy || m.staggered || m.player.dead) return false;
  if (!m.attack(a)) return false;
  m.mem.cd = m.time + m.def.attackEvery * cdScale * rand(m, 0.95, 1.25);
  m.mem.atk = (m.mem.atk ?? 0) + 1;
  return true;
}

/** A combo follow-up: no new cooldown. */
function follow(m: MobView, a: Attack): boolean {
  if (m.busy || m.staggered || m.player.dead) return false;
  return m.attack(a);
}

function say(m: MobView, lines: readonly string[], p = 1, gap = 5): void {
  if (!lines.length || m.time < (m.mem.barkAt ?? 0) || !chance(m, p)) return;
  const mine = inVoice(lines, m);
  if (!mine.length) return;
  m.bark(pick(m, mine));
  m.mem.barkAt = m.time + gap;
}

/** To pass the time: each of `lines` once in a fight (his memory goes with it), and then no more. True: one was said. */
function preach(m: MobView, lines: readonly string[]): boolean {
  const said = m.mem.said ?? 0;
  const left = lines.flatMap((_, i) => (said & (1 << i) ? [] : [i]));
  if (!left.length || m.time < (m.mem.barkAt ?? 0)) return false;
  const i = pick(m, left);
  m.mem.said = said | (1 << i);
  m.bark(lines[i]!);
  m.mem.barkAt = m.time + 3;
  return true;
}

function swing(anim: string, windup: number, recover: number, reach: number, arc: number, mult: number, extra: Partial<MeleeAttack> = {}): MeleeAttack {
  return { kind: 'melee', anim, windup, recover, reach, arc, mult, ...extra };
}

interface Move {
  a: Attack;
  w: number;
  /** Start only from at least / at most this far. */
  min?: number;
  max: number;
}

function choose(m: MobView, moves: readonly Move[]): Attack | null {
  const ok = moves.filter((mv) => mv.w > 0 && m.dist <= mv.max && m.dist >= (mv.min ?? 0));
  if (!ok.length) return null;
  let total = 0;
  for (const mv of ok) total += mv.w;
  let r = m.rng() * total;
  for (const mv of ok) {
    r -= mv.w;
    if (r <= 0) return mv.a;
  }
  return ok[ok.length - 1].a;
}

/** Phase by health: 1 + how many thresholds hpFrac has dropped below. Fires each step once. */
function bossPhase(m: MobView, at: readonly number[], lines: readonly string[], onPhase?: (m: MobView, p: number) => void): number {
  let p = 1;
  for (const t of at) if (m.hpFrac < t) p++;
  const cur = m.mem.phase ?? 0;
  for (let n = cur + 1; n <= p; n++) {
    m.mem.phase = n;
    m.script('boss:phase', n);
    if (lines[n - 1]) m.bark(lines[n - 1]);
    m.mem.barkAt = m.time + 4;
    onPhase?.(m, n);
  }
  return Math.max(cur, p);
}

function ring(m: MobView, cx: number, cz: number, r: number, n: number, h: Omit<Hazard, 'x' | 'z'>, delayStep = 0): void {
  const a0 = m.rng() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2;
    m.hazard({ ...h, x: cx + Math.sin(a) * r, z: cz + Math.cos(a) * r, delay: h.delay + delayStep * i });
  }
}

/** Scatter n hazards within r of the player (the first right on them). */
function scatter(m: MobView, r: number, n: number, h: Omit<Hazard, 'x' | 'z'>, delayStep = 0.15): void {
  for (let i = 0; i < n; i++) {
    const a = m.rng() * Math.PI * 2;
    const d = i === 0 ? 0 : rand(m, r * 0.35, r);
    m.hazard({ ...h, x: m.player.x + Math.sin(a) * d, z: m.player.z + Math.cos(a) * d, delay: h.delay + delayStep * i });
  }
}

const rare = (d: EnemyDef): boolean => !!d.rareOf || !!d.elite;

// ------------------------------------------------------------------ the shared skeleton

interface Spec {
  fight: Fight;
  /** First fight state. */
  start: string;
  idle: IdleStyle;
  /** Spotting barks. */
  barks: readonly string[];
  /** Flyers: altitude to hold. */
  alt?: number;
  /** Bark once on notice (the snake's rattle). */
  warn?: string;
  setup?: (m: MobView) => void;
  /** A boss who fights on his own ground: stuck out of their sight he is put back on it, and does not mend. */
  stays?: boolean;
  /** Entering the fight (after setState(start)). */
  onFight?: (m: MobView) => void;
  onReturn?: (m: MobView) => void;
  /** What this kind does that no other does (habits.ts). */
  habit?: Habit | null;
}

const KEEP = new Set(['ready', 'off', 'alt', 'letGo', 'struck', 'mend']);
/** Seconds after it has let go before anything but a hurt brings it back: at the edge of its ground it came and went. */
const LET_GO = 6;
/** Running home and struck by somebody this near (or in range of its gun), it turns on them for STAND seconds. */
const TURNS_AT = 6;
const STAND = 8;
/** ...but not further than this many leashes from home: from there it only runs. */
const TOO_FAR = 2;
/** It mends once it is home and nobody has struck it for this long. */
const MENDS = 5;
/** A boss gives a fight up, and mends, only once the player is dead or this far off (or out of its sight, if that is further). */
const GONE = 40;

class Core implements MobBrain {
  constructor(private readonly s: Spec) {}

  init(m: MobView): void {
    this.setup(m);
  }

  think(m: MobView, dt: number): void {
    if (m.mem.ready !== 1) this.setup(m);
    // The Lazy K's firing line has no player target until called into the fight.
    if (m.mem.siegeHold) return faceHome(m);
    if (m.mem.siegeRun && !m.busy) return m.move(m.mem.escapeX, m.mem.escapeZ, m.def.speed);
    switch (m.state) {
      case IDLE:
      case NOTICE:
        if (m.state === IDLE) this.idle(m);
        else this.notice(m);
        // spotted this frame: start fighting at once
        if (m.state !== IDLE && m.state !== NOTICE) {
          if (waiting(m)) holdOff(m);
          else this.s.fight(m, dt);
        }
        return;
      case RETURN:
        this.goHome(m);
        return;
      default:
        if (this.shouldLeash(m)) {
          startReturn(m, this.s);
          return;
        }
        if (m.los || (m.def.boss && m.hurt > 0)) m.mem.seen = m.time;
        else if (this.s.stays && m.blocked && !m.busy && homeDist(m) > 2 && m.time - (m.mem.seen ?? m.time) > 7) {
          m.putHome();
          m.mem.seen = m.time;
        }
        if (this.routs(m)) return;
        if (waiting(m)) holdOff(m);
        else this.s.fight(m, dt);
    }
  }

  /** He has had enough: he turns and runs a little way, once, and then has it out. */
  private routs(m: MobView): boolean {
    const at = this.s.habit?.breaks ?? 0;
    const mem = m.mem;
    if (m.state === 'rout') {
      if (m.staggered) return true;
      flee(m, m.def.speed);
      if (m.stateTime < ROUT && !(m.blocked && m.stateTime > 0.5) && homeDist(m) < m.def.leash * 0.9) return true;
      m.setState(this.s.start);
      mem.cd = Math.max(mem.cd ?? 0, m.time + 0.5);
      return false;
    }
    if (m.hpFrac >= at || mem.broke === 1 || m.busy || m.staggered || mem.siegeGate || m.player.dead) return false;
    mem.broke = 1;
    m.setState('rout');
    return true;
  }

  private setup(m: MobView): void {
    m.mem.ready = 1;
    m.mem.off = m.rng();
    m.mem.side = chance(m, 0.5) ? 1 : -1;
    m.setState(IDLE);
    this.s.setup?.(m);
  }

  private idle(m: MobView): void {
    this.idleMove(m);
    if (m.mem.mend === 1 && m.hurt <= 0 && m.time - (m.mem.struck ?? -99) > MENDS) {
      delete m.mem.mend;
      m.heal(1);
    }
    if (m.player.dead) return;
    if (m.hurt > 0) {
      m.alert(rand(m, 12, 16));
      this.enterFight(m);
    } else if (m.time < (m.mem.letGo ?? 0)) {
      return;
    } else if (m.alerted) {
      this.beginNotice(m, false);
    } else if (m.los && m.dist <= m.def.sight) {
      this.beginNotice(m, true);
    }
  }

  private idleMove(m: MobView): void {
    const mem = m.mem;
    const sp = m.def.speed;
    switch (this.s.idle) {
      case 'still':
        return;
      case 'burrow':
        if (!m.burrowed && !m.busy) m.burrow(true);
        return;
      case 'sentry':
        if (homeDist(m) > 1) m.moveTo(m.homeX, m.homeZ, sp * 0.4, 0.8);
        else faceHome(m);
        return;
      case 'fly': {
        m.setAltitude(mem.alt || this.s.alt || 7);
        const dx = m.x - m.homeX;
        const dz = m.z - m.homeZ;
        const d = Math.hypot(dx, dz) || 1;
        const err = clamp((d - 5) / 3, -1, 1);
        turnBack(m);
        const s = side(m);
        m.move((-dz / d) * s - (dx / d) * err, (dx / d) * s - (dz / d) * err, sp * 0.35);
        return;
      }
      case 'wander':
        if (m.time >= (mem.wt ?? 0)) {
          const a = m.rng() * Math.PI * 2;
          const r = rand(m, 1, 4);
          mem.wx = m.homeX + Math.sin(a) * r;
          mem.wz = m.homeZ + Math.cos(a) * r;
          mem.wt = m.time + rand(m, 4, 8);
          mem.wgo = chance(m, 0.6) ? 1 : 0;
        }
        if (mem.wgo === 1) {
          if (m.moveTo(mem.wx, mem.wz, sp * 0.3, 0.4) || m.blocked) mem.wgo = 0;
        }
        return;
    }
  }

  private beginNotice(m: MobView, spotted: boolean): void {
    m.mem.nd = rand(m, 0.3, 0.6);
    m.mem.spot = spotted ? 1 : 0;
    m.setState(NOTICE);
    if (this.s.warn && m.mem.warned !== 1) {
      m.bark(this.s.warn);
      m.mem.warned = 1;
      m.mem.barkAt = m.time + 3;
    } else if (spotted) {
      say(m, this.s.barks, 0.4);
    }
  }

  private notice(m: MobView): void {
    if (m.player.dead) {
      m.setState(IDLE);
      return;
    }
    m.facePlayer();
    if (this.s.idle === 'fly') m.setAltitude(m.mem.alt || this.s.alt || 7);
    if (m.hurt > 0 || m.stateTime >= m.mem.nd) {
      if (m.mem.spot === 1 || m.hurt > 0) m.alert(rand(m, 12, 16));
      this.enterFight(m);
    }
  }

  private enterFight(m: MobView): void {
    const mem = m.mem;
    m.setAggro(true);
    // stagger first swings across a group with the per-mob offset
    mem.cd = m.time + 0.2 + (mem.off * 0.7 + m.rng() * 0.3) * m.def.attackEvery;
    mem.seen = m.time;
    delete mem.mend;
    mem.flip = m.time + rand(m, 1, 2.5);
    m.setState(this.s.start);
    this.s.onFight?.(m);
  }

  private shouldLeash(m: MobView): boolean {
    if (m.player.dead || m.calledHome) return true;
    if (homeDist(m) > m.def.leash) return m.time >= (m.mem.stand ?? 0);
    // lost them: no sight for a long while and out of range
    const lost = m.time - (m.mem.seen ?? m.time);
    if (lost > 12 && m.dist > (m.def.boss ? Math.max(GONE, m.def.sight) : m.def.sight)) return true;
    // or near, and no way to them: off the lip of a shelf it cannot climb back up
    return lost > 20 && m.blocked && !m.burrowed;
  }

  /** A foe that has broken off can be hurt and killed all the way. True if it has turned to fight once more. */
  private turns(m: MobView): boolean {
    if (m.def.boss || m.hurt <= 0) return false;
    m.mem.struck = m.time;
    if (m.player.dead || m.calledHome || m.dist > Math.max(TURNS_AT, m.def.range) || homeDist(m) > m.def.leash * TOO_FAR) return false;
    this.enterFight(m);
    m.mem.stand = m.time + STAND;
    return true;
  }

  private goHome(m: MobView): void {
    if (this.turns(m)) return;
    if (this.s.idle === 'fly') m.setAltitude(m.mem.alt || this.s.alt || 7);
    const arrived = m.moveTo(m.homeX, m.homeZ, m.def.speed * 1.35, 0.8);
    if (!arrived && m.stateTime < (m.blocked ? 6 : 25)) return;
    // (no way back on foot: nobody can get at it down there, so it is put back)
    if (!arrived) m.putHome();
    m.setInvulnerable(false);
    // a boss who was drawn off his ground, or shut off from them by a wall, is as hurt as he was
    // and in the same fight: nothing mended, nothing said twice
    if (m.def.boss && m.mem.over !== 1 && !m.player.dead && !m.calledHome && m.dist <= Math.max(GONE, m.def.sight)) {
      this.enterFight(m);
      return;
    }
    if (m.def.boss) m.heal(1);
    else m.mem.mend = 1;
    m.setAggro(false);
    faceHome(m);
    m.mem.letGo = m.time + LET_GO;
    for (const k of Object.keys(m.mem)) if (!KEEP.has(k)) delete m.mem[k];
    m.mem.side = chance(m, 0.5) ? 1 : -1;
    m.setState(IDLE);
  }
}

/** Roused but without an attack slot (slots-logic.ts): a boss never waits. */
function waiting(m: MobView): boolean {
  return m.slot === false && !m.def.boss;
}

/**
 * No slot: hang back HOLD_NEAR to HOLD_FAR off, facing the drifter, drifting
 * slowly round, and step in when a slot frees. Nothing is thrown or fired.
 */
function holdOff(m: MobView): void {
  const mem = m.mem;
  if (mem.siegeGate && throughLanding(m)) return;
  mem.hr ??= rand(m, HOLD_NEAR + 1, HOLD_FAR - 1);
  if (m.busy || m.staggered) return;
  const d = m.def;
  if (d.brain === 'snake') {
    // a snake does not come out to wait: it coils where it is
    m.facePlayer();
    return;
  }
  if (d.rig === 'flyer') m.setAltitude(Math.min(mem.alt || 7, FIGHT_ALT));
  if (d.brain === 'wyrm' && !m.burrowed) m.burrow(true);
  maybeFlip(m, 2.5, 5);
  const off = Math.abs(m.dist - mem.hr);
  orbit(m, mem.hr, d.speed * (off > 3 ? 0.75 : 0.22));
}

function faceHome(m: MobView): void {
  m.face(m.homeX + Math.sin(m.homeYaw) * 5, m.homeZ + Math.cos(m.homeYaw) * 5);
}

function startReturn(m: MobView, s: Spec): void {
  // (only a boss cannot be hurt on the way: anything else runs with its back to them, and pays for it)
  if (m.def.boss) {
    m.setInvulnerable(true);
    // (once dead, they are up again somewhere else before he is home)
    m.mem.over = m.player.dead || m.calledHome ? 1 : 0;
  } else if (m.def.rig === 'humanoid' && !m.player.dead) say(m, leaveLines(m.def), 0.5, 0);
  m.setState(RETURN);
  s.onReturn?.(m);
}

// ------------------------------------------------------------------ melee

function meleeMoves(d: EnemyDef): Move[] {
  const r = d.range;
  switch (d.weapon) {
    case 'knife':
      return [
        { a: swing('slash', 0.45, 0.35, r, 100, 0.7), w: 3, max: r + 0.2 },
        { a: swing('stab', 0.55, 0.55, r, 40, 1.0, { lunge: 2.2 }), w: 2, min: r * 0.6, max: r + 2.2 },
      ];
    case 'sabre':
      return [
        { a: swing('slash', 0.55, 0.45, r, 150, 1.0), w: 3, max: r + 0.2 },
        { a: swing('stab', 0.6, 0.55, r, 40, 1.1, { lunge: 2 }), w: 2, min: r * 0.6, max: r + 2 },
        { a: swing('heavy', 0.95, 0.75, r, 90, 1.6, { knockback: 4 }), w: 1, max: r + 0.2 },
      ];
    case 'pick':
      return [
        { a: swing('stab', 0.5, 0.4, r, 50, 0.8), w: 2, max: r + 0.2 },
        { a: swing('slash', 0.65, 0.5, r, 110, 1.0), w: 2, max: r + 0.2 },
        { a: swing('heavy', 1.0, 0.85, r, 60, 1.7, { knockback: 4, lunge: 0.8 }), w: 1.5, max: r + 0.8 },
      ];
    case 'hatchet':
      return [
        { a: swing('slash', 0.45, 0.35, r, 100, 0.7), w: 3, max: r + 0.2 },
        { a: swing('heavy', 0.6, 0.5, r, 60, 1.1, { lunge: 1.8 }), w: 2, min: r * 0.5, max: r + 1.8 },
        { a: swing('whirl', 0.75, 0.6, r * 1.1, 360, 1.0), w: 1, max: r * 1.1 },
      ];
    case 'maul':
      return [
        { a: swing('slash', 0.8, 0.6, r, 140, 1.0, { armored: true }), w: 2, max: r + 0.2 },
        { a: swing('heavy', 1.1, 0.9, r, 60, 1.7, { knockback: 6, armored: true, lunge: 0.6 }), w: 2, max: r + 0.6 },
        { a: { kind: 'aoe', anim: 'slam', windup: 1.25, recover: 1.0, radius: r + 0.8, mult: 1.5, at: 'self', knockback: 7, armored: true }, w: 1, max: r + 0.4 },
      ];
    default:
      return [
        { a: swing('slash', 0.5, 0.4, r, 90, 0.9), w: 3, max: r + 0.2 },
        { a: swing('heavy', 0.95, 0.75, r, 70, 1.5, { knockback: 3 }), w: 1, max: r + 0.2 },
      ];
  }
}

function meleeFight(moves: Move[], habit: Habit | null): Fight {
  const way = habit?.way;
  return (m, dt) => {
    const mem = m.mem;
    const r = m.def.range;
    const sp = m.def.speed * (m.hpFrac < (habit?.raves ?? 0) ? RAVES : 1);
    if (m.attackEnded) afterBlow(m, way);
    if (m.busy || m.staggered) return;
    if (mem.siegeGate && throughLanding(m)) {
      // Keep the usual blade and cooldown, but no sidestep on a plank.
      if (m.dist <= r && ready(m) && m.los) {
        const a = choose(m, moves);
        if (a) fire(m, a);
      }
      return;
    }
    switch (m.state) {
      case 'circle':
        maybeFlip(m, 1.5, 3);
        orbit(m, r * 1.8, sp * 0.55);
        if (m.stateTime >= mem.ct) m.setState('close');
        return;
      case 'backstep':
        retreat(m, sp * 0.7);
        if (m.stateTime >= mem.bt) m.setState('close');
        return;
      case 'out':
        // out of reach, and round: a dart at a run, a prowler backing off with his point on them
        if (way === 'prowl') {
          if (m.dist < r + 1.2) retreat(m, sp * 0.8, 0.4);
          else orbit(m, r + 1.6, sp * 0.42);
        } else orbit(m, r + 3, sp, m.dist > r + 2);
        if (m.stateTime >= mem.ct || m.blocked) m.setState('close');
        return;
      default: {
        // in a crowd, now and then hang back before stepping in
        if (!way && m.allies >= 2 && m.time >= (mem.hang ?? 0) && m.dist < r * 3) {
          mem.hang = m.time + rand(m, 3, 6);
          if (chance(m, 0.5)) {
            m.setState('circle');
            mem.ct = rand(m, 1, 2);
            return;
          }
        }
        if (ready(m) && m.los) {
          const a = choose(m, moves);
          if (a && fire(m, a)) return;
        }
        comeOn(m, way, r, sp, dt);
      }
    }
  };
}

/** What he does with himself when his blow is spent. */
function afterBlow(m: MobView, way: Habit['way'] | undefined): void {
  const mem = m.mem;
  switch (way) {
    case 'dart':
      m.setState('out');
      mem.side = chance(m, 0.5) ? 1 : -1;
      mem.ct = rand(m, 0.9, 1.6);
      return;
    case 'prowl':
      m.setState('out');
      mem.ct = rand(m, 1, 1.5);
      return;
    case 'feint':
      mem.feinted = 0;
      m.setState('close');
      return;
    case 'creep':
    case 'rush':
    case 'plod':
    case 'march':
      m.setState('close');
      return;
    default:
      if (chance(m, 0.35)) {
        m.setState('backstep');
        mem.bt = rand(m, 0.3, 0.55);
      } else if (m.allies >= 2 && chance(m, 0.35)) {
        m.setState('circle');
        mem.ct = rand(m, 1, 2);
      }
  }
}

/** How he comes, while there is no blow to strike. */
function comeOn(m: MobView, way: Habit['way'] | undefined, r: number, sp: number, dt: number): void {
  const mem = m.mem;
  const near = m.dist <= r * 0.9;
  switch (way) {
    case 'prowl':
      // (a lunge is good from r + 2: the ring is just inside that)
      maybeFlip(m, 3, 5);
      if (m.dist > r + 3.5) approach(m, sp, 0);
      else orbit(m, r + 1.5, sp * 0.42);
      return;
    case 'creep': {
      // he stops when they look round, for as long as his patience lasts, and then comes a few steps anyway
      const p = m.player;
      const seen = p.facing !== undefined && m.dist > r * 1.4 && m.dist < 14 && lookedAt(m.x, m.z, p.x, p.z, p.facing);
      if (!seen) mem.still = 0;
      else mem.still = (mem.still ?? 0) + dt;
      if (seen && mem.still! % 2.8 < 1.4) return m.facePlayer();
      if (near) strafe(m, sp * 0.25);
      else approach(m, sp * (seen ? 0.6 : 1.3), 0);
      return;
    }
    case 'plod':
      mem.behind = m.dist > PLOD.far ? (mem.behind ?? 0) + dt : m.dist > r + 1 && mem.behind! > PLOD.after ? mem.behind! : 0;
      if (near) m.facePlayer();
      else approach(m, sp * (mem.behind! > PLOD.after ? PLOD.run : PLOD.walk), 0);
      return;
    case 'march':
      if (near || (m.time + mem.off) % (MARCH.step + MARCH.halt) > MARCH.step) m.facePlayer();
      else approach(m, sp * MARCH.pace, 0);
      return;
    case 'rush':
      if (near) m.facePlayer();
      else approach(m, sp, 0);
      return;
    case 'feint':
      if (mem.feinted !== 1 && m.dist < r + 1.4) {
        mem.feinted = 1;
        mem.bt = 0.5;
        m.setState('backstep');
        return;
      }
      if (near) strafe(m, sp * 0.35);
      else approach(m, sp, 0.25);
      return;
    default:
      maybeFlip(m, 1.5, 3);
      if (!near) approach(m, sp, m.dist < r * 3 ? (way === 'dart' ? 0.6 : 0.25) : 0);
      else strafe(m, sp * 0.35);
  }
}

// ------------------------------------------------------------------ gunner

function gunShot(m: MobView): Attack {
  switch (m.def.weapon) {
    case 'lever':
      return { kind: 'shot', windup: 0.85, recover: 0.6, shots: chance(m, 0.35) ? 2 : 1, interval: 0.55, spread: 2, mult: 1.0 };
    case 'coachgun':
      return { kind: 'shot', windup: 0.75, recover: 0.9, shots: rare(m.def) && chance(m, 0.5) ? 2 : 1, interval: 0.4, spread: 9, pellets: 6, mult: 1.6 };
    case 'buffalo':
      // (the spot is painted, and the aim stops, a whole warning before the ball comes: it was 0.45 s)
      return { kind: 'shot', windup: 1.35, recover: 0.9, shots: 1, interval: 0, spread: 0.6, mult: 1.9, sight: WARN };
    case 'revolvers':
      return { kind: 'shot', windup: 0.6, recover: 0.5, shots: 3, interval: 0.28, spread: 4, mult: 0.7 };
    default:
      return { kind: 'shot', windup: 0.65, recover: 0.5, shots: 1, interval: 0, spread: 3, mult: 1.0 };
  }
}

const PISTOL_WHIP = swing('slash', 0.5, 0.45, 2.2, 90, 0.8, { knockback: 3 });

/** Point-blank answer for anyone holding a gun: crack them with it. */
function pistolWhip(m: MobView): boolean {
  if (m.dist >= 2.5 || !m.los || m.busy || m.staggered || m.time < (m.mem.wcd ?? 0)) return false;
  if (!follow(m, PISTOL_WHIP)) return false;
  m.mem.wcd = m.time + 2.2;
  return true;
}

const gunnerFight = (way: Habit['way'] | undefined): Fight => (m) => {
  const mem = m.mem;
  const w = m.def.weapon;
  const r = m.def.range;
  const sp = m.def.speed;
  const buffalo = w === 'buffalo';
  const hi = way === 'press' ? 6 : w === 'coachgun' ? Math.min(r * 1.1, 8.5) : r * 1.2;
  const maxFire = w === 'coachgun' ? 9 : r * 1.3;
  if (m.attackEnded) {
    if (m.lastAttack === 'melee') {
      mem.bt = 0.8;
      m.setState('backstep');
    } else if (m.lastAttack === 'shot') {
      if (way === 'scatter') {
        mem.side = -side(m);
        m.setState('scatter');
      } else if (way === 'advance' && m.dist > 6) m.setState('advance');
      else if (way === 'press') {
        mem.bt = 1.4;
        m.setState('backstep');
      } else if (buffalo && way !== 'hold') {
        // a marksman never fires twice from the same spot
        const a = m.rng() * Math.PI * 2;
        const d = Math.min(6, m.def.leash * 0.5);
        mem.rx = m.homeX + Math.sin(a) * rand(m, 2, d);
        mem.rz = m.homeZ + Math.cos(a) * rand(m, 2, d);
        m.setState('relocate');
      }
    }
  }
  if (m.busy || m.staggered) return;
  if (pistolWhip(m)) return;
  switch (m.state) {
    case 'backstep':
      retreat(m, sp * (way === 'press' ? 0.75 : 1), 0.3);
      if (m.stateTime > (mem.bt ?? 0.8)) m.setState('hold');
      return;
    case 'scatter': {
      // his back half turned, and his feet under him
      const [ux, uz] = toPlayer(m);
      m.move(-uz * side(m) - ux * 0.15, ux * side(m) - uz * 0.15, sp);
      if (m.stateTime > 1.1 || m.blocked) m.setState('hold');
      return;
    }
    case 'advance':
      approach(m, sp * 0.45, 0);
      if (m.stateTime > 1.3 || m.dist < 6) m.setState('hold');
      return;
    case 'relocate':
      if (m.moveTo(mem.rx, mem.rz, sp, 0.7) || m.stateTime > 3 || m.blocked) m.setState('hold');
      else return;
      break;
  }
  if (ready(m) && m.los && m.dist <= maxFire && m.dist >= 2.5) {
    if (fire(m, gunShot(m))) return;
  }
  // (he stood three seconds for every two steps, like any other: he is the one who keeps on coming)
  if (way === 'advance' && m.los && m.dist > 6 && m.dist <= hi) return approach(m, sp * 0.3, 0);
  const still = buffalo || way === 'plant' || way === 'advance';
  holdRange(m, way === 'plant' ? r * 0.5 : way === 'hold' || way === 'advance' ? 5 : r * 0.4, hi, sp, still ? 0 : sp * 0.55);
};

// ------------------------------------------------------------------ thrower

const throwerFight = (way: Habit['way'] | undefined): Fight => (m) => {
  const mem = m.mem;
  const sp = m.def.speed;
  if (m.attackEnded && m.lastAttack === 'melee') m.setState('flee');
  if (m.busy || m.staggered) return;
  if (m.state === 'flee') {
    flee(m, sp);
    if (m.stateTime >= (mem.ft ?? 1.4) || homeDist(m) > m.def.leash * 0.8) m.setState('hold');
    return;
  }
  if (pistolWhip(m)) return;
  if (m.dist < 7 && m.time >= (mem.fcd ?? 0)) {
    mem.ft = rand(m, 1.2, 1.8);
    mem.fcd = m.time + 4;
    m.setState('flee');
    if (way === 'mine' && m.time >= (mem.mine ?? 0) && m.los) {
      // (painted on the ground as every blast is, and it is at his feet, not theirs)
      mem.mine = m.time + MINE.every;
      m.hazard({ kind: 'blast', x: m.x, z: m.z, radius: MINE.radius, delay: MINE.delay, mult: 0.9, knockback: 6 });
    }
    return;
  }
  if (ready(m) && m.los && m.dist >= 5 && m.dist <= 24) {
    const multi = rare(m.def) && chance(m, 0.3);
    const a: Extract<Attack, { kind: 'throw' }> = { kind: 'throw', windup: 0.8, recover: 0.7, fuse: 1.6, radius: 4.5, mult: multi ? 0.8 : 1.0 };
    if (multi) {
      a.count = chance(m, 0.5) ? 2 : 3;
      a.scatter = 3;
    }
    if (fire(m, a)) return;
  }
  holdRange(m, 12, 20, sp, sp * 0.4);
};

/** What he is called for: whoever comes to him goes back where they came from. */
const MULE_KICK = swing('heavy', 0.7, 1.1, 2.6, 80, 1.1, { knockback: 10 });

/**
 * Mule-Kick Malone: powder in a round of three, and then his hands are empty.
 * Sticks thrown wide of the drifter; a train of powder that goes off a pace at
 * a time from his boots to theirs and past them (get off the line); one stick
 * cut short. After the short one he has to roll new ones, which is the time to
 * go to him. Under half his health the train runs twice, the second at where
 * they went.
 */
const maloneFight: Fight = (m) => {
  const mem = m.mem;
  const sp = m.def.speed;
  if (m.busy || m.staggered) return;
  // the second train of a pair
  if (mem.again && m.time >= mem.again) {
    mem.again = 0;
    if (m.los) powderTrain(m);
    return;
  }
  if (m.dist < 2.6 && m.los && m.time >= (mem.wcd ?? 0) && follow(m, MULE_KICK)) {
    mem.wcd = m.time + 3;
    return;
  }
  // rolling new sticks: he backs off no faster than a walk
  if (m.time < (mem.empty ?? 0)) return retreat(m, sp * 0.3);
  if (ready(m) && m.los && m.dist >= 3 && m.dist <= 26) {
    const turn = (mem.turn ?? 0) % 3;
    if (turn === 1) {
      powderTrain(m);
      if (m.hpFrac < 0.5) mem.again = m.time + 1.5;
      mem.turn = 2;
      mem.cd = m.time + m.def.attackEvery;
      return;
    }
    const a: Attack = turn === 0
      ? { kind: 'throw', windup: 0.8, recover: 0.6, fuse: 1.6, radius: 4, mult: 0.9, count: 3, scatter: 4 }
      : { kind: 'throw', windup: 1.0, recover: 0.8, fuse: 1.0, radius: 4, mult: 1.2 };
    if (fire(m, a)) {
      mem.turn = turn + 1;
      if (turn === 2) mem.empty = m.time + 5;
    }
    return;
  }
  holdRange(m, 8, 16, sp, sp * 0.45);
};

/** From his boots to where they stand and two steps past it, each a sixth of a second after the last. */
function powderTrain(m: MobView): void {
  const [x, z] = [m.player.x - m.x, m.player.z - m.z];
  const d = Math.hypot(x, z) || 1;
  const n = clamp(Math.ceil((d + 3) / 2.4), 3, 11);
  for (let i = 1; i <= n; i++) m.hazard({ kind: 'blast', x: m.x + (x / d) * 2.4 * i, z: m.z + (z / d) * 2.4 * i, radius: 1.7, delay: 1.1 + i * 0.16, mult: 1.2, knockback: 6 });
}

// ------------------------------------------------------------------ rider

const riderFight: Fight = (m) => {
  const mem = m.mem;
  const r = m.def.range;
  const sp = m.def.speed;
  if (m.attackEnded && m.lastAttack === 'charge') {
    mem.side = -side(m);
    m.setState('gallop');
  }
  if (m.state === 'charge') {
    if (m.busy) return;
    m.setState('gallop');
  }
  if (m.blocked && m.time >= (mem.bflip ?? 0)) {
    mem.side = -side(m);
    mem.bflip = m.time + 1;
  }
  mem.chargeAt ??= m.time + rand(m, 6, 10);
  if (m.state === 'peel') {
    // swing wide to get a run-up, then turn and ride them down
    const [ux, uz] = toPlayer(m);
    const s = side(m);
    m.move(-ux * 0.8 - uz * s, -uz * 0.8 + ux * s, sp);
    if (m.stateTime >= (mem.pt ?? 1)) {
      if (!m.busy && !m.staggered && m.los && m.dist >= 8 && !m.player.dead) {
        const cs = sp * 1.1;
        const a: Attack = { kind: 'charge', windup: 0.8, recover: 0.9, speed: cs, seconds: clamp((m.dist + 10) / cs, 1, 3), width: 2.2, mult: 1.4, knockback: 8 };
        if (fire(m, a)) {
          m.setState('charge');
          return;
        }
      }
      if (m.stateTime > 3) m.setState('gallop');
    }
    return;
  }
  // gallop: never stand still, shoot from the saddle
  orbit(m, r, sp, false);
  if (m.staggered) return;
  if (m.time >= mem.chargeAt && !m.busy && m.dist <= r * 1.6) {
    mem.chargeAt = m.time + rand(m, 9, 14);
    mem.pt = rand(m, 0.8, 1.2);
    m.setState('peel');
    return;
  }
  if (ready(m) && m.los && m.dist <= r * 1.5) {
    fire(m, { kind: 'shot', windup: 0.6, recover: 0.4, shots: 2, interval: 0.45, spread: 3.5, mult: 0.8, mobile: true });
  }
};

/** Lou on his feet: seconds before he whistles, and how fast he backs off. */
const WHISTLES = 6;
const ON_FOOT = 4.4;
/** He circles further off than a rope goes: when it is time for the loop he rides in for it. */
function closeIn(m: MobView): boolean {
  if (m.state !== 'gallop' || m.time < (m.mem.ropeAt ?? Infinity) || m.dist < 15 || m.dist >= 30 || m.blocked || m.player.mounted || m.staggered) return false;
  orbit(m, 11, m.def.speed, false);
  return true;
}
const LOU_THROWN = ['57.01', '57.02'];

/**
 * Lariat Lou does with a rope what the drifter does with theirs. In the saddle
 * he circles, shoots, rides them down, and now and then throws a loop: whoever
 * it finds goes along behind the horse until they roll out of it. Twice he
 * comes out of the saddle by what he has taken, and any time a lariat finds
 * him: then he is a man on foot with a rifle and one more loop to throw until the
 * horse comes to his whistle. The more he is hurt the oftener the loop comes,
 * and whoever it has just dragged he turns and rides down.
 */
const LOOP: readonly (readonly [number, number])[] = [[9, 13], [7, 9], [5, 7]];
const loop: Extract<Attack, { kind: 'rope' }> = { kind: 'rope', windup: 1.1, fly: 0.45, drag: 1.8, pull: 6, recover: 0.8, mult: 0.5 };
const louFight: Fight = (m, dt) => {
  const mem = m.mem;
  const spills = m.hpFrac < 0.33 ? 2 : m.hpFrac < 0.66 ? 1 : 0;
  if (!m.afoot && spills > (mem.spills ?? 0) && !m.staggered) {
    mem.spills = spills;
    m.unseat?.();
    say(m, [LOU_THROWN[spills - 1]!], 1, 0);
    return;
  }
  if (m.afoot) {
    // (off by a rope: that counts as the spill he was near)
    mem.spills = Math.max(mem.spills ?? 0, spills);
    mem.footAt ??= m.time;
    if (m.busy || m.staggered) return;
    if (mem.footRope !== 1 && m.los && m.dist > 4 && m.dist < 15 && fire(m, { ...loop })) {
      mem.footRope = 1;
      return;
    }
    if (m.time - mem.footAt > WHISTLES) {
      if (mem.called !== 1) {
        mem.called = 1;
        say(m, ['*whistles*'], 1, 0);
        m.whistle?.();
      }
      if (m.remount?.()) {
        delete mem.footAt;
        delete mem.called;
        delete mem.footRope;
        mem.ropeAt = m.time + rand(m, 3, 5);
        m.setState('gallop');
        return;
      }
    }
    if (ready(m) && m.los && m.dist <= 26 && fire(m, { kind: 'shot', windup: 0.6, recover: 0.5, shots: 2, interval: 0.4, spread: 3, mult: 0.8 })) return;
    holdRange(m, 8, 16, ON_FOOT, ON_FOOT * 0.6);
    return;
  }
  mem.ropeAt ??= m.time + rand(m, 4, 6);
  if (m.state === 'gallop' && m.time >= mem.ropeAt && ready(m) && m.los && m.dist > 5 && m.dist < 17 && !m.player.mounted) {
    if (fire(m, { ...loop })) {
      const [a, b] = LOOP[spills]!;
      mem.ropeAt = m.time + rand(m, a, b);
      return;
    }
  }
  if (closeIn(m)) return;
  // (the loop is off, and they are getting up: round he comes)
  if (m.attackEnded && m.lastAttack === 'rope') {
    // (from where he is: he has room enough, and a wide swing would lose them)
    mem.chargeAt = m.time + rand(m, 9, 14);
    mem.pt = 0.3;
    m.setState('peel');
  }
  riderFight(m, dt);
};

/** The rider Lou calls in (`mem.hand`, see lou.ts): any rider, with a rope of his own. */
const handFight: Fight = (m, dt) => {
  const mem = m.mem;
  if (mem.hand === 1) {
    mem.ropeAt ??= m.time + rand(m, 2, 4);
    if (m.state === 'gallop' && m.time >= mem.ropeAt && ready(m) && m.los && m.dist > 5 && m.dist < 17 && !m.player.mounted && fire(m, { ...loop })) {
      mem.ropeAt = m.time + rand(m, 8, 11);
      return;
    }
    if (closeIn(m)) return;
  }
  riderFight(m, dt);
};

// ------------------------------------------------------------------ beast

const coyoteFight: Fight = (m) => {
  const mem = m.mem;
  const r = m.def.range;
  const sp = m.def.speed;
  mem.r ??= rand(m, 5, 7);
  if (m.attackEnded) {
    mem.bt = rand(m, 0.6, 1.1);
    m.setState('backoff');
  }
  if (m.busy || m.staggered) return;
  if (m.state !== 'flee' && mem.fled !== 1 && m.hpFrac < 0.3 && m.allies === 0) {
    mem.fled = 1;
    m.setState('flee');
    say(m, ['*yelp*'], 1, 0);
  }
  switch (m.state) {
    case 'flee':
      flee(m, sp);
      if (m.stateTime > 2.5) m.setState('circle');
      return;
    case 'backoff':
      retreat(m, sp * 0.8, 0.5);
      if (m.stateTime >= mem.bt || m.dist > mem.r) m.setState('circle');
      return;
    case 'dart': {
      if (m.dist <= r + 1.4 && m.los) {
        if (fire(m, swing('bite', 0.45, 0.45, r, 70, 0.85, { lunge: 1.4 }))) return;
      } else if (mem.leapy === 1 && m.los && m.dist >= 3.5 && m.dist <= 6) {
        if (fire(m, { kind: 'leap', windup: 0.5, recover: 0.6, air: 0.45, reach: 1.4, mult: 1.0 })) return;
      }
      // (not its turn yet: it waits where they can see its teeth, not on their boots)
      if (m.dist > r + 0.7) approach(m, sp);
      else m.facePlayer();
      if (m.stateTime > 2.5) m.setState('circle');
      return;
    }
    default:
      maybeFlip(m, 2, 4);
      orbit(m, mem.r, sp * 0.6);
      if (ready(m) && m.los && m.dist < 10) {
        mem.leapy = chance(m, 0.4) ? 1 : 0;
        m.setState('dart');
      }
  }
};

const cougarFight: Fight = (m) => {
  const mem = m.mem;
  const r = m.def.range;
  const sp = m.def.speed;
  if (m.attackEnded) {
    mem.bt = rand(m, 0.8, 1.3);
    m.setState('backoff');
  }
  if (m.busy || m.staggered) return;
  if (m.state === 'backoff') {
    retreat(m, sp * 0.7, 0.6);
    if (m.stateTime >= mem.bt) m.setState('stalk');
    return;
  }
  if (ready(m) && m.los) {
    if (m.dist >= 4 && m.dist <= 12) {
      if (fire(m, { kind: 'leap', windup: 0.8, recover: 0.8, air: 0.7, reach: 1.8, mult: 1.5, knockback: 4 })) return;
    } else if (m.dist < 4) {
      if (m.dist <= r + 0.5) {
        if (fire(m, swing('claw', 0.5, 0.5, r, 90, 0.9, { lunge: 0.8 }))) return;
      } else {
        approach(m, sp);
        return;
      }
    }
  }
  // stalk: low and slow, closing in, then circle at pouncing distance
  maybeFlip(m, 2, 4);
  if (m.dist > 18) approach(m, sp);
  else if (m.dist > 11) approach(m, sp * 0.45, 0.4);
  else orbit(m, 8, sp * 0.3);
};

// ------------------------------------------------------------------ snake

const snakeFight: Fight = (m) => {
  const r = m.def.range;
  if (m.attackEnded) m.setState('recoil');
  if (m.busy || m.staggered) return;
  if (m.dist > m.def.sight * 1.8) {
    startReturn(m, SPECS.snake);
    return;
  }
  if (m.state === 'recoil') {
    retreat(m, m.def.speed * 0.5);
    if (m.stateTime > 0.4) m.setState('coil');
    return;
  }
  m.facePlayer();
  if (ready(m) && m.los && m.dist <= r + 1.2) {
    if (fire(m, swing('bite', 0.45, 0.6, r, 50, 1.0, { lunge: 1.2 }))) return;
  }
  if (m.dist > r + 1 && m.dist < m.def.sight * 1.2) approach(m, m.def.speed * 0.6);
};

// ------------------------------------------------------------------ wyrm

interface WyrmKit {
  erupt: () => Attack;
  surface: [number, number];
  track: [number, number];
  /** Seconds under after which it comes up wherever it has got to (8, if not said). */
  most?: number;
  moves: (m: MobView) => Move[];
  /** Hooks for bosses: each think on the surface / right after rising. */
  extra?: (m: MobView) => void;
  rose?: (m: MobView) => void;
}

function wyrmKit(d: EnemyDef): WyrmKit {
  const big = d.scale >= 1.5;
  return {
    erupt: () => ({ kind: 'erupt', windup: 1.0, recover: 0.9, radius: clamp(1.6 * d.scale, 1.8, 5), mult: 1.4, knockback: 6 }),
    surface: [6, 10],
    track: [1.2, 2.5],
    moves: (m) => {
      const r = m.def.range;
      const list: Move[] = [
        { a: swing('bite', 0.6, 0.6, r, 80, 1.0, { lunge: 1 }), w: 3, max: r + 0.8 },
        { a: swing('tail', 0.9, 0.8, r * 1.2, 220, 1.3, { knockback: 5 }), w: 1.5, max: r * 1.2 },
      ];
      if (big) {
        const fan = chance(m, 0.4);
        list.push({
          a: { kind: 'spit', windup: 0.8, recover: 0.7, speed: 14, radius: clamp(0.6 * Math.sqrt(d.scale), 0.6, 1.4), mult: 1.1, count: fan ? 3 : 1, fan: fan ? 24 : 0 },
          w: 2,
          min: r + 2,
          max: 22,
        });
      }
      return list;
    },
  };
}

/** Seconds a wyrm looks for a way up under the drifter before it goes back the way it came. */
const TURNS_BACK = 11;

function wyrmFight(k: WyrmKit): Fight {
  return (m) => {
    const mem = m.mem;
    const sp = m.def.speed;
    switch (m.state) {
      case 'under': {
        if (m.busy) return;
        if (!m.burrowed) {
          if (m.stateTime < 0.1) m.burrow(true);
          else if (m.stateTime > 2) surfaced(m, k);
          return;
        }
        // (no clear ground to come up on anywhere near them: it turns for home, and comes up at the
        // first there is on the way. Old Thunder lay under a cleft for five minutes.)
        if (m.stateTime > TURNS_BACK) m.moveTo(m.homeX, m.homeZ, sp * 1.1, 0.5);
        else m.moveTo(m.player.x, m.player.z, sp * 1.1, 0.5);
        mem.ut ??= rand(m, k.track[0], k.track[1]);
        // (a pack comes up one after another: the runtime books each blow, fair-logic.ts)
        if (m.stateTime >= mem.ut && m.dist < 3.5 && !m.player.dead && m.time >= (mem.cd ?? 0) - 1) {
          if (m.attack(k.erupt())) {
            m.mem.cd = m.time + m.def.attackEvery * rand(m, 0.6, 0.9);
            m.setState('rise');
            return;
          }
        }
        // cannot reach them (a ledge, a roof): come up anyway so it can be fought, behind the same
        // second of warning as any rise. (It came up where it was, with no ring.)
        if (m.stateTime > (k.most ?? 8) && !m.player.dead && m.attack(k.erupt())) {
          mem.cd = m.time + m.def.attackEvery * rand(m, 0.6, 0.9);
          m.setState('rise');
        }
        return;
      }
      case 'rise':
        if (!m.busy && m.stateTime > 0.2) {
          surfaced(m, k);
          k.rose?.(m);
        } else if (m.stateTime > 5) {
          surfaced(m, k);
        }
        return;
      default: {
        if (m.busy || m.staggered) return;
        if (m.burrowed) {
          // put under by something else: it comes up as it always does, not out of nowhere
          delete mem.ut;
          m.setState('under');
          return;
        }
        if (m.stateTime >= (mem.sd ?? 8)) {
          m.burrow(true);
          delete mem.ut;
          m.setState('under');
          return;
        }
        k.extra?.(m);
        if (m.busy) return;
        if (ready(m) && m.los) {
          const a = choose(m, k.moves(m));
          if (a && fire(m, a)) return;
        }
        maybeFlip(m, 2, 4);
        if (m.dist > m.def.range * 0.9) approach(m, sp * 0.7, 0.2);
        else strafe(m, sp * 0.25);
      }
    }
  };
}

function surfaced(m: MobView, k: WyrmKit): void {
  m.mem.sd = rand(m, k.surface[0], k.surface[1]);
  m.setState('surface');
}

function wyrmOnFight(m: MobView): void {
  if (m.burrowed) {
    m.mem.ut = rand(m, 0.6, 1.2);
    m.setState('under');
  } else {
    m.mem.sd = rand(m, 6, 10);
    m.setState('surface');
  }
}

// ------------------------------------------------------------------ flyer

/**
 * A flyer in a fight comes down to where the camera has it in the picture: at
 * the seven metres it wheels at, its swoop began over the top edge of a phone.
 */
const FIGHT_ALT = 3.4;

/** Rock ahead: it wheels the other way, and gives that a moment before it changes its mind. */
function turnBack(m: MobView): void {
  if (!m.blocked || m.time < (m.mem.turnAt ?? 0)) return;
  m.mem.turnAt = m.time + 0.9;
  m.mem.side = -side(m);
}

const flyerFight: Fight = (m) => {
  const mem = m.mem;
  const bat = m.def.look === 'cave_bat';
  const sp = m.def.speed;
  mem.r ??= bat ? rand(m, 4, 6) : rand(m, 8, 10);
  m.setAltitude(Math.min(mem.alt || 7, FIGHT_ALT));
  if (m.busy || m.staggered) return;
  turnBack(m);
  if (bat && m.time >= (mem.jt ?? 0)) {
    // erratic: new jitter and sometimes a reversal every few tenths
    mem.jt = m.time + rand(m, 0.3, 0.6);
    mem.jx = rand(m, -1, 1);
    mem.jz = rand(m, -1, 1);
    if (chance(m, 0.25)) mem.side = -side(m);
    m.setAltitude((mem.alt = rand(m, 3, 4)));
  }
  if (ready(m) && m.los && m.dist < mem.r * 1.6) {
    const a: Attack = bat
      ? { kind: 'swoop', windup: 0.5, recover: 0.7, speed: 13, reach: 1.4, mult: 0.8 }
      : { kind: 'swoop', windup: 0.7, recover: 1.0, speed: 16, reach: 1.8, mult: 1.0 };
    if (fire(m, a)) return;
  }
  if (bat) {
    const [ux, uz] = toPlayer(m);
    const s = side(m);
    const err = clamp((m.dist - mem.r) / 2, -1, 1);
    m.move(-uz * s + ux * err + (mem.jx ?? 0), ux * s + uz * err + (mem.jz ?? 0), sp * 0.7);
  } else {
    orbit(m, mem.r, sp * 0.6, false);
  }
};

// ------------------------------------------------------------------ crawler

const crawlerFight: Fight = (m) => {
  const mem = m.mem;
  const r = m.def.range;
  const sp = m.def.speed;
  if (m.attackEnded && m.lastAttack === 'melee' && mem.combo === 1) {
    mem.combo = 0;
    if (m.dist <= r + 0.6 && follow(m, swing('claw', 0.45, 0.4, r, 90, 0.7))) return;
  }
  if (m.busy || m.staggered) return;
  if (ready(m) && m.los) {
    if (m.dist <= r + 0.3) {
      if (chance(m, 0.3)) {
        if (fire(m, swing('sting', 1.05, 0.8, r * 1.4, 40, 1.6))) return;
      } else if (fire(m, swing('claw', 0.45, 0.25, r, 90, 0.7))) {
        mem.combo = 1;
        return;
      }
    } else if (m.dist >= 3.5 && m.dist <= 7 && chance(m, 0.5)) {
      if (fire(m, { kind: 'leap', windup: 0.55, recover: 0.6, air: 0.45, reach: 1.5, mult: 0.9 })) return;
    }
  }
  // skitter sideways in bursts with short freezes between
  if (m.state === 'pause') {
    m.facePlayer();
    if (m.stateTime >= (mem.pt ?? 0.3)) {
      mem.side = chance(m, 0.5) ? 1 : -1;
      mem.bt = rand(m, 0.4, 0.7);
      m.setState('skitter');
    }
    return;
  }
  const [ux, uz] = toPlayer(m);
  const s = side(m);
  // (its turn: it comes in. It skittered round just out of its own reach for as long as you stood still.)
  const fwd = m.dist > r * 1.5 || (m.dist > r && ready(m)) ? 1 : m.dist < r * 0.8 ? -0.3 : 0.15;
  m.move(ux * fwd - uz * s, uz * fwd + ux * s, sp * 1.2);
  m.facePlayer();
  if (m.blocked) mem.side = -s;
  if (m.stateTime >= (mem.bt ?? 0.5)) {
    mem.pt = m.dist > r * 4 ? 0.05 : rand(m, 0.2, 0.4);
    m.setState('pause');
  }
};

// ------------------------------------------------------------------ specs per brain kind

const SPECS = {
  snake: { fight: snakeFight, start: 'coil', idle: 'still', barks: [], warn: '*rattle*' } as Spec,
};

function specFor(d: EnemyDef): Spec {
  const habit = habitOf(d);
  switch (d.brain) {
    case 'melee':
      return { fight: meleeFight(meleeMoves(d), habit), start: 'close', idle: 'wander', barks: spotLines(d), habit };
    case 'gunner':
      return { fight: gunnerFight(habit?.way), start: 'hold', idle: d.weapon === 'buffalo' ? 'sentry' : 'wander', barks: spotLines(d), habit };
    case 'thrower':
      return { fight: d.id === 'elite_mule_kick_malone' ? maloneFight : throwerFight(habit?.way), start: 'hold', idle: 'wander', barks: spotLines(d), habit };
    case 'rider':
      return { fight: d.id === 'elite_lariat_lou' ? louFight : handFight, start: 'gallop', idle: 'wander', barks: spotLines(d) };
    case 'beast':
      return d.look === 'cougar'
        ? { fight: cougarFight, start: 'stalk', idle: 'wander', barks: ['*hiss*', '*low growl*'] }
        : { fight: coyoteFight, start: 'circle', idle: 'wander', barks: ['*snarl*', '*yip yip*'] };
    case 'snake':
      return SPECS.snake;
    case 'wyrm':
      return {
        fight: wyrmFight(wyrmKit(d)),
        start: 'under',
        idle: 'burrow',
        barks: ['*rumble*'],
        setup: (m) => m.burrow(true),
        onFight: wyrmOnFight,
        onReturn: (m) => {
          if (!m.busy) m.burrow(true);
        },
      };
    case 'flyer': {
      const bat = d.look === 'cave_bat';
      return {
        fight: flyerFight,
        start: 'circle',
        idle: 'fly',
        barks: bat ? ['*screech*'] : ['*caw*'],
        setup: (m) => {
          m.mem.alt = bat ? rand(m, 3, 4) : rand(m, 6, 9);
          m.setAltitude(m.mem.alt);
        },
      };
    }
    case 'crawler':
      return { fight: crawlerFight, start: 'skitter', idle: 'wander', barks: ['*click-click*'] };
    case 'boss':
      return bossSpec(d);
  }
}

// ------------------------------------------------------------------ bosses

// (a number is a line of src/story/script.ts: it is spoken, with a subtitle, and not written over the head)
const DEACON_LINES = ['5.21 5.22 5.23', '51.01', '51.02'];
const DEACON_SERMON = ['51.11', '51.12', '51.13', '51.14'];

const deaconFight: Fight = (m) => {
  const mem = m.mem;
  const ph = bossPhase(m, [0.66, 0.33], DEACON_LINES, (m, p) => {
    if (p < 2) return;
    // the bell tolls and the flock answers: these at once, and more until it is stopped (deacon-bells.ts)
    const n = p === 2 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + m.rng();
      m.spawn('acolyte', m.x + Math.sin(a) * 4, m.z + Math.cos(a) * 4);
    }
    mem.bellAt = m.time + 1.5;
  });
  // (at the bottom of the well he waits till whoever comes after him has their feet on the stones: deacon-fall.ts)
  if (mem.below === 1 && mem.met !== 1) {
    m.facePlayer();
    mem.bellAt = m.time + 5;
    return;
  }
  mem.bellAt ??= m.time + 6;
  mem.sermon ??= m.time + rand(m, 8, 12);
  if (m.time >= mem.sermon) {
    mem.sermon = m.time + (preach(m, DEACON_SERMON) ? rand(m, 15, 23) : 2);
  }
  if (m.attackEnded) maybeFlip(m, 0, 0);
  if (m.busy || m.staggered) return;
  if (m.time >= mem.bellAt) {
    // the toll rippling out from where he stands
    mem.bellAt = m.time + (ph >= 3 ? 8 : 12);
    say(m, ['*BONG*'], 1, 0);
    // (down the well it is the bell in the pool that answers him: a ring round the water, with room between)
    if (mem.below === 1) ring(m, mem.poolX!, mem.poolZ!, 4.3, 5, { kind: 'bell', radius: 1.5, delay: 1.5, mult: 0.9, knockback: 3 });
    else for (let k = 1; k <= 3; k++) {
      ring(m, m.x, m.z, 4 * k, 4 + 3 * k, { kind: 'bell', radius: 1.7, delay: 1.0 + 0.55 * k, mult: 0.9, knockback: 3 });
    }
  }
  if (ready(m) && m.los && m.dist <= 26) {
    const every = ph >= 2 ? 2 : 3;
    const fan = (mem.atk ?? 0) % every === every - 1;
    const a: Attack = fan
      ? { kind: 'shot', windup: 0.9, recover: 0.9, shots: 6, interval: 0.14, spread: 10, mult: 0.65 }
      : { kind: 'shot', windup: 0.6, recover: 0.45, shots: 3, interval: 0.28, spread: 4, mult: 0.75 };
    if (fire(m, a)) return;
  }
  if (pistolWhip(m)) return;
  if (mem.below === 1) holdRange(m, 3.5, 8, m.def.speed * 0.7, m.def.speed * 0.35);
  // (he keeps to his church, and to the open middle of it: backing off as a gunman does, he went out at the door and round
  // the walls, or stood in behind the pillars that lie along them, and half the fight was looking for him)
  else if (Math.abs(m.x - m.homeX + 2.8) > 4.6 || Math.abs(m.z - m.homeZ) > 2.2) m.moveTo(m.homeX - 2.8, m.homeZ, m.def.speed);
  else holdRange(m, 5, 13, m.def.speed, m.def.speed * 0.5);
};

const BESS_LINES = ['8.10', '8.11', '8.12'];

const bessFight: Fight = (m) => {
  const mem = m.mem;
  const ph = bossPhase(m, [0.6, 0.3], BESS_LINES);
  const e = ph >= 3 ? 0.8 : 1;
  const sp = m.def.speed * (ph >= 3 ? 1.25 : 1);
  mem.steamAt ??= m.time + 6;
  if (m.busy || m.staggered) return;
  if (m.time >= mem.steamAt) {
    // vents bursting in a line down the deck toward them
    mem.steamAt = m.time + (ph >= 3 ? 5 : ph >= 2 ? 7 : 9);
    const [ux, uz] = toPlayer(m);
    for (let i = 0; i < 3; i++) {
      const d = 1.5 + 2.5 * i;
      m.hazard({ kind: 'steam', x: m.x + ux * d, z: m.z + uz * d, radius: 1.4, delay: 1.0 + 0.2 * i, mult: 0.5, linger: 2.5 });
    }
    if (ph >= 3) m.hazard({ kind: 'steam', x: m.player.x, z: m.player.z, radius: 1.4, delay: 1.2, mult: 0.5, linger: 2 });
  }
  if (ready(m) && m.los) {
    const r = m.def.range;
    const a = choose(m, [
      { a: swing('heavy', 1.0 * e, 0.8, r + 0.2, 120, 1.6, { knockback: 5 }), w: 2, max: r + 0.4 },
      { a: swing('slash', Math.max(0.45, 0.6 * e), 0.5, r, 90, 1.0), w: 2, max: r + 0.2 },
      { a: { kind: 'aoe', anim: 'slam', windup: 1.2 * e, recover: 1.0, radius: 3.8, mult: 1.8, at: 'self', knockback: 7, armored: true }, w: ph >= 2 ? 2 : 1, max: 3.6 },
      { a: { kind: 'spit', windup: Math.max(0.6, 0.8 * e), recover: 0.7, speed: 10, radius: 1.1, mult: 0.8, count: ph >= 2 ? 4 : 3, fan: 40, arc: true }, w: 3, min: 4, max: 16 },
    ]);
    if (a && fire(m, a, ph >= 3 ? 0.7 : 1)) return;
  }
  maybeFlip(m, 1.5, 3);
  // (at the far end of a roof with her barrels, she lets them come to her: trainfight.ts)
  if (mem.perch === 1 && m.dist > 4.5) m.facePlayer();
  else if (m.dist > m.def.range * 0.9) approach(m, sp, 0.15);
  else strafe(m, sp * 0.3);
};

const HOBB_LINES = ['53.01', '9.11', '9.12'];

const hobbFight: Fight = (m) => {
  const mem = m.mem;
  const ph = bossPhase(m, [0.66, 0.33], HOBB_LINES, (m, p) => {
    if (p === 2 && mem.spawned !== 1) {
      mem.spawned = 1;
      m.spawn('tin_dynamiter', m.x + rand(m, -3, 3), m.z + rand(m, -3, 3));
    }
  });
  const sp = m.def.speed;
  if (m.attackEnded && m.lastAttack === 'melee') m.setState('flee');
  if (m.busy || m.staggered) return;
  if (m.state === 'flee') {
    flee(m, sp * 1.1);
    if (m.stateTime > 1.5 || homeDist(m) > m.def.leash * 0.8) m.setState('fight');
    return;
  }
  if (pistolWhip(m)) return;
  if (m.dist < 7 && m.time >= (mem.fcd ?? 0)) {
    mem.fcd = m.time + 3.5;
    m.setState('flee');
    return;
  }
  if (ready(m) && m.los && m.dist >= 5 && m.dist <= 26) {
    if ((mem.atk ?? 0) % 3 === 2) {
      // powder kegs rolled out around them
      say(m, ['53.11', '53.12'], 1, 2);
      ring(m, m.player.x, m.player.z, rand(m, 3, 4.5), 3 + ph, { kind: 'blast', radius: 2.6, delay: 1.8, mult: 1.5, knockback: 6 }, 0.3);
      if (ph >= 3) m.hazard({ kind: 'blast', x: m.player.x, z: m.player.z, radius: 2.4, delay: 2.4, mult: 1.5, knockback: 6 });
      mem.atk = (mem.atk ?? 0) + 1;
      mem.cd = m.time + m.def.attackEvery * 0.8;
      return;
    }
    const a: Attack = { kind: 'throw', windup: 0.9, recover: 0.8, fuse: 1.6, radius: 4, mult: 1.1, count: ph + 1 + (chance(m, 0.5) ? 1 : 0), scatter: 3.5 };
    if (fire(m, a, ph >= 3 ? 0.8 : 1)) return;
  }
  holdRange(m, 12, 20, sp, sp * 0.45);
};

// (the last is for when his boiler splits; he shuts the second time without a word)
const CROWE_LINES = ['12.32 12.33', '54.01', '*the shift whistle*', '', '*his boiler is running over*', '12.34'];

/** Out of the dark, the length of the hall: a second and a bit of his furnace blazing, and then he cannot turn. */
const croweRush = (d: number): Attack => ({ kind: 'charge', windup: 1.25, recover: 0.9, speed: 14, seconds: clamp((d + 7) / 14, 0.8, 1.7), width: 2.2, mult: 1.5, knockback: 9 });

/**
 * Shut in his own plate with the lamps out, and running at whoever is there
 * till a post of his hall comes down on him (crowe-logic.ts). True while it
 * has the fight.
 */
function croweShut(m: MobView): boolean {
  const mem = m.mem;
  if (!((mem.vent ?? 0) > 0)) return false;
  if (m.time >= mem.ventEnd!) {
    mem.vent = 0;
    mem.shut = 0;
    return false;
  }
  if (m.staggered) return true;
  if (mem.shut !== 1) {
    // the valves go: a ring of steam that shoves off anybody at his elbow
    mem.shut = 1;
    mem.rushAt = m.time + 1.8;
    mem.shoveAt = m.time + 5;
    ring(m, m.x, m.z, 2.4, 6, { kind: 'steam', radius: 1.7, delay: 0.9, mult: 0.5, linger: 1.2, knockback: 8 });
  }
  if (m.busy) return true;
  if (m.dist < 3.4 && m.time >= mem.shoveAt!) {
    if (m.attack({ kind: 'aoe', anim: 'slam', windup: 1.1, recover: 0.7, radius: 4.2, mult: 1.3, at: 'self', knockback: 10, armored: true })) {
      mem.shoveAt = m.time + 7;
      mem.rushAt = m.time + 2.2;
    }
    return true;
  }
  if (m.time >= mem.rushAt! && m.dist > 2.5 && !m.player.dead && m.attack(croweRush(m.dist))) {
    mem.rushAt = m.time + rand(m, 3.6, 4.4);
    return true;
  }
  if (m.dist > 9) approach(m, m.def.speed);
  else m.facePlayer();
  return true;
}

/**
 * The last of him: no brake and no plate to hide in. He runs at them, and
 * again from wherever that left him, and again, letting go steam where he
 * turns; then he has nothing left and stands there (crowe-room.ts opens him).
 */
function croweLast(m: MobView): void {
  const mem = m.mem;
  mem.runs ??= LAST.runs;
  if (m.attackEnded && m.lastAttack === 'charge') {
    if (mem.runs > 0) ring(m, m.x, m.z, 1.6, 4, { kind: 'steam', radius: 1.4, delay: 1.0, mult: 0.5, linger: 1 });
    else {
      mem.runs = LAST.runs;
      mem.spent = 1;
      mem.runAt = m.time + LAST.spent + 0.7;
      return;
    }
  }
  if (m.busy || m.staggered) return;
  if (m.time < (mem.runAt ?? 0)) return m.facePlayer();
  // (whoever is behind his silver he runs at all the same: it is what they stand there for. He walked round it for 25 s)
  if (!m.los && !(mem.silver === 1 && m.dist < 14)) return approach(m, m.def.speed);
  if (m.attack({ kind: 'charge', windup: 1.05, recover: 0.3, speed: 15, seconds: clamp((m.dist + 6) / 15, 0.8, 1.8), width: 2.4, mult: 1.4, knockback: 9 })) mem.runs--;
}

/** One or two of his men, in by the doors. */
function callMen(m: MobView): void {
  m.mem.calls!--;
  m.mem.menAt = m.time;
  delete m.mem.menLeft;
  for (let i = 0; i < m.mem.each!; i++) m.spawn(MEN.who[i]!, MEN.doors[i]!.x, MEN.doors[i]!.z);
}

/**
 * At the shift whistle his men come in by the doors, and he keeps off behind them with his plate shut and the
 * boiler gun out, till they are down or it has gone on long enough. True while it has the fight.
 */
function croweMen(m: MobView): boolean {
  const mem = m.mem;
  if (mem.men !== 1) return false;
  const on = m.time - mem.menAt!;
  const down = on > MEN.least && (mem.menLeft ?? m.allies) <= 0;
  if (down && mem.calls! > 0) callMen(m);
  else if (down || on > MEN.most) {
    mem.men = mem.shut = 0;
    return false;
  }
  mem.shut = 1;
  if (m.busy || m.staggered) return true;
  if (m.dist < 3.4 && m.time >= (mem.shoveAt ?? 0)) {
    if (m.attack({ kind: 'aoe', anim: 'slam', windup: 1.1, recover: 0.7, radius: 4.2, mult: 1.3, at: 'self', knockback: 10, armored: true })) mem.shoveAt = m.time + 6;
    return true;
  }
  if (ready(m) && m.los && m.dist >= 4 && m.dist <= 18 && fire(m, { kind: 'shot', windup: 1.0, recover: 0.9, shots: 1, interval: 0, spread: 9, pellets: 6, mult: 1.3 }, 2.2)) return true;
  holdRange(m, 8, 13, m.def.speed * 0.8, m.def.speed * 0.4);
  return true;
}

/**
 * The boiler runs over: he stands where he is with steam fanning out before him and turns after the drifter as
 * fast as so much iron can (`turnRate`). The fan is all in front, and what there is to hit is all behind
 * (crowe-room.ts counts the pipes). True while it has the fight.
 */
function crowePipes(m: MobView): boolean {
  const mem = m.mem;
  if (!((mem.pipes ?? 0) > 0)) return false;
  if (m.time >= mem.pipesEnd!) {
    mem.pipes = mem.shut = mem.turnRate = 0;
    return false;
  }
  mem.shut = 1;
  if (m.staggered) return true;
  // (one has just gone, and he swings round on whoever did it)
  mem.turnRate = m.time < (mem.jerk ?? 0) ? 4 : PIPES.turn;
  if (m.busy) return true;
  m.facePlayer();
  if (m.dist < 3.2 && m.time >= (mem.shoveAt ?? 0)) {
    if (m.attack({ kind: 'aoe', anim: 'slam', windup: 1.2, recover: 0.8, radius: 4, mult: 1.3, at: 'self', knockback: 10, armored: true })) mem.shoveAt = m.time + 5;
    return true;
  }
  if (m.time < (mem.fanAt ?? 0)) return true;
  mem.fanAt = m.time + 2.6;
  // (three wide ones, a fan before him; nine small ones were nine rings on the floor, and none of them to be read)
  for (const off of [-0.72, 0, 0.72]) m.hazard({ kind: 'steam', x: m.x + Math.sin(m.yaw + off) * 5.2, z: m.z + Math.cos(m.yaw + off) * 5.2, radius: 2.5, delay: 1.25, mult: 0.6, linger: 0.8, knockback: 4 });
  return true;
}

/** To the middle of his hall, and there he stands with it beating out of him (crowe-boil.ts counts the beats). True while it has the fight. */
function croweHeart(m: MobView): boolean {
  if (m.mem.heart !== 1) return false;
  m.mem.shut = 1;
  if (m.busy || m.staggered) return true;
  if (m.moveTo(HALL.x, HALL.z, m.def.speed * 1.6, 0.5)) m.facePlayer();
  return true;
}

const croweFight: Fight = (m) => {
  const mem = m.mem;
  mem.began ??= m.time;
  const step = bossPhase(m, STEPS, CROWE_LINES, (m, p) => {
    // (whatever he was at when the last of it went out of him, he is done with)
    mem.vent = mem.shut = mem.men = mem.pipes = mem.turnRate = mem.heart = 0;
    const much = m.time - mem.began! < PAR[p]! ? 'more' : 'plain';
    if (NEED[p]) {
      mem.vent = NEED[p]![much];
      mem.ventEnd = m.time + LASTS[mem.vent]!;
    } else if (p === STEP.men) {
      mem.men = 1;
      mem.calls = MEN.times[much];
      mem.each = MEN.each[much];
      callMen(m);
    } else if (p === STEP.pipes) {
      mem.pipes = PIPES.n[much];
      mem.pipesEnd = m.time + PIPES.most;
      mem.fanAt = m.time + 0.6;
      mem.shoveAt = m.time + 4;
    } else if (p === STEP.last) {
      mem.rounds = roundsAt(m.time - mem.began!);
      // (with the silver down about them he does not run yet: crowe-boil.ts `heart`)
      mem.heart = mem.silver === 1 ? 1 : 0;
    }
  });
  if (croweShut(m) || croweMen(m) || crowePipes(m) || croweHeart(m)) return;
  if (step >= STEP.last) return croweLast(m);
  // how hard he fights between: the coach gun and the steam from the first time he shuts, the roof and the slam from the second
  const ph = step >= STEP.dark ? 3 : step >= STEP.shut ? 2 : 1;
  const e = ph >= 3 ? 0.8 : 1;
  const sp = m.def.speed * (ph >= 3 ? 1.2 : 0.85);
  const r = m.def.range;
  mem.chargeAt ??= m.time + rand(m, 5, 8);
  mem.ventAt ??= m.time + 4;
  mem.rockAt ??= m.time + 3;
  if (m.attackEnded && m.lastAttack === 'melee' && (mem.combo ?? 0) > 0) {
    mem.combo--;
    if (m.dist <= r + 1 && follow(m, swing('slash', Math.max(0.9, 1.0 * e), 0.9, r + 0.2, 180, 1.4, { armored: true }))) return;
  }
  if (m.busy || m.staggered) return;
  if (ph >= 2 && m.time >= mem.ventAt) {
    mem.ventAt = m.time + 8;
    ring(m, m.x, m.z, 3.5, 4, { kind: 'steam', radius: 1.6, delay: 1.0, mult: 0.6, linger: 2 });
    m.hazard({ kind: 'steam', x: m.player.x, z: m.player.z, radius: 1.6, delay: 1.2, mult: 0.6, linger: 2 });
  }
  if (ph >= 3 && m.time >= mem.rockAt) {
    mem.rockAt = m.time + 6;
    scatter(m, 5, 5, { kind: 'rockfall', radius: 1.8, delay: 1.4, mult: 1.6 });
  }
  if (ready(m) && m.los) {
    const cd = ph >= 3 ? 0.75 : 1;
    if (m.dist >= 8 && m.dist <= 25 && m.time >= mem.chargeAt) {
      const a: Attack = { kind: 'charge', windup: 1.0, recover: 1.1, speed: 13, seconds: clamp((m.dist + 6) / 13, 0.8, 2.2), width: 2.6, mult: 1.7, knockback: 9 };
      if (fire(m, a, cd)) {
        mem.chargeAt = m.time + rand(m, 7, 11);
        return;
      }
    }
    const moves: Move[] = [
      { a: swing('heavy', Math.max(0.9, 1.2 * e), 1.0, r + 0.4, 70, 1.8, { knockback: 6, armored: true, lunge: 1 }), w: 3, max: r + 1 },
      { a: { kind: 'shot', windup: 0.8, recover: 0.9, shots: 2, interval: 0.4, spread: 9, pellets: 6, mult: 1.6 }, w: ph >= 2 ? 3 : 0, min: 3.5, max: 10 },
      { a: { kind: 'aoe', anim: 'slam', windup: 1.1, recover: 1.0, radius: 4.5, mult: 2.0, at: 'self', knockback: 9, armored: true }, w: ph >= 3 ? 2 : 0, max: 4 },
    ];
    const a = choose(m, moves.filter((mv) => mv.w > 0));
    if (a && fire(m, a, cd)) {
      if (a.kind === 'melee') mem.combo = 1;
      return;
    }
  }
  if (m.dist > r * 0.9) approach(m, sp);
  else m.facePlayer();
};

const QUEEN_LINES = ['*a shriek like tearing steel*', '*the Queen dives beneath the rails*', '*silver blazing, the Queen rises for the last time*'];

/** Down the roofs at whoever is on them: a second and a half to be off the spot, then her teeth are in the car and she is there to be hit. */
const BORE_BITE: Attack = { kind: 'aoe', anim: 'bite', windup: 1.5, recover: 2.2, radius: 2.3, mult: 1.6, at: 'player', knockback: 3, armored: true };

/** Hurt this share of her health while her loop stands open, and she lets go of the car. */
const COIL_LOOSE = 0.035;

/**
 * The Silver Queen hunts the train. She does not walk: the hunt (game/queen.ts)
 * carries her along in the ground beside the line, on the side `mem.side`
 * says, and sets `mem.blocked` where there is no open ground to come up in.
 * Up, she rears over the cars and strikes at whoever is on the roofs. Each
 * third of her health drives her off: under, across, and up on the other side.
 */
const queenFight: Fight = (m) => {
  const mem = m.mem;
  mem.side ??= 1;
  // brass rung on a car (game/queen-brass.ts): she goes for that and nobody else, and her teeth stay in it
  const brass = mem.lure === 1 ? { x: mem.lureX ?? 0, y: mem.lureY ?? 0, z: mem.lureZ ?? 0 } : null;
  const ph = bossPhase(m, [0.66, 0.33, QUEEN_LAST], QUEEN_LINES, (m, p) => {
    // (the last of her is fought where the third was: nobody has driven her off)
    if (p < 2 || p > 3) return;
    mem.off = 1;
    m.script('queen:driven_off', p - 1);
  });
  if (m.busy) return;
  if (mem.bore === 1) {
    // under the rock with the train: she lies along the cars behind the drifter, and bites down the roofs.
    // (the hunt brings her up, `near`, and takes her away again)
    m.facePlayer();
    if (mem.near === 1 && m.burrowed) m.burrow(false);
    // (the next is a breath after she has drawn back, not on the heels of it)
    // (two in one breath, and then her head lies there to be shot at: the second is as plain in the coming, and shorter)
    const again = !brass && mem.twice === 1;
    const bite: Attack = brass ? { ...BORE_BITE, at: brass, recover: BRASS.lodged } : again ? { ...BORE_BITE, windup: 1.2 } : { ...BORE_BITE, recover: 0.8 };
    if (mem.near === 1 && mem.off !== 1 && ready(m) && fire(m, bite)) {
      mem.twice = brass || again ? 0 : 1;
      mem.cd = m.time + bite.windup + bite.recover + (mem.twice ? 0.4 : rand(m, 0.8, 1.4));
    }
    return;
  }
  if (mem.off === 1) {
    if (!m.burrowed) m.burrow(true);
    if (!m.burrowed) return;
    mem.off = 2;
    mem.upAt = m.time + 4;
    mem.side = -mem.side;
  }
  // called from the other side of the train: under it, and up over there
  if (brass && mem.off !== 2 && mem.blocked !== 1 && (mem.lureSide ?? 1) !== mem.side) {
    if (!m.burrowed) m.burrow(true);
    if (!m.burrowed) return;
    mem.side = mem.lureSide ?? 1;
    mem.off = 2;
    mem.upAt = m.time + 1.5;
  }
  if (mem.off === 2 && m.time >= (mem.upAt ?? 0)) mem.off = 0;
  if (mem.off === 2 || mem.blocked === 1 || m.player.dead) {
    if (!m.burrowed) m.burrow(true);
    return;
  }
  if (m.burrowed) {
    m.burrow(false);
    // a breath before the first strike, so the rise can be seen
    mem.cd = m.time + 1.8;
    return;
  }
  m.facePlayer();
  if (!ready(m)) return;
  const e = ph >= 3 ? 0.76 : ph === 2 ? 0.88 : 1;
  if (brass) {
    fire(m, { kind: 'aoe', anim: 'slam', windup: 1.45 * e, recover: BRASS.lodged, radius: 3.4, mult: 1.6, at: brass, knockback: 2.5, armored: true });
    return;
  }
  // the last of her: round the train, under it and up on the other side, and down on them with all her weight,
  // so that her teeth stay in the roof as they do in the brass; then one more blow, and round again
  if (ph >= 4) {
    const turn = (mem.turn = (mem.turn ?? -1) + 1) % 3;
    if (turn === 0) {
      mem.side = -mem.side;
      mem.off = 2;
      mem.upAt = m.time + 1.5;
      m.burrow(true);
      return;
    }
    if (turn === 1) {
      mem.last = 1;
      if (!fire(m, { kind: 'aoe', anim: 'slam', windup: 1.6, recover: BRASS.lodged, radius: 3.4, mult: 1.6, at: 'player', knockback: 2.5, armored: true })) mem.turn--;
      return;
    }
  }
  // two that belong together: what she has just done leaves them where the next one comes down. It is told as long
  // as any other, and it is the breath between the two that is gone
  if (mem.then) {
    const slam = mem.then === 1;
    mem.then = 0;
    if (fire(m, { kind: 'aoe', anim: slam ? 'slam' : 'below', windup: 1.3, recover: 1.3, radius: slam ? 3.4 : 3, mult: 1.5, at: 'player', knockback: slam ? 2.5 : 5, armored: true }, mem.holds === 1 ? 1.6 : 0.8)) mem.last = slam ? 1 : 3;
    return;
  }
  // the car they are on, as the hunt has measured it (none of what is done to a whole car without one)
  const half = mem.carHalf ?? 0;
  const car = { x: mem.carX ?? 0, y: mem.carY ?? 0, z: mem.carZ ?? 0 };
  const has = half > 0 ? 1 : 0;
  // (from the end of it that is further from them: it is all in front of them, and the way off is behind)
  const way = m.player.z > car.z ? -1 : 1;
  // never the same twice running: each is told by her outline, and one that repeats is not read again
  const w = (move: number, n: number): number => (mem.last === move ? 0 : n);
  const moves: Attack[] = [
    // her head low, one drop at her lips: silver, lobbed onto the roofs
    { kind: 'spit', windup: 1.5 * e + 0.2, recover: 0.8, speed: 20, radius: 1.5, mult: 0.7, count: 3 + ph, fan: 28 + 8 * ph, arc: true },
    // folded over them, snout down: the whole length of her across the car
    { kind: 'aoe', anim: 'slam', windup: 1.75 * e + 0.1, recover: 1.1, radius: 3.4, mult: 1.6, at: 'player', knockback: 2.5, armored: true },
    // (the two with her tail are longer after: it goes down before her head is up again)
    // her tail drawn back, and across the roofs: over it, or under
    { kind: 'deck', move: 'sweep', windup: 2.2 * e + 0.5, recover: 2.2, mult: 1.3, at: { x: car.x, y: car.y, z: m.player.z }, half: 13, knockback: 4, armored: true },
    // up beside the car out of the ground, under their feet
    { kind: 'aoe', anim: 'below', windup: 1.8, recover: 1.0, radius: 3, mult: 1.5, at: 'player', knockback: 5, armored: true },
    // a loop round the car, and closed: off it, or hurt her till she lets go
    { kind: 'deck', move: 'coil', windup: 3.2, recover: 2.6, mult: 1.9, at: car, half, way, knockback: 3, loose: COIL_LOOSE, armored: true },
    // from the end of the car, the whole length of it
    { kind: 'deck', move: 'breath', windup: 2.7, recover: 1.7, mult: 1.6, at: car, half, way, knockback: 2, armored: true },
  ];
  const a = choose(m, [
    { a: moves[0]!, w: w(0, 3), max: 1e3 },
    { a: moves[1]!, w: w(1, 3), max: 1e3 },
    { a: moves[2]!, w: w(2, 3 * has), max: 1e3 },
    { a: moves[3]!, w: w(3, ph >= 2 ? 2 : 0), max: 1e3 },
    { a: moves[4]!, w: w(4, ph >= 2 ? 2.5 * has : 0), max: 1e3 },
    { a: moves[5]!, w: w(5, ph >= 3 ? 3 * has : 0), max: 1e3 },
  ]);
  if (!a) return;
  const which = moves.indexOf(a);
  // (after her silver, her head; after her head, up through the floor where they ran to; after her tail, her head)
  let then = which === 0 ? 1 : which === 1 && ph >= 2 ? 2 : which === 2 && ph >= 2 ? 1 : 0;
  // (with the coach in her coils there is something else to shoot at: every other one is alone, and there is time after it)
  if (mem.holds === 1 && then && (mem.pair = 1 - (mem.pair ?? 1)) === 1) then = 0;
  if (then && a.kind !== 'deck') a.recover = 0.5;
  if (!fire(m, a, mem.holds === 1 ? 1.5 : ph >= 3 ? 0.5 : 0.7)) return;
  mem.last = which;
  mem.then = then;
  if (then) mem.cd = m.time + a.windup + 0.5;
};

const THUNDER_LINES = ['*the mesa trembles*', '*Old Thunder bellows*', '*the High Rim cracks open*'];

function thunderKit(d: EnemyDef): WyrmKit {
  return {
    erupt: () => ({ kind: 'erupt', windup: 1.3, recover: 1.1, radius: 5, mult: 1.45, knockback: 9 }),
    surface: [8, 12],
    track: [1.5, 2.5],
    // (whoever ran from him had 8.3 s with nothing to shoot at)
    most: 3.4,
    moves: (m) => {
      const r = m.def.range;
      const ph = m.mem.phase ?? 1;
      const moves: Move[] = [
        { a: swing('bite', 0.85, 0.8, r, 70, 1.15, { lunge: 2 }), w: 3, max: r + 2 },
        { a: swing('tail', 1.2, 1.0, r, 240, 1.25, { knockback: 8, armored: true }), w: 2, max: r },
        { a: { kind: 'spit', windup: 1.0, recover: 0.9, speed: 15, radius: 1.6, mult: 0.95, count: ph >= 2 ? 5 : 3, fan: 40 }, w: 2, min: r + 2, max: 35 },
        { a: { kind: 'aoe', anim: 'slam', windup: 1.4, recover: 1.0, radius: 6, mult: 1.45, at: 'self', knockback: 9, armored: true }, w: ph >= 3 ? 2 : 0, max: r },
      ];
      return moves.filter((mv) => mv.w > 0);
    },
    extra: (m) => {
      const mem = m.mem;
      const ph = bossPhase(m, [0.6, 0.3], THUNDER_LINES);
      mem.quakeAt ??= m.time + 4;
      if (m.time < mem.quakeAt) return;
      mem.quakeAt = m.time + (ph >= 3 ? 5 : 7);
      m.hazard({ kind: 'quake', x: m.player.x, z: m.player.z, radius: 4, delay: 1.5, mult: 1.05, knockback: 6 });
      if (ph >= 2) ring(m, m.player.x, m.player.z, 7, 6, { kind: 'quake', radius: 2.5, delay: 1.9, mult: 0.95, knockback: 5 });
    },
    rose: (m) => {
      const ph = m.mem.phase ?? 1;
      if (ph >= 3) {
        scatter(m, 7, 5, { kind: 'rockfall', radius: 2, delay: 1.4, mult: 1.15 });
        // twice in a row: back under almost at once
        if (m.mem.again !== 1) {
          m.mem.again = 1;
          m.mem.sd = 1.5;
        } else {
          m.mem.again = 0;
        }
      }
    },
  };
}

function thunderSpec(d: EnemyDef): Spec {
  const kit = thunderKit(d);
  const base = wyrmFight(kit);
  return {
    fight: (m, dt) => {
      // phase steps can happen while under, too
      bossPhase(m, [0.6, 0.3], THUNDER_LINES);
      base(m, dt);
    },
    start: 'under',
    idle: 'burrow',
    barks: ['*a rumble from deep below*'],
    setup: (m) => m.burrow(true),
    onFight: wyrmOnFight,
    onReturn: (m) => {
      if (!m.busy) m.burrow(true);
    },
  };
}

const JUDGE_LINES = ['55.01', '55.02', '55.03'];
const ASH_LINES = ['56.01', '56.02', '56.03'];

function duelistFight(ash: boolean): Fight {
  return (m) => {
    const mem = m.mem;
    const r = m.def.range;
    const sp = m.def.speed;
    const ph = bossPhase(m, ash ? [0.66, 0.33] : [0.6, 0.3], ash ? ASH_LINES : JUDGE_LINES);
    mem.trickAt ??= m.time + 10;
    if (m.staggered) return;
    if (m.state === 'sidestep') {
      if (!m.busy) {
        const [ux, uz] = toPlayer(m);
        const s = mem.ds ?? 1;
        m.move(-uz * s, ux * s, sp * 2.4);
        m.facePlayer();
      }
      if (m.stateTime >= 0.35) m.setState('duel');
      return;
    }
    // shot at: slip aside as soon as the hands are free
    if (m.hurt > 0) mem.shotAt = m.time;
    if (m.busy) return;
    if (m.time - (mem.shotAt ?? -9) < 0.8 && m.time >= (mem.dodgeCd ?? 0)) {
      mem.dodgeCd = m.time + (ash ? 1.2 : 1.6);
      mem.ds = chance(m, 0.5) ? 1 : -1;
      m.setState('sidestep');
      return;
    }
    if (ph >= 2 && m.time >= mem.trickAt) {
      mem.trickAt = m.time + rand(m, 9, 12);
      if (ash) {
        if (m.dist > 8 && m.los && fire(m, { kind: 'throw', windup: 0.7, recover: 0.6, fuse: 1.4, radius: 4, mult: 1.2 }, 0.6)) return;
      } else {
        // the gallows bell
        say(m, ['*the gallows bell tolls*'], 1, 0);
        ring(m, m.player.x, m.player.z, 3, 3, { kind: 'bell', radius: 2, delay: 1.5, mult: 1.2, knockback: 3 }, 0.2);
      }
    }
    if (ready(m) && m.los && m.dist <= r * 1.4) {
      const fan = ph >= 3 && chance(m, 0.45);
      const a: Attack = fan
        // (half of these went by on every side of somebody who stood still, and then he owed six blows' rest for nothing: 18 s without one)
        ? { kind: 'shot', windup: 0.75, recover: 0.9, shots: 6, interval: 0.12, spread: 7, first: 2, mult: 0.65 }
        : { kind: 'shot', windup: ash ? 0.5 : 0.55, recover: 0.45, shots: ph >= 2 ? 4 : 3, interval: 0.2, spread: 2, mult: 0.8 };
      if (fire(m, a)) return;
    }
    if (pistolWhip(m)) return;
    holdRange(m, r * 0.5, r, sp, sp * 0.55);
  };
}

const GENERIC_LINES = ['You picked the wrong fight.', 'Now it gets ugly.', 'I ain\'t done yet!'];

/** Unknown boss id: its kind's brain plus phases and a heavy slam special. */
function genericBoss(d: EnemyDef): Spec {
  let kind: EnemyDef['brain'];
  if (d.rig === 'serpent') kind = 'wyrm';
  else if (d.rig === 'flyer') kind = 'flyer';
  else if (d.rig === 'quadruped') kind = 'beast';
  else if (d.rig === 'crawler') kind = 'crawler';
  else if (d.weapon === 'dynamite') kind = 'thrower';
  else if (d.weapon === 'revolvers' || d.weapon === 'lever' || d.weapon === 'coachgun' || d.weapon === 'buffalo') kind = 'gunner';
  else kind = 'melee';
  const base = specFor({ ...d, brain: kind });
  return {
    ...base,
    fight: (m, dt) => {
      bossPhase(m, [0.66, 0.33], GENERIC_LINES, (m, p) => {
        if (p >= 2) m.mem.special = 1;
      });
      if (m.mem.special === 1 && !m.busy && !m.staggered && !m.burrowed && m.dist <= 8) {
        if (follow(m, { kind: 'aoe', anim: 'slam', windup: 1.2, recover: 1.0, radius: 4.5, mult: 1.8, at: 'self', knockback: 7, armored: true })) {
          m.mem.special = 0;
          return;
        }
      }
      base.fight(m, dt);
    },
  };
}

function bossSpec(d: EnemyDef): Spec {
  switch (d.id) {
    case 'boss_deacon':
      return { stays: true, fight: deaconFight, start: 'fight', idle: 'sentry', barks: ['51.10'] };
    case 'boss_bess':
      return { fight: bessFight, start: 'fight', idle: 'sentry', barks: ['52.10'] };
    case 'boss_ma_hobb':
      return { fight: hobbFight, start: 'fight', idle: 'sentry', barks: ['53.10'] };
    case 'boss_crowe':
      return { stays: true, fight: croweFight, start: 'fight', idle: 'sentry', barks: ['54.10'] };
    case 'boss_silver_queen':
      return {
        fight: queenFight,
        start: 'fight',
        idle: 'burrow',
        barks: ['*the rails sing*'],
        setup: (m) => m.burrow(true),
      };
    case 'boss_old_thunder':
      return thunderSpec(d);
    case 'boss_hanged_judge':
      return { stays: true, fight: duelistFight(false), start: 'duel', idle: 'sentry', barks: ['55.10'] };
    case 'boss_gentleman_ash':
      return { stays: true, fight: duelistFight(true), start: 'duel', idle: 'sentry', barks: ['56.10'] };
    default:
      return genericBoss(d);
  }
}

// ------------------------------------------------------------------ entry point

/** A fresh brain for one mob of this kind. */
export function brainFor(def: EnemyDef): MobBrain {
  return new Core(specFor(def));
}
