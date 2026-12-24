// Drives each brain against a fake MobView: a point body on a flat plane,
// a scripted player, attacks that tie the mob up for their full length,
// and a log of every command issued.
import { describe, expect, it } from 'vitest';
import type { EnemyDef } from '../defs';
import { ENEMIES, getEnemy } from '../data';
import { BRASS } from '../queen-logic';
import { brainFor } from './brains';
import { HOLD_FAR, HOLD_NEAR } from './slots-logic';
import type { Attack, Hazard, MobBrain, MobView, PlayerSense } from './types';

const DT = 1 / 30;

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lengthOf(a: Attack): number {
  let t = a.windup + a.recover;
  if (a.kind === 'shot') t += (a.shots - 1) * a.interval;
  if (a.kind === 'charge') t += a.seconds;
  if (a.kind === 'leap') t += a.air;
  return t;
}

function finite(o: object): boolean {
  return Object.values(o).every((v) => typeof v !== 'number' || Number.isFinite(v));
}

class Fake implements MobView {
  readonly uid = 1;
  readonly level = 10;
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  homeX = 0;
  homeY = 0;
  homeZ = 0;
  homeYaw = 0;
  hp = 1;
  time = 0;
  staggered = false;
  burrowed = false;
  hurt = 0;
  alerted = false;
  allies = 0;
  attackEnded = false;
  lastAttack: Attack['kind'] | null = null;
  blocked = false;
  player: PlayerSense = { x: 0, y: 0, z: 30, vx: 0, vy: 0, vz: 0, dead: false, mounted: false, rolling: false, aiming: false };
  los = true;
  state = '';
  stateTime = 0;
  mem: Record<string, number> = {};
  /** Ignore movement (pin the mob in place). */
  frozen = false;
  /** Holds an attack slot (left true: free to attack, as before slots). */
  slot = true;

  aggro = false;
  invulnerable = false;
  altitude = 0;
  attacks: { t: number; a: Attack }[] = [];
  hazards: Hazard[] = [];
  spawns: string[] = [];
  barks: string[] = [];
  scripts: [string, number | string][] = [];
  aggroLog: boolean[] = [];
  invulnLog: boolean[] = [];
  heals: number[] = [];
  alerts: number[] = [];
  states: string[] = [];
  errors: string[] = [];

  private rand: () => number;
  private busyUntil = -1;
  private current: Attack | null = null;
  private surfaceAt = -1;
  private vx = 0;
  private vz = 0;
  /** Speed of the last move command this frame (0 = none). */
  lastSpeed = 0;
  busyAtThink = false;

  constructor(
    readonly def: EnemyDef,
    seed = 1,
  ) {
    this.rand = mulberry(seed);
  }

  get hpFrac(): number {
    return this.hp;
  }
  get busy(): boolean {
    return this.time < this.busyUntil;
  }
  get dist(): number {
    return Math.hypot(this.player.x - this.x, this.player.z - this.z);
  }
  get dy(): number {
    return this.player.y - this.y;
  }

  rng(): number {
    return this.rand();
  }
  setState(s: string): void {
    this.state = s;
    this.stateTime = 0;
    this.states.push(s);
  }
  move(dx: number, dz: number, speed: number): void {
    if (!finite({ dx, dz, speed })) this.errors.push(`move NaN ${dx} ${dz} ${speed}`);
    const l = Math.hypot(dx, dz);
    if (l < 1e-6) return;
    this.lastSpeed = speed;
    this.vx = (dx / l) * speed;
    this.vz = (dz / l) * speed;
  }
  moveTo(x: number, z: number, speed: number, within = 0.6): boolean {
    if (Math.hypot(x - this.x, z - this.z) <= within) return true;
    this.move(x - this.x, z - this.z, speed);
    return false;
  }
  face(x: number, z: number): void {
    if (!finite({ x, z })) this.errors.push('face NaN');
    this.yaw = Math.atan2(x - this.x, z - this.z);
  }
  facePlayer(): void {
    this.face(this.player.x, this.player.z);
  }
  setAltitude(h: number): void {
    if (!Number.isFinite(h)) this.errors.push('altitude NaN');
    this.altitude = h;
  }
  burrow(on: boolean): void {
    this.burrowed = on;
  }
  attack(a: Attack): boolean {
    if (this.busy || this.staggered) return false;
    if (a.kind === 'erupt' ? !this.burrowed : this.burrowed) return false;
    if (a.kind === 'swoop' && this.def.rig !== 'flyer') return false;
    if (this.player.dead) this.errors.push('attacked a dead player');
    if (!finite(a) || a.windup <= 0) this.errors.push(`bad attack ${JSON.stringify(a)}`);
    if (a.mult > 2.4 || a.mult <= 0) this.errors.push(`mult out of range ${a.mult}`);
    this.attacks.push({ t: this.time, a });
    this.current = a;
    this.busyUntil = this.time + lengthOf(a);
    if (a.kind === 'erupt') this.surfaceAt = this.time + a.windup;
    return true;
  }
  hazard(h: Hazard): void {
    if (!finite(h)) this.errors.push('hazard NaN');
    this.hazards.push(h);
  }
  spawn(defId: string, x: number, z: number): void {
    if (!finite({ x, z })) this.errors.push('spawn NaN');
    this.spawns.push(defId);
  }
  putHome(): void {
    this.x = this.homeX;
    this.z = this.homeZ;
  }
  bark(text: string): void {
    this.barks.push(text);
  }
  alert(radius: number): void {
    this.alerts.push(radius);
  }
  setAggro(on: boolean): void {
    this.aggro = on;
    this.aggroLog.push(on);
  }
  setInvulnerable(on: boolean): void {
    this.invulnerable = on;
    this.invulnLog.push(on);
  }
  heal(frac: number): void {
    this.heals.push(frac);
    this.hp = Math.min(1, this.hp + frac);
  }
  script(key: string, value: number | string): void {
    this.scripts.push([key, value]);
  }

