// How the Deacon's fight ends. Hurt to his last third he has the Brass Bell
// itself brought down: it goes out of the tower, over the garth and into the
// padres' well, and he goes down the well after it. The rest is fought in the
// Cistern, round the pool the bell lies in, and it still rings when it is hit:
// each time it stops him listening.
//
// The first time he is fought only. In a day's run at the mission the bell has
// long been in the pool, and he dies in the nave.
import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { bus } from '../core/events';
import { makeLit } from '../render/lit';
import { MISSION, OCULUS, room } from '../world/mission';
import { brassBell, lyingBellHull, setTowerBell, setWellBroken } from '../world/mission-bell';
import { MISSION_TOP } from '../world/place-data';
import { BOSS_ON } from './boss-on';
import type { DeaconBells } from './deacon-bells';
import { DeaconLast, DROWN } from './deacon-last';
import type { Game, System } from './game';
import type { Mob } from './mobs/mob';
import { DEACON_BELOW, DEACON_FALL } from './mobs/shouts';
import { aheadFlag } from './quests/questlog';

const SILENCED = 'script:mission:bell_silenced';
const TOP = MISSION.top;
const T = MISSION_TOP.tower;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export const FALL = {
  /** Where his health stands when he has it brought down, and it goes no lower till he is at the bottom of the well. */
  at: 0.34,
  /** Seconds the bell in the pool takes to be worth hitting again, and he listens when it is. */
  again: 11,
  listens: 3.5,
  /** Seconds they have their feet on the stones before he does anything. */
  stands: 0.8,
} as const;

/** Its way, second by second, by its middle: out of the arch, down, over the garth (clear of the arcade's columns), and in at the ring. */
const R = 1.02;
const WAY: readonly { t: number; p: THREE.Vector3 }[] = [
  { t: 0, p: V(T.x, TOP + 16.1, T.z) },
  { t: 0.6, p: V(T.x, TOP + 15.6, 223.4) },
  { t: 1.9, p: V(106.2, TOP + R, 223.8) },
  { t: 2.4, p: V(102.4, TOP + R, 226.2) },
  { t: 2.95, p: V(97.2, TOP + R, 227.4) },
  { t: 3.55, p: V(95.6, TOP + R, 233) },
  { t: 4.45, p: V(93, TOP + R, 241.2) },
  { t: 4.75, p: V(OCULUS.x, TOP + 1.5, OCULUS.z + 0.2) },
  { t: 5.3, p: V(OCULUS.x, TOP - 6, OCULUS.z + 0.4) },
];
const GROUND = 1.9;
const RING = 4.6;
const SPLASH = 5.7;

/** Where whoever follows him starts down, by the feet: the ring is solid right through, and a metre under it, so the head has to be below that. */
const WELL_IN = V(OCULUS.x, TOP - 3.2, OCULUS.z + 0.45);

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

export class DeaconFall implements System {
  /** Up in the nave; on the way down; at the bottom. */
  state: 'nave' | 'falling' | 'below' = 'nave';
  private t = 0;
  private bell: THREE.Mesh | null = null;
  private broken: boolean | null = null;
  /** The bell in the pool, to walk into and to stand behind. */
  private solid: ReturnType<Game['physics']['addHull']> | null = null;
  private calm = 0;
  private rings = 0;
  private told: string | null = null;
  private toldFor = 0;
  /** Seconds left of the way down the neck of the well. */
  private chute = 0;
  private hit = false;
  private stood = 0;
  private marked = '';
  private readonly head = V(OCULUS.x, TOP, OCULUS.z);
  private home = { at: new THREE.Vector3(), yaw: 0 };
  private readonly pool = V(OCULUS.x, room('cistern').floorY, OCULUS.z);
  private readonly gong = { pos: V(OCULUS.x - 0.1, room('cistern').floorY + 0.95, OCULUS.z - 0.1), radius: 0.95, deep: 1.2, struck: (): void => this.rung() };
  /** Where he waits for whoever follows: across the pool, his back to the rock. */
  private readonly seat = V(97.3, room('cistern').floorY, OCULUS.z);

