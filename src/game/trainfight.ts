// The fight on the moving train. While the Tin Hand hold the Brasscap &
// Sorrow they crew her as a rolling fort: coach guns on the roofs and the
// end platforms, bruisers among the freight, marksmen up top, and Boiler
// Bess Maddox on the tender at the end of it all. Every one of them lives in
// the frame of their own car (see MobFrame in mobs/mob.ts) and stays on it.
//
// This system also runs the capture: boarding and taking the throttle are
// the bus events the "Running the Gauntlet" quest (mq08) waits on, and Bess
// going down is the script that makes the train yours to drive
// (`script:train:bess_down`, read by Train.owned).
//
//   game.trainFight = new TrainFight(game);   // after game.train
//   game.systems.push(game.trainFight);       // after game.train: pre() runs after the train's
import { placeBelow } from '../render/places';
import * as THREE from 'three';
import { awaited } from '../chars/folk/leaders';
import { bus } from '../core/events';
import type { Deck, VehicleModel } from '../world/props/rolling';
import type { Game, System } from './game';
import { Barrels } from './bess-barrels';
import { BOSS_ON } from './boss-on';
import type { BessCut } from './bess-cut';
import { getEnemy } from './data/enemies';
import type { Mob, MobFrame, FrameSolid } from './mobs/mob';
import type { Train } from './train';

// ------------------------------------------------------------------ the crew

export const BESS = 'boss_bess';
/** The quest this all belongs to, and what its steps are about. */
export const QUEST = 'mq08';
export const THROTTLE_KEY = 'throttle_key';
/** Script keys (recorded as `script:<key>` flags by the RPG layer). */
export const BESS_DOWN = 'train:bess_down';
export const CAPTURED = 'train:captured';

/** Car indices in the consist (train.ts). */
export const CAR = { loco: 0, tender: 1, boxcar1: 2, flatcar1: 3, coach: 4, boxcar2: 5, flatcar2: 6, caboose: 7 } as const;

export interface CrewSpot {
  id: string;
  car: number;
  /** Index into the car model's decks (0 = the top one). */
  deck: number;
  def: string;
  /** Feet in the car's local frame (+z forward, x right). */
  x: number;
  z: number;
  yaw: number;
}

const BACK = Math.PI;
const LEFT = -Math.PI / 2;
const RIGHT = Math.PI / 2;

/**
 * Thirteen hands from the caboose to the tender. Anyone boarding from the
 * back fights forward through them; Bess waits at the front. Seven coach
 * guns (the quest wants six of them).
 */
export const CREW: readonly CrewSpot[] = [
  // the caboose: first faces for anyone who swings up at the back
  { id: 'caboose_platform', car: CAR.caboose, deck: 1, def: 'tin_shotgunner', x: 0.4, z: -3.55, yaw: BACK },
  { id: 'caboose_roof', car: CAR.caboose, deck: 0, def: 'tin_lookout', x: 0, z: -2.3, yaw: LEFT },
  { id: 'caboose_cupola', car: CAR.caboose, deck: 0, def: 'tin_shotgunner', x: 0.2, z: 2.2, yaw: BACK },
  // flatcar 2: down among the freight
  { id: 'flat2_gun', car: CAR.flatcar2, deck: 0, def: 'tin_shotgunner', x: 0.6, z: 4.3, yaw: BACK },
  { id: 'flat2_maul', car: CAR.flatcar2, deck: 0, def: 'tin_bruiser', x: -0.5, z: -4.4, yaw: BACK },
  // the yellow boxcar: one gun on the roof walk
  { id: 'box2_gun', car: CAR.boxcar2, deck: 0, def: 'tin_shotgunner', x: 0.2, z: -3.2, yaw: BACK },
  // the coach: one on each end platform
  { id: 'coach_rear', car: CAR.coach, deck: 2, def: 'tin_bruiser', x: -0.4, z: -5.6, yaw: BACK },
  { id: 'coach_front', car: CAR.coach, deck: 1, def: 'tin_shotgunner', x: 0.4, z: 5.6, yaw: BACK },
  // flatcar 1
  { id: 'flat1_gun', car: CAR.flatcar1, deck: 0, def: 'tin_shotgunner', x: 0.6, z: -4.3, yaw: BACK },
  { id: 'flat1_maul', car: CAR.flatcar1, deck: 0, def: 'tin_bruiser', x: -0.6, z: 4.3, yaw: BACK },
  // the red boxcar, right behind the tender
  { id: 'box1_gun', car: CAR.boxcar1, deck: 0, def: 'tin_shotgunner', x: -0.2, z: -3.4, yaw: BACK },
  { id: 'box1_lookout', car: CAR.boxcar1, deck: 0, def: 'tin_lookout', x: 0, z: 3.4, yaw: RIGHT },
  // the last fight: Bess on the coal, her back to the cab
  { id: 'bess', car: CAR.tender, deck: 0, def: BESS, x: 0, z: 1.2, yaw: BACK },
];