  /** One frame: senses, think, then move the body. */
  tick(brain: MobBrain, dt = DT): void {
    this.attackEnded = false;
    if (this.current && !this.busy) {
      this.attackEnded = true;
      this.lastAttack = this.current.kind;
      this.current = null;
    }
    if (this.surfaceAt >= 0 && this.time >= this.surfaceAt) {
      this.burrowed = false;
      this.surfaceAt = -1;
    }
    this.vx = 0;
    this.vz = 0;
    this.lastSpeed = 0;
    this.busyAtThink = this.busy;
    brain.think(this, dt);
    if (!this.frozen && !this.busy) {
      this.x += this.vx * dt;
      this.z += this.vz * dt;
    }
    this.time += dt;
    this.stateTime += dt;
    this.hurt = 0;
    this.alerted = false;
  }

  phases(): (number | string)[] {
    return this.scripts.filter(([k]) => k === 'boss:phase').map(([, v]) => v);
  }
}

function setup(id: string | EnemyDef, seed = 1): { m: Fake; b: MobBrain } {
  const def = typeof id === 'string' ? getEnemy(id) : id;
  if (!def) throw new Error(`no enemy ${String(id)}`);
  const m = new Fake(def, seed);
  const b = brainFor(def);
  b.init?.(m);
  return { m, b };
}

function run(m: Fake, b: MobBrain, seconds: number, each?: (m: Fake) => void): void {
  const end = m.time + seconds;
  while (m.time < end) {
    each?.(m);
    m.tick(b);
  }
}

const IDLEISH = new Set(['idle', 'notice', 'return']);
const fighting = (m: Fake): boolean => !IDLEISH.has(m.state);

describe('idle and aggro', () => {
  it('stays idle with the player out of sight range', () => {
    const { m, b } = setup('rustler');
    m.player.z = m.def.sight + 5;
    run(m, b, 5);
    expect(m.state).toBe('idle');
    expect(m.aggro).toBe(false);
  });

  it('notices on sight after a short delay, alerts allies, then fights', () => {
    const { m, b } = setup('rustler');
    m.frozen = true;
    m.player.z = m.def.sight - 2;
    m.tick(b);
    expect(m.state).toBe('notice');
    run(m, b, 0.25);
    expect(m.aggro).toBe(false);
    run(m, b, 0.5);
    expect(m.aggro).toBe(true);
    expect(fighting(m)).toBe(true);
    expect(m.alerts.length).toBe(1);
    expect(m.alerts[0]).toBeGreaterThanOrEqual(12);
    expect(m.alerts[0]).toBeLessThanOrEqual(16);
  });

  it('does not aggro through walls', () => {
    const { m, b } = setup('rustler_gun');
    m.los = false;
    m.player.z = 6;
    run(m, b, 5);
    expect(m.state).toBe('idle');
    expect(m.aggro).toBe(false);
  });

  it('aggroes when hurt, even unseen', () => {
    const { m, b } = setup('rustler');
    m.los = false;
    m.player.z = 60;
    m.tick(b);
    m.hurt = 5;
    m.tick(b);
    expect(m.aggro).toBe(true);
    expect(fighting(m)).toBe(true);
  });

  it('aggroes when alerted by an ally, without re-alerting', () => {
    const { m, b } = setup('tin_cutthroat');
    m.los = false;
    m.player.z = 30;
    m.tick(b);
    m.alerted = true;
    run(m, b, 1);
    expect(m.aggro).toBe(true);
    expect(m.alerts.length).toBe(0);
  });

  it('wanders a little near home while idle', () => {
    const { m, b } = setup('rustler');
    m.player.z = 200;
    let far = 0;
    run(m, b, 40, () => (far = Math.max(far, Math.hypot(m.x, m.z))));
    expect(far).toBeGreaterThan(0.2);
    expect(far).toBeLessThan(5);
  });

  it('sentries hold their post facing homeYaw', () => {
    const { m, b } = setup('tin_lookout');
    m.homeYaw = Math.PI / 2;
    m.player.z = 200;
    run(m, b, 10);
    expect(Math.hypot(m.x, m.z)).toBeLessThan(0.01);
    expect(m.yaw).toBeCloseTo(Math.PI / 2, 3);
  });
});