  /** The two shots of him and the water, if they are on (boss-on.ts). */
  private readonly shots: DeaconLast | null;
  private who: Mob | null = null;

  constructor(
    private readonly g: Game,
    private readonly bells: Pick<DeaconBells, 'stop'>,
    on: boolean = BOSS_ON.deacon,
  ) {
    const self = this;
    this.shots = on
      ? new DeaconLast(g, {
          get t() { return self.t; },
          get bell() { return self.bell; },
          get past() { return self.past; },
          get inside() { return self.inside; },
          get down() { return self.past || self.state === 'below'; },
          get met() { return self.state === 'below' && self.who?.mem.met === 1 && !self.who.dead && !self.above && !g.state.dead; },
        })
      : null;
    g.rpg?.interact.add({
      id: 'deacon_well',
      pos: { x: OCULUS.x, y: TOP + 1.2, z: OCULUS.z },
      radius: 3.2,
      label: 'Go down the well after him',
      icon: 'interact',
      kind: 'quest',
      priority: 1,
      enabled: () => this.state === 'below' && this.above && this.chute <= 0,
      use: () => this.follow(),
    });
  }

  private get above(): boolean {
    return this.g.player.pos.y > TOP - 3;
  }

  /** They stand in the Cistern itself: neither on the stair up out of it, nor on the one down. */
  private get inside(): boolean {
    const p = this.g.player.pos;
    return Math.abs(p.y - this.pool.y) < (Math.hypot(p.x - this.pool.x, p.z - this.pool.z) < 6 ? 4 : 1.3);
  }

  /** Is the bell down for good, as the story has it? */
  private get past(): boolean {
    const g = this.g;
    // (killed before the last of his flock, the quest still counts them; the log keeps that he is dead)
    return !!g.state.getFlag(SILENCED) || !!g.state.getFlag(aheadFlag('mq05', 5)) || !!g.rpg?.quests.past('mq05', 6);
  }

  update(dt: number): void {
    const g = this.g;
    this.toldFor += dt;
    const m = g.mobs.list.find((o) => o.def.id === 'boss_deacon') ?? null;
    // (gone alive, a save loaded: whoever stands in the nave now has not brought anything down)
    if (this.who && m !== this.who && !this.who.dead && this.state !== 'nave') this.leave();
    this.who = m;
    this.shots?.flood(dt);
    // (dead, or he is: the water is no more over anybody. Whoever only climbs out of it has had it: drown() below)
    if (this.shots && this.shots.drowning !== 'no' && (!m || m.dead || this.state !== 'below' || g.state.dead)) this.shots.dry('no');
    if (this.past) {
      this.show(true);
      if (this.state !== 'nave') this.leave();
      return;
    }
    if (!m) {
      this.leave();
      this.show(false);
      return;
    }
    if (m.dead) return this.leave(false);
    if (this.state === 'nave') {
      this.show(false);
      this.door(m, dt);
      m.least = Math.ceil(m.maxHp * FALL.at);
      if (m.aggro && m.hp <= m.least && !m.invulnerable) this.start(m);
      return;
    }
    // whoever fell to him starts again where he was met
    this.calm = m.aggro || this.state === 'falling' ? 0 : this.calm + dt;
    if (this.calm > 3 && m.hp >= m.maxHp * 0.9) {
      m.place(this.home.at.x, this.home.at.y, this.home.at.z, this.home.yaw);
      m.mem.below = m.mem.met = 0;
      return this.leave();
    }
    if (this.state === 'falling') this.fall(m, dt);
    else this.under(m, dt);
  }

