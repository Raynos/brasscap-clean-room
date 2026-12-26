// A living enemy: the body, the numbers, and the machinery that turns a
// brain's intentions (types.ts) into movement, telegraphed attacks and hurt.
import * as THREE from 'three';
import { type Turns } from '../../chars/pace';
import { coast, fall } from '../frames';
import { bus } from '../../core/events';
import type { Impact } from '../../chars/impact';
import { Rng } from '../../core/noise';
import type { Physics } from '../../physics/physics';
import { RIVER_Y } from '../../world/layout';
import { pitchAt } from '../../world/props/rolling';
import { borne } from '../wade-logic';
import type { EnemyDef } from '../defs';
import { enemyBaseHp } from '../rules';
import { ruledFoe } from '../rpg/daily-logic';
import type { Vfx } from '../vfx';
import { strikeSurface } from '../vfx-surface';
import { buildBody, type Body } from './body';
import { blindToTrain, landsIn } from './slots-logic';
import { clearGround, underRock } from './clear-ground';
import { DOOR, headroom, WayRound } from './way-round';
import { cameFrom, closeSpeed, MEND, MEND_AFTER, OPEN } from '../blows-logic';
import { armourFactor, plateOf } from './foe-logic';
import { behind, SHUT } from '../crowe-logic';
import { RISE } from './body';
import { BLADE_UP, CLEAR, DROP_AFTER, DROP_NEAR, FEEL_EVERY, RISE_REACH, bladeReaches, clearSpot, fairAttack, flyHeight } from './fair-logic';
import { SWEEP } from './queen-foe';
import { tailCrosses } from '../../chars/queenMoves';
import type { Attack, Hazard, MobBrain, MobView, PlayerSense } from './types';
import { LOST } from './lost-logic';

/** What a mob needs from the world around it (the Mobs manager provides it). */
export interface MobHost {
  readonly physics: Physics;
  readonly vfx: Vfx;
  /** The player, in world space. */
  readonly sense: PlayerSense;
  /** Deal a blow to the player; false if it was dodged or out of reach. */
  hurtPlayer(m: Mob, mult: number, o?: { knockback?: number; kind?: 'melee' | 'shot' | 'blast' }): boolean;
  /** Paint a warning on the ground (world space); `frame` carries it on a moving deck. */
  warn(x: number, y: number, z: number, radius: number, seconds: number, frame?: THREE.Object3D | null, deck?: number): void;
  bomb(m: Mob, from: THREE.Vector3, to: THREE.Vector3, fuse: number, radius: number, mult: number): void;
  spit(m: Mob, from: THREE.Vector3, vel: THREE.Vector3, radius: number, mult: number, gravity: number): void;
  hazard(m: Mob, h: Hazard): void;
  spawnAdd(m: Mob, defId: string, x: number, z: number): void;
  bark(m: Mob, text: string): void;
  alert(m: Mob, radius: number): void;
  aggroChanged(m: Mob, on: boolean): void;
  script(key: string, value: number | string): void;
  alliesNear(m: Mob): number;
  /** A shot was fired (sound, tracer are done by the mob; this is for noise). */
  shotFired(m: Mob, from: THREE.Vector3, to: THREE.Vector3, hit: boolean): void;
  /**
   * One blow at a time on the drifter (fair-logic.ts BlowClock): may this
   * attack start now? If so it is booked. Left out (a test's host): always.
   */
  mayAttack?(m: Mob, a: Attack): boolean;
  /** The bare land's height there (the river's bed). Left out (a test's host): there is no river. */
  bed?(x: number, z: number): number;
  /** Keeps out of somebody else's fight (a happening beside its camp) unless it is hit itself. */
  hushed?(m: Mob): boolean;
  /** Running in a charge along (dx, dz): has it run into something that stops it for good? */
  rams?(m: Mob, dx: number, dz: number): boolean;
  /** Standing on something built (a roof, a stack of crates), not on the lie of the land. */
  perched?(m: Mob): boolean;
  /** The drifter is on the end of this one's rope: along they go, this tick. */
  haul?(m: Mob, pull: number): void;
  /** The deck of the car under a world point, if there is one. */
  deckUnder?(p: THREE.Vector3): MobFrame | null;
  /** An attack that was booked will not land after all. */
  calledOff?(m: Mob): void;
}

/** How far from its middle Lou's loop still has them, m, and how long he lies when he is put out of the saddle, s. */
export const LOOP = 1.3;
const UNSEATED = 1.7;

/** Riding something that moves: positions are local to it. */
export interface MobFrame {
  node: THREE.Object3D;
  /** Deck height (local y the feet stand on). */
  y: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** The pitch of a roof (rolling.ts `Deck.falls`): boots on it stand lower toward its eaves. */
  falls?: readonly (readonly [number, number])[];
  /** Footprints (local x/z centre and half extents) of things on the deck to walk round: crates, a cupola. */
  solids?: readonly FrameSolid[];
  /** Half the width of the deck a blow is painted on, where that is narrower than the blow (a roof). */
  deck?: number;
  /** World velocity of the frame, if what is thrown from it should carry it (the Queen pacing the train). */
  vel?: THREE.Vector3;
}

export interface FrameSolid {
  x: number;
  z: number;
  hx: number;
  hz: number;
}

/**
 * Where a body of radius `r` that wants to stand at (x, z) ends up on a
 * frame: out of any solid (by the shortest way), inside the deck bounds.
 * Writes `out`; returns true if it had to be moved.
 */
export function keepOnFrame(f: MobFrame, x: number, z: number, r: number, out: { x: number; z: number }): boolean {
  let nx = THREE.MathUtils.clamp(x, f.minX, f.maxX);
  let nz = THREE.MathUtils.clamp(z, f.minZ, f.maxZ);
  for (const s of f.solids ?? []) {
    const ex = s.hx + r;
    const ez = s.hz + r;
    const dx = nx - s.x;
    const dz = nz - s.z;
    if (Math.abs(dx) >= ex || Math.abs(dz) >= ez) continue;
    // out along the shallower axis, preferring a side that stays on the deck
    const px = ex - Math.abs(dx);
    const pz = ez - Math.abs(dz);
    const sx = dx >= 0 ? 1 : -1;
    const sz = dz >= 0 ? 1 : -1;
    const xOk = s.x + sx * ex >= f.minX && s.x + sx * ex <= f.maxX;
    const zOk = s.z + sz * ez >= f.minZ && s.z + sz * ez <= f.maxZ;
    if ((px <= pz && xOk) || !zOk) nx = s.x + sx * ex;
    else nz = s.z + sz * ez;
  }
  nx = THREE.MathUtils.clamp(nx, f.minX, f.maxX);
  nz = THREE.MathUtils.clamp(nz, f.minZ, f.maxZ);
  out.x = nx;
  out.z = nz;
  return Math.abs(nx - x) > 1e-6 || Math.abs(nz - z) > 1e-6;
}

/** How far a body slides for each metre a second it was sent off at, against one that keeps its feet. */
const SLID = Math.exp(-5 / 60);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _xz = { x: 0, z: 0 };
/** The drifter's middle to the front of them, m. */
const MAN = 0.34;
const DEG = Math.PI / 180;
let nextUid = 1;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** How long the dead lie where they fell, and how long the ground takes to have them, seconds. */
const CORPSE_LIES = 6;
const CORPSE_SINKS = 3.2;
/** How far under its own spot a boss will step down, m, and anybody whose post is a deck over a drop. */
const BOSS_FLOOR = 2.5;
const DECK_FLOOR = 0.9;
/** Height of the feeler that stops a walker at a wall, metres over the feet. */
const KNEE = 0.55;
/** Under somebody it cannot reach: how near that is, how long before it looks for the way round, how long a try at it (or a stand off) lasts, and how far off it stands. */
const UNDER_NEAR = 5;
const UNDER_FOR = 0.6;
const UNDER_TRY = 6;
const STAND_OFF = 7.5;
/** This far over its own ground it is up on something, m, and after this long there it jumps down. */
const HIGH = 2.2;
const HIGH_FOR = 4;
/** How far past where it lands a beast's leap still catches somebody, m: as far as when it landed on their feet. */
const LEAP_GIVE = 0.6;
/** How wide of a drifter's middle a swoop goes by, m, besides its own half. */
const PASS = 0.55;
/** How fast a small beast backs off somebody who walks onto it, m/s. */
const GIVE = 3.2;
/** Whoever's feet are this far over the roof is over the Queen's tail, m. */
const TAIL_TOP = 0.75;

/** Once it is on its way round it may go this far from them. */
const REACH_ROUND = 16;
/** The foe that is looking for a way round now. */
let looking: Mob | null = null;

/** This near, metres, something asleep in the ground feels whoever walks over it. */
const TREAD = 6;
/** Seconds under the ground with no clear place to come up before it takes any floor there is. */
const ANY_FLOOR = 12;
/** ... and before it takes one among the posts of a gallery, s. */
const ANY_PLACE = 19;
/** And how far along it will go for one with height enough, m. */
const FAR_FLOOR = 14;

export class Mob implements MobView {
  readonly uid = nextUid++;
  readonly body: Body;
  /** As built, unless a daily dungeon's rule changed it at spawn (underRule). */
  maxHp: number;
  hp: number;
  /** The daily dungeon rule this one fights under ('' = none), and what it does to it. */
  rule = '';
  hpScale = 1;
  /** How many times its own health it has, for the arms the drifter carries (rules/toughness.ts). */
  tough = 1;
  /** Called in by a boss: his fight has its length, and they are a part of it. */
  forBoss = false;
  dmgScale = 1;
  /** Feet, in the mob's frame. */
  readonly pos = new THREE.Vector3();
  /** Feet, in the world. */
  readonly wpos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  yaw = 0;
  readonly home = new THREE.Vector3();
  homeYaw = 0;
  time = 0;
  dead = false;
  /** Seconds since death (corpse timer). */
  deadT = 0;
  /** Corpse has sunk away; the manager should drop it. */
  gone = false;
  private dustAcc = 0;
  aggro = false;
  /** Metres a second an attack's lunge is carrying the body this frame, straight ahead. */
  private carried = 0;
  invulnerable = false;
  /** Health it cannot be brought below: a set piece has something for it to do first (deacon-fall.ts). */
  least = 0;
  burrowed = false;
  staggerT = 0;
  hurt = 0;
  alerted = false;
  /** Sees nobody (a train's crew, of someone standing by the line: they are not looking for a fight on the platform). */
  blind = false;
  /** At the head of the others: it does not wait its turn, any more than a boss does (slots-logic.ts). */
  leads = false;
  /** Holds one of the drifter's attack slots (set each frame by the manager, slots-logic.ts). */
  slot = false;
  /** Own clock: when it last took a slot, began an attack, was hit by the drifter. */
  slotAt = 0;
  attackAt = -99;
  /** Share of a blow its plate or hide stops (foe-logic.ts); its health is less by as much, so it takes as long to kill. */
  readonly plate: number;
  /** Cut: what is still to bleed, and for how long. */
  private bleed = 0;
  private bleedT = 0;
  private dripT = 0;
  /** Its plate split (Sunder): armour and poise lost, until when. */
  private splitArmor = 0;
  private splitPoise = 0;
  private splitUntil = -1;
  /** Guard: 0 whole, 1 broken (blows-logic.ts); and seconds it still stands open to a finisher. */
  strain = 0;
  openT = 0;
  /** Flat on the ground. */
  down = false;
  /** Dead, and not to be taken by the dust yet: a scene is played over the body. */
  lies = false;
  /** Bound with the rope until then (own clock). */
  tiedUntil = -1;
  private mendAt = 0;
  /** Attacks begun so far. */
  attacks = 0;
  hitAt = -99;
  /** Called off (a happening's pack after it ends): walks away from the drifter until out of sight, then goes. */
  leaving = false;
  /** ...and runs for it, rather than walks. */
  routed = false;
  leaveT = 0;
  /** Brought in for a while (a happening): once it calms down it leaves rather than settle where it stood. */
  transient = false;
  allies = 0;
  attackEnded = false;
  lastAttack: Attack['kind'] | null = null;
  blocked = false;
  los = false;
  dist = 999;
  dy = 0;
  state = 'idle';
  stateTime = 0;
  mem: Record<string, number> = {};
  /** The player as this mob sees them (its own frame). */
  player: PlayerSense;
  frame: MobFrame | null = null;
  /** Spawn bookkeeping for the manager. */
  spawnId = '';
  camp = '';
  /** Flyers: wanted height above ground. */
  private alt = 0;
  private altNow = 0;
  private random: Rng;
  private brain: MobBrain;
  // intents for this frame
  private wantX = 0;
  private wantZ = 0;
  private wantSpeed = 0;
  private faceX = 0;
  private faceZ = 0;
  private faceSet = false;
  // attack in progress
  private cur: Attack | null = null;
  private atkT = 0;
  /** The attack it is in, and how far into it (the sound asks). */
  get blow(): Attack | null {
    return this.cur;
  }
  get blowT(): number {
    return this.atkT;
  }
  private fired = false;
  private shots = 0;
  private shotT = 0;
  /** An aimed shot: where the sights settled, the next wink of the scope, and whether they have settled. */
  private aimAt = new THREE.Vector3();
  private winkT = 0;
  private locked = false;
  private hitDone = false;
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private losT = 0;
  private push = new THREE.Vector3();
  private turnRate = 0;
  private flying: boolean;
  /** Its post is a deck with a drop all round it, and it keeps to it. */
  deck = false;
  private stood = new THREE.Vector2();
  /** In the saddle: it goes where the horse is pointed. */
  private get rider(): boolean {
    return this.def.brain === 'rider' && !this.body.afoot;
  }
  private wyrm: boolean;
  private dustT = 0;
  private localSense: PlayerSense | null = null;