/** How far in from a deck's edges a body's feet stay (m). */
export const INSET = 0.35;

/**
 * A walkable frame for one deck of a car model (no node yet): the deck shrunk
 * by `inset`, and the footprints of whatever stands on it at body height.
 */
export function deckFrame(model: VehicleModel, deck: number, inset = INSET): Omit<MobFrame, 'node'> {
  const d = model.decks[deck]!;
  const shrink = (lo: number, hi: number): [number, number] => {
    const m = (lo + hi) / 2;
    const h = Math.max(0, (hi - lo) / 2 - inset);
    return [m - h, m + h];
  };
  const [minX, maxX] = shrink(d.minX, d.maxX);
  const [minZ, maxZ] = shrink(d.minZ, d.maxZ);
  const solids: FrameSolid[] = [];
  for (const b of model.boxes) {
    const top = b.c[1] + b.h[1];
    const bottom = b.c[1] - b.h[1];
    // knee to head height above this deck
    if (top < d.y + 0.3 || bottom > d.y + 1.6) continue;
    if (b.c[0] + b.h[0] <= d.minX || b.c[0] - b.h[0] >= d.maxX) continue;
    if (b.c[2] + b.h[2] <= d.minZ || b.c[2] - b.h[2] >= d.maxZ) continue;
    solids.push({ x: b.c[0], z: b.c[2], hx: b.h[0], hz: b.h[2] });
  }
  return { y: d.y, minX, maxX, minZ, maxZ, solids, falls: d.falls };
}

/** The deck of a car under a local point, nearest in height to it (null if none). */
export function deckAt(decks: readonly Deck[], x: number, z: number, y: number): Deck | null {
  let best: Deck | null = null;
  let bd = Infinity;
  for (const d of decks) {
    if (x < d.minX - 0.4 || x > d.maxX + 0.4 || z < d.minZ - 0.2 || z > d.maxZ + 0.2) continue;
    const e = Math.abs(d.y - y);
    if (e < bd) {
      bd = e;
      best = d;
    }
  }
  return best;
}

// ------------------------------------------------------------------ the quest, as this system reads it

export interface CrewQuest {
  /** The train is the drifter's: quest flags, or Bess is down. */
  owned: boolean;
  /** State of mq08. */
  state: string;
  /** Its current objective (-1 unless active). */
  objective: number;
  /** Index of its "kill Bess" objective. */
  bessAt: number;
}

/** The crew is gone for good: the train is yours and no quest still needs them. */
export function crewDone(q: CrewQuest): boolean {
  if (q.state === 'active' && q.objective >= 0 && q.objective <= q.bessAt) return false;
  return q.owned || q.state === 'done';
}

/**
 * Bess will not go down before her guards do while the quest still counts
 * them (else her kill would be wasted and the quest would need her again).
 */
export function bessShielded(q: CrewQuest): boolean {
  return q.state === 'active' && q.objective >= 0 && q.objective < q.bessAt;
}

/** Seconds Bess stays as hurt as she was left: time to walk to the Halt from anywhere on the line, where the train waits. */
export const KEEPS = 600;

/** What was done to her is not undone by a fall or a death: only by staying away. */
export class Wounds {
  private left = 1;
  private at = -Infinity;
  phase = 1;
  /** Her share of health and what stage she is at, now. Returns the share she should have if that is not it. */
  step(o: { now: number; frac: number; phase: number; aggro: boolean; dead: boolean }): number | null {
    if (o.dead) return null;
    if (o.aggro) {
      this.left = o.frac;
      this.phase = o.phase;
      this.at = o.now;
      return null;
    }
    if (this.left >= 1) return null;
    if (o.now - this.at < KEEPS) return this.left;
    this.left = 1;
    this.phase = 1;
    return 1;
  }
}

/** What Bess has the firebox doing: harder as she gets angrier. */
export function bessThrottle(cruise: number, phase: number): number {
  return phase >= 3 ? cruise * 1.5 : phase >= 2 ? cruise * 1.25 : cruise;
}