  /** He does not come out of his church. Whoever has been outside it a while without a sight of him is told so. */
  private door(m: Mob, dt: number): void {
    const p = this.g.player.pos;
    const out = p.x < 85.8 || p.x > 103 || p.z < 215 || p.z > 223.6;
    this.outT = m.aggro && !m.dead && !this.g.state.dead && out && !m.los && p.y > TOP - 3 ? this.outT + dt : 0;
    const told = this.outT > 2.5;
    if (told === this.toldDoor) return;
    this.toldDoor = told;
    bus.emit('task', { by: 'deacon-door', title: 'The Deacon', text: told ? 'He will not come out. Go in to him by the west door' : null });
  }
  private outT = 0;
  private toldDoor = false;

  private start(m: Mob): void {
    const g = this.g;
    this.state = 'falling';
    this.t = 0;
    this.hit = false;
    this.bells.stop();
    this.home.at.copy(m.home);
    this.home.yaw = m.homeYaw;
    m.invulnerable = true;
    this.build();
    g.sound.cue('bell_toll', _v.set(T.x, TOP + 15, T.z), 2);
    g.cam.shake(0.35);
    // out over the fallen stretch of the south wall, over the garth, and in at the ring when the bell has gone before him
    const run = 7.6;
    const way = [V(94.6, TOP + 0.05, 220.4), V(94.6, TOP + 0.05, 222.7), V(94.6, TOP, 226), V(94, TOP, 240.6)];
    const legs: { to: THREE.Vector3; s: number; up: number }[] = [];
    let at = m.pos;
    way.forEach((to, i) => {
      legs.push({ to, s: Math.hypot(to.x - at.x, to.z - at.z) / run, up: i === 2 ? 1.6 : 0 });
      at = to;
    });
    const long = legs.reduce((s, l) => s + l.s, 0);
    legs.push({ to: V(OCULUS.x, TOP - 1, OCULUS.z + 0.2), s: 0.75, up: 1.6 }, { to: V(OCULUS.x, TOP - 9, OCULUS.z + 0.4), s: 0.8, up: 0 });
    m.go([{ to: m.pos.clone(), s: Math.max(0.3, SPLASH - 0.4 - long), up: 0 }, ...legs]);
    if (this.shots) {
      bus.emit('music:hit', { id: 'deacon_turn' });
      this.pose();
      g.bossStage?.play(m, this.shots.turn);
    }
    g.mobs.bark(m, DEACON_FALL);
  }

  private fall(m: Mob, dt: number): void {
    const g = this.g;
    const was = this.t;
    this.t += dt;
    const on = (at: number): boolean => was < at && this.t >= at;
    this.tell('The great bell is coming down. Get out of its way!');
    this.mark(m, true);
    if (was === 0) this.tower(false);
    this.pose();
    const p = this.bell!.position;
    if (on(GROUND)) {
      this.crash(p, 0.7);
      g.sound.cue('bell_roll', p, 1.4);
    }
    if (this.t > GROUND && this.t < RING) {
      if (Math.floor(was * 9) !== Math.floor(this.t * 9)) g.vfx.dust(_v.copy(p).setY(TOP + 0.1), 1.6);
      // (it weighs a ton and a half, and stops for nobody)
      const pl = g.player.pos;
      if (Math.abs(pl.y - TOP) < 2 && !this.hit && Math.hypot(pl.x - p.x, pl.z - p.z) < R + 0.5) this.hit = g.mobs.hurtPlayer(m, 1.2, { knockback: 9 });
    }
    if (on(RING)) {
      this.crash(p, 0.8);
      g.sound.cue('bell_shaft', _v.set(OCULUS.x, TOP, OCULUS.z), 1.6);
      this.show(true);
      this.bell!.visible = false;
    }
    if (on(SPLASH)) {
      g.sound.cue('bell_sunk', this.gong.pos, 2);
      g.vfx.dust(_v.set(OCULUS.x, TOP + 0.6, OCULUS.z), 3);
      g.cam.shake(0.3);
    }
    if (this.t < SPLASH || m.going) return;
    this.state = 'below';
    this.rings = 0;
    m.place(this.seat.x, this.seat.y, this.seat.z, -Math.PI / 2);
    m.mem.phase = 3;
    m.mem.below = 1;
    m.mem.poolX = this.pool.x;
    m.mem.poolZ = this.pool.z;
    m.invulnerable = false;
    m.least = this.shots ? Math.ceil(m.maxHp * DROWN.at) : 0;
    // (and if they died of it while it came down, he has won: he mends, and is met in the nave again)
    m.setAggro(!g.state.dead);
    m.alerted = !g.state.dead;
    if (g.state.dead) m.mem.mend = 1;
    g.combat.gongs.set(this, this.gong);
  }