describe('attacks', () => {
  it('only start in range and with line of sight', () => {
    const { m, b } = setup('rustler_gun');
    m.frozen = true;
    // (seen at 22 m, inside the pistol man's 24 m of notice and outside his 14 m of range)
    m.player.z = 22;
    run(m, b, 8);
    expect(m.aggro).toBe(true);
    expect(m.attacks.length).toBe(0);
    m.player.z = 12;
    m.los = false;
    run(m, b, 6);
    expect(m.attacks.length).toBe(0);
    m.los = true;
    run(m, b, 4);
    expect(m.attacks.length).toBeGreaterThan(0);
  });

  it('melee only swings when close', () => {
    const { m, b } = setup('tin_bruiser');
    m.frozen = true;
    m.player.z = 8;
    run(m, b, 6);
    expect(m.attacks.length).toBe(0);
    m.player.z = 2;
    run(m, b, 6);
    expect(m.attacks.length).toBeGreaterThan(0);
  });

  for (const id of ['rustler', 'rustler_gun', 'tin_bruiser', 'tin_rifleman', 'tin_dynamiter']) {
    it(`${id} respects attackEvery`, () => {
      const { m, b } = setup(id);
      const d = m.def;
      const at = d.brain === 'melee' ? d.range * 0.8 : d.brain === 'thrower' ? 15 : d.range * 0.8;
      m.frozen = true;
      run(m, b, 30, () => {
        m.player.x = 0;
        m.player.z = at;
      });
      const starts = m.attacks.map((x) => x.t);
      expect(starts.length).toBeGreaterThan(5);
      for (let i = 1; i < starts.length; i++) {
        expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(d.attackEvery * 0.9);
      }
    });
  }

  it('melee windups are readable', () => {
    for (const def of ENEMIES) {
      const { m, b } = setup(def, 7);
      run(m, b, 25, () => {
        m.player.x = 0;
        m.player.z = Math.min(def.range, 6);
      });
      for (const { a } of m.attacks) expect(a.windup, `${def.id} ${a.kind}`).toBeGreaterThanOrEqual(0.3);
    }
  });

  const SCENARIO: Record<string, { id: string; at: number }> = {
    melee: { id: 'rustler', at: 8 },
    gunner: { id: 'tin_gunhand', at: 14 },
    thrower: { id: 'tin_dynamiter', at: 16 },
    rider: { id: 'tin_rider', at: 25 },
    beast: { id: 'coyote', at: 12 },
    cougar: { id: 'cougar', at: 15 },
    snake: { id: 'rattler', at: 4 },
    wyrm: { id: 'wyrmling', at: 10 },
    flyer: { id: 'vulture', at: 15 },
    bat: { id: 'cave_bat', at: 8 },
    crawler: { id: 'scorpion', at: 10 },
    boss: { id: 'boss_deacon', at: 15 },
  };
  for (const [kind, s] of Object.entries(SCENARIO)) {
    it(`${kind} (${s.id}) attacks in a plausible fight`, () => {
      const { m, b } = setup(s.id);
      m.player.z = s.at;
      run(m, b, 20);
      expect(m.aggro).toBe(true);
      expect(m.attacks.length).toBeGreaterThan(0);
      expect(m.errors).toEqual([]);
    });
  }

  it('every enemy in the roster gets an attack off', () => {
    for (const def of ENEMIES) {
      const { m, b } = setup(def, 3);
      m.player.z = Math.min(def.sight * 0.5, 12);
      run(m, b, 25);
      expect(m.attacks.length, def.id).toBeGreaterThan(0);
      expect(m.errors, def.id).toEqual([]);
    }
  });

  it('gunners use their weapon', () => {
    const shot = (id: string, at: number): Extract<Attack, { kind: 'shot' }> => {
      const { m, b } = setup(id);
      m.frozen = true;
      m.player.z = at;
      run(m, b, 10);
      const a = m.attacks.find((x) => x.a.kind === 'shot')?.a;
      if (!a || a.kind !== 'shot') throw new Error(`${id} never fired`);
      return a;
    };
    const rev = shot('rustler_gun', 10);
    expect(rev.shots).toBe(3);
    expect(rev.interval).toBeCloseTo(0.28);
    const cg = shot('tin_shotgunner', 7);
    expect(cg.pellets).toBe(6);
    const buf = shot('tin_lookout', 40);
    expect(buf.windup).toBeGreaterThanOrEqual(1.2);
    expect(buf.shots).toBe(1);
  });

  it('coach guns hold fire beyond 9 m', () => {
    const { m, b } = setup('tin_shotgunner');
    m.frozen = true;
    m.player.z = 11;
    run(m, b, 8);
    expect(m.attacks.length).toBe(0);
  });

  it('gunners pistol-whip at point blank', () => {
    const { m, b } = setup('rustler_gun');
    m.frozen = true;
    m.player.z = 1.5;
    run(m, b, 3);
    expect(m.attacks.some((x) => x.a.kind === 'melee')).toBe(true);
  });

  it('riders keep moving and fire from the saddle', () => {
    const { m, b } = setup('tin_rider');
    m.player.z = 20;
    let still = 0;
    for (let i = 0; i < 900; i++) {
      m.tick(b);
      const charging = m.busyAtThink && m.attacks.at(-1)?.a.kind === 'charge';
      if (fighting(m) && m.lastSpeed === 0 && !charging) still++;
    }
    expect(still).toBe(0);
    expect(m.attacks.some((x) => x.a.kind === 'shot' && x.a.mobile)).toBe(true);
    expect(m.attacks.some((x) => x.a.kind === 'charge')).toBe(true);
  });

  it('snakes rattle once and then strike', () => {
    const { m, b } = setup('rattler');
    m.player.z = 3;
    run(m, b, 6);
    expect(m.barks.filter((x) => x === '*rattle*').length).toBe(1);
    const bite = m.attacks.find((x) => x.a.kind === 'melee');
    expect(bite && bite.a.kind === 'melee' && bite.a.anim).toBe('bite');
  });

  it('wyrms start burrowed, erupt, fight on the surface and go under again', () => {
    const { m, b } = setup('canyon_wyrm');
    m.tick(b);
    expect(m.burrowed).toBe(true);
    m.player.z = 10;
    let surfaced = 0;
    let reburrowed = false;
    run(m, b, 40, (mm) => {
      if (!mm.burrowed) surfaced++;
      else if (surfaced > 0) reburrowed = true;
    });
    const kinds = new Set(m.attacks.map((x) => x.a.kind));
    expect(kinds.has('erupt')).toBe(true);
    expect(kinds.has('melee') || kinds.has('spit')).toBe(true);
    expect(surfaced * DT).toBeGreaterThan(5);
    expect(reburrowed).toBe(true);
  });

  it('flyers hold altitude and swoop', () => {
    const v = setup('vulture');
    v.m.player.z = 12;
    run(v.m, v.b, 15);
    // (low enough to be in the picture: it was 6 to 9, over the top of it)
    expect(v.m.altitude).toBeGreaterThanOrEqual(3);
    expect(v.m.altitude).toBeLessThanOrEqual(4);
    expect(v.m.attacks.some((x) => x.a.kind === 'swoop')).toBe(true);
    const bat = setup('cave_bat');
    bat.m.player.z = 8;
    run(bat.m, bat.b, 15);
    expect(bat.m.altitude).toBeGreaterThanOrEqual(3);
    expect(bat.m.altitude).toBeLessThanOrEqual(4);
  });

  it('crawlers chain a quick second claw', () => {
    const { m, b } = setup('scorpion');
    m.frozen = true;
    m.player.z = 1.6;
    run(m, b, 20);
    const claws = m.attacks.filter((x) => x.a.kind === 'melee' && x.a.anim === 'claw');
    const pairs = claws.filter((c, i) => i > 0 && c.t - claws[i - 1].t < 1.2);
    expect(pairs.length).toBeGreaterThan(0);
  });

  it('staggers first attacks across a group', () => {
    const firsts: number[] = [];
    for (let seed = 1; seed <= 6; seed++) {
      const { m, b } = setup('rustler', seed);
      m.frozen = true;
      m.player.z = 1.5;
      run(m, b, 4);
      firsts.push(m.attacks[0]?.t ?? 99);
    }
    expect(Math.max(...firsts) - Math.min(...firsts)).toBeGreaterThan(0.2);
  });

  it('a man with no habit of his own, in a crowd, sometimes circles before stepping in', () => {
    const { m, b } = setup(ENEMIES.find((d) => d.elite && d.brain === 'melee')!.id);
    m.allies = 3;
    m.player.z = 6;
    run(m, b, 30);
    expect(m.states).toContain('circle');
  });
});