/** Never bring the crew aboard where it can be seen happening. */
export const KEEP_CLEAR = 120;
export const SURE_CLEAR = 220;
/** Past this, idle crew are put away; they are only brought aboard inside it. */
export const PUT_AWAY = 290;
export const BRING_IN = 270;
/** Seconds before a fallen hand is replaced. */
export const RESPAWN = 90;

export function mayCrew(o: { aboard: boolean; nearest: number; inView: boolean; hidden: boolean }): boolean {
  if (o.aboard || o.nearest <= KEEP_CLEAR || o.nearest > BRING_IN) return false;
  return o.nearest > SURE_CLEAR || !o.inView || o.hidden;
}

/**
 * A hand who has not been aboard yet (a save loaded beside the train, a rider
 * who boarded before the crew were up) cannot wait for the drifter to walk a
 * furlong off: the job would have nobody to fight. They step out wherever the
 * camera is not looking, and not at arm's length.
 */
export function mayFill(o: { boot: boolean; aboard: boolean; nearest: number; seen: boolean; dist: number }): boolean {
  if (o.nearest > BRING_IN) return false;
  if (o.boot) return true;
  return !o.seen && o.dist > (o.aboard ? 14 : 8);
}

/** Fresh boardings and leavings, from the car underfoot each frame. */
export class BoardWatch {
  aboard = false;
  step(riding: number | null, grounded: boolean, dead: boolean): 'boarded' | 'left' | null {
    if (riding !== null && !this.aboard && !dead) {
      this.aboard = true;
      return 'boarded';
    }
    // only on the dirt (or dead) do you stop being aboard; a leap between cars does not count
    if (this.aboard && riding === null && (grounded || dead)) {
      this.aboard = false;
      return 'left';
    }
    return null;
  }
}

// ------------------------------------------------------------------ the system

interface Slot {
  spot: CrewSpot;
  frame: MobFrame;
  mob: Mob | null;
  /** When it fell (game time), or -1. */
  diedAt: number;
  /** Waits for nothing but their body (chars/folk/leaders.ts `awaited`). */
  due?: boolean;
}

const _l = new THREE.Vector3();
const _v = new THREE.Vector3();
const _s = new THREE.Sphere();
const _fr = new THREE.Frustum();
const _pm = new THREE.Matrix4();

export class TrainFight implements System {
  /** Every hand aboard, alive or not, by spot. */
  readonly crew: readonly Readonly<Slot>[];
  /** Boiler Bess, while she is aboard and alive. */
  get bess(): Mob | null {
    const s = this.slots.find((x) => x.spot.def === BESS);
    return s?.mob && !s.mob.dead ? s.mob : null;
  }

  private g: Game;
  private train: Train;
  private slots: Slot[] = [];
  private frames = new Set<MobFrame>();
  /** Frames by car, then deck. */
  private byCar: MobFrame[][] = [];
  private watch = new BoardWatch();
  private wasDriving = false;
  private scanT = 0;
  private cruise: number;
  private boosted = false;
  private boostPhase = 1;
  private shielding = false;
  private readonly wounds = new Wounds();
  private barkT = 0;
  readonly barrels: Barrels;
  /** The train in two, and her end. It comes with the country (country-systems.ts): she is met long after the first ride. */
  cut?: BessCut;
  private barrelT = 0;
  private bessAt: number;
  private keyAt: number;

  constructor(g: Game) {
    this.g = g;
    this.barrels = new Barrels(g);
    this.train = g.train;
    this.cruise = g.train.throttle;
    for (const v of this.train.vehicles) {
      const list = v.model.decks.map((_, i) => ({ node: v.node, ...deckFrame(v.model, i) }) as MobFrame);
      for (const f of list) this.frames.add(f);
      this.byCar.push(list);
    }
    for (const spot of CREW) this.slots.push({ spot, frame: this.byCar[spot.car]![spot.deck]!, mob: null, diedAt: -1 });
    this.crew = this.slots;

    const q = g.rpg.quests.def(QUEST);
    this.bessAt = q ? q.objectives.findIndex((o) => o.type === 'kill' && (Array.isArray(o.enemy) ? o.enemy.includes(BESS) : o.enemy === BESS)) : -1;
    this.keyAt = q ? q.objectives.findIndex((o) => o.type === 'collect' && o.item === THROTTLE_KEY) : -1;

    // warnings, hazards, dynamite and spit that land on a car ride it
    g.mobs.frameAt = (p) => this.frameAt(p);
    g.mobs.deckUnder = (p) => this.deckUnder(p);
    bus.on('enemy:killed', ({ uid, defId }) => {
      if (defId === BESS && this.slots.some((s) => s.mob?.uid === uid)) this.bessDown();
    });
  }