  /** The two of them at the bottom. */
  private under(m: Mob, dt: number): void {
    const g = this.g;
    this.rings -= dt;
    this.chute = Math.max(0, this.chute - dt);
    const p = g.player;
    // (the mark goes on the way down to him, and on him from there)
    // (but once he has met them he comes up the stair after them: then he is not to be looked for below)
    const lost = this.above && !(m.mem.met === 1 && m.aggro && m.wpos.distanceTo(p.pos) < 16);
    this.mark(m, lost);
    if (this.shots?.drowning === 'deep') g.mobs.markAt.set(this.marked, this.gong.pos);
    if (m.mem.met === 1) this.shots?.drown(m, dt, this.inside);
    if (this.above) {
      this.stood = 0;
      if (this.chute > 0) return;
      this.tell(lost ? 'He went down the well after it. Follow him down' : 'Bring down The Deacon');
      return;
    }
    // out of the neck of the well, past the bell, to the side he is seen from
    if (this.chute > 0 && p.pos.y < OCULUS.y0 - 0.4) {
      this.chute = 0;
      p.impulse.set(0.6, 0, 8);
    }
    // the water breaks the fall: it costs nothing, and nothing is thrown till they stand
    if (m.mem.met !== 1) {
      this.stood = p.grounded && this.chute <= 0 ? this.stood + dt : 0;
      if (this.stood < FALL.stands) p.iframes = Math.max(p.iframes, 0.3);
      else {
        m.mem.met = 1;
        m.mem.cd = m.time + 0.6;
        // (his third part began on the way down, with nobody there to hear it)
        g.mobs.bark(m, DEACON_BELOW);
        m.mem.sermon = m.time + 12;
      }
    }
    if (this.shots && (this.shots.drowning === 'comes' || this.shots.drowning === 'deep')) {
      this.told = null;
      return;
    }
    this.tell(this.rings <= 0 ? 'The bell still rings. Shoot it, and he stops to listen' : 'Bring down The Deacon');
  }

  private follow(): void {
    const g = this.g;
    g.player.teleport(WELL_IN.x, WELL_IN.y, WELL_IN.z, Math.PI / 2, false);
    g.player.grounded = false;
    g.cam.yaw = Math.PI / 2;
    this.chute = 2.5;
    g.player.iframes = Math.max(g.player.iframes, 1);
    bus.emit('interact', { id: 'deacon_well', kind: 'quest' });
  }

  private rung(): void {
    const g = this.g;
    g.sound.cue('bell_toll', this.gong.pos, 1.4);
    g.vfx.ring(_v.copy(this.gong.pos).setY(this.pool.y + 0.7), 0.6, 3.4, 0.7, [3, 1.9, 0.6]);
    const m = g.mobs.list.find((o) => o.def.id === 'boss_deacon' && !o.dead);
    if (this.rings > 0 || !m) return;
    this.rings = FALL.again;
    m.knockOpen(FALL.listens);
    g.hud.number(m.center(_v).setY(m.wpos.y + m.body.height + 0.35), 'OPEN', 'crit');
  }