  constructor(
    readonly def: EnemyDef,
    readonly level: number,
    brain: MobBrain,
    private host: MobHost,
    seed: number,
    /** the body that already stands there (a duel, a scene): the foe goes on in it */
    standing?: Body,
  ) {
    this.random = new Rng(seed * 2654435761 + 17);
    this.brain = brain;
    this.body = standing ?? buildBody(def, seed, host.physics);
    this.plate = plateOf(def, this.body.armored);
    this.maxHp = Math.max(1, Math.round(enemyBaseHp(level) * def.hpMult * (1 - this.plate)));
    this.hp = this.maxHp;
    this.player = host.sense;
    this.flying = def.rig === 'flyer';
    this.wyrm = def.brain === 'wyrm' || (def.rig === 'serpent' && def.brain === 'boss');
    if (this.wyrm) {
      this.burrowed = true;
      this.body.setSunk(1);
    }
    this.losT = this.random.next() * 0.3;
  }

  /** The weight of its blows: the kind's, times the day's rule (every hurt it deals goes by this). */
  get dmgMult(): number {
    return this.def.dmgMult * this.dmgScale;
  }

  /** As much more to kill as the drifter's arms ask. Not once a fight has begun: nobody mends because a gun was changed. */
  toughen(k: number): void {
    if (this.forBoss || this.dead || this.aggro || this.hp < this.maxHp || Math.abs(k - this.tough) < 0.01) return;
    this.maxHp = this.hp = Math.max(1, Math.round((this.maxHp / this.tough) * k));
    this.tough = k;
  }

  /** Put a daily dungeon's rule on a fresh foe (before it is hurt): more or less to kill, heavier blows. */
  underRule(rule: { id: string; foeHp: number; foeDamage: number }): void {
    const base = Math.max(1, Math.round(enemyBaseHp(this.level) * this.def.hpMult * (1 - this.plate)));
    const r = ruledFoe(base, 1, rule);
    this.rule = rule.id;
    this.hpScale = rule.foeHp;
    this.dmgScale = r.dmgMult;
    this.maxHp = this.hp = Math.max(1, Math.round(r.maxHp * this.tough));
  }

  place(x: number, y: number, z: number, yaw: number, frame: MobFrame | null = null): void {
    this.frame = frame;
    this.pos.set(x, y, z);
    this.home.set(x, y, z);
    this.stood.set(x, z);
    this.yaw = this.homeYaw = yaw;
    if (frame) {
      frame.node.add(this.body.root);
      this.localSense = { ...this.host.sense };
      this.player = this.localSense;
    }
    this.sync();
    this.brain.init?.(this);
  }

  // ---------------------------------------------------------------- MobView: senses
  get x(): number {
    return this.pos.x;
  }
  get y(): number {
    return this.pos.y;
  }
  get z(): number {
    return this.pos.z;
  }
  get homeX(): number {
    return this.home.x;
  }
  get homeY(): number {
    return this.home.y;
  }
  get homeZ(): number {
    return this.home.z;
  }
  get hpFrac(): number {
    return this.hp / this.maxHp;
  }
  get busy(): boolean {
    return this.cur !== null || this.staggerT > 0 || this.dead;
  }
  get staggered(): boolean {
    return this.staggerT > 0;
  }
  rng(): number {
    return this.random.next();
  }
  /** On the ground while the drifter is aboard the train: it does not see them go by. */
  get trainBlind(): boolean {
    return blindToTrain({ onFrame: !!this.frame, aboard: !!this.host.sense.aboard, aggro: this.aggro });
  }
  /** Of a camp, and the drifter is in the streets (or on the first quest's road). */
  get calledHome(): boolean {
    return !!this.host.sense.haven && !!this.spawnId;
  }
  /** Can the player hit it right now? */
  get targetable(): boolean {
    return !this.dead && !this.burrowed;
  }
  get radius(): number {
    return this.body.radius;
  }
  get height(): number {
    return this.down ? Math.min(this.body.height, Math.max(0.6, this.body.radius * 1.6)) : this.body.height;
  }
  /** Centre of mass in the world. */
  center(out: THREE.Vector3): THREE.Vector3 {
    if (this.body.mass?.(out)) return out;
    return out.copy(this.wpos).setY(this.wpos.y + this.height * 0.55);
  }