  /** The middle of a car's deck, for whoever is put there. */
  readonly deckOf = (car: number): MobFrame => this.byCar[car]![0]!;

  /** Is the drifter aboard (a leap between cars included; off once on the dirt, or dead)? */
  get aboard(): boolean {
    return this.watch.aboard;
  }

  /** Does this enemy live on one of the train's decks? */
  isCrew(m: Mob): boolean {
    return !!m.frame && this.frames.has(m.frame);
  }

  /** The car (and the world height of its deck) under a world point, if any. */
  frameAt(p: THREE.Vector3): { node: THREE.Object3D; y: number } | null {
    for (const v of this.train.vehicles) {
      this.train.toLocal(v, p, _l);
      if (Math.abs(_l.x) > 1.55 || _l.y < -1.5 || _l.y > 7 || _l.z < v.rear - 0.2 || _l.z > v.front + 0.2) continue;
      const d = deckAt(v.model.decks, _l.x, _l.z, _l.y) ?? v.model.decks[0]!;
      return { node: v.node, y: v.pos.y + d.y };
    }
    return null;
  }

  /** The walkable frame of the deck under a world point, if any. */
  private deckUnder(p: THREE.Vector3): MobFrame | null {
    for (let i = 0; i < this.train.vehicles.length; i++) {
      const v = this.train.vehicles[i]!;
      this.train.toLocal(v, p, _l);
      if (Math.abs(_l.x) > 1.55 || _l.z < v.rear - 0.2 || _l.z > v.front + 0.2) continue;
      const d = deckAt(v.model.decks, _l.x, _l.z, _l.y);
      if (d) return this.byCar[i]![v.model.decks.indexOf(d)] ?? null;
    }
    return null;
  }

  private quest(): CrewQuest {
    const st = this.g.state;
    const log = this.g.rpg.quests;
    return {
      owned: !!st.getFlag('train_owned') || !!st.getFlag('script:train:player_owned') || !!st.getFlag(`script:${BESS_DOWN}`),
      state: log.stateOf(QUEST),
      objective: log.objectiveIndex(QUEST),
      bessAt: this.bessAt,
    };
  }

  // ---------------------------------------------------------------- frame

  /** After the train has moved its cars: bring the crew's world positions with them before anyone swings or shoots. */
  pre(_dt: number): void {
    for (const v of this.train.vehicles) if (!v.away) placeBelow(v.node);
    for (const m of this.g.mobs.list) {
      if (!this.isCrew(m)) continue;
      m.frame!.node.localToWorld(m.wpos.copy(m.pos));
    }
  }

  update(dt: number): void {
    const g = this.g;
    const train = this.train;
    const pl = g.player;
    const q = this.quest();

    // ---- boarding and leaving: the events the quests listen for
    const riding = train.riding ? train.vehicles.indexOf(train.riding) : null;
    const ev = this.watch.step(riding, pl.grounded, g.state.dead);
    if (ev === 'boarded') bus.emit('train:boarded', { car: riding! });
    else if (ev === 'left') bus.emit('train:left', {});

    // ---- the capture: hands on the throttle
    if (train.driving && !this.wasDriving) this.captured();
    this.wasDriving = train.driving;

    // ---- the crew: who fell, who comes back, who is put away
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.5;
      this.scan(q);
    }

    // ---- aboard: everyone within a couple of cars hears the boots
    if (this.watch.aboard && !g.state.dead) {
      for (const s of this.slots) {
        const m = s.mob;
        if (m && !m.dead && !m.aggro && m.wpos.distanceToSquared(pl.pos) < 40 * 40) m.alerted = true;
      }
    }

    this.runBess(dt, q);

