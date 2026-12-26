// Every enemy in the zone: where they stand, when they wake, how the
// player's blows find them, the warnings they paint on the ground, the
// things they throw, and what falls out of their pockets.
import { awaited, LEADERS, SENT_FOR } from '../../chars/folk/leaders';
import { siteOf } from '../../chars/impact';
import { riverSpray, SilverVolley } from '../../chars/queenSilver';
import { scriptIds } from '../../story/heard';
import { scriptLine } from '../../story/script';
import { cameFrom, PARRY, PERFECT, reactionOf, REPRIEVE, strainOf } from '../blows-logic';
import * as THREE from 'three';
import { turn } from '../../chars/pace';
import { fall, often } from '../frames';
import type { Burst } from '../vfx';
import { bus } from '../../core/events';
import { Rng } from '../../core/noise';
import { isDeck } from '../data/dungeon-spawns';
import { getEnemy, raresOf } from '../data/enemies';
import { getItem } from '../data/items';
import type { EnemyDef } from '../defs';
import type { Game, System } from '../game';
import { enemyHit, killXp, levelColor, resolveStagger, rollEnemyLevel, rollEnemyLoot, toughness } from '../rules';
import { brainFor } from './brains';
import { Mob, type MobFrame, type MobHost } from './mob';
import type { Body } from './body';
import { keptNow, onKept } from './kept-ground';
import { WARN_LEAD, assignSlots, edgeWarn, type SlotCandidate } from './slots-logic';
import { BlowClock, GLINT, HAZARD_TICK, Unseen, WARN, attackersFor, bladeReaches, inSight, restFor } from './fair-logic';
import { inHaven } from './haven-logic';
import { isCommon } from './shouts';
import { Siege } from './siege';
import { Lost } from './lost-logic';
import { BACK, FALLEN, behindHim, counted, mayRise, readFallen, writeFallen, type Fallen } from './fallen-logic';
import { wonGround } from './won-logic';
import type { Attack, Hazard, PlayerSense } from './types';
import { POIS } from '../../world/pois';
import type { Rect } from '../../ui/spread-logic';
import { HeadAnchor, placeFoes, type FightPlate } from '../../ui/fight-labels';
import { windowHeight, windowWidth } from '../../ui/window-size';

/** How near a hitching post is safe ground, metres. */
const POST_SHELTER = 9;

export interface SpawnDef {
  id: string;
  def: string;
  x: number;
  z: number;
  /** Feet height; omit to stand on the highest ground there. */
  y?: number;
  yaw?: number;
  /** Mobs of a camp call each other for help. */
  camp?: string;
  /** Seconds to come back (default by kind; 0 = never). */
  respawn?: number;
  /** Only present while this save flag is set / not set. */
  ifFlag?: string;
  unlessFlag?: string;
}

interface SpawnState {
  s: SpawnDef;
  mob: Mob | null;
  nextAt: number;
  ever: boolean;
  /** Put away alive while the drifter was far off: it stands again when they are back, however near they arrive. */
  away: boolean;
  /** It should stand there, and waits for its body (chars/folk/leaders.ts `awaited`). */
  due?: boolean;
}

export interface HitInfo {
  mob: Mob;
  dist: number;
  point: THREE.Vector3;
  head: boolean;
}

const LEVEL_COLORS: Record<string, string> = { grey: '#a8a29a', green: '#8fd06a', yellow: '#f4d03e', orange: '#f08a3c', red: '#e8442c' };
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();
const _fly = new THREE.Vector3();
/** Seconds of a roll in which nothing lands (player.ts tryRoll). */
const ROLL_FREE = 0.42;
const UP = new THREE.Vector3(0, 1, 0);
/** The fire about one of Bess's coals as it flies. */
const COAL: Burst = { shape: 'fire', n: 1, speed: [0, 0.9], life: [0.16, 0.34], size: [0.26, 0.4], grow: 1.5, color: [1, 1, 1], drag: 2, up: 0.5 };

interface Warn {
  /** Whose blow it marks, if it goes when they do. */
  owner: Mob | null;
  mesh: THREE.Mesh;
  t: number;
  life: number;
  live: boolean;
}
interface Bomb {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  /** Where its mark is painted. */
  at: THREE.Vector3;
  fuse: number;
  radius: number;
  mult: number;
  owner: Mob | null;
  /** Player-thrown: damage dealt at the centre. */
  dmg: number;
  live: boolean;
  spin: number;
  rest: boolean;
  /** Thrown together, it hurts once however many of it go off by them. */
  volley: number;
  /** Riding a moving deck: `pos` is carried with it (carryIn / carryOut). */
  frame: THREE.Object3D | null;
  local: THREE.Vector3;
}
interface Spit {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  g: number;
  radius: number;
  mult: number;
  owner: Mob;
  life: number;
  live: boolean;
  /** Spat together, it hurts once however many of it land (Bess's four coals were four blows). */
  volley: number;
  frame: THREE.Object3D | null;
  local: THREE.Vector3;
}
interface Haz {
  h: Hazard;
  owner: Mob;
  pos: THREE.Vector3;
  t: number;
  tick: number;
  done: boolean;
  frame: THREE.Object3D | null;
  local: THREE.Vector3;
}

/** Things in flight or lying on a moving deck: move them with it since last frame (before), remember where they are on it (after). */
function carryIn(o: { frame: THREE.Object3D | null; local: THREE.Vector3; pos: THREE.Vector3 }): void {
  if (o.frame) o.frame.localToWorld(o.pos.copy(o.local));
}
function carryOut(o: { frame: THREE.Object3D | null; local: THREE.Vector3; pos: THREE.Vector3 }): void {
  if (o.frame) o.frame.worldToLocal(o.local.copy(o.pos));
}
interface Plate {
  el: HTMLElement;
  nm: HTMLElement;
  fill: HTMLElement;
  say: HTMLElement;
  mob: Mob | null;
}

/** From this many times its own health on, a foe's name says that it is not what it was (no foe of the drifter's own level is). */
const HARDENED = 1.6;
/** An arm this much better than the best before it is talked about (a level alone gives 5 in a hundred); and the flag of the best. */
const TALKED = 1.07;
const ARMS = 'arms:best';