describe('leash', () => {
  it('breaks off past its leash, can be hurt all the way, and mends once it is home and left alone', () => {
    const { m, b } = setup('rustler');
    m.player.z = 10;
    run(m, b, 2);
    expect(m.aggro).toBe(true);
    // the player wounds it, runs off and drags it out past the leash
    m.hp = 0.4;
    let returned = false;
    run(m, b, 20, (mm) => {
      mm.player.z += 7 * DT;
      if (mm.state === 'return') returned = true;
    });
    expect(returned).toBe(true);
    expect(m.invulnLog).not.toContain(true);
    m.player.z = 500;
    run(m, b, 20);
    expect(m.state).toBe('idle');
    expect(Math.hypot(m.x, m.z)).toBeLessThan(4.5);
    expect(m.heals).toContain(1);
    expect(m.hp).toBe(1);
    expect(m.aggro).toBe(false);
    expect(m.invulnerable).toBe(false);
  });

  /** One that has broken off, `far` from home with 0.4 of its health. */
  function running(id: string, far: number): { m: Fake; b: MobBrain } {
    const { m, b } = setup(id);
    m.player.z = 5;
    run(m, b, 2);
    m.hp = 0.4;
    m.z = far;
    m.player.z = far + 60;
    run(m, b, 0.5);
    expect(m.state).toBe('return');
    return { m, b };
  }

  it('struck from close by on its way home, it turns and fights; from far off it only runs', () => {
    const leash = getEnemy('coyote')!.leash;
    const { m, b } = running('coyote', leash + 4);
    m.hurt = 0.1;
    run(m, b, DT);
    expect(m.state).toBe('return');
    m.player.z = m.z + 2;
    m.hurt = 0.1;
    const n = m.attacks.length;
    run(m, b, 5);
    expect(m.attacks.length).toBeGreaterThan(n);
    expect(m.heals).toEqual([]);
    // left again, it goes; and too far from home it does not turn at all
    m.player.z = 900;
    run(m, b, 30);
    expect(m.hp).toBe(1);
    const far = running('coyote', leash * 2 + 6);
    far.m.player.z = far.m.z + 2;
    far.m.hurt = 0.1;
    run(far.m, far.b, DT);
    expect(far.m.state).toBe('return');
  });

  it('does not mend at home while they go on striking it', () => {
    const { m, b } = running('coyote', getEnemy('coyote')!.leash + 4);
    let hit = 0;
    run(m, b, 24, (mm) => {
      mm.player.z = mm.z + 40;
      if (mm.time - hit > 2) {
        hit = mm.time;
        mm.hurt = 0.05;
      }
    });
    expect(m.heals).toEqual([]);
  });

  it('a boss walks home unhurt, and is whole there', () => {
    const { m, b } = setup('boss_deacon');
    m.player.z = 10;
    run(m, b, 2);
    m.hp = 0.5;
    m.x = m.def.leash + 2;
    m.player.x = 300;
    run(m, b, 1);
    expect(m.invulnerable).toBe(true);
    run(m, b, 30);
    expect(m.hp).toBe(1);
    expect(m.invulnerable).toBe(false);
  });

  it('a boss stuck behind a wall from them is put back on his ground, and does not mend', () => {
    const { m, b } = setup('boss_deacon');
    m.player.z = 10;
    run(m, b, 2);
    m.hp = 0.5;
    m.x = 9;
    m.z = 6;
    m.player.x = 11;
    let back = false;
    run(m, b, 30, (mm) => {
      back ||= Math.hypot(mm.x, mm.z) < 1;
      mm.los = back;
      mm.blocked = !back;
      if (!back) {
        mm.x = 9;
        mm.z = 6;
      }
    });
    expect(back).toBe(true);
    expect(m.aggro).toBe(true);
    expect(m.heals).toEqual([]);
    expect(m.hp).toBe(0.5);
  });

  it.each(['boss_deacon', 'boss_bess', 'boss_crowe', 'boss_ma_hobb', 'boss_hanged_judge'])('%s does not mend behind a wall, however long, nor say his first line twice', (id) => {
    const { m, b } = setup(id);
    m.player.z = 10;
    run(m, b, 2);
    m.hp = 0.9;
    m.x = 9;
    m.player.x = 11;
    const said = m.barks.length;
    const first = m.barks.slice();
    run(m, b, 90, (mm) => {
      mm.los = false;
      mm.blocked = true;
    });
    expect(m.heals).toEqual([]);
    expect(m.hp).toBe(0.9);
    expect(m.aggro).toBe(true);
    expect(m.barks.slice(said).filter((l) => first.includes(l))).toEqual([]);
    // drawn off past his leash with the player at his heels: the same
    m.z = m.def.leash + 3;
    run(m, b, 40, (mm) => {
      mm.los = true;
      mm.blocked = false;
      mm.player.x = mm.x + 12;
      mm.player.z = mm.z;
    });
    expect(m.heals).toEqual([]);
    expect(m.invulnerable).toBe(false);
    // gone for good: he is whole again
    m.player.x = 300;
    run(m, b, 60, (mm) => {
      mm.los = false;
      mm.blocked = false;
    });
    expect(m.heals).toEqual([1]);
    expect(m.aggro).toBe(false);
  });

  it('the Deacon preaches each line of his sermon once in a fight, and not twice', () => {
    const { m, b } = setup('boss_deacon');
    m.player.z = 10;
    run(m, b, 200);
    const said = m.barks.filter((l) => /^51\.1[1-9]$/.test(l));
    expect([...said].sort()).toEqual(['51.11', '51.12', '51.13', '51.14']);
  });

  it('gives up when the player dies, and never attacks a corpse', () => {
    const { m, b } = setup('tin_cutthroat');
    m.player.z = 3;
    run(m, b, 3);
    const n = m.attacks.length;
    m.player.dead = true;
    run(m, b, 15);
    expect(m.attacks.length).toBe(n);
    expect(m.state).toBe('idle');
    expect(m.aggro).toBe(false);
    expect(m.errors).toEqual([]);
  });

  it('wyrms go home underground', () => {
    const { m, b } = setup('dust_wyrm');
    m.player.z = 8;
    run(m, b, 8);
    m.player.dead = true;
    run(m, b, 20);
    expect(m.state).toBe('idle');
    expect(m.burrowed).toBe(true);
  });
});