  /** All as it was before; `back`: he is to be met in the nave again. */
  private leave(back = true): void {
    if (this.state === 'nave' && !this.told) return;
    this.tell(null);
    this.g.combat.gongs.delete(this);
    this.g.mobs.markAt.delete(this.marked);
    if (this.bell) this.bell.visible = false;
    if (back) this.state = 'nave';
    // (whatever is up or down is said again next frame: the tower's went before the well did)
    this.broken = null;
    this.calm = 0;
  }

  private mark(m: Mob, well: boolean): void {
    this.marked = m.spawnId ?? '';
    if (well) this.g.mobs.markAt.set(this.marked, this.head);
    else this.g.mobs.markAt.delete(this.marked);
  }

  private show(broken: boolean): void {
    if (this.broken === broken) return;
    this.broken = broken;
    setWellBroken(this.g.world.dresser.hinges, broken);
    this.tower(!broken);
    const ph = this.g.physics;
    if (broken && !this.solid) this.solid = ph?.addHull(this.pool, lyingBellHull()) ?? null;
    this.solid?.setEnabled(broken);
  }

  private tower(on: boolean): void {
    setTowerBell(this.g.world.dresser.hinges, on);
    if (this.g.mission) this.g.mission.bellDown = !on;
  }

  private crash(at: THREE.Vector3, shake: number): void {
    const g = this.g;
    g.vfx.dust(_v.copy(at).setY(TOP + 0.1), 5);
    g.vfx.burst(_v, { n: 26, speed: [3, 9], dir: UP, cone: 1.1, life: [0.5, 1.2], size: [0.08, 0.3], color: [0.55, 0.36, 0.26], gravity: 14 });
    g.sound.cue('bell_crash', at, 1.6);
    bus.emit('sfx', { name: 'hit_heavy', pos: { x: at.x, y: at.y, z: at.z }, vol: 1 });
    g.cam.shake(shake);
  }

  private build(): void {
    this.shots?.build();
    if (this.bell) return;
    const b = new MeshBuilder();
    // (made mouth down from its lip; it turns about its middle)
    b.push().translate(0, -0.95, 0);
    brassBell(b);
    b.pop();
    this.bell = new THREE.Mesh(b.geometry(), makeLit({}));
    this.bell.name = 'the brass bell';
    this.bell.castShadow = true;
    this.bell.frustumCulled = false;
    this.g.gfx.scene.add(this.bell);
  }

  private pose(): void {
    const b = this.bell!;
    b.visible = this.t < RING;
    let i = 0;
    while (i < WAY.length - 2 && WAY[i + 1]!.t < this.t) i++;
    const [a, c] = [WAY[i]!, WAY[i + 1]!];
    const u = THREE.MathUtils.clamp((this.t - a.t) / (c.t - a.t), 0, 1);
    b.position.lerpVectors(a.p, c.p, u);
    if (i === 1) b.position.y = a.p.y + (c.p.y - a.p.y) * u * u;
    // heeling over as it leaves the arch, then rolling on its side, the way it goes
    _w.subVectors(c.p, a.p).setY(0);
    if (_w.lengthSq() < 0.05) _w.set(0, 0, 1);
    _w.normalize();
    const heel = Math.min(1, this.t / GROUND) * (Math.PI / 2);
    const side = _v.set(_w.z, 0, -_w.x);
    b.quaternion.setFromAxisAngle(side, 0);
    if (this.t > GROUND) b.quaternion.setFromAxisAngle(side, (this.t - GROUND) * 9);
    // its axle lies across its way
    b.quaternion.multiply(_q.setFromUnitVectors(UP, side)).multiply(_q.setFromAxisAngle(UP, 0));
    if (this.t <= GROUND) b.quaternion.slerpQuaternions(_q.identity(), b.quaternion.clone(), heel / (Math.PI / 2));
  }

  private tell(text: string | null): void {
    // (the card drops a line it has not heard again in ninety seconds)
    if (text === this.told && (!text || this.toldFor < 60)) return;
    this.told = text;
    this.toldFor = 0;
    bus.emit('task', { by: 'deacon-fall', title: 'The Deacon', text });
  }
}
