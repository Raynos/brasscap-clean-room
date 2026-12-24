// The contract between a mob's brain (pure decisions, no rendering, no
// physics) and the runtime that owns its body. Brains read the senses on a
// MobView and issue commands; the runtime moves the body, plays the
// animation, draws the telegraph and deals the damage.
//
// Space: x east, z south, y up, metres. A yaw of 0 faces +z; forward is
// (sin yaw, 0, cos yaw). All positions a brain sees are in the mob's own
// frame (the world, or the deck of a train car when it is riding one), and
// the player's position is given in that same frame.
import type { EnemyDef } from '../defs';

export interface PlayerSense {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  dead: boolean;
  /** Which way they look (the lens), radians. */
  facing?: number;
  /** On a horse (fast, sits higher). */
  mounted: boolean;
  /** Mid dodge-roll (attacks started now will miss). */
  rolling: boolean;
  /** Has a gun up and pointed. */
  aiming: boolean;
  /** Standing at a hitching post: nobody who is not already after them takes notice. */
  sheltered?: boolean;
  /** In Brasscap's streets, or on the first quest's road: no camp hunts them there (haven-logic.ts). */
  haven?: boolean;
  /** Aboard the train (a leap between cars included): the ground does not take notice of them going by. */
  aboard?: boolean;
}

/** Something a mob does that takes time. Damage = level baseline x def.dmgMult x mult. */
export type Attack =
  /** A swing, bite, claw or sting: hits the arc in front at the end of the windup. */
  | {
      kind: 'melee';
      /** Animation key (see MELEE_ANIMS); the runtime falls back sensibly per rig. */
      anim?: string;
      windup: number;
      recover: number;
      reach: number;
      /** Full arc in degrees. */
      arc: number;
      mult: number;
      /** Metres the mob steps in during the windup. */
      lunge?: number;
      /** Throws the player back (m/s). */
      knockback?: number;
      /** Windup is not interrupted by a flinch. */
      armored?: boolean;
    }
  /** Gunfire: a visible telegraph, then `shots` rounds `interval` apart. */
  | {
      kind: 'shot';
      windup: number;
      recover: number;
      shots: number;
      interval: number;
      /** Cone half-angle in degrees; the runtime adds more against a moving or rolling target. */
      spread: number;
      /** The first shot's own cone, if it is not the rest's: that one goes at them. */
      first?: number;
      mult: number;
      /** Pellets per shot (coach gun). */
      pellets?: number;
      /** Keep moving while firing (riders, strafing gunhands). */
      mobile?: boolean;
      /**
       * A long gun's aimed shot: the scope winks all through the windup, and this
       * many seconds before the trigger the aim stops following. The spot is
       * painted on the ground; step off it and the round goes where you were.
       */
      sight?: number;
    }
  /** A lobbed stick of dynamite (or keg): lands near where the player stands now. */
  | { kind: 'throw'; windup: number; recover: number; fuse: number; radius: number; mult: number; count?: number; scatter?: number }
  /** A pounce: the mob leaves the ground and lands at the player's position. */
  | { kind: 'leap'; windup: number; recover: number; air: number; reach: number; mult: number; knockback?: number }
  /** A straight run that tramples whatever is in the lane. */
  | { kind: 'charge'; windup: number; recover: number; speed: number; seconds: number; width: number; mult: number; knockback?: number }
  /** A slam or blast around the mob (or at the player's feet), ring telegraph on the ground. */
  | { kind: 'aoe'; anim?: string; windup: number; recover: number; radius: number; mult: number; at: 'self' | 'player' | { x: number; y: number; z: number }; knockback?: number; armored?: boolean }
  /**
   * The Queen's, on a stretch of the train's roofs round `at` (in the frame she
   * stands in, its z along the train), `half` metres each way: her tail across
   * them (jumped, or rolled under), her length closed round a car, or her
   * breath down the whole of one. `way`: which way along the train she comes
   * from. `loose`: this share of her health taken off
   * her in the warning, and she lets go.
   */
  | { kind: 'deck'; move: 'sweep' | 'coil' | 'breath'; windup: number; recover: number; mult: number; at: { x: number; y: number; z: number }; half: number; way?: 1 | -1; knockback?: number; loose?: number; armored?: boolean }
  /** Only while burrowed: rumble under the player's position, then burst out of the ground there. */
  | { kind: 'erupt'; windup: number; recover: number; radius: number; mult: number; knockback?: number }
  /** Only while flying: dive through the player's position and climb out. */
  | { kind: 'swoop'; windup: number; recover: number; speed: number; reach: number; mult: number }
  /**
   * Lou's lariat: whirled over the head for `windup`, thrown in `fly` at where
   * the drifter was, and whoever the loop finds is hauled along at `pull` m/s
   * for `drag` seconds or until they roll out of it.
   */
  | { kind: 'rope'; windup: number; recover: number; fly: number; drag: number; pull: number; mult: number }
  /** A slow, dodgeable projectile (spat silver, a thrown shovel of coals). */
  | { kind: 'spit'; windup: number; recover: number; speed: number; radius: number; mult: number; count?: number; fan?: number; arc?: boolean };