describe('bosses', () => {
  const BOSSES = ENEMIES.filter((e) => e.boss);
  const unknown: EnemyDef = { ...getEnemy('boss_crowe')!, id: 'boss_unknown', weapon: 'pick' };
  for (const def of [...BOSSES, unknown]) {
    it(`${def.id} steps through its phases as health drops`, () => {
      const { m, b } = setup(def, 11);
      m.player.z = Math.min(12, def.range);
      const T = 90;
      run(m, b, T, (mm) => {
        mm.hp = Math.max(0.02, 1 - mm.time / (T * 0.9));
      });
      expect(m.phases()).toEqual(def.id === 'boss_crowe' ? [1, 2, 3, 4, 5, 6] : def.id === 'boss_silver_queen' ? [1, 2, 3, 4] : [1, 2, 3]);
      expect(m.barks.length).toBeGreaterThanOrEqual(3);
      expect(m.attacks.length).toBeGreaterThan(5);
      expect(m.errors).toEqual([]);
    });
  }

  it('one that has got down where nobody can reach it gives up, and is put back at its post', () => {
    const { m, b } = setup('tin_cutthroat');
    m.player.z = 6;
    run(m, b, 5);
    expect(m.aggro).toBe(true);
    // off the lip: it cannot see them, and it cannot move
    m.x = 30;
    run(m, b, 45, (mm) => {
      mm.los = false;
      mm.blocked = true;
      if (mm.aggro) mm.x = 30;
      mm.player.x = 30;
    });
    expect(m.aggro).toBe(false);
    expect(Math.hypot(m.x - m.homeX, m.z - m.homeZ)).toBeLessThan(1);
    expect(m.hpFrac).toBe(1);
  });

  // (one and two at once; the rest come while the bells on the walls toll: deacon-bells.test.ts)
  it('the Deacon tolls bells and calls acolytes at 66% and 33%', () => {
    const { m, b } = setup('boss_deacon');
    m.player.z = 14;
    run(m, b, 60, (mm) => (mm.hp = Math.max(0.05, 1 - mm.time / 50)));
    expect(m.spawns.filter((s) => s === 'acolyte').length).toBe(3);
    expect(m.hazards.some((h) => h.kind === 'bell')).toBe(true);
    expect(m.attacks.some((x) => x.a.kind === 'shot' && x.a.shots === 6)).toBe(true);
  });

  it('Ma Hobb calls one dynamiter and rolls out kegs', () => {
    const { m, b } = setup('boss_ma_hobb');
    m.player.z = 15;
    run(m, b, 60, (mm) => (mm.hp = Math.max(0.05, 1 - mm.time / 50)));
    expect(m.spawns).toEqual(['tin_dynamiter']);
    expect(m.hazards.some((h) => h.kind === 'blast')).toBe(true);
    expect(m.attacks.some((x) => x.a.kind === 'throw' && (x.a.count ?? 1) > 1)).toBe(true);
  });

  it('Mule-Kick Malone: three sticks, a train of powder that runs to the drifter and past, one cut short, and then empty hands', () => {
    const { m, b } = setup('elite_mule_kick_malone');
    m.frozen = true;
    m.player.z = 12;
    run(m, b, 30);
    const throws = m.attacks.filter((x) => x.a.kind === 'throw');
    expect(throws.slice(0, 4).map((x) => x.a.kind === 'throw' && (x.a.count ?? 1))).toEqual([3, 1, 3, 1]);
    // (nothing for five seconds after the one cut short: go to him)
    expect(throws[2]!.t - throws[1]!.t).toBeGreaterThanOrEqual(5);
    const train = m.hazards.filter((h) => h.kind === 'blast').slice(0, 7);
    expect(train.map((h) => +h.z.toFixed(1))).toEqual([2.4, 4.8, 7.2, 9.6, 12, 14.4, 16.8]);
    for (let i = 1; i < train.length; i++) expect(train[i]!.delay).toBeGreaterThan(train[i - 1]!.delay);
    // (three metres to one side is clear of all of it)
    expect(Math.max(...train.map((h) => h.radius))).toBeLessThan(2);

    // hurt, he runs it twice, a second and a half apart
    const hurt = setup('elite_mule_kick_malone');
    hurt.m.frozen = true;
    hurt.m.player.z = 12;
    hurt.m.hp = 0.4;
    run(hurt.m, hurt.b, 14);
    expect(hurt.m.hazards.length).toBe(14);

    // and whoever stands against him is sent back
    const near = setup('elite_mule_kick_malone');
    near.m.frozen = true;
    near.m.player.z = 2;
    run(near.m, near.b, 6);
    expect(near.m.attacks.some((x) => x.a.kind === 'melee' && (x.a.knockback ?? 0) >= 10)).toBe(true);
  });

  it('Bess vents steam and shovels coals', () => {
    const { m, b } = setup('boss_bess');
    m.player.z = 6;
    run(m, b, 30, (mm) => (mm.player.z = mm.z + 6));
    expect(m.hazards.some((h) => h.kind === 'steam' && (h.linger ?? 0) > 0)).toBe(true);
    expect(m.attacks.some((x) => x.a.kind === 'spit')).toBe(true);
  });

  it('Crowe adds the coach gun, then rockfall and slams', () => {
    const { m, b } = setup('boss_crowe');
    run(m, b, 80, (mm) => {
      // (his shut spells are crowe-room.test.ts: here he is opened as soon as he shuts)
      mm.mem.vent = mm.mem.men = mm.mem.pipes = 0;
      mm.hp = Math.max(0.05, 1 - mm.time / 60);
      // the player backs off now and then, into coach gun range
      mm.player.z = mm.z + (mm.time % 8 < 4 ? 2.5 : 7);
    });
    const kinds = new Set(m.attacks.map((x) => x.a.kind));
    expect(kinds.has('melee')).toBe(true);
    expect(kinds.has('shot')).toBe(true);
    expect(m.hazards.some((h) => h.kind === 'rockfall')).toBe(true);
    expect(m.hazards.some((h) => h.kind === 'steam')).toBe(true);
  });

  it('has six moves in the open, more of them each time she is driven off, and never the same twice running', () => {
    const named = (a: Attack): string => (a.kind === 'deck' ? a.move : a.kind === 'aoe' ? (a.anim ?? '') : a.kind);
    const seen = (hp: number): string[] => {
      const { m, b } = setup('boss_silver_queen', 5);
      m.hp = hp;
      m.player.z = 18;
      Object.assign(m.mem, { carHalf: 6, carX: 0, carY: 4, carZ: 18 });
      run(m, b, 240, (q) => { q.aggro = true; });
      const list = m.attacks.map((x) => named(x.a));
      for (let i = 1; i < list.length; i++) expect(list[i]).not.toBe(list[i - 1]);
      // each is over a second in coming
      for (const x of m.attacks) if (x.a.kind !== 'erupt') expect(x.a.windup, named(x.a)).toBeGreaterThan(1.2);
      return [...new Set(list)].filter((k) => k !== 'erupt').sort();
    };
    expect(seen(0.9)).toEqual(['slam', 'spit', 'sweep']);
    expect(seen(0.5)).toEqual(['below', 'coil', 'slam', 'spit', 'sweep']);
    expect(seen(0.2)).toEqual(['below', 'breath', 'coil', 'slam', 'spit', 'sweep']);
  });

  it('the Silver Queen strikes at the roofs, and each third of her health drives her off to the other side', () => {
    const { m, b } = setup('boss_silver_queen');
    m.player.x = 15;
    m.player.y = 5;
    let up = 0;
    let n = 0;
    const sides = new Set<number>();
    run(m, b, 120, (mm) => {
      mm.hp = Math.max(0.05, 1 - mm.time / 100);
      n++;
      if (!mm.burrowed) up++;
      if (mm.mem.side) sides.add(mm.mem.side);
    });
    expect(m.scripts.filter(([k]) => k === 'queen:driven_off').map(([, v]) => v)).toEqual([1, 2]);
    expect(sides.size).toBe(2);
    expect(up / n).toBeGreaterThan(0.7);
    const kinds = new Set(m.attacks.map((x) => x.a.kind));
    expect([...kinds].sort()).toEqual(['aoe', 'spit']);
  });

  it('the last of the Silver Queen: under the train and up on the other side, her teeth left in the roof, one blow more, and round again', () => {
    const { m, b } = setup('boss_silver_queen');
    m.player.x = 15;
    m.player.y = 5;
    Object.assign(m.mem, { phase: 3, carHalf: 6, carX: 15, carY: 4, carZ: 0 });
    m.hp = 0.14;
    const sides: number[] = [];
    run(m, b, 70, (mm) => {
      mm.aggro = true;
      if (sides.at(-1) !== mm.mem.side) sides.push(mm.mem.side!);
    });
    expect(m.mem.phase).toBe(4);
    // (nobody has driven her off: the quest counts two)
    expect(m.scripts.some(([k]) => k === 'queen:driven_off')).toBe(false);
    expect(sides.length).toBeGreaterThanOrEqual(4);
    const lodged = m.attacks.filter((x) => x.a.kind === 'aoe' && x.a.anim === 'slam' && x.a.recover === BRASS.lodged).length;
    expect(lodged).toBeGreaterThanOrEqual(3);
    expect(m.attacks.length).toBeGreaterThanOrEqual(lodged * 2 - 1);
  });

  it('the Silver Queen stays under where the hunt says there is no ground to come up in', () => {
    const { m, b } = setup('boss_silver_queen');
    m.player.x = 15;
    run(m, b, 6);
    expect(m.burrowed).toBe(false);
    m.mem.blocked = 1;
    run(m, b, 8);
    expect(m.burrowed).toBe(true);
    const before = m.attacks.length;
    run(m, b, 10);
    expect(m.attacks.length).toBe(before);
    m.mem.blocked = 0;
    run(m, b, 6);
    expect(m.burrowed).toBe(false);
  });

  it('the Silver Queen in the tunnel: one bite and no other, only from close behind, a second and a half in the coming', () => {
    const { m, b } = setup('boss_silver_queen');
    m.player.z = 12;
    m.player.y = 4;
    m.mem.bore = 1;
    m.mem.near = 0;
    run(m, b, 6);
    expect(m.attacks.length).toBe(0);
    m.mem.near = 1;
    run(m, b, 30);
    // about one every five seconds, and time between them to hit her
    expect(m.attacks.length).toBeGreaterThan(4);
    expect(m.attacks.length).toBeLessThan(9);
    for (const x of m.attacks) {
      expect(x.a).toMatchObject({ kind: 'aoe', anim: 'bite' });
      expect(x.a.windup).toBeGreaterThanOrEqual(1.5);
      expect(x.a.recover).toBeGreaterThan(2);
    }
  });

  it('the Silver Queen goes for the brass that was rung, not for the drifter, and her teeth stay in it longer', () => {
    for (const bore of [0, 1]) {
      const { m, b } = setup('boss_silver_queen');
      m.player.x = 15;
      m.mem.bore = bore;
      m.mem.near = 1;
      run(m, b, 12);
      const own = Math.max(...m.attacks.filter((x) => x.a.kind === 'aoe').map((x) => x.a.recover ?? 0));
      // rung on the side she is not on: out in the open she crosses under the train for it first
      const side = -(m.mem.side ?? 1);
      Object.assign(m.mem, { lure: 1, lureX: 3, lureY: 4, lureZ: -5, lureSide: side });
      const n = m.attacks.length;
      let dived = false;
      run(m, b, 12, (mm) => {
        dived ||= mm.burrowed;
        if (mm.attacks.length > n) mm.mem.lure = 0;
      });
      const a = m.attacks[n]!.a;
      expect(a).toMatchObject({ kind: 'aoe', at: { x: 3, y: 4, z: -5 } });
      expect(a.windup).toBeGreaterThanOrEqual(1);
      expect(a.recover!).toBeGreaterThan(own + 1);
      if (!bore) {
        expect(dived).toBe(true);
        expect(m.mem.side).toBe(side);
      }
    }
  });

  it('every blow of the Silver Queen is a full second in the coming, to the last of her', () => {
    const { m, b } = setup('boss_silver_queen');
    m.player.x = 15;
    run(m, b, 90, (mm) => {
      mm.hp = Math.max(0.05, 1 - mm.time / 60);
    });
    expect(Math.min(...m.attacks.map((x) => x.a.windup ?? 0))).toBeGreaterThanOrEqual(1);
  });

  it('duelists sidestep when shot', () => {
    for (const id of ['boss_hanged_judge', 'boss_gentleman_ash']) {
      const { m, b } = setup(id);
      m.player.z = 15;
      run(m, b, 3);
      let dodged = false;
      run(m, b, 10, (mm) => {
        if (mm.time % 1 < DT) mm.hurt = 10;
        if (mm.state === 'sidestep') dodged = true;
      });
      expect(dodged, id).toBe(true);
    }
  });
});