    // Recover a lost key on old saves. Quest items always fit.
    if (q.state === 'active' && q.objective === this.keyAt && this.keyAt >= 0 && g.state.getFlag(`script:${BESS_DOWN}`) && !g.state.inv.has(THROTTLE_KEY)) {
      g.state.grant(THROTTLE_KEY);
    }
  }

  // ---------------------------------------------------------------- the crew

  private scan(q: CrewQuest): void {
    const g = this.g;
    // (a set piece brings its own people)
    if (this.train.scripted) return;
    const done = crewDone(q);
    const pl = g.player.pos;
    let nearest = Infinity;
    for (const v of this.train.vehicles) nearest = Math.min(nearest, v.pos.distanceTo(pl));
    const aboard = this.watch.aboard || !!this.train.riding;
    let gate: boolean | null = null;
    for (const s of this.slots) {
      const m = s.mob;
      if (m && (m.gone || !g.mobs.list.includes(m))) {
        s.mob = null;
        if (s.diedAt < 0) s.diedAt = m.dead ? g.time : -1;
      } else if (m?.dead && s.diedAt < 0) s.diedAt = g.time;
      if (s.mob && !s.mob.dead) {
        // the crew's fight is with whoever is aboard, or whoever shot first: not with a
        // drifter on the platform as the train goes by
        s.mob.blind = !aboard && !s.mob.aggro;
        // far off and idle: put away (they are back aboard before anyone can see the train)
        if (!s.mob.aggro && nearest > PUT_AWAY) {
          s.mob.gone = true;
          s.mob = null;
          s.diedAt = -1;
        }
        continue;
      }
      if (done) continue;
      if (s.diedAt >= 0 && g.time - s.diedAt < RESPAWN) continue;
      gate ??= mayCrew({ aboard, nearest, inView: this.inView(), hidden: this.hidden() });
      if (!gate && !s.due) {
        // nobody saw this one fall: they may come up out of the camera's eye
        if (s.diedAt >= 0) continue;
        s.frame.node.localToWorld(_v.set(s.spot.x, s.frame.y + 1, s.spot.z));
        _s.center.copy(_v);
        _s.radius = 1.5;
        const cam = g.gfx.camera;
        _fr.setFromProjectionMatrix(_pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        if (!mayFill({ boot: g.time < 2.5, aboard, nearest, seen: _fr.intersectsSphere(_s), dist: _v.distanceTo(pl) })) continue;
      }
      const sp = s.spot;
      // (put in as soon as her body is here, wherever one looks: her place was free when it was asked for)
      if ((s.due = awaited(getEnemy(sp.def)!))) continue;
      if (s.mob) s.mob.gone = true; // the corpse, out of sight
      s.mob = g.mobs.spawn(sp.def, sp.x, s.frame.y, sp.z, sp.yaw, { frame: s.frame, camp: 'train' });
      s.diedAt = -1;
    }
  }

  /** Is any car inside the camera's view? */
  private inView(): boolean {
    const cam = this.g.gfx.camera;
    _fr.setFromProjectionMatrix(_pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const v of this.train.vehicles) {
      _s.center.copy(v.pos).setY(v.pos.y + 2);
      _s.radius = (v.front - v.rear) / 2 + 1.5;
      if (_fr.intersectsSphere(_s)) return true;
    }
    return false;
  }

  /** Is the whole train inside a tunnel? */
  private hidden(): boolean {
    const t = this.train;
    const rail = this.g.world.rail;
    for (const v of t.vehicles) if (rail.kindAt(t.s - v.off + (v.front + v.rear) / 2) !== 'tunnel') return false;
    return true;
  }

  // ---------------------------------------------------------------- Bess

  private runBess(dt: number, q: CrewQuest): void {
    const g = this.g;
    const b = this.bess;
    const train = this.train;
    // her guards first, while the job still counts them
    const shield = !!b && bessShielded(q);
    // (he has fought his way to her once he stands on the roof she looks along, not only on the coal beside her:
    // shot at from there she took nothing, and only said something rude)
    const on = this.train.riding;
    if (shield && q.objective === q.bessAt - 1 && on && this.train.vehicles.indexOf(on) <= CAR.boxcar1) bus.emit('script', { key: 'train:engine' });
    if (b) {
      const w = this.wounds.step({ now: g.time, frac: b.hp / b.maxHp, phase: b.mem.phase ?? 1, aggro: b.aggro, dead: g.state.dead });
      if (w !== null) {
        b.hp = Math.max(1, Math.round(w * b.maxHp));
        // (she does not say again what she has said)
        b.mem.phase = this.wounds.phase;
      }
      b.blind = !(this.watch.aboard || !!train.riding) && !b.aggro;
      if (shield) {
        b.setInvulnerable(true);
        this.shielding = true;
        this.barkT -= dt;
        if (b.aggro && this.barkT <= 0 && b.wpos.distanceTo(g.player.pos) < 10) {
          this.barkT = 7;
          g.mobs.bark(b, pickLine(SHIELD_LINES, g.time));
        }
      } else if (this.shielding) {
        this.shielding = false;
        b.setInvulnerable(false);
        if (b.aggro) g.mobs.bark(b, '52.01');
      }
    } else this.shielding = false;
    if (b && !b.dead && b.aggro && !b.held && !shield && !train.driving) this.fallBack(b, dt);
    if (BOSS_ON.bess) this.cut?.update(dt, b, this.watch.aboard, shield);
    this.barrels.update(dt);

    // she feeds the firebox as the fight turns on her
    if (b && b.aggro && !train.driving) {
      const ph = b.mem.phase ?? 1;
      train.throttle = bessThrottle(this.cruise, ph);
      this.boosted = true;
      if (ph > this.boostPhase) {
        this.boostPhase = ph;
        train.pull();
        g.cam.shake(0.25);
      }
    } else if (this.boosted) {
      this.boosted = false;
      this.boostPhase = 1;
      if (!train.driving) train.throttle = this.cruise;
    }
  }

  /**
   * She does not stand on the coal and be shot. Hurt enough, she goes back
   * over the drifter's head to the far end of the red boxcar's roof and rolls
   * barrels down it; hurt more, back to the tender with the fire roaring.
   */
  private fallBack(b: Mob, dt: number): void {
    const g = this.g;
    // (and there she stays, however hurt, till she has torn the train in two: bess-cut.ts)
    const ph = b.mem.phase ?? 1;
    const mid = BOSS_ON.bess ? ph >= 2 && !this.cut?.hers : ph === 2;
    const f = this.byCar[mid ? CAR.boxcar1 : CAR.tender]![0]!;
    b.mem.perch = mid ? 1 : 0;
    if (b.frame !== f) {
      if (!b.frame || !this.frames.has(b.frame)) return;
      if (b.hopTo(f, 0, mid ? f.minZ + 0.9 : 1.2)) {
        this.barrelT = 2;
        g.vfx.poof(b.center(_v), [0.9, 0.9, 0.92], 2.6);
        g.cam.shake(0.3);
        bus.emit('sfx', { name: 'steam_burst', pos: { x: b.wpos.x, y: b.wpos.y, z: b.wpos.z } });
        bus.emit('toast', { text: mid ? 'Bess is on the boxcar roof. Jump her barrels, or shoot them.' : 'Bess is back on the tender.', kind: 'info' });
      }
      return;
    }
    if (!mid || (this.barrelT -= dt) > 0 || b.staggered || b.busy) return;
    f.node.worldToLocal(_v.copy(g.player.pos));
    const off = _v.z - b.pos.z;
    // (up close she has the maul; and nothing is rolled at one who is not on the roof, or who has a blow coming already)
    if (Math.abs(off) < 4 || Math.abs(_v.y - f.y) > 2.2 || _v.z < f.minZ - 1 || _v.z > f.maxZ + 1 || g.mobs.underBlow) return;
    const way = off > 0 ? 1 : -1;
    const x = Math.max(-0.7, Math.min(0.7, _v.x));
    if (this.barrels.roll(b, f, x, b.pos.z + way * 0.9, way)) this.barrelT = 2.6;
  }

  private bessDown(): void {
    const g = this.g;
    bus.emit('script', { key: BESS_DOWN });
    if (this.boosted && !this.train.driving) this.train.throttle = this.cruise;
    this.boosted = false;
    this.boostPhase = 1;
    bus.emit('toast', { text: 'Bess is down. Get into the cab and take the throttle.', kind: 'info' });
    bus.emit('task', { by: 'train', title: 'The Express', text: 'Get into the cab and take the throttle' });
  }

  private captured(): void {
    const st = this.g.state;
    const first = !st.getFlag(`script:${CAPTURED}`);
    bus.emit('task', { by: 'train', text: null });
    // the quest step listens for the event; the world reads the script back as a flag
    bus.emit('train:captured', {});
    bus.emit('script', { key: CAPTURED });
    if (first) bus.emit('banner', { title: 'The Brasscap & Sorrow', sub: 'She is yours. Open her up and run the gauntlet.' });
  }

}

const SHIELD_LINES = ['52.11', '52.12', '52.13'];

function pickLine(lines: readonly string[], t: number): string {
  return lines[Math.floor(t * 7.3) % lines.length]!;
}