/** A danger in the world that does not tie the mob up: steam vent, powder keg, falling rock, bell toll. */
export interface Hazard {
  kind: 'blast' | 'steam' | 'quake' | 'bell' | 'rockfall';
  x: number;
  z: number;
  radius: number;
  /** Seconds of warning before it goes off. */
  delay: number;
  mult: number;
  /** Seconds it lingers doing damage each half second (steam); 0 = one hit. */
  linger?: number;
  knockback?: number;
}

export interface MobView {
  // ---- identity
  readonly uid: number;
  readonly def: EnemyDef;
  readonly level: number;
  /** Its quarry has got to where no camp may hunt: it breaks off. */
  readonly calledHome?: boolean;
  // ---- self
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly homeX: number;
  readonly homeY: number;
  readonly homeZ: number;
  /** Where it was facing when placed (sentries return to it). */
  readonly homeYaw: number;
  readonly hpFrac: number;
  /** Seconds since it spawned. */
  readonly time: number;
  /** An attack or reaction is playing; attack() will refuse. */
  readonly busy: boolean;
  readonly staggered: boolean;
  readonly burrowed: boolean;
  /** Damage taken from the player since the last think (0 = none). */
  readonly hurt: number;
  /** An ally called for help, or a shot landed close by, since the last think. */
  readonly alerted: boolean;
  /** Living mobs of the same camp within 14 m, not counting this one. */
  readonly allies: number;
  /** True for the one think after an attack finishes; `lastAttack` is its kind. */
  readonly attackEnded: boolean;
  readonly lastAttack: Attack['kind'] | null;
  /** The move last frame was stopped by a wall or a drop. */
  readonly blocked: boolean;
  /**
   * Holds one of the drifter's attack slots (slots-logic.ts). False: hang
   * back and wait. Left out (a test body): always free to attack.
   */
  readonly slot?: boolean;
  // ---- the player
  readonly player: PlayerSense;
  /** Horizontal distance to the player. */
  readonly dist: number;
  /** Player height minus mob height. */
  readonly dy: number;
  /** Unbroken line from eye to player (refreshed a few times a second). */
  readonly los: boolean;
  // ---- scratch memory, owned by the brain
  state: string;
  /** Seconds in the current state (the runtime counts; setState zeroes). */
  readonly stateTime: number;
  mem: Record<string, number>;
  /** Uniform 0..1, seeded per mob. */
  rng(): number;

  // ---- commands (call every think; movement lasts one frame)
  setState(s: string): void;
  /** Walk in a direction (need not be normalised). Faces that way unless face() is also called. */
  move(dirX: number, dirZ: number, speed: number): void;
  /** Walk toward a point; returns true once within `within` metres (default 0.6). */
  moveTo(x: number, z: number, speed: number, within?: number): boolean;
  face(x: number, z: number): void;
  facePlayer(): void;
  /** Flyers: metres above the ground to hold. */
  setAltitude(h: number): void;
  /** Wyrms: go under (untargetable, leaves a dust trail) or surface. */
  burrow(on: boolean): void;
  /** Begin an attack. False if busy, staggered or the wrong mode for it. */
  attack(a: Attack): boolean;
  hazard(h: Hazard): void;
  /** Bring in a helper at a point (bosses calling adds). */
  spawn(defId: string, x: number, z: number): void;
  /** A line shouted over the head. */
  bark(text: string): void;
  /** Set down at its own spot: it could not walk there. */
  putHome(): void;
  /** Wake allies within the radius. */
  alert(radius: number): void;
  /** In combat with the player (drives the target frame, music, leash healing when false). */
  setAggro(on: boolean): void;
  setInvulnerable(on: boolean): void;
  /** Restore a fraction of max health (leash reset, boss phase). */
  heal(frac: number): void;
  /** A rider put out of the saddle and on his feet (bodies that have a horse). */
  readonly afoot?: boolean;
  /** Out of the saddle: his horse bolts and he goes down behind it. */
  unseat?(): void;
  /** Call the horse back. */
  whistle?(): void;
  /** Up again if the horse has come to him. */
  remount?(): boolean;
  /** Tell the quest scripts something happened ("boss:phase", 2). */
  script(key: string, value: number | string): void;
}

export interface MobBrain {
  init?(m: MobView): void;
  think(m: MobView, dt: number): void;
}

/** Animation keys a melee / aoe attack may name. */
export const MELEE_ANIMS = ['slash', 'stab', 'heavy', 'slam', 'whirl', 'bite', 'claw', 'sting', 'tail'] as const;