export class Mobs implements System, MobHost {
  readonly list: Mob[] = [];
  readonly sense: PlayerSense = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dead: false, mounted: false, rolling: false, aiming: false };
  /** The enemy the HUD target frame shows. */
  focus: Mob | null = null;
  private focusT = 0;
  private spawns: SpawnState[] = [];
  private siege = new Siege();
  private scanT = 0;
  private rng = new Rng(90210);
  private rand = { next: () => this.rng.next() };
  private warns: Warn[] = [];
  private bombs: Bomb[] = [];
  private spits: Spit[] = [];
  private silver?: SilverVolley;
  private hazards: Haz[] = [];
  private plates: Plate[] = [];
  readonly plateRects: Rect[] = [];
  private platesEl: HTMLElement;
  private bossEl: HTMLElement;
  private dangerEl: HTMLElement;
  /** The drifter is standing in a blow that has been painted and not yet landed. */
  underBlow = false;
  private bossNm: HTMLElement;
  private bossFill: HTMLElement;
  private bossGhost: HTMLElement;
  /** The boss whose bar is up (the tracker makes room for it). */
  boss: Mob | null = null;
  private barks = new Map<number, { text: string; t: number }>();
  /** Common shouts heard in this fight, and how long it has been over. */
  private readonly shouted = new Set<string>();
  private calmFor = 0;
  /** Enemies fighting the player right now (music, regen, saving). */
  inCombat = 0;
  /** Enemies that have just looked up and are making sure: a breath before the fight. */
  noticing = 0;
  /** Called for every drop of a kill; the pickups system makes them real. */
  onDrops: (m: Mob, drops: { id: string; count: number }[]) => void = () => {};
  /**
   * Moving decks (the train): the frame a world point is on, with the world
   * height of the deck there. Warnings, hazards, bombs and spit that land on
   * one ride along with it.
   */
  frameAt: (p: THREE.Vector3) => { node: THREE.Object3D; y: number } | null = () => null;

  constructor(private game: Game) {
    const scene = game.gfx.scene;
    // ---- ground warnings
    const disc = new THREE.CircleGeometry(1, 40);
    disc.rotateX(-Math.PI / 2);
    for (let i = 0; i < 20; i++) {
      const mesh = new THREE.Mesh(
        disc,
        new THREE.ShaderMaterial({
          uniforms: { uT: { value: 0 }, uA: { value: 1 }, uC: { value: new THREE.Vector3(-9, 9, 1) } },
          vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `precision highp float; varying vec2 vP; uniform float uT; uniform float uA;
            void main(){ float r = length(vP);
              float edge = smoothstep(0.9, 0.97, r) * (1.0 - smoothstep(0.985, 1.0, r));
              float fill = (1.0 - smoothstep(uT - 0.03, uT, r)) * (0.34 + 0.3 * r);
              float spokes = step(0.86, fract(atan(vP.y, vP.x) * 3.8197)) * (1.0 - smoothstep(uT - 0.03, uT, r)) * 0.25;
              float a = (edge * 0.95 + fill + spokes + 0.07) * uA;
              gl_FragColor = vec4(vec3(2.6, 0.5, 0.16) * a, a * 0.5); }`,
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        }),
      );
      mesh.visible = false;
      mesh.renderOrder = 5;
      scene.add(mesh);
      this.warns.push({ owner: null, mesh, t: 0, life: 1, live: false });
    }
    // ---- name plates
    const hud = game.hud.root;
    this.platesEl = document.createElement('div');
    this.platesEl.className = 'plates';
    hud.prepend(this.platesEl);
    for (let i = 0; i < 9; i++) {
      const el = document.createElement('div');
      el.className = 'plate';
      el.innerHTML = '<div class="say"></div><div class="nm"></div><div class="hp"><i></i></div>';
      this.platesEl.append(el);
      this.plates.push({ el, nm: el.querySelector('.nm')!, fill: el.querySelector('i')!, say: el.querySelector('.say')!, mob: null });
    }
    this.bossEl = document.createElement('div');
    this.bossEl.className = 'bossbar';
    this.bossEl.innerHTML = '<div class="nm"></div><div class="hp"><b></b><i></i></div>';
    hud.append(this.bossEl);
    this.dangerEl = document.createElement('div');
    this.dangerEl.className = 'danger';
    this.dangerEl.innerHTML = '<span>Get clear</span>';
    hud.append(this.dangerEl);
    this.bossNm = this.bossEl.querySelector('.nm')!;
    this.bossFill = this.bossEl.querySelector('i')!;
    this.bossGhost = this.bossEl.querySelector('b')!;
  }

  /** A set piece says itself what to do about its blows (in the errand's place): "Get clear" is not said over it. */
  told(on: boolean): void {
    this.dangerEl.classList.toggle('told', on);
  }

  get physics() {
    return this.game.physics;
  }
  get vfx() {
    return this.game.vfx;
  }

  // ================================================================ spawns
  addSpawns(defs: SpawnDef[]): void {
    this.recalled = false;
    this.byId = null;
    for (const s of defs) {
      if (!getEnemy(s.def)) {
        console.warn(`spawn ${s.id}: unknown enemy ${s.def}`);
        continue;
      }
      this.spawns.push({ s, mob: null, nextAt: 0, ever: false, away: false });
    }
  }

  /** Put one enemy in the world right now (quests, bosses, adds, the train). */
  spawn(defId: string, x: number, y: number, z: number, yaw = 0, o: { camp?: string; frame?: MobFrame; level?: number; rare?: boolean; body?: Body; forBoss?: boolean } = {}): Mob | null {
    let def: EnemyDef | undefined = getEnemy(defId);
    if (!def) return null;
    if (o.rare !== false && !def.boss && !def.elite && !def.rareOf) {
      // now and then, the mean one
      for (const r of raresOf(def.id)) if (this.rng.chance(r.rareChance ?? 0.06)) def = r;
    }
    const level = o.level ?? rollEnemyLevel(def, this.rand, this.game.state.level);
    const m = new Mob(def, level, brainFor(def), this, Math.floor(this.rng.next() * 1e6) + 1, o.body);
    m.forBoss = !!o.forBoss;
    m.toughen(toughness(def, level, this.game.state.arms));
    m.camp = o.camp ?? '';
    m.deck = isDeck(m.camp);
    m.place(x, y, z, yaw, o.frame ?? null);
    if (!o.frame) this.game.gfx.scene.add(m.body.root);
    this.list.push(m);
    return m;
  }

  /** Whom a quest keeps down, and whom one is short of (fallen-logic.ts), looked up again when the log or the dead change. */
  private tally: ReturnType<typeof counted> = { held: new Set(), wanted: new Set(), asked: new Set() };
  /** Whom a step asks for and nobody has seen for a minute (lost-logic.ts). */
  private readonly lost = new Lost();
  private scanned = 0;
  private tallyAt = '';
  /** Whom a finished step has counted: a boss among them never stands again, though the quest is still to be handed in. */
  private won = new Set<string>();
  private recount(): void {
    const g = this.game;
    const log = g.rpg?.quests;
    const at = `${log?.revision ?? 0} ${this.fallen.size} ${this.fallenRev}`;
    if (at === this.tallyAt) return;
    this.tallyAt = at;
    const on = log ? [...log.list('active'), ...log.list('ready')] : [];
    const quests = on.flatMap((v) => {
      const def = log!.def(v.id);
      return def ? [{ objectives: def.objectives, at: v.current, count: g.state.save.quests[v.id]?.count ?? 0 }] : [];
    });
    this.won = wonGround(quests);
    this.tally = counted(quests, new Set(this.fallen.keys()), (id) => this.foeAt(id) !== null);
    for (const id of this.tally.held) this.fallen.get(id)!.counted = true;
    g.state.save.flags[FALLEN] = writeFallen(this.fallen);
  }

  /** Those who are down and will come back, by spawn: kept in the save. */
  private fallen = new Map<string, Fallen>();
  private fallenRev = 0;
  private recalled = false;
  /** Whoever was down when the game was saved is down still. */
  private recall(): void {
    this.recalled = true;
    const was = readFallen(this.game.state.save.flags[FALLEN]);
    for (const st of this.spawns) {
      const f = was.get(st.s.id);
      if (!f) continue;
      if (st.mob) this.remove(st.mob);
      st.mob = null;
      st.nextAt = Infinity;
      st.ever = true;
      this.fallen.set(st.s.id, f);
    }
  }

  private scan(): void {
    const g = this.game;
    const p = g.player.pos;
    const now = g.time;
    const daily = g.rpg?.daily;
    if (!this.recalled) this.recall();
    this.recount();
    const { held, wanted, asked } = this.tally;
    const since = Math.min(1, now - this.scanned);
    this.scanned = now;
    const played = g.state.save.playSeconds;
    const here = this.fallen.size ? g.rpg?.regions?.at(p) : undefined;
    // ground the story has its own people on: nobody comes back to it, and whoever is on it goes
    const quests = g.rpg?.quests;
    const kept = quests ? keptNow(quests.past) : [];
    if (kept.length) for (const m of this.list) if (!m.frame && !m.dead && !m.def.boss && onKept(kept, m.wpos.x, m.wpos.y, m.wpos.z)) this.dismiss(m, true);
    for (const st of this.spawns) {
      if (this.siege.register(st)) continue;
      const s = st.s;
      const y = s.y ?? p.y;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      const near = d < 66 && Math.abs(y - p.y) < 45;
      if (st.mob) {
        if (st.mob.gone) {
          this.remove(st.mob);
          st.mob = null;
        } else if (st.mob.dead) {
          if (st.nextAt < 0) {
            const r = s.respawn ?? (st.mob.def.boss ? 0 : BACK.after);
            st.nextAt = Infinity;
            if (r > 0) {
              this.fallen.set(s.id, { due: played + Math.max(r, BACK.after), counted: false });
              this.fallenRev++;
            }
          }
        } else if (!st.mob.aggro && (d > 105 || Math.abs(y - p.y) > 70)) {
          this.remove(st.mob);
          st.mob = null;
          st.away = true;
        } else if (asked.has(s.id) && !st.mob.frame && !this.sense.sheltered && !this.sense.haven && !this.sense.dead) {
          const m = st.mob;
          if (this.lost.look(m.uid, { far: d, rise: p.y - y, seen: !m.burrowed && m.los, hp: m.hp }, since)) m.startAgain();
        }
        continue;
      }
      // a daily dungeon's boss and his own, put away for good by the story, stand again for today's run
      // (once a day: today's clear shuts it until the day turns)
      if (st.nextAt === Infinity && s.unlessFlag && daily?.reopens(s)) st.nextAt = 0;
      // one of the fallen (fallen-logic.ts): once its time is up and they are far off, it is there for the next visit
      const f = this.fallen.get(s.id);
      if (f) {
        const after = Math.max(s.respawn ?? BACK.after, BACK.after);
        const country = here === s.id.slice(0, s.id.indexOf('.'));
        if (!mayRise({ held: held.has(s.id), wanted: wanted.has(s.id), counted: f.counted, since: played - f.due + after, after, far: d, sameCountry: country, behind: behindHim(p.x, p.z, g.cam.yaw, s.x, s.z) })) continue;
        this.fallen.delete(s.id);
        this.fallenRev++;
        st.nextAt = 0;
        st.away = true;
      }
      // (somebody with a body of his own is sent for from further off than he stands up from)
      if (now < st.nextAt || !(near || (d < SENT_FOR && LEADERS[s.def]))) continue;
      if (s.ifFlag && !g.state.getFlag(s.ifFlag)) continue;
      if (s.unlessFlag && g.state.getFlag(s.unlessFlag) && !daily?.reopens(s)) continue;
      // (Ma Hobb was put away by the hand-in alone: a save loaded on the way to it had her back, whole, on the landing)
      if (s.respawn === 0 && this.won.has(s.id)) continue;
      if (this.barred?.(s) || (kept.length && onKept(kept, s.x, s.y ?? g.terrain.heightAt(s.x, s.z), s.z))) continue;
      // don't pop back to life right in front of the player. (One only put away is another
      // matter: a ride in to a hitching post, or a ladder down onto a landing, must find
      // whoever lives there at home, or a boss who never comes back is never there at all.)
      if (st.ever && !st.away && d < 26) continue;
      if (awaited(getEnemy(s.def)!)) {
        st.due = near;
        continue;
      }
      if (!near) continue;
      const gy = s.y ?? g.terrain.heightAt(s.x, s.z);
      const m = this.spawn(s.def, s.x, gy, s.z, s.yaw ?? this.rng.next() * 6.28, { camp: s.camp ?? s.id });
      if (!m) continue;
      // inside a daily dungeon the story has cleared, the day's rule is on everyone
      const rule = daily?.ruleOverCamp(s.camp ?? s.id);
      if (rule) m.underRule(rule);
      m.spawnId = s.id;
      // (his body was still on its way when he should have stood there: he does not spring up before one's eyes)
      if (st.due) g.cam?.bodies?.comes(m);
      st.due = false;
      st.mob = m;
      st.ever = true;
      st.away = false;
      st.nextAt = -1;
    }
    // adds and quest spawns clean themselves up
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i]!;
      if (m.gone && !m.spawnId) this.remove(m);
    }
  }

  /** Who does not come, though no flag of the save says so yet (the Deacon's flock, once he is down). */
  barred: ((s: SpawnDef) => boolean) | null = null;

  /**
   * Call one off (a happening that ended): it stops fighting, walks away from
   * the drifter, and is put away once out of their sight.
   */
  dismiss(m: Mob, run = false): void {
    if (m.dead || m.gone || m.leaving) return;
    m.leaving = true;
    m.routed = run;
    m.leaveT = 0;
    m.slot = false;
    m.setAggro(false);
  }

  /** Take one out of the world without a death (a set piece putting its actor away). */
  despawn(m: Mob): void {
    if (m.aggro) m.setAggro(false);
    this.remove(m);
  }

  private remove(m: Mob): void {
    const i = this.list.indexOf(m);
    if (i >= 0) this.list.splice(i, 1);
    if (this.focus === m) this.focus = null;
    if (this.boss === m) this.boss = null;
    for (const pl of this.plates) if (pl.mob === m) pl.mob = null;
    m.dispose();
  }

  /** Remove everything (zone reset, death far from home). */
  calm(): void {
    for (const m of this.list) if (!m.dead && m.aggro) m.setAggro(false);
  }

  /** Whoever has not seen the drifter yet looks the other way for so long (s); a shot into one still rouses it. */
  overlook(secs: number): void {
    for (const m of this.list) if (!m.dead && !m.aggro && !m.def.boss) m.mem.letGo = Math.max(m.mem.letGo ?? 0, m.time + secs);
  }

  // ================================================================ MobHost
  /** `stood`: it is no blow of theirs but fire on the ground, or a match in plain sight, and has burnt there for so many seconds (the checks count that as its warning). */
  hurtPlayer(m: Mob, mult: number, o: { knockback?: number; kind?: 'melee' | 'shot' | 'blast'; stood?: number } = {}): boolean {
    return this.hurtPlayerRaw(m.level, m.dmgMult, mult, m.wpos, m.def.id, o.knockback ?? 0, o.kind === 'melee' ? m : undefined);
  }

  /** Foes go slow after a perfect dodge: seconds left of it (the drifter's own). */
  reprieve = 0;

  /** The foe whose blow a blade could turn this instant. */
  turnable(pos: THREE.Vector3): Mob | null {
    let best: Mob | null = null;
    let soon: number = PARRY;
    for (const m of this.list) {
      const t = m.landsIn();
      if (t <= 0 || t > soon || !m.turnable || !m.targetable) continue;
      if (Math.hypot(m.wpos.x - pos.x, m.wpos.z - pos.z) > 3.4 + m.radius || Math.abs(m.wpos.y - pos.y) > 2.5) continue;
      soon = t;
      best = m;
    }
    return best;
  }

  /** What is coming, told on the thing that brings it: a white wink on a blade that can be turned, red on what cannot. */
  private cueT = 0;
  private cue(dt: number): void {
    this.cueT -= dt;
    if (this.cueT > 0) return;
    this.cueT = 0.07;
    for (const m of this.list) {
      const t = m.landsIn();
      if (t <= 0 || t > 1.05 || !m.aggro) continue;
      const white = m.turnable;
      if (white ? t > GLINT : !m.grave) continue;
      if (m.body.edge) m.body.edge(_a);
      else m.body.head(_a);
      // the last of it is the brightest
      const k = 1 - Math.min(1, t / (white ? GLINT : 1.05));
      const d = _a.distanceTo(this.game.gfx.camera.position);
      const size = Math.max(0.34, d * 0.07) * (0.7 + 0.6 * k);
      this.vfx.glint(_a, size, 0.11, white ? [7, 7.4, 8] : [9, 0.7, 0.35]);
    }
  }

  private hurtPlayerRaw(level: number, dmgMult: number, mult: number, from: THREE.Vector3, source: string, knockback: number, by?: Mob): boolean {
    const g = this.game;
    const pl = g.player;
    if (g.state.dead) return false;
    pl.center(_a);
    if (pl.iframes > 0) {
      // gone at the last instant: the foes hang, the wind comes back, and the answer is worth more
      if (pl.mode === 'roll' && pl.iframes > ROLL_FREE - PERFECT && this.reprieve <= 0) {
        this.reprieve = REPRIEVE.seconds;
        pl.stamina = Math.min(3, pl.stamina + 1);
        g.combat?.answer(REPRIEVE.counter);
        g.hud.number(_a, 'PERFECT', 'crit');
        g.cam.fovPunch = 3;
        // (a beat held, and a pale ring off their boots: on a phone the word alone was over the foe's own number)
        g.hitstop(0.05);
        this.vfx.ring(pl.pos, 0.4, 2.3, 0.3, [2, 2.5, 3]);
        bus.emit('sfx', { name: 'skill' });
      } else if (this.reprieve <= 0) g.hud.number(_a, 'DODGE', 'miss');
      return false;
    }
    const dmg = enemyHit({ enemyLevel: level, dmgMult, playerLevel: g.state.level, armor: g.state.armor, attackMult: mult, rng: this.rand });
    g.state.damage(dmg, source);
    g.hud.number(_b.copy(_a).setY(_a.y + 0.7), String(dmg), 'hurt');
    // (the pointer that warned of the blow turns red where it landed: `updateIncoming`)
    this.struck.push({ x: from.x, z: from.z, t: 1 });
    if (this.struck.length > 3) this.struck.shift();
    const heavy = Math.min(1, dmg / Math.max(1, g.state.maxHp) / 0.25);
    g.cam.shake(0.3 + heavy * 0.5);
    g.hitstop(0.03 + heavy * 0.05);
    _n.set(pl.pos.x - from.x, 0, pl.pos.z - from.z).normalize();
    // where the blade is, not the middle of them
    if (by?.body.edge) {
      by.body.edge(_b);
      _c.set(_b.x - pl.pos.x, 0, _b.z - pl.pos.z);
      const l = _c.length() || 1;
      const y = THREE.MathUtils.clamp(_b.y, pl.pos.y + 0.4, pl.pos.y + 1.6);
      _a.copy(pl.pos).addScaledVector(_c, 0.32 / l).setY(y);
    }
    this.vfx.hit(_a, _n, heavy > 0.5, true);
    if (knockback > 0) {
      pl.impulse.x += _n.x * knockback;
      pl.impulse.z += _n.z * knockback;
      pl.impulse.y += knockback * 0.25;
    }
    pl.human.material.uniforms.uFlash!.value = 0.5;
    if (pl.mode === 'move' && !pl.anim.isPlaying()) {
      const r = reactionOf('flinch', cameFrom(pl.yaw, _n.x, _n.z), this.rng.next() > 0.5);
      pl.anim.play(r.clip, { mirror: r.mirror, gain: .42 + .58 * heavy });
    }
    return true;
  }

  warn(x: number, y: number, z: number, radius: number, seconds: number, frame?: THREE.Object3D | null, deck?: number, owner: Mob | null = null): void {
    const w = this.warns.find((v) => !v.live);
    if (!w) return;
    w.live = true;
    w.owner = owner;
    w.t = 0;
    w.life = Math.max(0.15, seconds);
    // painted on a moving deck, it rides the deck (left out: whatever deck the point is on)
    const f = frame === undefined ? (this.frameAt(_c.set(x, y, z))?.node ?? null) : frame;
    if (f) {
      f.add(w.mesh);
      f.worldToLocal(w.mesh.position.set(x, y + 0.07, z));
    } else {
      if (w.mesh.parent !== this.game.gfx.scene) this.game.gfx.scene.add(w.mesh);
      w.mesh.position.set(x, y + 0.07, z);
    }
    w.mesh.scale.set(radius, 1, radius);
    // (on a roof the mark is as wide as the roof)
    const c = (w.mesh.material as THREE.ShaderMaterial).uniforms.uC!.value as THREE.Vector3;
    if (f && deck) c.set((-deck - w.mesh.position.x) / radius, (deck - w.mesh.position.x) / radius, radius);
    else c.set(-9, 9, radius);
    w.mesh.visible = true;
  }

  bomb(m: Mob | null, from: THREE.Vector3, to: THREE.Vector3, fuse: number, radius: number, mult: number, dmg = 0): void {
    let b = this.bombs.find((v) => !v.live);
    if (!b) {
      if (this.bombs.length >= 16) return;
      const geo = new THREE.CylinderGeometry(0.035, 0.035, 0.26, 6);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xb02a1c }));
      this.game.gfx.scene.add(mesh);
      b = { mesh, at: new THREE.Vector3(), pos: new THREE.Vector3(), vel: new THREE.Vector3(), fuse: 1, radius: 4, mult: 1, owner: null, dmg: 0, live: false, spin: 0, rest: false, volley: 0, frame: null, local: new THREE.Vector3() };
      this.bombs.push(b);
    }
    b.live = true;
    b.rest = false;
    b.owner = m;
    b.volley = m ? m.uid * 1e6 + m.attacks : 0;
    b.dmg = dmg;
    b.at.copy(to);
    b.pos.copy(from);
    // thrown from or at a moving deck: it flies and lands in that deck's frame
    b.frame = m?.frame?.node ?? this.frameAt(to)?.node ?? null;
    carryOut(b);
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const flat = Math.hypot(dx, dz);
    const T = THREE.MathUtils.clamp(flat / 15, 0.45, Math.max(0.5, fuse * 0.75));
    b.vel.set(dx / T, (to.y - from.y) / T + 0.5 * 20 * T, dz / T);
    b.fuse = fuse;
    b.radius = radius;
    b.mult = mult;
    b.mesh.visible = true;
    if (m) this.warn(to.x, to.y, to.z, radius, fuse, b.frame, undefined, m);
  }

  spit(m: Mob, from: THREE.Vector3, vel: THREE.Vector3, radius: number, mult: number, gravity: number): void {
    let s = this.spits.find((v) => !v.live);
    if (!s) {
      if (this.spits.length >= 24) return;
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.4, 4.2) }));
      this.game.gfx.scene.add(mesh);
      s = { mesh, pos: new THREE.Vector3(), vel: new THREE.Vector3(), g: 0, radius: 1, mult: 1, owner: m, life: 0, live: false, volley: 0, frame: null, local: new THREE.Vector3() };
      this.spits.push(s);
    }
    s.live = true;
    s.volley = m.uid * 1e6 + m.attacks;
    s.owner = m;
    s.pos.copy(from);
    s.frame = m.frame?.node ?? this.frameAt(this.game.player.pos)?.node ?? null;
    carryOut(s);
    s.vel.copy(vel);
    s.g = gravity;
    s.radius = radius;
    s.mult = mult;
    s.life = 5;
    const hot = m.def.rig === 'humanoid';
    (s.mesh.material as THREE.MeshBasicMaterial).color.setRGB(hot ? 4.2 : 2.6, hot ? 1.5 : 3.2, hot ? 0.25 : 4.4);
    // (Bess's coals: a coal, with its fire about it. As wide as the fire it was one flat colour with six straight sides, and
    // three of them side by side hid her)
    s.mesh.scale.setScalar(hot ? radius * 0.15 : Math.max(0.16, radius * 0.5));
    s.mesh.visible = m.def.id !== 'boss_silver_queen';
  }

  hazard(m: Mob, h: Hazard): void {
    if (h.delay < WARN) h = { ...h, delay: WARN };
    const p = m.toWorld(new THREE.Vector3(h.x, m.pos.y, h.z));
    // on a moving deck it rides that deck; off one, it sits on the ground
    const on = this.frameAt(p);
    if (on) p.y = on.y;
    else {
      const gy = this.physics.groundY(p.x, p.y + 3, p.z, 12);
      if (gy > -Infinity) p.y = gy;
    }
    const z: Haz = { h, owner: m, pos: p, t: 0, tick: 0, done: false, frame: on?.node ?? null, local: new THREE.Vector3() };
    carryOut(z);
    this.hazards.push(z);
    const pp = this.game.player.pos;
    if (Math.hypot(pp.x - p.x, pp.z - p.z) < h.radius + 0.3 && Math.abs(pp.y - p.y) < 2.6) this.blows.bookHazard(this.game.time, h);
    this.warn(p.x, p.y, p.z, h.radius, h.delay, z.frame, undefined, m);
    m.body.signal?.(h.kind, h.delay);
  }

  spawnAdd(m: Mob, defId: string, x: number, z: number): Mob | null {
    // (called in to a deck, they come up on it: nearer to who called, if where they were wanted is over the side)
    for (let i = 0; i < 6 && m.deck && !(this.physics.groundY(x, m.pos.y + 1, z, 3) > m.home.y - 0.9); i++) {
      x += (m.pos.x - x) * 0.3;
      z += (m.pos.z - z) * 0.3;
    }
    const add = this.spawn(defId, x, m.pos.y, z, m.yaw, { camp: m.camp, frame: m.frame ?? undefined, level: Math.max(1, m.level - 1), rare: false, forBoss: !!m.def.boss });
    if (!add) return null;
    // called in under the day's rule, it fights under it
    if (m.rule) add.underRule({ id: m.rule, foeHp: m.hpScale, foeDamage: m.dmgScale });
    add.alerted = true;
    this.vfx.poof(add.center(_a), [0.9, 0.6, 0.4], 1);
    return add;
  }

  bark(m: Mob, text: string): void {
    if (isCommon(text)) {
      if (this.shouted.has(text)) return;
      this.shouted.add(text);
      this.barks.set(m.uid, { text: scriptLine(text).text, t: 3 });
      bus.emit('heard', { who: m.def.name, text: scriptLine(text).text });
      return bus.emit('enemy:shout', { id: text, uid: m.uid, pos: { x: m.wpos.x, y: m.wpos.y + m.height, z: m.wpos.z } });
    }
    if (scriptIds(text)) return bus.emit('script', { key: 'say', value: text });
    this.barks.set(m.uid, { text, t: 3 });
    bus.emit('heard', { who: m.def.name, text });
  }

  alert(m: Mob, radius: number): void {
    for (const o of this.list) {
      if (o === m || o.dead || o.aggro) continue;
      // a shout carries along a floor, not through it: the deck below does not come running
      const near = Math.abs(o.wpos.y - m.wpos.y) < 6 && o.wpos.distanceToSquared(m.wpos) < radius * radius;
      if ((m.camp && o.camp === m.camp && o.wpos.distanceToSquared(m.wpos) < 40 * 40) || near) o.alerted = true;
    }
  }

  aggroChanged(m: Mob, on: boolean): void {
    if (on) {
      bus.emit('enemy:aggro', { uid: m.uid, defId: m.def.id });
    } else {
      if (this.boss === m) this.boss = null;
      // brought in for a while: once it gives up the fight it goes, it does not settle there
      if (m.transient) this.dismiss(m);
    }
  }

  script(key: string, value: number | string): void {
    bus.emit('script', { key, value });
  }

  alliesNear(m: Mob): number {
    let n = 0;
    for (const o of this.list) if (o !== m && !o.dead && o.camp === m.camp && o.wpos.distanceToSquared(m.wpos) < 196) n++;
    return n;
  }

  shotFired(_m: Mob, from: THREE.Vector3): void {
    bus.emit('sfx', { name: 'enemy_shot', pos: { x: from.x, y: from.y, z: from.z } });
  }

  // ================================================================ the player's blows
  /** Nearest enemy a ray strikes (capsule test), or null. World hits are the caller's job. */
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, out: HitInfo): HitInfo | null {
    let best: Mob | null = null;
    let bestT = maxDist;
    let head = false;
    for (const m of this.list) {
      if (!m.targetable) continue;
      // (one that has bent itself out of a plain capsule is met where it is)
      const balls = m.body.balls?.();
      if (balls) {
        for (const q of balls) {
          const x = origin.x - q.at.x;
          const y = origin.y - q.at.y;
          const z = origin.z - q.at.z;
          const b = x * dir.x + y * dir.y + z * dir.z;
          const disc = b * b - (x * x + y * y + z * z - q.r * q.r);
          if (disc < 0) continue;
          const t = Math.max(0, -b - Math.sqrt(disc));
          if (-b + Math.sqrt(disc) < 0 || t >= bestT) continue;
          bestT = t;
          best = m;
          head = false;
        }
        continue;
      }
      const r = m.radius * 1.08 + 0.05;
      // closest approach of the ray to the capsule's axis (a vertical segment)
      const y0 = m.wpos.y + r * 0.6;
      const y1 = m.wpos.y + Math.max(r, m.height - r * 0.5);
      const ox = origin.x - m.wpos.x;
      const oz = origin.z - m.wpos.z;
      // march: solve in the horizontal plane first
      const a = dir.x * dir.x + dir.z * dir.z;
      const b = 2 * (ox * dir.x + oz * dir.z);
      const c = ox * ox + oz * oz - r * r;
      let t = -1;
      if (a > 1e-8) {
        const disc = b * b - 4 * a * c;
        if (disc >= 0) {
          const sq = Math.sqrt(disc);
          const t0 = (-b - sq) / (2 * a);
          const t1 = (-b + sq) / (2 * a);
          // walk the chord and find where the height is inside the capsule
          const ta = Math.max(0, t0);
          if (t1 >= 0 && ta < bestT) {
            const ya = origin.y + dir.y * ta;
            const yb = origin.y + dir.y * t1;
            if (ya >= y0 - r && ya <= y1 + r) t = ta;
            else if ((ya < y0 - r && yb >= y0 - r) || (ya > y1 + r && yb <= y1 + r)) {
              // enters through the top or bottom cap
              const edge = ya < y0 - r ? y0 - r : y1 + r;
              t = ta + ((edge - ya) / (yb - ya)) * (t1 - ta);
            }
          }
        }
      } else if (c <= 0) {
        // straight down or up through the body
        t = dir.y < 0 ? (y1 + r - origin.y) / dir.y : (y0 - r - origin.y) / dir.y;
      }
      if (t >= 0 && t < bestT) {
        bestT = t;
        best = m;
        const hy = origin.y + dir.y * t;
        head = m.def.rig === 'humanoid' && hy > m.wpos.y + m.height * 0.82;
      }
    }
    if (!best) return null;
    out.mob = best;
    out.dist = bestT;
    out.point.copy(origin).addScaledVector(dir, bestT);
    out.head = head;
    return out;
  }

  /** Enemies inside a swing: within reach of `pos`, inside the arc around `yaw`. */
  inArc(pos: THREE.Vector3, yaw: number, reach: number, arcDeg: number, out: Mob[]): Mob[] {
    out.length = 0;
    const half = (arcDeg * Math.PI) / 360;
    for (const m of this.list) {
      if (!m.targetable) continue;
      const dx = m.wpos.x - pos.x;
      const dz = m.wpos.z - pos.z;
      const d = Math.hypot(dx, dz) - m.radius;
      if (d > reach) continue;
      // (a bird is struck as it goes over: it comes no lower)
      const dy = m.wpos.y - pos.y;
      if (!bladeReaches(dy, m.height) && !(m.def.rig === 'flyer' && dy > 0 && dy < 2.4)) continue;
      const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - yaw), Math.cos(Math.atan2(dx, dz) - yaw)));
      if (d > 0.3 && ang > half + 0.2) continue;
      out.push(m);
    }
    return out;
  }

  inRadius(pos: THREE.Vector3, radius: number, out: Mob[]): Mob[] {
    out.length = 0;
    for (const m of this.list) {
      if (m.dead) continue;
      m.center(_a);
      if (_a.distanceTo(pos) - m.radius < radius) out.push(m);
    }
    return out;
  }

  /** The enemy nearest the middle of the view (for soft lock and the target frame). */
  nearest(pos: THREE.Vector3, maxDist: number, facing?: number, coneDeg = 360): Mob | null {
    let best: Mob | null = null;
    let score = Infinity;
    for (const m of this.list) {
      if (!m.targetable) continue;
      const dx = m.wpos.x - pos.x;
      const dz = m.wpos.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > maxDist || Math.abs(m.wpos.y - pos.y) > 6) continue;
      let s = d;
      if (facing !== undefined) {
        const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - facing), Math.cos(Math.atan2(dx, dz) - facing)));
        if (ang > (coneDeg * Math.PI) / 360) continue;
        s = d * (1 + ang * 1.5);
      }
      if (s < score) {
        score = s;
        best = m;
      }
    }
    return best;
  }

  /**
   * Land a blow. `stagger` is the weapon's shove (0..1), `dir` the direction it
   * travels. Does the numbers, the sparks, the loot. Returns true on a kill.
   */
  damage(m: Mob, amount: number, o: { crit?: boolean; stagger?: number; staggerMult?: number; dir: THREE.Vector3; point?: THREE.Vector3; kind?: 'melee' | 'bullet' | 'blast'; head?: boolean; pierceArmor?: number; push?: number; flat?: boolean; finish?: boolean; blunt?: boolean; stream?: boolean }): boolean {
    if (m.dead) return false;
    const g = this.game;
    const point = o.point ?? m.center(_c);
    if (m.invulnerable || m.burrowed) {
      // (seen and heard, not a word: sparks off a boss walking home, dirt off one that is under it)
      if (m.burrowed) this.vfx.dust(point, 0.6);
      else {
        this.vfx.clang(point, _n.copy(o.dir).multiplyScalar(-1));
        g.sound.cue('knock_iron', point, 0.8);
      }
      return false;
    }
    const shut = m.shutTo(o.dir);
    if (m.mem.pipes! > 0 && !shut) this.pipeHit?.(m, point);
    // (as far down as he goes till what he is at has been played: his plate rings, and no number lies about it)
    if (m.hp <= m.least) {
      this.vfx.clang(point, _n.copy(o.dir).multiplyScalar(-1));
      g.sound.cue('knock_iron', point, 0.8);
      m.hitAt = m.time;
      return false;
    }
    amount = Math.max(1, Math.round(amount * m.through(o.pierceArmor, o.dir)));
    const shove = resolveStagger({ stagger: o.stagger ?? 0.2, poise: m.poise, mult: o.staggerMult, crit: o.crit });
    if (o.flat && !shove.knockdown && !m.def.boss) Object.assign(shove, { flinch: true, knockdown: true, seconds: Math.max(1.4, shove.seconds) });
    const impact = m.def.rig === 'humanoid' && o.kind === 'bullet' && o.point
      ? siteOf(m.body.root, o.point, !!o.head) : undefined;
    const killed = m.takeHit(amount, shove, o.dir, impact);
    if (o.push) m.shove(o.dir, o.push);
    if (o.finish) m.shut();
    else if (!killed && m.strainBy(strainOf({ stagger: o.stagger ?? 0.2, mult: o.staggerMult, crit: o.crit, poise: m.poise, kind: o.kind ?? 'blast', elite: m.def.elite || !!m.def.rareOf, boss: m.def.boss }))) this.opened(m);
    m.alerted = true;
    this.alert(m, 14);
    this.focus = m;
    this.focusT = 6;
    g.hud.number(this.aboveHead(m), String(amount), o.crit ? 'crit' : '', true, o.stream ? m : undefined);
    _n.copy(o.dir).multiplyScalar(-1);
    if (shut) {
      // (it is his plate that took it: sparks off the iron, and it rings)
      this.vfx.clang(point, _n);
      this.vfx.clang(point, _n);
      g.sound.cue('knock_iron', point, 0.8);
    } else if (m.body.armored && !o.head && o.kind === 'bullet') this.vfx.clang(point, _n);
    else this.vfx.hit(point, o.dir, !!o.crit || killed || !!o.blunt, false, !!o.finish);
    if (o.blunt) this.vfx.thump(point, _b.copy(m.wpos).setY(m.wpos.y + 0.05));
    bus.emit('enemy:damaged', { uid: m.uid, defId: m.def.id, amount, crit: !!o.crit, pos: { x: point.x, y: point.y, z: point.z }, killed });
    if (killed) this.killed(m);
    return killed;
  }

  /** A guard has gone: say so, plainly. */
  opened(m: Mob): void {
    const g = this.game;
    g.hud.number(m.center(_b).setY(m.wpos.y + m.body.height + 0.35), 'OPEN', 'crit');
    this.vfx.ring(_b.copy(m.wpos).setY(m.wpos.y + 0.1), 0.3, 1.6 * Math.max(1, m.radius), 0.35, [7, 6, 3.4]);
    g.hitstop(0.07);
    g.cam.shake(0.25);
    bus.emit('sfx', { name: 'hit_heavy' });
  }

  /** An open wound: a drop a second, on the drifter's account. */
  private bleed(m: Mob, n: number): void {
    const amount = Math.max(1, Math.round(n));
    if (m.dead || m.invulnerable || m.burrowed) return;
    // the drop that kills goes in by the same door as any other blow: refused, it is no death and pays nothing
    const killed = amount >= m.hp && m.takeHit(amount, resolveStagger({ stagger: 0, poise: 1 }), _n.set(0, 0, 1));
    if (!killed) m.hp = Math.max(1, Math.min(m.hp, m.least), m.hp - amount);
    this.game.hud.number(this.aboveHead(m), String(amount), '', true);
    this.vfx.burst(m.center(_b).setY(m.wpos.y + m.height * 0.8), { n: 5, speed: [0.5, 2], life: [0.2, 0.5], size: [0.03, 0.08], color: [0.45, 0.03, 0.02], gravity: 9 });
    bus.emit('enemy:damaged', { uid: m.uid, defId: m.def.id, amount, crit: false, pos: { x: m.wpos.x, y: m.wpos.y + 1, z: m.wpos.z }, killed });
    if (killed) this.killed(m);
  }

  /**
   * A boss is beaten when it is beaten: whatever it still has in the air, lit
   * or coming up out of the ground goes out with it. (Ma Hobb's last powder
   * killed a drifter two seconds after she was down.)
   */
  douse(m: Mob): void {
    const out = (o: { live: boolean; mesh: THREE.Mesh; pos: THREE.Vector3 }): void => {
      o.live = false;
      o.mesh.visible = false;
      this.vfx.burst(o.pos, { n: 6, speed: [0.3, 1.2], life: [0.4, 0.9], size: [0.12, 0.25], grow: 1.5, color: [0.6, 0.58, 0.55], alpha: 0.35 });
    };
    for (const b of this.bombs) if (b.live && b.owner === m) out(b);
    for (const s of this.spits) if (s.live && s.owner === m) out(s);
    this.hazards = this.hazards.filter((z) => z.owner !== m);
    for (const w of this.warns) {
      if (!w.live || w.owner !== m) continue;
      w.live = false;
      w.mesh.visible = false;
    }
  }

  private killed(m: Mob): void {
    const g = this.game;
    const d = m.def;
    if (d.boss || d.elite || d.rareOf) {
      for (const other of this.list) {
        if (!other.dead && other.aggro && other.camp === m.camp && other.wpos.distanceToSquared(m.wpos) < 24*24)
          other.body.signal?.('panic', 1.35);
      }
    }
    if (m.aggro) {
      m.aggro = false;
      if (this.boss === m) this.boss = null;
    }
    const xp = killXp(m.level, g.state.level, d.xpMult);
    if (xp > 0) {
      g.state.gainXp(xp);
      // (over the head, clear of the killing blow's own number)
      g.hud.number(m.center(_a).setY(m.wpos.y + m.height + 0.85), `+${xp} XP`, 'xp');
    }
    let drops = rollEnemyLoot(d, m.level, this.rand);
    // a daily run is fought for the pay and the loot: the story's quest items were had the first time
    if (m.rule) drops = drops.filter((x) => getItem(x.id)?.kind !== 'quest');
    this.onDrops(m, drops);
    bus.emit('enemy:killed', { uid: m.uid, defId: d.id, level: m.level, pos: { x: m.wpos.x, y: m.wpos.y, z: m.wpos.z }, rare: !!d.rareOf, elite: !!d.elite, boss: !!d.boss, camp: m.camp });
    // a rare or better goes down with ceremony
    if (d.boss) {
      this.douse(m);
      if (!m.staged) g.slow(0.25, 1.4);
      g.cam.shake(m.staged ? 0.3 : 0.8);
      this.vfx.glitter(m.center(_a), 60);
    } else if (d.elite || d.rareOf) {
      if (!m.staged) g.slow(0.4, 0.5);
      this.vfx.glitter(m.center(_a), 24);
    }
  }

  /**
   * A hitching post is where a drifter rides in and where they wake: within a
   * few strides of one, nothing that is not already hunting them takes notice.
   * (Else a post inside rifle sight is a death that repeats.)
   */
  private posts: { x: number; y: number; z: number }[] | null = null;
  private atPost(p: THREE.Vector3): boolean {
    if (!this.posts) {
      const props = this.game.rpg?.props;
      // (the posts are stood up with the world: ask once it has had a moment)
      if (!props || this.game.time < 1.5) return true;
      this.posts = [];
      for (const poi of POIS) {
        if (!poi.travel) continue;
        const sp = props.travelSpot(poi.id);
        if (sp) this.posts.push({ x: sp.post.x, y: sp.y, z: sp.post.z });
      }
    }
    for (const q of this.posts) {
      if (Math.abs(q.y - p.y) < 6 && Math.hypot(q.x - p.x, q.z - p.z) < POST_SHELTER) return true;
    }
    return false;
  }

  // ================================================================ frame
  /** Whoever is not in a fight is as tough as the drifter's arms ask; and a better one than they ever had is talked about, once. */
  private outgun(arms: number): void {
    for (const m of this.list) m.toughen(toughness(m.def, m.level, arms));
    const was = this.armsWas;
    this.armsWas = arms;
    const flags = this.game.state.save.flags;
    if (!(arms > was * TALKED) || !(arms > Number(flags[ARMS] ?? 0) * TALKED)) return;
    flags[ARMS] = arms;
    // (not for what they came in with, nor for the first gun: nobody has heard of them yet)
    if (was > 0 && this.game.state.level > 3) bus.emit('toast', { text: 'Word gets round of what you carry. They will be harder to put down.', kind: 'info' });
  }
  private armsWas = 0;

  update(dt: number): void {
    // (after a perfect dodge the foes, and all they have thrown, hang in the air)
    if (this.reprieve > 0) {
      this.reprieve -= dt;
      dt *= REPRIEVE.rate;
    }
    this.cue(dt);
    const g = this.game;
    const pl = g.player;
    const s = this.sense;
    s.x = pl.pos.x;
    s.y = pl.pos.y;
    s.z = pl.pos.z;
    s.vx = pl.vel.x + pl.platformVel.x;
    s.vy = pl.vel.y;
    s.vz = pl.vel.z + pl.platformVel.z;
    s.dead = g.state.dead;
    s.mounted = pl.mode === 'ride';
    s.rolling = pl.mode === 'roll';
    s.aiming = g.cam.fpTarget > 0.5;
    s.facing = g.cam.yaw;
    s.sheltered = this.atPost(pl.pos);
    s.haven = inHaven(pl.pos, g.state.save.quests?.mq01?.state === 'active' || g.state.save.quests?.mq01?.state === 'ready');
    s.aboard = this.lineBlind && !!g.trainFight?.aboard;

    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.4;
      this.scan();
      this.outgun(g.state.arms);
    }

    this.siege.update(g, dt);
    this.assignSlots();
    let fighting = 0;
    let noticing = 0;
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const m = L[i]!;
      // (on a phone a calm one far off, or out of the picture, takes its turn: chars/pace.ts)
      const t = turn(m.turns, dt, m.dist, i, m.body.root, m.wpos, !m.calm);
      if (t < 0) continue;
      m.update(t);
      const drip = m.bled(t);
      if (drip > 0) this.bleed(m, drip);
      if (m.aggro && !m.dead) fighting++;
      else if (m.state === 'notice' && !m.dead) noticing++;
    }
    this.inCombat = fighting;
    this.noticing = noticing;
    this.updateLeaving();
    this.updateIncoming(dt);
    // keep bodies from standing inside each other, and off the player
    for (let i = 0; i < L.length; i++) {
      const a = L[i]!;
      if (a.dead || a.burrowed || a.def.rig === 'flyer') continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j]!;
        if (b.dead || b.burrowed || b.def.rig === 'flyer' || a.frame !== b.frame) continue;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const min = (a.radius + b.radius) * 0.9;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const k = ((min - d) / d) * 0.5 * Math.min(1, dt * 12);
        a.pos.x -= dx * k;
        a.pos.z -= dz * k;
        b.pos.x += dx * k;
        b.pos.z += dz * k;
      }
      if (!a.frame && !a.def.boss) {
        if (a.aggro && Math.abs(a.pos.y - pl.pos.y) < 1.6) a.giveRoom(dt);
        const dx = a.pos.x - pl.pos.x;
        const dz = a.pos.z - pl.pos.z;
        const min = a.radius + 0.32;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6 && Math.abs(a.pos.y - pl.pos.y) < 1.6) {
          const d = Math.sqrt(d2);
          const k = ((min - d) / d) * Math.min(1, dt * 14);
          a.pos.x += dx * k;
          a.pos.z += dz * k;
        }
      }
    }

    this.updateWarns(dt);
    this.updateBombs(dt);
    this.updateSpits(dt);
    this.updateHazards(dt);
    this.updatePlates(dt);
  }

  // ================================================================ one blow at a time
  /** When the next blow may land (game time, so a pause or a hit-stop holds it too). */
  readonly blows = new BlowClock();

  readonly bed = (x: number, z: number): number => this.game.terrain.heightAt(x, z);

  mayAttack(m: Mob, a: Attack): boolean {
    const now = this.game.time;
    if (now < (this.game.bossStage?.quietTill ?? 0)) return false;
    if (!this.unseen.may(m.uid, a, inSight(a, m.center(_a).project(this.game.gfx.camera)), now)) return false;
    this.blows.rest = restFor(this.game.state.level);
    if (!this.blows.open(now, a)) return false;
    this.blows.book(now, a);
    this.unseen.done(m.uid);
    return true;
  }
  private readonly unseen = new Unseen();

  /** A set piece's own say in a charge (crowe-room.ts). */
  rams: ((m: Mob, dx: number, dz: number) => boolean) | undefined;

  /** A blow has got round Crowe's plate while his boiler runs over (crowe-room.ts). */
  pipeHit: ((m: Mob, at: THREE.Vector3) => void) | undefined;

  /** Hauled along behind Lou's horse, as far as arm's length. */
  haul(m: Mob, pull: number): void {
    const pl = this.game.player;
    _n.set(m.wpos.x - pl.pos.x, 0, m.wpos.z - pl.pos.z);
    const d = _n.length();
    if (d < 3) return;
    _n.divideScalar(d);
    const k = pull * Math.min(1, (d - 3) / 2);
    // (a pull, not a push added every tick: the impulse is set to it, never past it)
    pl.impulse.x = _n.x * k;
    pl.impulse.z = _n.z * k;
  }

  /** The deck of the car under a world point (trainfight.ts). */
  deckUnder: ((p: THREE.Vector3) => MobFrame | null) | undefined;

  perched(m: Mob): boolean {
    return m.wpos.y > this.game.terrain.heightAt(m.wpos.x, m.wpos.z) + 1.5;
  }

  calledOff(): void {
    this.blows.cancel(this.game.time);
  }

  /** While a happening is on: the camps within `r` of it take no part (a shot into one still rouses it). */
  hush: { x: number; z: number; r: number } | null = null;
  hushed(m: Mob): boolean {
    // (nor does any camp take up a drifter who is in a scene: calmed for it, one outside the bank saw them again
    // through the door, and was calmed again, and the music came and went with it)
    if (m.spawnId && !m.def.boss && this.game.story?.director.scene) return true;
    // (and nobody at all starts on a drifter who is talking to somebody)
    if (!m.aggro && this.game.rpg?.talkPartner) return true;
    const h = this.hush;
    return !!h && !m.aggro && !!m.spawnId && Math.hypot(m.wpos.x - h.x, m.wpos.z - h.z) < h.r;
  }

  /** Where the one from a spawn stands: null if it is dead, or not to be met now; undefined if it is only not up yet. */
  readonly markAt = new Map<string, THREE.Vector3>();
  foeAt(spawnId: string): THREE.Vector3 | null | undefined {
    const g = this.game;
    const st = (this.byId ??= new Map(this.spawns.map((x) => [x.s.id, x]))).get(spawnId);
    if (!st) return undefined;
    if (st.mob) return st.mob.dead || st.mob.gone ? null : (this.markAt.get(spawnId) ?? st.mob.wpos);
    const { ifFlag, unlessFlag } = st.s;
    return g.time < st.nextAt || (ifFlag && !g.state.getFlag(ifFlag)) || (unlessFlag && g.state.getFlag(unlessFlag)) ? null : undefined;
  }
  private byId: Map<string, SpawnState> | null = null;

  /** Is anyone who lives here, and is not lying dead, within `r` metres of a spot? */
  campNear(x: number, z: number, r = 22): boolean {
    const g = this.game;
    for (const st of this.spawns) {
      const s = st.s;
      if (Math.hypot(s.x - x, s.z - z) >= r) continue;
      if (st.mob ? st.mob.dead : g.time < st.nextAt) continue;
      if ((s.ifFlag && !g.state.getFlag(s.ifFlag)) || (s.unlessFlag && g.state.getFlag(s.unlessFlag))) continue;
      return true;
    }
    return false;
  }

  // ================================================================ attack slots
  /** Foes on the ground take no notice of a drifter aboard the train (a bot may turn it off to see how it was). */
  lineBlind = true;
  /** A lower limit on attackers at once than the drifter's level allows (fair-logic.ts), if a set piece wants one. */
  cap = Infinity;
  /** The roused and the slotted after the last frame, and the most of each seen (bots read these). */
  readonly fight = { roused: 0, slotted: 0, peakRoused: 0, peakSlotted: 0 };
  private slotCands: SlotCandidate[] = [];

  /** Hand out the attack slots for this frame (slots-logic.ts). */
  private assignSlots(): void {
    const pp = this.game.player.pos;
    const cands = this.slotCands;
    cands.length = 0;
    for (const m of this.list) {
      if (!m.aggro || m.dead || m.leaving) {
        m.slot = false;
        continue;
      }
      cands.push({
        uid: m.uid,
        dist: Math.hypot(m.wpos.x - pp.x, m.wpos.z - pp.z),
        boss: !!m.def.boss || m.leads,
        held: m.slot,
        idle: m.time - Math.max(m.attackAt, m.slotAt),
        hitAgo: m.time - m.hitAt,
      });
    }
    const ok = assignSlots(cands, Math.min(this.cap, attackersFor(this.game.state.level)));
    let slotted = 0;
    for (const m of this.list) {
      if (!m.aggro || m.dead || m.leaving) continue;
      const had = m.slot;
      m.slot = ok.has(m.uid);
      if (m.slot && !had) m.slotAt = m.time;
      if (m.slot) slotted++;
    }
    const f = this.fight;
    f.roused = cands.length;
    f.slotted = slotted;
    f.peakRoused = Math.max(f.peakRoused, f.roused);
    f.peakSlotted = Math.max(f.peakSlotted, slotted);
  }

  /** The called-off walk away; once out of the drifter's sight (or far, or long gone) they are put away. */
  private updateLeaving(): void {
    const pp = this.game.player.pos;
    const cam = this.game.gfx.camera;
    for (const m of this.list) {
      if (!m.leaving || m.dead || m.gone) continue;
      const d = Math.hypot(m.wpos.x - pp.x, m.wpos.z - pp.z);
      m.center(_a).project(cam);
      const onScreen = _a.z < 1 && _a.z > -1 && Math.abs(_a.x) < 1.05 && Math.abs(_a.y) < 1.05;
      const seen = onScreen && m.los;
      if ((d > 22 && !seen) || d > 70 || m.leaveT > 30) {
        if (seen) this.vfx.poof(m.wpos);
        m.gone = true;
      }
    }
  }

  /** What rolls or runs at him by itself (Ma Hobb's kegs): out of the picture, it is pointed at like a blow. */
  readonly coming = new Set<{ pos: THREE.Vector3; uid: number }>();
  /** Off-screen blows about to land, by bearing (radians from the view, 0 = ahead, + to the left), for the pointers. */
  readonly incoming: { uid: number; ang: number; t: number }[] = [];
  /** Blows that have just landed: where each came from, and how much of its mark is left (1..0). */
  private struck: { x: number; z: number; t: number }[] = [];
  private edgeEl: HTMLElement | null = null;
  private edge: { el: HTMLElement; core: SVGPathElement; red: boolean }[] = [];
  private edgeT = 0;

  /**
   * The threat pointers: a small dart on a ring about the drifter, its point toward the one who is
   * about to hit him from where he cannot see (gold, quickening as the blow comes) or who has just
   * hit him (red, fading). Each is a plate of the HUD's own dark leather with its brass hairline
   * and a core of the HUD's gold or red.
   *
   * They were flat two-bar chevrons with no rim, on a ring of fixed size about the middle of the
   * screen: on a phone that ring ran under the pause button, and with the drifter low in the frame
   * a chevron hung in open sky with nothing to say what it was. And they were drawn on the wrong
   * side: a blow from the left showed on the right (a bearing grows to the left here, a CSS turn
   * to the right). The ring is now about the drifter himself and small enough to clear every
   * button, so a pointer is plainly his.
   */
  /** One the drifter has been looking for too long: a steady dart shows the way to it while it is out of the picture, and its plate is up. */
  pointed: Mob | null = null;
  private updateIncoming(dt: number): void {
    const g = this.game;
    const pp = g.player.pos;
    const cam = g.gfx.camera;
    const inc = this.incoming;
    inc.length = 0;
    if (!g.state.dead) {
      for (const m of this.list) {
        if (!m.aggro || m.dead) continue;
        const t = m.landsIn();
        // (she comes from any side of a train, and as fast on the heels of her last blow: she is pointed at from the start of it)
        const lead = m.def.id === 'boss_silver_queen' ? 1.6 : WARN_LEAD;
        if (!(t <= lead)) continue;
        m.center(_a).project(cam);
        // (in the picture but behind a post or a rock from the lens is not to be seen either: an eagle-eye's shot came out of a wall)
        const onScreen = _a.z < 1 && _a.z > -1 && Math.abs(_a.x) < 1 && Math.abs(_a.y) < 1 && (t < 0 || g.physics.lineOfSight(cam.position, m.center(_a)));
        if (!edgeWarn(t, onScreen, lead)) continue;
        inc.push({ uid: m.uid, ang: Math.atan2(m.wpos.x - pp.x, m.wpos.z - pp.z) - g.cam.yaw, t });
      }
      for (const c of this.coming) {
        _a.copy(c.pos).project(cam);
        if (_a.z > 1 || Math.abs(_a.x) > 1 || Math.abs(_a.y) > 1) inc.push({ uid: c.uid, ang: Math.atan2(c.pos.x - pp.x, c.pos.z - pp.z) - g.cam.yaw, t: 0.6 });
      }
      const q = this.pointed;
      if (q && !q.dead && !inc.some((i) => i.uid === q.uid)) inc.push({ uid: q.uid, ang: Math.atan2(q.wpos.x - pp.x, q.wpos.z - pp.z) - g.cam.yaw, t: WARN_LEAD });
    }
    const struck = this.struck;
    for (let i = struck.length - 1; i >= 0; i--) {
      struck[i]!.t -= dt * 1.4;
      if (struck[i]!.t <= 0 || g.state.dead) struck.splice(i, 1);
    }
    if (typeof document === 'undefined') return;
    if (!this.edgeEl) {
      if (!inc.length && !struck.length) return;
      this.edgeEl = document.createElement('div');
      this.edgeEl.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
      for (let i = 0; i < 4; i++) {
        const e = document.createElement('i');
        e.style.cssText = 'position:absolute;left:0;top:0;width:40px;height:36px;margin:-18px 0 0 -20px;opacity:0;will-change:transform,opacity;filter:drop-shadow(0 1px 2px rgba(0,0,0,.75))';
        // the plate (leather, brass hairline) and the core (gold or red), as one dart with its point up
        e.innerHTML =
          '<svg width="40" height="36" viewBox="0 0 40 36"><path d="M20 2 37 29 20 21.5 3 29Z" fill="#24140f" stroke="#d6a94e" stroke-width="1.5" stroke-linejoin="round"/><path d="M20 8.6 30.6 25 20 20.2 9.4 25Z" fill="#f4b93e"/></svg>';
        this.edgeEl.append(e);
        this.edge.push({ el: e, core: e.querySelector('path:last-child') as SVGPathElement, red: false });
      }
      g.hud.root.append(this.edgeEl);
    }
    this.edgeT += dt;
    // the ring: about the drifter where the screen has him, held to the middle of the frame, and
    // sized by the screen's short side so that on a phone it stays inside the columns of buttons
    const w = windowWidth();
    const h = windowHeight();
    g.player.center(_a).project(cam);
    const seen = _a.z > -1 && _a.z < 1;
    const cx = THREE.MathUtils.clamp(seen ? (_a.x * 0.5 + 0.5) * w : w / 2, w * 0.36, w * 0.64);
    const cy = THREE.MathUtils.clamp(seen ? (0.5 - _a.y * 0.5) * h : h / 2, h * 0.4, h * 0.6);
    const R = THREE.MathUtils.clamp(Math.min(w, h) * 0.27, 96, 172);
    // (a dart a thumb wide on a phone is a speck on a monitor)
    const big = THREE.MathUtils.clamp(Math.min(w, h) / 620, 1, 1.5);
    for (let i = 0; i < this.edge.length; i++) {
      const e = this.edge[i]!;
      // the newest blows that landed first, then the ones coming
      const hit = struck[struck.length - 1 - i];
      const warn = hit ? undefined : inc[i - struck.length];
      if (!hit && !warn) {
        if (e.el.style.opacity !== '0') e.el.style.opacity = '0';
        continue;
      }
      const ang = hit ? Math.atan2(hit.x - pp.x, hit.z - pp.z) - g.cam.yaw : warn!.ang;
      if (e.red !== !!hit) {
        e.red = !!hit;
        e.core.setAttribute('fill', hit ? '#d8442c' : '#f4b93e');
      }
      let scale: number;
      let op: number;
      if (hit) {
        // struck: it jumps and settles, then fades
        scale = 1 + 0.45 * Math.max(0, hit.t - 0.7) / 0.3;
        op = Math.min(1, hit.t * 2.2);
      } else {
        // coming: it beats, faster as the blow nears
        const beat = 0.5 + 0.5 * Math.sin(this.edgeT * (16 + 26 * (1 - warn!.t / WARN_LEAD)));
        scale = 1 + 0.16 * beat;
        op = 0.82 + 0.18 * beat;
      }
      // (a bearing grows to the left; the screen's x grows to the right)
      const x = cx - Math.sin(ang) * R;
      const y = cy - Math.cos(ang) * R;
      e.el.style.opacity = op.toFixed(2);
      e.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(-ang).toFixed(3)}rad) scale(${(scale * big).toFixed(2)})`;
    }
  }

  private updateWarns(dt: number): void {
    const pp = this.game.player.pos;
    let under = false;
    for (const w of this.warns) {
      if (!w.live) continue;
      w.t += dt;
      const u = w.t / w.life;
      if (u < 1 && !under) {
        // boots inside a painted blow: say so on the glass, for the eye that is up on the foe and not on the ground
        w.mesh.getWorldPosition(_a);
        under = Math.abs(_a.y - pp.y) < 2.6 && Math.hypot(_a.x - pp.x, _a.z - pp.z) < w.mesh.scale.x + 0.15;
      }
      const mat = w.mesh.material as THREE.ShaderMaterial;
      if (u >= 1.12) {
        w.live = false;
        w.mesh.visible = false;
        continue;
      }
      mat.uniforms.uT!.value = Math.min(1, u);
      mat.uniforms.uA!.value = u < 1 ? Math.min(1, w.t * 8) * (0.75 + 0.25 * Math.sin(w.t * 26)) : 1 - (u - 1) / 0.12;
    }
    under = under && !this.game.state.dead;
    if (under !== this.underBlow) {
      this.underBlow = under;
      this.dangerEl.classList.toggle('on', under);
    }
  }

  /** Blast: hurts the player if an enemy threw it, enemies if the player did. */
  explode(pos: THREE.Vector3, radius: number, owner: Mob | null, mult: number, dmg: number, volley = 0): void {
    const g = this.game;
    this.vfx.explosion(pos, radius);
    bus.emit('sfx', { name: 'explosion', pos: { x: pos.x, y: pos.y, z: pos.z } });
    const pd = g.player.center(_a).distanceTo(pos);
    g.cam.shake(Math.max(0, 1.1 - pd / (radius * 4)));
    if (owner) {
      if (pd < radius + 0.4 && (!volley || volley !== this.volleyHurt) && this.physics.clearShot(_b.copy(pos).setY(pos.y + 0.4), _a)) {
        const fall = 1 - 0.5 * Math.min(1, pd / radius);
        if (this.hurtPlayerRaw(owner.level, owner.dmgMult, mult * fall, pos, owner.def.id, 9) && volley) this.volleyHurt = volley;
      }
    } else {
      const hit: Mob[] = [];
      for (const m of this.inRadius(pos, radius, hit)) {
        m.center(_b);
        const d = Math.max(0, _b.distanceTo(pos) - m.radius);
        const fall = 1 - 0.6 * Math.min(1, d / radius);
        _n.subVectors(_b, pos).setY(0.3).normalize();
        this.damage(m, Math.max(1, Math.round(dmg * fall)), { dir: _n.clone(), stagger: 0.9, kind: 'blast' });
      }
      // too close to your own powder
      if (pd < radius * 0.6) this.hurtPlayerRaw(g.state.level, 1, 0.8, pos, 'dynamite', 8);
    }
  }

  private updateBombs(dt: number): void {
    for (const b of this.bombs) {
      if (!b.live) continue;
      b.fuse -= dt;
      carryIn(b);
      if (!b.rest) {
        b.vel.y -= 20 * dt;
        _fly.copy(b.vel).setY(b.vel.y + fall(20, dt) / dt);
        const sp = _fly.length();
        _n.copy(_fly).divideScalar(sp || 1);
        const h = this.physics.shot(b.pos, _n, sp * dt + 0.06);
        if (h) {
          b.pos.copy(h.point).addScaledVector(h.normal, 0.05);
          // one dull bounce, then it lies there fizzing
          const vn = b.vel.dot(h.normal);
          b.vel.addScaledVector(h.normal, -1.4 * vn).multiplyScalar(0.35);
          if (b.vel.length() < 2.2) b.rest = true;
          // whatever it landed on carries it now (a deck, or the still ground)
          b.frame = this.frameAt(b.pos)?.node ?? null;
          if (b.owner) {
            // it goes off on its own mark: a foe's stick lies where it fell (every one bounced 1.2 m on, and
            // one in ten hurt somebody who had got clear), and one a wall turned aside is marked over again
            b.vel.x *= 0.15;
            b.vel.z *= 0.15;
            carryOut(b);
            if (Math.hypot(b.pos.x - b.at.x, b.pos.z - b.at.z) > 0.8 && !b.frame) {
              b.at.copy(b.pos);
              b.fuse = Math.max(b.fuse, WARN);
              this.warn(b.pos.x, b.pos.y, b.pos.z, b.radius, b.fuse, null, undefined, b.owner);
            }
          }
        } else b.pos.addScaledVector(_fly, dt);
        b.spin += dt * 14;
      }
      carryOut(b);
      b.mesh.position.copy(b.pos);
      b.mesh.rotation.set(b.spin, b.spin * 0.7, 1.2);
      if (Math.random() < often(0.7, dt)) this.vfx.burst(_a.copy(b.pos).setY(b.pos.y + 0.12), { n: 1, speed: [0.5, 2.5], life: [0.12, 0.3], size: [0.03, 0.06], color: [9, 5, 1.6], add: true, gravity: 6 });
      if (b.fuse <= 0) {
        b.live = false;
        b.mesh.visible = false;
        this.explode(b.pos, b.radius, b.owner, b.mult, b.dmg, b.volley);
      }
    }
  }

  /** The volley of spit or sticks that last hurt the drifter. */
  private volleyHurt = -1;
  /** Game time a painted danger last hurt the drifter: two that overlap are one hurt, not two. */
  private hazardHurt = -9;
  private updateSpits(dt: number): void {
    const g = this.game;
    this.silver?.reset();
    for (const s of this.spits) {
      if (!s.live) continue;
      s.life -= dt;
      carryIn(s);
      s.vel.y -= s.g * dt;
      _fly.copy(s.vel).setY(s.vel.y + fall(s.g, dt) / dt);
      const sp = _fly.length();
      _n.copy(_fly).divideScalar(sp || 1);
      const h = this.physics.shot(s.pos, _n, sp * dt + 0.05);
      let end = s.life <= 0;
      if (h) {
        s.pos.copy(h.point);
        end = true;
      } else s.pos.addScaledVector(_fly, dt);
      carryOut(s);
      g.player.center(_a);
      let struck = false;
      if (!end && _a.distanceTo(s.pos) < s.radius + 0.45) {
        if (s.volley !== this.volleyHurt && this.hurtPlayer(s.owner, s.mult, { kind: 'shot', knockback: 3 })) this.volleyHurt = s.volley;
        end = struck = true;
      }
      s.mesh.position.copy(s.pos);
      s.mesh.rotation.x += dt * 9;
      s.mesh.rotation.z += dt * 7;
      const col = (s.mesh.material as THREE.MeshBasicMaterial).color;
      const river = s.owner.def.id === 'boss_silver_queen';
      if (river) {
        if (!end) (this.silver ??= new SilverVolley(g.gfx.scene)).add(s.mesh, _n);
        riverSpray(this.vfx, s.pos, end);
      } else if (s.owner.def.rig === 'humanoid') {
        if (Math.random() < often(0.7, dt)) this.vfx.burst(s.pos, COAL);
      } else this.vfx.burst(s.pos, { n: 1, speed: [0, 0.6], life: [0.2, 0.45], size: [s.radius * 0.5, s.radius * 0.8], grow: 0.2, color: [col.r, col.g, col.b], add: true });
      if (end) {
        s.live = false;
        s.mesh.visible = false;
        if (!river) this.vfx.burst(s.pos, { n: 12, speed: [1, 6], life: [0.2, 0.5], size: [0.06, 0.16], color: [col.r, col.g, col.b], add: true, gravity: 9 });
        // the splash is for a near miss: a gob that struck has already done its work
        if (!struck && s.volley !== this.volleyHurt && s.radius > 0.6 && _a.distanceTo(s.pos) < s.radius * 1.6 && this.hurtPlayer(s.owner, s.mult * 0.6, { kind: 'blast' })) this.volleyHurt = s.volley;
      }
    }
  }

  private updateHazards(dt: number): void {
    const g = this.game;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const z = this.hazards[i]!;
      const h = z.h;
      z.t += dt;
      carryIn(z);
      if (z.t < h.delay) continue;
      const linger = h.linger ?? 0;
      const first = !z.done;
      if (first) {
        z.done = true;
        z.tick = 0;
        if (h.kind === 'blast') this.vfx.explosion(z.pos, h.radius);
        else if (h.kind === 'quake' || h.kind === 'bell') {
          this.vfx.ring(z.pos, 0.3, h.radius * 1.15, 0.5, h.kind === 'bell' ? [5, 3.8, 1.4] : [3, 1.8, 1.0]);
          this.vfx.dust(z.pos, 3);
        } else if (h.kind === 'rockfall') {
          this.vfx.burst(_a.copy(z.pos).setY(z.pos.y + 0.4), { n: 24, speed: [2, 8], dir: UP, cone: 1.2, life: [0.4, 0.9], size: [0.12, 0.4], color: [0.5, 0.3, 0.2], gravity: 18 });
          this.vfx.dust(z.pos, 4);
        }
        g.cam.shake(Math.max(0, 0.7 - g.player.pos.distanceTo(z.pos) / 30));
      }
      if (h.kind === 'steam' && Math.random() < often(1, dt)) this.vfx.burst(z.pos, { n: 3, speed: [3, 8], dir: UP, cone: 0.35, life: [0.4, 0.9], size: [0.5, 1.0], grow: 2.2, color: [0.95, 0.95, 1.0], alpha: 0.4, spread: h.radius * 0.5, drag: 1.2 });
      z.tick -= dt;
      if (z.tick <= 0) {
        z.tick = HAZARD_TICK;
        const p = g.player.pos;
        if (Math.hypot(p.x - z.pos.x, p.z - z.pos.z) < h.radius && Math.abs(p.y - z.pos.y) < 2.6) {
          if (z.owner.dead && linger > 0) {
            /* the vent dies with its master */
          } else if (g.time - this.hazardHurt >= HAZARD_TICK - 0.02 && this.hurtPlayerRaw(z.owner.level, z.owner.dmgMult, h.mult, z.pos, z.owner.def.id, first ? (h.knockback ?? 0) : 0)) this.hazardHurt = g.time;
        }
      }
      if (z.t >= h.delay + linger) this.hazards.splice(i, 1);
    }
  }

  /** The drifter's body on the glass (feet to hat, a shoulder's width either side), or null off screen. */
  private heroBox(cam: THREE.Camera, W: number, H: number): { l: number; r: number; t: number; b: number } | null {
    const p = this.game.player.pos;
    _a.copy(p).project(cam);
    if (_a.z > 1 || _a.z < -1) return null;
    const fx = (_a.x * 0.5 + 0.5) * W;
    const fy = (-_a.y * 0.5 + 0.5) * H;
    _a.set(p.x, p.y + 1.85, p.z).project(cam);
    const hy = (-_a.y * 0.5 + 0.5) * H;
    const half = Math.max(12, (fy - hy) * 0.2);
    return { l: fx - half, r: fx + half, t: hy, b: fy };
  }

  private readonly heads = new WeakMap<Mob, HeadAnchor>();
  private aboveHead(m: Mob, dt?: number) {
    let anchor = this.heads.get(m);
    if (!anchor) {
      anchor = new HeadAnchor();
      this.heads.set(m, anchor);
    } else if (dt === undefined) return anchor.point;
    return anchor.update(m.wpos, m.body.head(_a), dt ?? 0);
  }

  private updatePlates(dt: number): void {
    const g = this.game;
    const cam = g.gfx.camera;
    const W = windowWidth();
    const H = windowHeight();
    const pp = g.player.pos;
    this.calmFor = this.inCombat ? 0 : this.calmFor + dt;
    if (this.calmFor > 8) this.shouted.clear();
    for (const [uid, b] of this.barks) {
      b.t -= dt;
      if (b.t <= 0) this.barks.delete(uid);
    }
    // target frame
    this.focusT -= dt;
    const f = this.focus;
    if (f && (f.dead || this.focusT <= 0 || f.wpos.distanceTo(pp) > 60)) this.focus = null;
    if (this.focus && !this.focus.def.boss) {
      const m = this.focus;
      g.hud.setTarget({ name: (m.tough >= HARDENED && !m.def.boss ? 'Hardened ' : '') + m.def.name, level: m.level, frac: m.hpFrac, kind: m.def.elite ? 'elite' : m.def.rareOf ? 'rare' : '', color: LEVEL_COLORS[levelColor(m.level, g.state.level)] });
    } else g.hud.setTarget(null);
    // boss bar
    // the bar is for the boss being fought: the nearest one roused, not one passed on the line or left
    // behind (and not whichever shouted last)
    let b: Mob | null = null;
    let bd = 70 * 70;
    for (const m of this.list) {
      if (!m.def.boss || m.dead || !m.aggro || m.unseen) continue;
      const d = m.wpos.distanceToSquared(pp);
      if (d < bd) {
        bd = d;
        b = m;
      }
    }
    if (b !== this.boss) {
      this.boss = b;
      if (b) this.bossNm.innerHTML = `<em>${b.def.name}</em>${b.def.title ? `<span> · ${b.def.title}</span>` : ''}`;
    }
    if (b) {
      this.bossEl.classList.add('on');
      this.bossFill.style.transform = `scaleX(${b.hpFrac.toFixed(3)})`;
      this.bossGhost.style.transform = `scaleX(${b.hpFrac.toFixed(3)})`;
    } else this.bossEl.classList.remove('on');
    // who deserves a plate: anyone fighting, anyone close, the focus
    const want: Mob[] = [];
    for (const m of this.list) {
      if (m.dead || m.burrowed) continue;
      const d = m.wpos.distanceTo(pp);
      if (d > 46) continue;
      if (!(m.aggro || d < 16 || m === this.focus || this.barks.has(m.uid))) continue;
      _a.copy(this.aboveHead(m, dt)).project(cam);
      if (Math.abs(_a.z) > 1 || Math.abs(_a.x) > 1.1 || Math.abs(_a.y) > 1.1) continue;
      want.push(m);
    }
    want.sort((a, b) => a.wpos.distanceToSquared(pp) - b.wpos.distanceToSquared(pp));
    const marked = (m: Mob) => m === this.boss || (m === this.focus && !m.def.boss);
    // Keep both target marks even with a full crowd in front.
    let n = 0, names = 0;
    for (const m of want) if (marked(m) || names++ < 3) want[n++] = m;
    want.length = n;
    // keep plates on their mob to avoid restyling every frame
    for (const pl of this.plates) if (pl.mob && !want.includes(pl.mob)) pl.mob = null;
    for (const m of want) {
      if (this.plates.some((pl) => pl.mob === m)) continue;
      const free = this.plates.find((pl) => !pl.mob);
      if (!free) break;
      free.mob = m;
      const d = m.def;
      const col = LEVEL_COLORS[levelColor(m.level, g.state.level)]!;
      free.nm.innerHTML = `<em style="color:${col}">${m.level}</em>${d.name}`;
      free.el.className = `plate${d.boss ? ' boss' : d.elite ? ' elite' : d.rareOf ? ' rare' : ''}`;
    }
    const desk = g.hud.layoutKind === 'desktop';
    const hero = this.heroBox(cam, W, H);
    const shown: (FightPlate & { pl: Plate; sc: number })[] = [];
    for (const pl of this.plates) {
      const m = pl.mob;
      if (!m) {
        if (pl.el.style.display !== 'none') pl.el.style.display = 'none';
        continue;
      }
      _a.copy(this.aboveHead(m)).project(cam);
      const d = m.wpos.distanceTo(pp);
      const sc = THREE.MathUtils.clamp(1.05 - d / 55, 0.7, 1);
      const text = this.barks.get(m.uid)?.text ?? '';
      if (pl.say.textContent !== text) pl.say.textContent = text;
      const mark = marked(m);
      pl.el.classList.toggle('barred', mark);
      const w = (mark && !text ? 14 : desk ? 184 : 124) * sc;
      const h = ((mark ? 14 : desk ? 35 : 21) + (text ? 24 : 0)) * sc;
      shown.push({ pl, x: (_a.x * 0.5 + 0.5) * W, y: (-_a.y * 0.5 + 0.5) * H, sc, d, w, h, marked: mark, hidden: false });
    }
    placeFoes(shown, hero, W, H, desk, this.plateRects);
    for (const { pl, x, y, sc, hidden } of shown) {
      pl.el.style.display = hidden ? 'none' : '';
      if (hidden) continue;
      const m = pl.mob!;
      pl.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%) scale(${sc.toFixed(2)})`;
      pl.el.style.opacity = m.aggro || m === this.focus ? '1' : '0.72';
      pl.fill.style.transform = `scaleX(${m.hpFrac.toFixed(3)})`;
    }
  }
}