  // ---------------------------------------------------------------- MobView: commands
  setState(s: string): void {
    if (s !== this.state) {
      this.state = s;
      if (s === 'notice' && this.mem.spot) this.body.signal?.('shout', .62);
      this.stateTime = 0;
    }
  }
  move(dirX: number, dirZ: number, speed: number): void {
    const l = Math.hypot(dirX, dirZ);
    if (l < 1e-4) return;
    this.wantX = dirX / l;
    this.wantZ = dirZ / l;
    this.wantSpeed = speed;
  }
  moveTo(x: number, z: number, speed: number, within = 0.6): boolean {
    const dx = x - this.pos.x;
    const dz = z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d <= within) return true;
    // ease into the stop so they don't overshoot and jitter
    this.move(dx, dz, Math.min(speed, Math.max(0.6, d * 4)));
    return false;
  }
  face(x: number, z: number): void {
    this.faceX = x;
    this.faceZ = z;
    this.faceSet = true;
  }
  facePlayer(): void {
    this.face(this.player.x, this.player.z);
  }
  setAltitude(h: number): void {
    this.alt = h;
  }
  burrow(on: boolean): void {
    if (!this.wyrm || this.cur || on === this.burrowed) return;
    this.burrowed = on;
    this.body.setSunk(on ? 1 : 0);
    this.host.vfx.poof(_a.copy(this.wpos).setY(this.wpos.y + 0.3), [0.9, 0.55, 0.32], 1.5 * this.def.scale);
  }
  attack(a: Attack): boolean {
    if (this.busy || this.going) return false;
    if (a.kind === 'erupt' && !this.burrowed) return false;
    if (a.kind !== 'erupt' && this.burrowed) return false;
    if (a.kind === 'swoop' && !this.flying) return false;
    // (nor at the soles of somebody a floor up)
    if (this.round && this.def.range < 4 && this.dy > BLADE_UP) return false;
    // nothing hurts without a full second's notice, and one blow at a time
    a = fairAttack(a);
    if (a.kind === 'erupt' && !this.findRise()) return false;
    if (this.host.mayAttack && !this.host.mayAttack(this, a)) return false;
    this.cur = a;
    this.attacks++;
    this.attackAt = this.time;
    this.atkT = 0;
    this.fired = false;
    this.hitDone = false;
    this.shots = 0;
    this.shotT = 0;
    this.winkT = 0;
    this.locked = false;
    const p = this.player;
    this.to.set(p.x, p.y, p.z);
    this.from.copy(this.pos);
    if (a.kind === 'erupt') this.to.copy(this.rise);
    if (a.kind === 'shot') {
      // a wink of light off the barrel: the tell
      this.host.vfx.glint(this.body.muzzle(_a), 0.3, 0.18, [4, 3.5, 2.5]);
      this.body.signal?.(a.shots === 6 ? 'fan' : 'shot', a.windup);
    } else if (a.kind === 'aoe') {
      // (on itself, at the drifter's feet, or at a spot it has been called to)
      const c = a.at === 'self' ? this.pos : this.to;
      if (a.at === 'self') this.to.copy(this.pos);
      else if (a.at !== 'player') this.to.copy(a.at);
      this.toWorld(_a.copy(c));
      this.host.warn(_a.x, _a.y, _a.z, a.radius, a.windup, this.frame?.node ?? null, this.frame?.deck);
      this.body.strikeAt?.(this.to, this.pos, this.yaw);
      this.body.attack(a);
    } else if (a.kind === 'deck') {
      this.to.copy(a.at);
      this.hpWas = this.hp;
      this.swept = 0;
      // (her tail is its own warning: it is over the roofs for all to see. The others are painted, the length of the car)
      if (a.move !== 'sweep') {
        this.toWorld(_a.copy(this.to));
        this.host.warn(_a.x, _a.y, _a.z, a.half + 0.6, a.windup, this.frame?.node ?? null, this.frame?.deck);
      }
      this.body.strikeAt?.(this.to, this.pos, this.yaw, a.way);
      this.body.attack(a);
    } else if (a.kind === 'erupt') {
      this.toWorld(_a.copy(this.to));
      this.body.warnEruption?.(_a, a.windup);
      this.host.warn(_a.x, _a.y, _a.z, a.radius, a.windup, this.frame?.node ?? null, this.frame?.deck);
    } else {
      if (a.kind === 'spit') this.body.strikeAt?.(this.to, this.pos, this.yaw);
      this.body.attack(a);
    }
    return true;
  }
  /** Her health when a `deck` attack began, and how far its sweep has come. */
  private hpWas = 0;
  private swept = 0;
  /** Where it will come up next, and when it may look for a place again (looking is a few hundred rays). */
  private rise = new THREE.Vector3();
  private riseAt = -1;
  /** The room round that place and over it that it was chosen for, m. */
  private riseRoom = CLEAR;
  private riseOver = 6;
  private riseBuilt = CLEAR;

  /**
   * A place to come up: the nearest to the drifter with room round it, on the
   * wyrm's own side of them; if the drifter is out of its reach (a roof, a
   * ledge) or hemmed in, the nearest to itself. None: it stays under.
   */
  private findRise(): boolean {
    if (this.time < this.riseAt) return false;
    const ph = this.host.physics;
    const p = this.player;
    const clear = Math.max(CLEAR, this.body.radius + 1);
    const head = Math.max(6, this.body.height * 1.3);
    let y = 0;
    const seek = (x: number, py: number, z: number, reach: number, room = clear, over = head, step?: number, built = room) => {
      const ok = (cx: number, cz: number) => {
        const g = clearGround(ph, cx, py, cz, room, over, built);
        if (g === null) return false;
        y = g;
        this.riseRoom = room;
        this.riseOver = over;
        this.riseBuilt = built;
        return true;
      };
      return clearSpot(x, z, reach, Math.atan2(this.pos.x - x, this.pos.z - z), ok, step);
    };
    const at = (this.dist < 6 && Math.abs(this.dy) < 2 ? seek(p.x, p.y, p.z, RISE_REACH) : null) ?? seek(this.pos.x, this.pos.y, this.pos.z, RISE_REACH)
      // (in a shaft there is no such place at all, and nobody can strike it under there: any floor somebody could stand on, then)
      ?? (this.stateTime > ANY_FLOOR * (this.def.boss ? 2 : 1) ? this.anyFloor(seek) : null);
    this.riseAt = at ? -1 : this.time + 0.4;
    if (!at) return false;
    this.rise.set(at.x, y, at.z);
    return true;
  }

  /**
   * ... with a roof it can stand up under, though it be a way along the gallery. (A silverback stands 5.8 m:
   * where the roof was 4 m up its head went into the rock.) Only where there is none at all, any floor.
   * Between walls of rock, that is: a wyrmling came up between the rails of a plank walk. (A boss waits longer as it is.)
   */
  private anyFloor(seek: (x: number, y: number, z: number, reach: number, room: number, over: number, step?: number, built?: number) => { x: number; z: number } | null): { x: number; z: number } | null {
    const { x, y, z } = this.pos;
    const tall = this.body.height + 0.2;
    // (rock overhead: in a gallery there may be posts everywhere. Under the sky it goes on below, and never comes up between walls)
    const late = !!this.def.boss || (this.stateTime > ANY_PLACE && underRock(this.host.physics, x, y, z));
    const built = late ? 0.8 : CLEAR;
    const near = seek(x, y, z, RISE_REACH, 0.8, tall, undefined, built);
    // (a small one has no need of a higher roof, so none to go looking for one)
    if (near || tall <= 2.2) return near;
    return seek(x, y, z, FAR_FLOOR, 0.8, tall, 1, built) ?? (late ? seek(x, y, z, RISE_REACH, 0.8, 2.2, undefined, built) : null);
  }

  hazard(h: Hazard): void {
    this.host.hazard(this, h);
  }
  spawn(defId: string, x: number, z: number): void {
    this.host.spawnAdd(this, defId, x, z);
  }
  putHome(): void {
    this.pos.set(this.home.x, this.home.y, this.home.z);
    this.vel.set(0, 0, 0);
  }
  /** Lost to the drifter for a minute (lost-logic.ts): back to its own place, and roused if it lies under the ground. */
  startAgain(): void {
    if (this.dead || this.invulnerable || this.cur) return;
    if (this.wyrm || Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z) > LOST.strayed || Math.abs(this.pos.y - this.home.y) > 3) this.putHome();
    if (!this.burrowed) return;
    this.mem.letGo = 0;
    this.alerted = true;
  }
  bark(text: string): void {
    this.host.bark(this, text);
  }
  alert(radius: number): void {
    this.host.alert(this, radius);
  }
  setAggro(on: boolean): void {
    if (on === this.aggro) return;
    this.aggro = on;
    this.host.aggroChanged(this, on);
  }
  setInvulnerable(on: boolean): void {
    this.invulnerable = on;
  }
  heal(frac: number): void {
    if (!this.dead) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * frac);
  }
  script(key: string, value: number | string): void {
    this.host.script(key, value);
  }

  // ---------------------------------------------------------------- being hit
  /**
   * Roped: dragged along (dx, dz) (world, unit) at `pull` m/s and held down
   * for `seconds`, whatever it was in the middle of. `tied`: bound hand and
   * foot, so a blow does not get it up any sooner.
   */
  roped(dx: number, dz: number, pull: number, seconds: number, tied = false): void {
    if (this.dead || this.invulnerable || this.wyrm) return;
    _c.set(dx, 0, dz);
    if (this.frame) {
      this.frame.node.getWorldQuaternion(_q).invert();
      _c.applyQuaternion(_q);
    }
    if (tied) this.tiedUntil = this.time + seconds;
    // hauled off his feet toward the thrower (or, too much man for that, only checked)
    if (seconds > 1) {
      this.knock(cameFrom(this.yaw, _c.x, _c.z), Math.max(this.staggerT, seconds));
      this.staggerT = Math.max(this.staggerT, seconds);
    } else {
      this.callOff();
      this.staggerT = Math.max(this.staggerT, seconds);
      this.body.stagger();
      this.body.aim(0, 0);
    }
    this.push.set(_c.x, 0, _c.z).multiplyScalar(pull);
  }

  // ---------------------------------------------------------------- what a skill leaves on it
  /** How hard it is to shift right now. */
  get poise(): number {
    return this.def.poise * (this.time < this.splitUntil ? 1 - this.splitPoise : 1);
  }
  get sundered(): boolean {
    return this.time < this.splitUntil;
  }
  get bleeding(): boolean {
    return this.bleedT > 0;
  }
  /** What of a blow gets through: 1 on bare skin, less on plate, more where the plate is split. */
  through(pierce = 0, dir?: { x: number; z: number }): number {
    return armourFactor(this.plate, this.sundered ? this.splitArmor : 0, pierce) * (this.shutTo(dir) ? SHUT : 1);
  }

  /** Crowe with his valves shut: is his plate in the way of a blow going this way? */
  shutTo(dir?: { x: number; z: number }): boolean {
    return this.mem.shut === 1 && !(dir && behind(dir.x, dir.z, this.yaw));
  }

  /** Bleed `total` over `seconds` (a second cut adds to the first). What cannot be hurt now cannot be cut. */
  cut(total: number, seconds: number): void {
    if (this.dead || this.invulnerable || this.burrowed) return;
    this.bleed += total;
    this.bleedT = Math.max(this.bleedT, seconds);
    if (this.dripT <= 0) this.dripT = Math.min(1, seconds);
  }

  /** Split its plate. */
  sunder(armor: number, poise: number, seconds: number): void {
    this.splitArmor = armor;
    this.splitPoise = poise;
    this.splitUntil = this.time + seconds;
  }

  /** Something great has gone up beside it: off its feet, away from (x, z). */
  thrown(x: number, z: number, seconds: number): void {
    if (this.dead || this.invulnerable) return;
    this.knock(wrap(Math.atan2(x - this.wpos.x, z - this.wpos.z) - this.yaw), seconds);
  }

  /** Off its feet, away from a blow that came from `from`, and up again when `seconds` are nearly out. */
  private knock(from: number, seconds: number): void {
    this.callOff();
    this.staggerT = this.down ? Math.max(this.staggerT, Math.min(seconds, 1.4)) : seconds;
    this.body.aim(0, 0);
    this.body.setAir(false);
    if (this.body.fall && !this.rider && !this.wyrm && !this.flying && seconds > RISE) {
      this.down = true;
      this.body.fall(from);
    } else this.body.stagger(from);
  }

  // ---------------------------------------------------------------- a rider and his horse
  get afoot(): boolean {
    return !!this.body.afoot;
  }
  unseat(): void {
    if (this.dead || !this.body.unseat || this.body.afoot) return;
    this.callOff();
    this.body.unseat();
    this.vel.set(0, 0, 0);
    this.knock(0, UNSEATED);
    this.host.vfx.dust(_a.copy(this.wpos), 2.5);
  }
  whistle(): void {
    this.body.whistle?.();
  }
  /** `now`: under a cut, wherever the horse has got to. */
  remount(now = false): boolean {
    if (this.dead || (!now && (this.busy || this.staggered))) return false;
    const yaw = this.body.remount?.(_a, now);
    if (yaw === undefined || yaw === null) return false;
    this.pos.copy(_a);
    this.yaw = yaw;
    this.vel.set(0, 0, 0);
    this.sync();
    return true;
  }

  /** The loop of Lou's lariat, in the world, while it is out of his hand or over his head (lou.ts draws it). */
  roping(out: THREE.Vector3): 'whirl' | 'fly' | 'held' | null {
    const a = this.cur;
    if (this.dead || a?.kind !== 'rope') return null;
    const s = this.host.sense;
    const t = this.atkT - a.windup;
    if (t < 0) {
      this.body.head(out).y += 0.75;
      return 'whirl';
    }
    if (t < a.fly) {
      const u = t / a.fly;
      this.body.head(_c);
      this.toWorld(out.copy(this.to));
      out.set(_c.x + (out.x - _c.x) * u, _c.y + (out.y + 0.9 - _c.y) * u + 1.3 * u * (1 - u) * 4 * 0.5, _c.z + (out.z - _c.z) * u);
      return 'fly';
    }
    if (!this.hitDone) return null;
    out.set(s.x, s.y + 1.05, s.z);
    return 'held';
  }

  /** Wear its guard down; returns true at the blow that breaks it. */
  strainBy(n: number): boolean {
    if (this.dead || this.openT > 0 || this.burrowed || this.invulnerable || this.mem.shut === 1) return false;
    this.strain += n;
    if (this.strain < 1) return false;
    this.knockOpen(this.def.boss ? OPEN.boss : OPEN.common);
    return true;
  }

  /** Its guard is broken, whatever broke it: it stands open for so long. */
  knockOpen(seconds: number): void {
    this.strain = 0;
    this.openT = seconds;
    this.callOff();
    this.staggerT = Math.max(this.staggerT, this.openT);
    this.body.aim(0, 0);
    this.body.setAir(false);
    if (!this.down) {
      if (this.body.daze) this.body.daze(true);
      else this.body.stagger();
    }
  }

  /** The finisher has been had: up, or down for good. */
  shut(): void {
    this.openT = 0;
    this.body.daze?.(false);
  }

  /** Can a blade turn the blow it is about to land? */
  get turnable(): boolean {
    const a = this.cur;
    return !!a && !this.dead && (a.kind === 'melee' || a.kind === 'swoop') && !('armored' in a && a.armored);
  }
  /** One that no blade turns: get out of the way of it. */
  get grave(): boolean {
    const a = this.cur;
    return !!a && !this.dead && !this.turnable && (a.kind === 'melee' || a.kind === 'aoe' || a.kind === 'deck' || a.kind === 'charge' || a.kind === 'leap' || a.kind === 'swoop');
  }

  /** Thrown along `dir` (world) at `speed` m/s; heavy ones less. */
  shove(dir: THREE.Vector3, speed: number): void {
    _c.copy(dir).setY(0).normalize();
    if (this.frame) _c.applyQuaternion(this.frame.node.getWorldQuaternion(_q).invert());
    this.push.addScaledVector(_c, speed * (1 - this.poise * 0.8));
  }

  /** A boss's own shot has it (boss-stage.ts): it breathes, and that is all. It is still in its fight, so its bar and its music stay. */
  held = false;
  /** A boss nobody has laid eyes on yet: no bar and no name, though it is roused (game/queen-sight.ts). */
  unseen = false;
  /** How fast whoever holds him is taking him along, m/s, for his legs or his horse's. */
  pace = 0;
  /** Its death is played by somebody else: no slowing of the clock over it. */
  staged = false;
  /** Whatever it was at, it is no longer at it: on its feet, hands down, standing still. */
  hush(): void {
    this.callOff();
    this.staggerT = 0;
    this.shut();
    if (this.down) {
      this.down = false;
      this.body.rise?.();
    }
    this.body.aim(0, 0);
    this.body.setAir(false);
    this.legs = [];
    this.hop = null;
    this.vel.set(0, 0, 0);
    this.push.set(0, 0, 0);
  }

  /** Set down somewhere by a piece that has it (its home stays where it was). */
  put(x: number, y: number, z: number, yaw = this.yaw): void {
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.vel.set(0, 0, 0);
    this.sync();
  }

  /** Set down on another deck, in the middle of whatever it was at. */
  board(f: MobFrame, x: number, z: number, yaw: number): void {
    this.hop = null;
    this.frame = f;
    f.node.add(this.body.root);
    this.home.set(x, f.y, z);
    this.put(x, f.y, z, yaw);
    this.body.setAir(false);
  }

  private waitingForEntrance = false;

  /** A scene has a stand-in for this fighter. An attack begun before
   * the cut must not land without its warning when the real body returns. */
  waitForEntrance(): () => void {
    this.callOff();
    this.setAggro(false);
    this.setState('idle');
    this.vel.set(0, 0, 0);
    this.waitingForEntrance = true;
    this.body.dressNow?.();
    return () => { this.waitingForEntrance = false; };
  }

  /** Out of the fight for `seconds` (a boss shakes it off in half the time). */
  stun(seconds: number): void {
    if (this.dead || this.invulnerable || this.burrowed) return;
    this.callOff();
    // (exactly so long: the blow that did it may have knocked it down for more or less)
    this.staggerT = this.time < this.tiedUntil ? Math.max(this.staggerT, seconds) : this.def.boss ? seconds / 2 : seconds;
    if (!this.down) this.body.stagger();
    this.body.aim(0, 0);
    this.body.setAir(false);
  }

  readonly turns: Turns = {};
  /** Nothing has happened to it that cannot wait a tenth of a second. */
  get calm(): boolean {
    return !this.aggro && !this.dead && !this.alerted && !this.hurt && !this.cur && !this.frame && !this.def.boss && !this.waitingForEntrance && !this.hop && !this.legs.length && this.staggerT <= 0;
  }
  /** What it has bled since last asked (0 most frames): the manager takes it off and shows it. */
  bled(dt: number): number {
    // (behind a shield or under the ground an old wound waits)
    if (this.bleedT <= 0 || this.dead || this.invulnerable || this.burrowed) return 0;
    this.bleedT -= dt;
    this.dripT -= dt;
    const last = this.bleedT <= 1e-6;
    if (this.dripT > 0 && !last) return 0;
    this.dripT += 1;
    // so much a second; the last drop is what is left
    const n = last ? this.bleed : Math.min(this.bleed, this.bleed / (Math.max(0, this.bleedT) + 1));
    this.bleed = last ? 0 : this.bleed - n;
    return n;
  }

  /**
   * Take damage from the player. `shove` is the resolved stagger; `dir` the
   * world direction the blow travels. Returns true if this killed it.
   */
  takeHit(amount: number, shove: { amount: number; flinch: boolean; knockdown: boolean; seconds: number }, dir: THREE.Vector3, impact?: Impact): boolean {
    if (this.dead || this.invulnerable) return false;
    if (this.frame) {
      // the blow travels in the world; the body moves in its frame
      this.frame.node.getWorldQuaternion(_q).invert();
      dir = _c.copy(dir).applyQuaternion(_q);
    }
    this.hp = Math.max(Math.min(this.hp, this.least), this.hp - amount);
    this.hurt += amount;
    this.hitAt = this.time;
    this.mendAt = this.time + MEND_AFTER;
    const from = cameFrom(this.yaw, dir.x, dir.z);
    this.body.flinch(Math.max(0.2, shove.amount), from, impact);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.callOff();
      this.staggerT = 0;
      this.openT = 0;
      // fall away from the blow; with no weight in it, straight down
      this.body.die(from, shove.amount < 0.05, impact?.site === 'head');
      this.body.aim(0, 0);
      this.push.set(dir.x, 0, dir.z).multiplyScalar(this.flying ? 2 : 3.2);
      return true;
    }
    const armored = this.cur && 'armored' in this.cur && this.cur.armored;
    if (shove.knockdown && !this.wyrm) {
      this.knock(from, shove.seconds);
      this.push.set(dir.x, 0, dir.z).multiplyScalar(4.5);
    } else if (shove.flinch) {
      if (this.cur && !armored && this.atkT < this.cur.windup && this.cur.kind !== 'erupt') {
        this.callOff();
        this.staggerT = Math.max(this.staggerT, shove.seconds);
        this.body.aim(0, 0);
      }
      this.push.set(dir.x, 0, dir.z).multiplyScalar(1.6 * (1 - this.poise));
    }
    return false;
  }

  // ---------------------------------------------------------------- frame
  toWorld(v: THREE.Vector3): THREE.Vector3 {
    return this.frame ? this.frame.node.localToWorld(v) : v;
  }

  /** The lie of the ground under the dead, as a lean forward and a lean aside in the body's own frame; eased to. */
  private lean = [0, 0];
  private leanTo = [0, 0];
  private leanAt = -1;

  /**
   * The dead lie on the ground they fell on, not level in the air above a slope or half inside it:
   * the fall tips the body to the lie of the land as it goes down.
   */
  private lie(dt: number): void {
    if (this.frame || this.def.rig === 'serpent') return;
    this.body.surface?.update(this.pos, this.host.physics, this.deadT, dt);
    // sounded as the body slides to rest, then left alone
    if (this.deadT < 1.4 && this.deadT - this.leanAt > 0.2) {
      this.leanAt = this.deadT;
      const ph = this.host.physics;
      const { x, y, z } = this.pos;
      const e = 0.6;
      const g0 = ph.groundY(x, y + 0.7, z, 3);
      const gx = ph.groundY(x + e, y + 0.7, z, 3);
      const gz = ph.groundY(x, y + 0.7, z + e, 3);
      if (g0 > -Infinity && Math.abs(g0 - y) < 0.8) {
        // the ground's normal, turned into the body's frame
        const nx = Math.abs(gx - g0) < 0.7 ? (g0 - gx) / e : 0;
        const nz = Math.abs(gz - g0) < 0.7 ? (g0 - gz) / e : 0;
        const c = Math.cos(this.yaw);
        const s = Math.sin(this.yaw);
        const lx = nx * c - nz * s;
        const lz = nx * s + nz * c;
        this.leanTo[0] = Math.atan(lz);
        this.leanTo[1] = -Math.atan(lx);
      }
    }
    const k = Math.min(1, dt * 7) * Math.min(1, this.deadT / 0.5);
    this.lean[0] = this.lean[0]! + (this.leanTo[0]! - this.lean[0]!) * k;
    this.lean[1] = this.lean[1]! + (this.leanTo[1]! - this.lean[1]!) * k;
    const r = this.body.root;
    r.rotation.order = 'YXZ';
    r.rotation.x = this.lean[0]!;
    r.rotation.z = this.lean[1]!;
  }

  private sync(): void {
    const r = this.body.root;
    r.position.copy(this.pos);
    r.rotation.y = this.yaw;
    if (this.frame) {
      r.updateWorldMatrix(true, false);
      this.wpos.setFromMatrixPosition(r.matrixWorld);
    } else this.wpos.copy(this.pos);
  }

  update(dt: number): void {
    if (this.waitingForEntrance && !this.dead) {
      this.sync();
      return;
    }
    this.time += dt;
    this.stateTime += dt;
    const host = this.host;
    if (this.dead) {
      this.deadT += dt;
      // slide to rest, then sink into the dust
      this.pos.addScaledVector(this.push, coast(5, dt) * SLID);
      this.push.multiplyScalar(Math.exp(-dt * 5));
      if (this.frame && !this.flying) {
        // fall on the deck, not off the side of it
        keepOnFrame(this.frame, this.pos.x, this.pos.z, this.body.radius * 0.5, _xz);
        this.pos.x = _xz.x;
        this.pos.z = _xz.z;
        // (killed on its way down from a roof)
        const y = this.frame.y + pitchAt(this.frame, this.pos.x);
        if (this.pos.y > y) this.pos.y = Math.max(y, this.pos.y - (4 + this.deadT * 14) * dt);
      }
      if (this.flying && !this.frame) {
        const gy = host.physics.groundY(this.pos.x, this.pos.y + 0.5, this.pos.z, 60);
        if (gy > -Infinity && this.pos.y > gy) this.pos.y = Math.max(gy, this.pos.y - (4 + this.deadT * 14) * dt);
      }
      // (one killed in the air comes down, and one that slides on a slope stays on it)
      if (!this.frame && !this.flying && (this.deadT < 1.5 || this.body.surface?.falling)) {
        const gy = host.physics.groundY(this.pos.x, this.pos.y + 0.6, this.pos.z, 30);
        if (gy > -Infinity) this.settle(gy, dt);
      }
      this.lie(dt);
      // The dead lie a while and then the dust takes them, slowly and all of a piece: the whole body
      // goes under in three seconds, with dust rising off it, and it leaves a dark patch where it lay.
      // (It went down at half a metre a second: a lying man was gone in one half-second frame, his hat
      // and his raised pistol a frame after him.)
      if (this.lies) this.deadT = Math.min(this.deadT, CORPSE_LIES);
      if (this.deadT > CORPSE_LIES) {
        const depth = Math.max(0.56 * this.def.scale, this.body.radius * 1.4);
        const u = (this.deadT - CORPSE_LIES) / CORPSE_SINKS;
        this.pos.y -= dt * (depth / CORPSE_SINKS) * Math.min(1, 0.35 + u * 1.3);
        if (!this.frame) {
          const vfx = host.vfx;
          // somewhere along the body, from its feet to its head
          this.body.head(_a);
          if (this.deadT - dt <= CORPSE_LIES) {
            _b.copy(this.wpos).lerp(_a, 0.5).setY(this.wpos.y + 0.3);
            _c.subVectors(_a, this.wpos).setY(0);
            vfx.mark('stain', _b, _c, Math.max(0.55, _c.length() * 0.55), 9, 1);
          }
          this.dustAcc += dt;
          if (this.dustAcc > 0.16 && u < 0.85) {
            this.dustAcc = 0;
            _b.copy(this.wpos).lerp(_a, Math.random()).setY(this.wpos.y + depth * 0.6 + 0.1);
            vfx.dust(_b, 0.45);
          }
        }
      }
      if (this.deadT > CORPSE_LIES + CORPSE_SINKS + 0.3) this.gone = true;
      this.body.setMove(0, 0, 0);
      this.body.update(dt);
      this.sync();
      return;
    }

    if (this.held) {
      this.body.setMove(this.pace, 0, 0);
      this.sync();
      this.body.update(dt, this.dist);
      return;
    }

    // ---- senses
    if (this.localSense && this.frame) {
      const s = host.sense;
      const l = this.localSense;
      this.frame.node.worldToLocal(_a.set(s.x, s.y, s.z));
      l.x = _a.x;
      l.y = _a.y;
      l.z = _a.z;
      l.vx = l.vy = l.vz = 0;
      l.dead = s.dead;
      l.mounted = s.mounted;
      l.rolling = s.rolling;
      l.aiming = s.aiming;
    }
    const p = this.player;
    this.dist = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    this.dy = p.y - this.pos.y;
    this.losT -= dt;
    if (this.losT <= 0) {
      this.losT = 0.22 + this.random.next() * 0.1;
      if (this.blind || this.calledHome || (host.sense.sheltered && !this.aggro) || this.trainBlind || host.hushed?.(this) || this.dist > Math.max(this.def.sight, this.def.leash) * 1.3) this.los = false;
      else {
        _a.copy(this.wpos).setY(this.wpos.y + this.body.height * 0.85);
        _b.set(host.sense.x, host.sense.y + 1.3, host.sense.z);
        // (under the ground it feels a tread close by: one that slept in a sloping floor had rock before its eyes,
        // and no shot can reach it there, so whoever stood on it waited for good)
        this.los = (this.burrowed && this.dist < TREAD && Math.abs(this.dy) < 3) || host.physics.clearShot(_a, _b);
      }
      this.allies = host.alliesNear(this);
    }

    // ---- think
    // a camp by the line does not take up a fight the train carries past it: a shout off a car
    // does not rouse it (a shot into it still does)
    if (this.alerted && this.hurt <= 0 && (this.trainBlind || this.calledHome || host.hushed?.(this))) this.alerted = false;
    this.wantSpeed = 0;
    this.faceSet = false;
    if (this.leaving) this.leave(dt);
    else {
      this.brain.think(this, dt);
      this.goRound(dt);
    }
    this.hurt = 0;
    this.alerted = false;
    this.attackEnded = false;

    if (this.staggerT > 0) {
      this.staggerT -= dt;
      this.wantSpeed = 0;
    }
    if (this.down && this.staggerT <= RISE) {
      this.down = false;
      this.body.rise?.();
    }
    if (this.openT > 0 && (this.openT -= dt) <= 0) this.shut();
    if (this.strain > 0 && this.time > this.mendAt) this.strain = Math.max(0, this.strain - MEND * dt);
    let lockMove = false;
    let scripted = false;
    if (this.getDown(dt)) lockMove = scripted = true;
    else if (this.cur) {
      const r = this.runAttack(dt);
      lockMove = r !== 'free';
      scripted = r === 'scripted';
    }

    // ---- turn
    let targetYaw = this.yaw;
    if (this.faceSet) targetYaw = Math.atan2(this.faceX - this.pos.x, this.faceZ - this.pos.z);
    else if (this.wantSpeed > 0.2 && !lockMove) targetYaw = Math.atan2(this.wantX, this.wantZ);
    if (this.rider && this.wantSpeed > 0.2 && !lockMove) targetYaw = Math.atan2(this.wantX, this.wantZ);
    const maxTurn = (this.mem.turnRate || (this.rider ? 2.4 : this.wyrm ? 3 : this.def.rig === 'humanoid' ? 9 : 7)) * dt;
    const dyaw = wrap(targetYaw - this.yaw);
    const turn = this.staggerT > 0 || scripted ? 0 : THREE.MathUtils.clamp(dyaw, -maxTurn, maxTurn);
    this.yaw += turn;
    this.turnRate += (turn / Math.max(dt, 1e-3) - this.turnRate) * Math.min(1, dt * 8);

    // ---- move
    if (!scripted) {
      let sp = lockMove ? 0 : this.wantSpeed;
      let dx = this.wantX;
      let dz = this.wantZ;
      if (this.rider) {
        // a horse goes where it is pointed
        dx = Math.sin(this.yaw);
        dz = Math.cos(this.yaw);
        sp *= Math.max(0.35, Math.cos(dyaw));
      }
      if (this.burrowed) sp *= 1.5;
      const rate = (this.rider ? 9 : 22) * dt;
      const tx = dx * sp;
      const tz = dz * sp;
      const ex = tx - this.vel.x;
      const ez = tz - this.vel.z;
      const el = Math.hypot(ex, ez);
      if (el <= rate) {
        this.vel.x = tx;
        this.vel.z = tz;
      } else {
        this.vel.x += (ex / el) * rate;
        this.vel.z += (ez / el) * rate;
      }
      // (as far at any frame rate)
      const far = coast(6, dt) / dt;
      this.step(dt, this.vel.x + this.push.x * far, this.vel.z + this.push.z * far);
      this.push.multiplyScalar(Math.exp(-dt * 6));
    }

    // ---- body
    const hs = Math.hypot(this.vel.x, this.vel.z);
    let ma = 0;
    if (hs > 0.3) ma = wrap(Math.atan2(this.vel.x, this.vel.z) - this.yaw);
    // (a body whose feet find the ground is told how fast a lunge carries it, so they keep up)
    this.body.setMove(scripted ? (this.cur?.kind === 'charge' ? 8 : this.body.strides ? Math.max(hs, this.carried) : 0) : hs, this.turnRate, ma);
    this.carried = 0;
    // eyes on the drifter once he is seen, whichever way the feet are going
    if (this.body.look) this.body.look(this.aggro && this.los ? wrap(Math.atan2(this.player.x - this.pos.x, this.player.z - this.pos.z) - this.yaw) : 0);
    if (this.burrowed && hs > 0.5) {
      this.dustT -= dt;
      if (this.dustT <= 0) {
        this.dustT = 0.06;
        host.vfx.dust(_a.copy(this.wpos).setY(this.wpos.y + 0.1), 1.6 * Math.min(3, this.def.scale));
      }
    }
    // Plant feet and anchor the eruption ridge against this frame's root.
    this.sync();
    this.body.update(dt, this.dist, this.aggro && !this.los && !this.busy);
  }

  /** How long it has been up on something over its own ground and over whoever it is after, and the jump down it is making. */
  private highT = 0;
  private hop: { from: THREE.Vector3; to: THREE.Vector3; t: number; s: number; up?: number } | null = null;
  /** Where a set piece has it go, leg after leg, through whatever stands there: `up` metres over the straight line, none to run it. */
  private legs: { to: THREE.Vector3; s: number; up: number }[] = [];
  go(legs: readonly { to: THREE.Vector3; s: number; up: number }[]): void {
    this.callOff();
    this.staggerT = this.openT = 0;
    this.body.aim(0, 0);
    this.legs = [...legs];
    this.hop = null;
  }
  get going(): boolean {
    return this.legs.length > 0 || this.hop?.up !== undefined;
  }


  /** Up on a roof with no way off but the eave, it goes to the edge and jumps: true while it is in the air. */
  private getDown(dt: number): boolean {
    const leg = !this.hop && this.legs.shift();
    if (leg) {
      this.hop = { from: this.pos.clone(), to: leg.to.clone(), t: 0, s: Math.max(0.05, leg.s), up: leg.up };
      this.body.setAir(leg.up > 0);
    }
    const h = this.hop;
    if (h?.up !== undefined) {
      h.t += dt;
      const u = Math.min(1, h.t / h.s);
      this.pos.lerpVectors(h.from, h.to, u);
      this.pos.y += h.up * 4 * u * (1 - u);
      this.vel.set(0, 0, 0);
      const [dx, dz] = [h.to.x - h.from.x, h.to.z - h.from.z];
      if (Math.hypot(dx, dz) > 0.2) this.yaw += THREE.MathUtils.clamp(wrap(Math.atan2(dx, dz) - this.yaw), -9 * dt, 9 * dt);
      if (!h.up) this.carried = Math.hypot(dx, dz) / h.s;
      if (u >= 1) {
        this.hop = null;
        if (h.up) this.body.setAir(false);
      }
      return true;
    }
    if (h) {
      h.t += dt;
      const u = Math.min(1, h.t / h.s);
      this.pos.lerpVectors(h.from, h.to, u);
      this.pos.y = h.from.y + (h.to.y - h.from.y) * u * u + 1.6 * u * (1 - u);
      this.vel.set(0, 0, 0);
      if (u < 1) return true;
      this.hop = null;
      this.body.setAir(false);
      this.host.vfx.dust(this.toWorld(_a.copy(this.pos)), 1.5);
      return true;
    }
    const p = this.player;
    if (this.frame) return this.dropDown(dt);
    const up = !this.frame && !this.flying && !this.wyrm && !this.def.boss && this.pos.y > this.home.y + HIGH && (!this.aggro || this.pos.y > p.y + HIGH * 0.7) && !!this.host.perched?.(this);
    this.highT = up ? this.highT + dt : 0;
    if (this.highT < HIGH_FOR || this.cur || this.staggerT > 0) return false;
    // the nearest clear drop, toward whoever it is after first
    this.highT = HIGH_FOR - 1;
    const to = this.aggro ? p : this.home;
    const ahead = Math.atan2(to.x - this.pos.x, to.z - this.pos.z);
    const ph = this.host.physics;
    for (let d = 1; d <= 10; d += 0.75) {
      for (let i = 0; i < 12; i++) {
        const a = ahead + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6);
        const x = this.pos.x + Math.sin(a) * d;
        const z = this.pos.z + Math.cos(a) * d;
        const g = ph.groundY(x, this.pos.y + 1, z, 16);
        if (g === -Infinity || g > this.pos.y - 1.5) continue;
        _a.set(x, this.pos.y + 1.2, z);
        if (!ph.lineOfSight(_b.copy(this.pos).setY(this.pos.y + 1.2), _a) || !ph.lineOfSight(_a, _b.set(x, g + 0.5, z))) continue;
        this.hop = { from: this.pos.clone(), to: new THREE.Vector3(x, g, z), t: 0, s: Math.max(0.55, Math.sqrt((this.pos.y - g) / 9) + d * 0.04) };
        this.highT = 0;
        this.yaw = a;
        this.body.setAir(true);
        return true;
      }
    }
    return false;
  }

  /** How long it has been under them, the way round it is looking for or is on, how far along that it is, and since when it has made no way or stood off. */
  private under = 0;
  private round: WayRound | null = null;
  private leg = 0;
  private stuckT = 0;
  private offT = 0;
  private aim = new THREE.Vector3();

  /**
   * Below somebody it cannot get at (they are on a stair, a ledge, a roof), it does not stand under
   * their boots: it walks round by the foot of the stair, and where there is no way it draws back to
   * where it can be seen, and looks again from there.
   */
  private goRound(dt: number): void {
    const p = this.player;
    const walks = this.aggro && this.state !== 'return' && !this.frame && !this.flying && !this.wyrm && !this.rider && !this.def.boss && !p.dead;
    const near = this.round ? REACH_ROUND : UNDER_NEAR;
    if (!walks || this.dy <= BLADE_UP || this.dist > near || (this.def.range >= 4 && this.los && !this.round)) {
      this.under = 0;
      this.dropRound();
      return;
    }
    this.under += dt;
    if (this.under < UNDER_FOR) return;
    if (!this.round) {
      // (one foe looks at a time: it is a few hundred rays a frame)
      if (looking && looking !== this && looking.isLooking) return;
      this.lookRound();
    }
    const way = this.round!;
    if (!way.path) {
      looking = this;
      way.look();
      if (way.path) looking = null;
    }
    if (way.path?.length) {
      this.offT = 0;
      const to = way.path[this.leg];
      // (they have gone on, or it is there, or something is in the way: look again)
      if (!to || Math.hypot(p.x - this.aim.x, p.y - this.aim.y, p.z - this.aim.z) > 4) {
        this.dropRound();
        return;
      }
      this.stuckT = this.blocked ? this.stuckT + dt : Math.max(0, this.stuckT - dt);
      if (this.stuckT > 0.8) {
        // (from here, then: twice, and after that it is no way)
        if (this.tries++ < 2) this.lookRound();
        else way.path = [];
        return;
      }
      const dx = to.x - this.pos.x;
      const dz = to.z - this.pos.z;
      if (Math.hypot(dx, dz) < 0.25) this.leg++;
      if (!this.cur) {
        this.move(dx, dz, this.def.speed);
        this.faceSet = false;
      }
      return;
    }
    if (this.cur) return;
    if (!way.path) {
      // (it stands and looks about it)
      this.wantSpeed = 0;
      this.facePlayer();
      return;
    }
    // no way up: out from under them, to where they can see each other, and there it looks again
    this.offT += dt;
    if (this.offT > UNDER_TRY && this.dist >= STAND_OFF && this.los) {
      this.offT = this.tries = 0;
      this.lookRound();
    }
    if (this.dist >= STAND_OFF && this.los) {
      if (this.def.range < 4) this.wantSpeed = 0;
    } else {
      let dx = this.pos.x - p.x;
      let dz = this.pos.z - p.z;
      if (Math.hypot(dx, dz) < 0.5) {
        dx = Math.sin(this.yaw);
        dz = Math.cos(this.yaw);
      }
      if (this.blocked) this.sideT = 1;
      if ((this.sideT -= dt) > 0) {
        // (along what is behind it, and the other way after a while)
        const s = Math.floor(this.under / 3) % 2 ? 1 : -1;
        const ox = dx;
        dx = dx * 0.3 - dz * s;
        dz = dz * 0.3 + ox * s;
      }
      this.move(dx, dz, this.def.speed * 0.8);
    }
    this.facePlayer();
  }
  private sideT = 0;
  private tries = 0;
  /** (One killed, called off or put away in the middle of it is not.) */
  get isLooking(): boolean {
    return !!this.round && !this.round.path && !this.dead && !this.leaving && !!this.body.root.parent;
  }

  private lookRound(): void {
    const p = this.player;
    this.round = new WayRound(this.host.physics, { x: this.pos.x, y: this.pos.y, z: this.pos.z }, { x: p.x, y: p.y, z: p.z }, this.body.radius, this.body.height);
    this.aim.set(p.x, p.y, p.z);
    this.leg = this.stuckT = 0;
  }

  private dropRound(): void {
    this.round = null;
    this.offT = this.tries = 0;
  }

  /** On the roof of a car over a drifter its blade cannot reach: it jumps down onto their deck, and belongs there from then on. */
  private dropDown(dt: number): boolean {
    const p = this.player;
    const over = this.aggro && !this.flying && !this.wyrm && !this.def.boss && this.def.range < 4 && !p.dead && this.dist < DROP_NEAR && this.pos.y > p.y && !bladeReaches(p.y - this.pos.y, this.body.height);
    this.highT = over ? this.highT + dt : 0;
    if (this.highT < DROP_AFTER || this.cur || this.staggerT > 0) return false;
    this.highT = 0;
    const s = this.host.sense;
    const f = this.host.deckUnder?.(_a.set(s.x, s.y, s.z));
    if (!f || f === this.frame) return false;
    // (not while they are in the air between two cars)
    f.node.worldToLocal(_a);
    if (Math.abs(_a.y - f.y) > 0.6) return false;
    const from = f.node.worldToLocal(this.frame!.node.localToWorld(this.pos.clone()));
    const dx = from.x - _a.x;
    const dz = from.z - _a.z;
    const d = Math.hypot(dx, dz) || 1;
    // a sword's length short of them, on its own side
    keepOnFrame(f, _a.x + (dx / d) * 1.9, _a.z + (dz / d) * 1.9, this.body.radius, _xz);
    // (no room on that deck but on top of them: it waits)
    if (Math.hypot(_xz.x - _a.x, _xz.z - _a.z) < 1) return false;
    return this.hopTo(f, _xz.x, _xz.z);
  }

  /** In one jump on to a deck of the train, which is its ground from then on. False if it is in the middle of something. */
  hopTo(f: MobFrame, x: number, z: number): boolean {
    if (this.dead || this.hop || this.cur || this.staggerT > 0 || !this.frame || f === this.frame) return false;
    const from = f.node.worldToLocal(this.frame.node.localToWorld(this.pos.clone()));
    this.frame.node.getWorldQuaternion(_q);
    const turn = 2 * Math.atan2(_q.y, _q.w);
    f.node.getWorldQuaternion(_q);
    this.yaw = wrap(this.yaw + turn - 2 * Math.atan2(_q.y, _q.w));
    this.frame = f;
    f.node.add(this.body.root);
    this.pos.copy(from);
    this.home.set(x, f.y, z);
    this.hop = { from, to: new THREE.Vector3(x, f.y, z), t: 0, s: Math.max(0.55, Math.sqrt(Math.max(0, from.y - f.y) / 9) + Math.hypot(from.x - x, from.z - z) * 0.075) };
    this.body.setAir(true);
    return true;
  }

  /** Seconds until the attack under way does its harm (Infinity if none, negative once it has). */
  landsIn(): number {
    return this.cur && !this.dead ? landsIn(this.cur, this.atkT) : Infinity;
  }

  /** Called off: drop whatever it was about, and walk away from the drifter (the manager puts it away out of sight). */
  private leave(dt: number): void {
    this.leaveT += dt;
    if (this.cur) {
      this.callOff();
      this.body.aim(0, 0);
      this.body.setAir(false);
    }
    this.invulnerable = false;
    if (this.wyrm && !this.burrowed) this.burrow(true);
    if (this.flying) this.alt = Math.max(this.alt, 14);
    const p = this.player;
    let dx = this.pos.x - p.x;
    let dz = this.pos.z - p.z;
    if (Math.hypot(dx, dz) < 0.5) {
      dx = Math.sin(this.yaw);
      dz = Math.cos(this.yaw);
    }
    // round a wall rather than into it
    if (this.blocked) {
      const s = Math.floor(this.leaveT / 3) % 2 ? 1 : -1;
      const ox = dx;
      dx = dx - dz * 1.5 * s;
      dz = dz + ox * 1.5 * s;
    }
    this.move(dx, dz, this.def.speed * (this.routed ? 1.25 : this.rider ? 0.8 : 0.7));
  }

  /** Slide along the ground, refusing walls and long drops. */
  private step(dt: number, vx: number, vz: number): void {
    this.blocked = false;
    const ph = this.host.physics;
    const sp = Math.hypot(vx, vz);
    if (this.frame) {
      const f = this.frame;
      const nx = this.pos.x + vx * dt;
      const nz = this.pos.z + vz * dt;
      if (keepOnFrame(f, nx, nz, this.flying ? 0 : this.body.radius, _xz)) this.blocked = true;
      this.pos.set(_xz.x, f.y + (this.flying ? this.altNow : pitchAt(f, _xz.x)), _xz.z);
      this.altNow += (this.alt - this.altNow) * Math.min(1, dt * 2.5);
      return;
    }
    if (this.flying) {
      // it looks where it is going a few times a second, far enough ahead to turn, and slides off rock
      this.feelT -= dt;
      const feel = this.feelT <= 0;
      if (feel) this.feelT = FEEL_EVERY;
      if (feel) this.keepOutOfRock();
      if (feel && sp > 0.3) {
        const h = ph.raycast(_a.copy(this.pos), _b.set(vx / sp, 0, vz / sp), this.body.radius + 0.5 + sp * FEEL_EVERY * 2);
        const l = h ? Math.hypot(h.normal.x, h.normal.z) : 0;
        this.wallOn = l > 0.3;
        if (h && l > 0.3) this.wall.set(h.normal.x / l, 0, h.normal.z / l);
      }
      if (this.wallOn) {
        const into = vx * this.wall.x + vz * this.wall.z;
        if (into < 0) {
          // (all of the way in, and a little back out)
          vx -= this.wall.x * (into - 0.8);
          vz -= this.wall.z * (into - 0.8);
          this.blocked = true;
        }
      }
      this.pos.x += vx * dt;
      this.pos.z += vz * dt;
      this.altNow += (this.alt - this.altNow) * Math.min(1, dt * 2);
      // (from just over itself first: from six metres up, the roof of a cave was its ground)
      let gy = ph.groundY(this.pos.x, this.pos.y + 1, this.pos.z, 80);
      // (that metre over itself may be the roof of a mine, which it took for its floor and climbed from, into the
      // rock: with a floor close under it as well, that one is its ground)
      if (gy > this.pos.y) {
        const under = ph.groundY(this.pos.x, this.pos.y, this.pos.z, 12);
        if (under > -Infinity) gy = under;
      }
      if (gy === -Infinity) gy = ph.groundY(this.pos.x, this.pos.y + 6, this.pos.z, 80);
      const own = gy > -Infinity ? gy : this.home.y;
      // (a mine's drift is four metres high: under its roof, not up through it into the rock)
      if (feel) {
        const up = gy > -Infinity ? ph.raycast(_a.set(this.pos.x, gy + 0.4, this.pos.z), UP, 16) : null;
        this.roof = up ? gy + 0.4 + up.dist : Infinity;
      }
      let want = this.aggro && !this.leaving ? flyHeight(own, this.player.y, this.altNow) : own + this.altNow;
      want = Math.min(want, Math.max(own + 0.6, this.roof - this.body.height - 0.3));
      this.pos.y += (want - this.pos.y) * Math.min(1, dt * 3);
      return;
    }
    let nx = this.pos.x;
    let nz = this.pos.z;
    if (sp > 0.01) {
      // a feeler at knee height stops them walking into buildings and rock
      _a.set(this.pos.x, this.pos.y + KNEE, this.pos.z);
      _b.set(vx / sp, 0, vz / sp);
      const reach = this.body.radius + sp * dt + 0.15;
      const h = this.burrowed ? null : ph.raycast(_a, _b, reach);
      if (h && h.normal.y < 0.6) {
        // slide: drop the part of the velocity that points into the wall
        const into = vx * h.normal.x + vz * h.normal.z;
        if (into < 0) {
          vx -= h.normal.x * into;
          vz -= h.normal.z * into;
          this.blocked = Math.hypot(vx, vz) < sp * 0.35;
          // the way it slides must be clear too: along one face it ran into the next (a corner, a
          // lip), and the body went into the rock
          const ss = Math.hypot(vx, vz);
          const h2 = ss > 0.01 ? ph.raycast(_a, _b.set(vx / ss, 0, vz / ss), this.body.radius + ss * dt + 0.15) : null;
          if (h2 && h2.normal.y < 0.6) {
            vx = vz = 0;
            this.blocked = true;
          }
        }
      }
      nx += vx * dt;
      nz += vz * dt;
    }
    let gy = this.burrowed ? this.floorOver(nx, nz) : this.ground(nx, nz);
    // (a burrower goes under walls, so nothing stops it at the knee: a floor or a
    // footing in its way is a step up it cannot take, or it surfaces on a roof.
    // It goes round instead, to the side it favours, and changes its mind if that side is shut.)
    if (this.burrowed && gy > this.pos.y + 0.45 && sp > 0.01) {
      for (let k = 0; k < 2; k++) {
        const px = this.pos.x - (vz / sp) * this.skirt * sp * dt;
        const pz = this.pos.z + (vx / sp) * this.skirt * sp * dt;
        const g2 = this.floorOver(px, pz);
        if (g2 > -Infinity && g2 <= this.pos.y + 0.45 && g2 >= this.pos.y - 2.6) {
          nx = px;
          nz = pz;
          gy = g2;
          break;
        }
        this.skirt = -this.skirt;
      }
    }
    // (a boss keeps to the floor it fights on: the Deacon went down the side of his butte a step at a time)
    // (and Ma Hobb's people to her deck: backing off or thrown, they went over the side, and the fight could not be finished)
    const keeps = this.deck ? DECK_FLOOR : this.def.boss ? BOSS_FLOOR : Infinity;
    const off = !this.burrowed && gy < this.home.y - keeps && gy < this.pos.y;
    // (nor in under a stair or a shelf with its head through it: a foe already there may only go to where there is more room)
    const tall = sp > 0.01 && !this.burrowed && gy > -Infinity ? Math.min(this.body.height, DOOR) : 0;
    const room = headroom(ph, nx, gy, nz, tall);
    const here = room < tall ? headroom(ph, this.pos.x, this.pos.y, this.pos.z, tall) : tall;
    const low = room < here - 0.02;
    // (wedged under the low end of a stair already: out of there it may go, where there is as much room or more; a wyrm burrows)
    if (this.roofed && !this.wyrm && tall > 0 && here < tall && !low) this.roofed = false;
    if (off || low || gy === -Infinity || gy < this.pos.y - 2.6 || (this.burrowed && gy > this.pos.y + 0.45) || (!this.burrowed && this.roofed)) {
      // a drop, or rock hanging too low to walk under: stay put (`roofed` is a walker's; a burrower
      // goes under the rock, and the flag it surfaced with would hold it there)
      this.blocked = true;
      this.vel.x = this.vel.z = 0;
      const here = this.burrowed ? this.floorOver(this.pos.x, this.pos.z) : this.ground(this.pos.x, this.pos.z);
      if (off && this.deck && here < this.home.y - keeps) {
        // (shouldered over the lip by another of them: back to where it last stood)
        this.pos.x = this.stood.x;
        this.pos.z = this.stood.y;
      } else if (here > -Infinity) this.settle(here, dt);
      return;
    }
    this.pos.x = nx;
    this.pos.z = nz;
    this.stood.set(nx, nz);
    this.settle(gy, dt);
  }

  /** Which way round an obstacle a burrower goes. */
  private skirt = 1;
  /** A flyer's look ahead: seconds to the next, whether rock is there, which way it faces, and how much of a swoop's way out is clear. */
  private feelT = 0;
  private wallOn = false;
  private wall = new THREE.Vector3();
  private outBy = 1;
  /** Under what it flies, and the last place it was known to be in the air. */
  private roof = Infinity;
  private readonly air = new THREE.Vector3(NaN, 0, 0);

  /** A flyer that has got into the rock since its last look is put back where it was. A post it went round is no rock. */
  private keepOutOfRock(): void {
    const d = this.air.distanceTo(this.pos);
    // (under a roof only: over open ground it clears a hill by itself. Not if it is new here, or was carried off)
    if (d < 14 && this.roof < Infinity) {
      const ph = this.host.physics;
      const there = d > 0.05 ? ph.raycast(this.air, _b.copy(this.pos).sub(this.air).divideScalar(d), d)?.dist : undefined;
      if (there !== undefined) {
        const thick = d - there - (ph.raycast(this.pos, _b.negate(), d)?.dist ?? 0);
        if (thick < 0.03 || thick > 0.7) {
          this.pos.copy(this.air);
          return;
        }
      }
    }
    this.air.copy(this.pos);
  }

  /** The last `ground` found rock hanging over open ground lower than the probe starts. */
  private roofed = false;

  /**
   * The ground at (x, z) for feet at pos.y: the first surface down from 1.3 m over the feet, so a
   * body set a little into a slope climbs out of it. But where rock hangs over open ground lower
   * than that (a shelf's lip, a ledge, a low cave roof: the knee feeler passes under it), that
   * first surface is the rock's underside. Settled onto it, the body was lifted up into the rock,
   * every probe after started inside it, and it stayed there. So when the surface found is over
   * the knee and there is a floor under the knee, that floor is the ground and `roofed` is set.
   */
  private ground(x: number, z: number): number {
    const ph = this.host.physics;
    const y = this.pos.y;
    let gy = ph.groundY(x, y + 1.3, z, 12);
    this.roofed = false;
    // (the river bears them too: they came along its bed, four metres down, where nobody sees them)
    if (gy < RIVER_Y && this.host.bed) gy = borne(gy, this.host.bed(x, z), RIVER_Y);
    if (gy > y + KNEE) {
      const floor = ph.groundY(x, y + KNEE, z, KNEE + 1);
      if (floor > -Infinity) {
        this.roofed = true;
        return floor;
      }
    }
    return gy;
  }

  /**
   * The floor a burrower is under at (x, z), or -Infinity where that is in the rock. It goes under what is built, but
   * a gallery's wall it climbed from the inside, half a metre a step, and lay on top of the roof, four metres over
   * the floor: no tread was felt there and no shot got to it, and quest 12 could not be finished.
   */
  private floorOver(x: number, z: number): number {
    const ph = this.host.physics;
    const y = ph.groundY(x, this.pos.y + 1.3, z, 12);
    return y > -Infinity && ph.rock.inside(x, y + 0.4, z) ? -Infinity : y;
  }

  private settle(gy: number, dt: number): void {
    if (this.pos.y > gy + 0.02) {
      this.vel.y -= 26 * dt;
      this.pos.y = Math.max(gy, this.pos.y + this.vel.y * dt + fall(26, dt));
    } else {
      this.vel.y = 0;
      this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 18);
    }
  }

  /** Drop the attack under way; one that had not landed gives its place in the queue of blows back. */
  private callOff(): void {
    this.body.cancelWindup?.();
    if (this.cur && !this.fired && this.shots === 0) this.host.calledOff?.(this);
    this.cur = null;
  }

  private end(): void {
    this.lastAttack = this.cur?.kind ?? null;
    this.cur = null;
    this.attackEnded = true;
    this.body.aim(0, 0);
    this.body.setAir(false);
  }

  /** A blow's reach, or a little over where its body stops to give it, whichever is more. */
  private reaching(reach: number, give = 0.1): number {
    const s = this.body.stand?.();
    return s === undefined ? reach : Math.max(reach, s + give - 0.35 - this.body.radius * 0.5);
  }

  /** Too near for its head to be seen: it gives ground at a walk, if there is any behind it. */
  giveRoom(dt: number): void {
    const s = this.body.stand?.(true);
    if (s === undefined || this.busy || this.dist >= s || this.dist < 1e-3) return;
    const p = this.player;
    const v = Math.min(GIVE, (s - this.dist) / dt) / this.dist;
    this.step(dt, (this.pos.x - p.x) * v, (this.pos.z - p.z) * v);
  }

  private playerInArc(reach: number, arcDeg: number): boolean {
    const p = this.player;
    const dx = p.x - this.pos.x;
    const dz = p.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > reach + 0.35 + this.body.radius * 0.5) return false;
    if (!bladeReaches(p.y - this.pos.y, this.body.height)) return false;
    if (d < 0.5) return true;
    const ang = Math.abs(wrap(Math.atan2(dx, dz) - this.yaw));
    return ang <= (arcDeg * DEG) / 2 + 0.15;
  }

  /** Advance the current attack. 'free' = brain may keep moving, 'hold' = feet planted, 'scripted' = the attack owns position and facing. */
  private runAttack(dt: number): 'free' | 'hold' | 'scripted' {
    const a = this.cur!;
    const host = this.host;
    const p = this.player;
    this.atkT += dt;
    const t = this.atkT;
    const done = (after: number) => {
      if (t >= after) this.end();
    };
    switch (a.kind) {
      case 'melee': {
        if (t < a.windup) {
          // track the target until just before the blow
          if (t < a.windup - 0.14) this.facePlayer();
          else this.faceSet = false;
          // the last of it is a step that brings the blade to the drifter and no further: short of
          // them it cut air, and past them it cut through
          const want = this.wyrm || this.flying ? undefined : this.body.contact?.();
          // (a beast that ran in pulls up there: it slid on under their chin)
          if (want !== undefined && this.body.stand && this.dist - MAN < want + 0.9) this.vel.multiplyScalar(Math.exp(-dt * 16));
          if (want !== undefined) {
            const left = a.windup - t;
            const from = Math.max(0.3, a.lunge ? a.windup * 0.45 : 0);
            const gap = this.dist - MAN;
            if (left < from && gap < a.reach + (a.lunge ?? 0) + 1) {
              const v = closeSpeed(gap, want, left, this.body.stand ? (a.lunge ?? 0.45) / from : a.lunge ? Math.max(6, a.lunge / from) : 4.5);
              if (left > 0.14) this.yaw += THREE.MathUtils.clamp(wrap(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - (this.body.skew?.() ?? 0) - this.yaw), -9 * dt, 9 * dt);
              const way = this.yaw + (this.body.skew?.() ?? 0);
              this.step(dt, Math.sin(way) * v, Math.cos(way) * v);
              this.vel.set(0, 0, 0);
              this.carried = Math.abs(v);
              return 'scripted';
            }
          } else if (a.lunge && t > a.windup * 0.55) {
            const v = a.lunge / (a.windup * 0.45);
            this.step(dt, Math.sin(this.yaw) * v, Math.cos(this.yaw) * v);
            this.vel.set(0, 0, 0);
            this.body.setMove(0, 0, 0);
            this.carried = v;
            return 'scripted';
          }
        } else if (!this.fired) {
          this.fired = true;
          const want = this.wyrm || this.flying ? undefined : this.body.contact?.();
          if ((want === undefined || this.dist - MAN < want + 0.45) && this.playerInArc(this.reaching(a.reach), a.arc)) host.hurtPlayer(this, a.mult, { knockback: a.knockback, kind: 'melee' });
        }
        done(a.windup + a.recover);
        return 'hold';
      }
      case 'shot': {
        this.facePlayer();
        const pitch = Math.atan2(p.y + 1.1 - (this.pos.y + this.body.height * 0.8), Math.max(1, this.dist));
        this.body.aim(1, pitch);
        if (a.sight && t < a.windup) this.sightIn(a, a.sight, t, dt);
        if (t >= a.windup) {
          this.shotT -= dt;
          while (this.shots < a.shots && this.shotT <= 0) {
            this.shots++;
            this.shotT += a.interval;
            this.fireShot(a);
            if (this.shots === a.shots) this.body.signal?.('reload', a.recover);
          }
          if (this.shots >= a.shots) done(a.windup + (a.shots - 1) * a.interval + a.recover);
        }
        return a.mobile ? 'free' : 'hold';
      }
      case 'throw': {
        this.facePlayer();
        if (t >= a.windup && !this.fired) {
          this.fired = true;
          const n = a.count ?? 1;
          for (let i = 0; i < n; i++) {
            const sc = i === 0 ? 0.6 : (a.scatter ?? 3);
            _b.set(p.x + p.vx * 0.5 + (this.rng() - 0.5) * 2 * sc, p.y, p.z + p.vz * 0.5 + (this.rng() - 0.5) * 2 * sc);
            this.toWorld(_b);
            host.bomb(this, this.body.muzzle(_a), _b, a.fuse + i * 0.25, a.radius, a.mult);
          }
        }
        done(a.windup + a.recover);
        return 'hold';
      }
      case 'leap': {
        if (t < a.windup) {
          this.facePlayer();
          this.from.copy(this.pos);
          // jump to where they are now, not past twelve metres
          this.to.set(p.x, p.y, p.z);
          const d = this.from.distanceTo(this.to);
          if (d > 12) this.to.lerpVectors(this.from, this.to, 12 / d);
          return 'hold';
        }
        const u = (t - a.windup) / a.air;
        if (u < 1) {
          const d = Math.hypot(this.to.x - this.from.x, this.to.z - this.from.z);
          // land a body short so the two don't end up inside each other
          // (a beast lands where its head is seen)
          const k = Math.max(0, 1 - (this.body.stand?.() ?? this.body.radius + 0.5) / Math.max(d, 0.01));
          this.pos.x = this.from.x + (this.to.x - this.from.x) * k * u;
          this.pos.z = this.from.z + (this.to.z - this.from.z) * k * u;
          this.pos.y = this.from.y + (this.to.y - this.from.y) * u + (0.5 + d * 0.16) * 4 * u * (1 - u);
          this.body.setAir(true);
          this.vel.set(0, 0, 0);
          return 'scripted';
        }
        if (!this.fired) {
          this.fired = true;
          this.body.setAir(false);
          if (!this.frame) {
            const gy = host.physics.groundY(this.pos.x, this.pos.y + 2, this.pos.z, 12);
            if (gy > -Infinity) this.pos.y = gy;
          }
          host.vfx.dust(_a.copy(this.wpos), 1.5);
          if (this.playerInArc(this.reaching(a.reach, LEAP_GIVE), 200)) host.hurtPlayer(this, a.mult, { knockback: a.knockback, kind: 'melee' });
        }
        done(a.windup + a.air + a.recover);
        return 'hold';
      }
      case 'charge': {
        if (t < a.windup) {
          this.facePlayer();
          this.dir.set(p.x - this.pos.x, 0, p.z - this.pos.z).normalize();
          return 'hold';
        }
        if (t < a.windup + a.seconds && !this.fired) {
          this.yaw = Math.atan2(this.dir.x, this.dir.z);
          this.step(dt, this.dir.x * a.speed, this.dir.z * a.speed);
          this.dustT -= dt;
          if (this.dustT <= 0) {
            this.dustT = 0.05;
            host.vfx.dust(_a.copy(this.wpos), 1.2);
          }
          if (!this.hitDone) {
            const rx = p.x - this.pos.x;
            const rz = p.z - this.pos.z;
            const ahead = rx * this.dir.x + rz * this.dir.z;
            const side = Math.abs(rx * this.dir.z - rz * this.dir.x);
            if (ahead > -0.5 && ahead < 1.4 + this.body.radius && side < a.width / 2 + 0.4 && bladeReaches(p.y - this.pos.y, this.body.height)) {
              this.hitDone = true;
              host.hurtPlayer(this, a.mult, { knockback: a.knockback ?? 9, kind: 'melee' });
            }
          }
          if (host.rams?.(this, this.dir.x, this.dir.z)) return 'hold';
          if (this.blocked) this.fired = true; // ran into something: stop
          return 'scripted';
        }
        this.vel.set(0, 0, 0);
        done(a.windup + a.seconds + a.recover);
        return 'hold';
      }
      case 'aoe': {
        if (t >= a.windup && !this.fired) {
          this.fired = true;
          this.toWorld(_a.copy(this.to));
          host.vfx.ring(_a, 0.4, a.radius * 1.1, 0.35, [5, 2.6, 1.2]);
          host.vfx.dust(_a, 3);
          const d = Math.hypot(p.x - this.to.x, p.z - this.to.z);
          if (d < a.radius && Math.abs(p.y - this.to.y) < 2.6) host.hurtPlayer(this, a.mult, { knockback: a.knockback, kind: 'blast' });
        }
        done(a.windup + a.recover);
        return 'hold';
      }
      case 'deck': {
        // hurt enough while it is still coming, she lets go of it
        if (a.loose && t < a.windup && this.hpWas - this.hp > this.maxHp * a.loose) {
          this.callOff();
          this.staggerT = Math.max(this.staggerT, 1.6);
          this.body.stagger();
          host.script('queen:loosed', a.move);
          return 'hold';
        }
        const near = Math.abs(p.x - this.to.x) < 3 && p.y - this.to.y < 3 && this.to.y - p.y < 1.5;
        const along = p.z - this.to.z;
        if (a.move === 'sweep') {
          const act = THREE.MathUtils.clamp((t - a.windup) / SWEEP + 0.5, 0, 1);
          const side = this.body.side?.() ?? 1;
          if (near && !this.fired && tailCrosses(along * side, 0, this.swept, act)) {
            this.fired = true;
            if (p.y - this.to.y < TAIL_TOP && !p.rolling) host.hurtPlayer(this, a.mult, { knockback: a.knockback, kind: 'blast' });
          }
          this.swept = act;
        } else if (t >= a.windup && !this.fired) {
          this.fired = true;
          if (near && Math.abs(along) < a.half + 0.4) host.hurtPlayer(this, a.mult, { knockback: a.knockback, kind: 'blast' });
        }
        done(a.windup + a.recover);
        return 'hold';
      }
      case 'erupt': {
        if (t < a.windup) {
          // rumble where it is coming up
          this.dustT -= dt;
          if (this.dustT <= 0) {
            this.dustT = 0.08;
            this.toWorld(_a.copy(this.to));
            _a.x += (this.rng() - 0.5) * a.radius;
            _a.z += (this.rng() - 0.5) * a.radius;
            host.vfx.dust(_a, 1.4);
          }
          if (t > a.windup * 0.5) this.pos.copy(this.to);
          return 'scripted';
        }
        if (!this.fired) {
          // (asked once more: a gate may have shut or a car rolled in since the ring was painted. Then it stays under)
          if (clearGround(host.physics, this.to.x, this.to.y, this.to.z, this.riseRoom, this.riseOver, this.riseBuilt) === null) {
            this.riseAt = this.time + 0.4;
            this.end();
            return 'hold';
          }
          this.fired = true;
          this.pos.copy(this.to);
          // (it was still going at the pace it had under the ground, and slid out of its own ring)
          this.vel.set(0, 0, 0);
          this.push.set(0, 0, 0);
          this.burrowed = false;
          this.body.setSunk(0);
          this.body.attack(a);
          this.toWorld(_a.copy(this.to));
          host.vfx.poof(_a, [0.9, 0.55, 0.32], 2.2 * Math.min(3, this.def.scale));
          host.vfx.burst(_a, { n: 22, speed: [4, 13], dir: _b.set(0, 1, 0), cone: 0.7, life: [0.5, 1.1], size: [0.1, 0.3], color: [0.6, 0.36, 0.22], gravity: 16 });
          host.vfx.ring(_a, 0.4, a.radius * 1.1, 0.35, [4, 2.4, 1.2]);
          const d = Math.hypot(p.x - this.to.x, p.z - this.to.z);
          if (d < a.radius && Math.abs(p.y - this.to.y) < 3) host.hurtPlayer(this, a.mult, { knockback: a.knockback ?? 7, kind: 'blast' });
        }
        this.facePlayer();
        done(a.windup + a.recover);
        return 'hold';
      }
      case 'rope': {
        const land = a.windup + a.fly;
        if (t < land) {
          // it goes for where they were going when it left his hand: a turn or a roll is enough
          if (!this.locked) {
            this.to.set(p.x + p.vx * a.fly * 0.8, p.y, p.z + p.vz * a.fly * 0.8);
            if (t >= a.windup) {
              this.locked = true;
              this.toWorld(_a.copy(this.to));
              host.warn(_a.x, _a.y, _a.z, LOOP, a.fly, this.frame?.node ?? null, this.frame?.deck);
            }
          }
          return 'free';
        }
        if (!this.fired) {
          this.fired = true;
          const on = Math.hypot(p.x - this.to.x, p.z - this.to.z) < LOOP && Math.abs(p.y - this.to.y) < 1.4 && !p.rolling && !p.mounted && !p.dead && this.los;
          if (on) this.hitDone = host.hurtPlayer(this, a.mult, { kind: 'shot' });
        }
        if (this.hitDone && t < land + a.drag) {
          if (p.rolling || p.dead || p.mounted) {
            // out of the loop: he is left with a slack rope, and has to coil it
            this.hitDone = false;
            this.atkT = land + a.drag;
          } else host.haul?.(this, a.pull);
          return 'free';
        }
        this.hitDone = false;
        done(land + (this.atkT >= land + a.drag ? a.drag : 0) + a.recover);
        return 'free';
      }
      case 'swoop': {
        if (t < a.windup) {
          this.facePlayer();
          this.from.copy(this.pos);
          // past their ear, on one side or the other, not through their eyes: it is seen going by with its mouth open
          const off = (this.uid % 2 ? 1 : -1) * (this.body.radius + PASS);
          this.to.set(p.x + Math.cos(this.yaw) * off, p.y + 1.1, p.z - Math.sin(this.yaw) * off);
          return 'hold';
        }
        const len = this.from.distanceTo(this.to) * 2;
        const u = ((t - a.windup) * a.speed) / Math.max(1, len);
        if (!this.fired) {
          // the way out is as long as the way in, or as far as the rock behind them
          this.fired = true;
          _c.set(this.to.x - this.from.x, this.from.y - this.to.y, this.to.z - this.from.z);
          const out = _c.length();
          const h = out > 0.1 && !this.frame ? host.physics.raycast(this.to, _c.divideScalar(out), out + this.body.radius + 0.5) : null;
          this.outBy = h ? THREE.MathUtils.clamp((h.dist - this.body.radius - 0.5) / out, 0, 1) : 1;
        }
        if (u < 1) {
          // down through the target and up the other side
          const by = this.outBy;
          _c.set(this.to.x + (this.to.x - this.from.x) * by, this.to.y + (this.from.y - this.to.y) * by, this.to.z + (this.to.z - this.from.z) * by);
          const k = 1 - u;
          _d.copy(this.pos);
          this.pos.set(
            k * k * this.from.x + 2 * k * u * (this.to.x * 2 - this.from.x * 0.5 - _c.x * 0.5) + u * u * _c.x,
            k * k * this.from.y + 2 * k * u * (this.to.y * 2 - this.from.y * 0.5 - _c.y * 0.5) + u * u * _c.y,
            k * k * this.from.z + 2 * k * u * (this.to.z * 2 - this.from.z * 0.5 - _c.z * 0.5) + u * u * _c.z,
          );
          this.yaw = Math.atan2(this.pos.x - _d.x, this.pos.z - _d.z);
          if (!this.hitDone && Math.hypot(p.x - this.pos.x, p.y + 1 - this.pos.y, p.z - this.pos.z) < a.reach + 0.5) {
            this.hitDone = true;
            host.hurtPlayer(this, a.mult, { kind: 'melee' });
          }
          this.vel.set(0, 0, 0);
          // (a dive goes by whoever it was at: that is a way through the air)
          if (u < 0.5) this.air.set(p.x, p.y + 1.2, p.z);
          this.altNow = Math.max(0.5, this.altNow);
          return 'scripted';
        }
        done(a.windup + len / a.speed + a.recover);
        return 'free';
      }
      case 'spit': {
        this.facePlayer();
        if (t >= a.windup && !this.fired) {
          this.fired = true;
          const n = a.count ?? 1;
          this.body.head(_a);
          this.toWorld(_b.set(p.x, p.y + 1.0, p.z));
          const base = Math.atan2(_b.x - _a.x, _b.z - _a.z);
          const flat = Math.hypot(_b.x - _a.x, _b.z - _a.z);
          for (let i = 0; i < n; i++) {
            const off = n > 1 ? ((i / (n - 1)) * 2 - 1) * ((a.fan ?? 30) * DEG) * 0.5 : 0;
            const time = Math.max(0.25, flat / a.speed);
            const g = a.arc ? 14 : 0;
            // solve the lob so it lands on them
            const vy = (_b.y - _a.y) / time + 0.5 * g * time;
            _c.set(Math.sin(base + off) * a.speed, vy, Math.cos(base + off) * a.speed);
            if (this.frame?.vel) _c.add(this.frame.vel);
            host.spit(this, _a, _c, a.radius, a.mult, g);
          }
        }
        done(a.windup + a.recover);
        return 'hold';
      }
    }
  }

  /** The long gun settles: the scope winks brighter as it comes, then the aim stops and the spot is painted. */
  private sightIn(a: Extract<Attack, { kind: 'shot' }>, sight: number, t: number, dt: number): void {
    const host = this.host;
    const s = host.sense;
    const u = t / a.windup;
    this.winkT -= dt;
    if (this.winkT <= 0) {
      this.winkT = 0.11;
      const k = 0.5 + u * 1.5;
      host.vfx.glint(this.body.muzzle(_a), k * 0.5, 0.16, [5, 2.7 + u * 1.3, 1.3]);
    }
    if (this.locked || t < a.windup - sight) return;
    this.locked = true;
    this.aimAt.set(s.x, s.y + (s.mounted ? 1.9 : 1.15), s.z);
    // painted on the world, not on a deck going by under it: from a moving train the spot is left behind
    host.warn(s.x, s.y, s.z, 1.0, sight, null);
    bus.emit('sfx', { name: 'hammer_cock', pos: { x: s.x, y: s.y, z: s.z }, vol: 0.9 });
    host.vfx.tracer(this.body.muzzle(_a), this.aimAt, 0.014, [5, 1.4, 0.7]);
  }

  private fireShot(a: Extract<Attack, { kind: 'shot' }>): void {
    const host = this.host;
    const s = host.sense;
    const muzzle = this.body.muzzle(_a).clone();
    // aim at the chest, in the world
    const chest = _b.set(s.x, s.y + (s.mounted ? 1.9 : 1.15), s.z);
    const sp = Math.hypot(s.vx, s.vz);
    const spread = (this.shots === 1 ? (a.first ?? a.spread) : a.spread) + (sp > 3 ? 1.6 : 0) + (sp > 6.5 ? 1.6 : 0) + (s.rolling ? 14 : 0) + (s.mounted ? 2.5 : 0);
    // an aimed shot goes where the sights settled, not where the drifter is now
    const base = _c.subVectors(a.sight && this.locked ? this.aimAt : chest, muzzle);
    const range = base.length();
    base.normalize();
    this.body.fire();
    host.vfx.muzzle(muzzle, base, a.pellets ? 1.5 : 1);
    const pellets = a.pellets ?? 1;
    let anyHit = false;
    for (let i = 0; i < pellets; i++) {
      // random direction inside the cone
      const ang = this.rng() * Math.PI * 2;
      const off = Math.sqrt(this.rng()) * spread * DEG;
      _d.set(-base.z, 0, base.x).normalize();
      const up = new THREE.Vector3().crossVectors(base, _d);
      const dir = new THREE.Vector3().copy(base).addScaledVector(_d, Math.cos(ang) * Math.tan(off)).addScaledVector(up, Math.sin(ang) * Math.tan(off)).normalize();
      // how close does it pass the player?
      const along = Math.max(0, _d.subVectors(chest, muzzle).dot(dir));
      const miss = _d.copy(muzzle).addScaledVector(dir, along).distanceTo(chest);
      const wall = host.physics.shot(muzzle, dir, 90);
      const wallDist = wall ? wall.dist : 90;
      const hit = miss < 0.42 && wallDist > along - 0.2 && !s.dead;
      const end = new THREE.Vector3().copy(muzzle).addScaledVector(dir, hit ? along : wallDist);
      host.vfx.tracer(muzzle, end, 0.025, [6, 3.6, 1.6]);
      if (!hit && wall) host.vfx.impact(end, wall.normal, strikeSurface(host.physics, wall), dir);
      if (hit && !anyHit) {
        anyHit = true;
        const fall = range > 40 ? 0.6 : 1;
        host.hurtPlayer(this, (a.mult / Math.sqrt(pellets)) * fall, { kind: 'shot', knockback: a.pellets ? 4 : 0 });
      } else if (hit) host.hurtPlayer(this, (a.mult / pellets) * 0.5, { kind: 'shot' });
      if (i === 0) host.shotFired(this, muzzle, end, hit);
    }
  }

  dispose(): void {
    this.body.dispose();
  }
}