describe('attack slots', () => {
  it('without a slot, hangs back 10-15 m and attacks nothing; with one, steps in', () => {
    for (const id of ['rustler', 'rustler_gun', 'coyote', 'tin_dynamiter', 'tin_rider', 'cougar', 'scorpion', 'vulture', 'dust_wyrm']) {
      const { m, b } = setup(id, 3);
      m.slot = false;
      m.player.z = 4;
      m.hurt = 5; // shot at: straight into the fight
      run(m, b, 8);
      expect(m.attacks.length, `${id} attacked while waiting`).toBe(0);
      expect(fighting(m), id).toBe(true);
      expect(m.dist, `${id} at ${m.dist.toFixed(1)} m`).toBeGreaterThanOrEqual(HOLD_NEAR - 1.5);
      expect(m.dist, `${id} at ${m.dist.toFixed(1)} m`).toBeLessThanOrEqual(HOLD_FAR + 1.5);
      m.slot = true;
      run(m, b, 10);
      expect(m.attacks.length, `${id} never stepped in`).toBeGreaterThan(0);
    }
  });

  it('a boss never waits for a slot', () => {
    const { m, b } = setup('boss_bess', 2);
    m.slot = false;
    m.player.z = 3;
    m.hurt = 5;
    run(m, b, 6);
    expect(m.attacks.length).toBeGreaterThan(0);
  });
});

describe('fuzz', () => {
  it('no brain throws or emits NaN over a 60 s random walk', () => {
    let seed = 1;
    for (const def of ENEMIES) {
      for (let k = 0; k < 2; k++) {
        const r = mulberry(seed++ * 977);
        const { m, b } = setup(def, seed);
        m.player.x = (r() - 0.5) * 40;
        m.player.z = (r() - 0.5) * 40;
        const step = (): void => {
          m.player.x += (r() - 0.5) * 2;
          m.player.z += (r() - 0.5) * 2;
          if (r() < 0.01) m.los = !m.los;
          if (r() < 0.01) m.hurt = r() * 20;
          if (r() < 0.005) m.alerted = true;
          if (r() < 0.003) m.player.dead = !m.player.dead;
          if (r() < 0.01) m.allies = Math.floor(r() * 4);
          if (r() < 0.01) m.hp = Math.max(0.01, m.hp - r() * 0.2);
          m.blocked = r() < 0.02;
          m.staggered = r() < 0.01;
        };
        expect(() => run(m, b, 60, step), def.id).not.toThrow();
        expect(m.errors, def.id).toEqual([]);
        expect(Number.isFinite(m.x) && Number.isFinite(m.z), def.id).toBe(true);
      }
    }
  });
});
