// 1. End of the Line: the train's own roofs, in a dust storm.
//
// It is the real train on the real loop, held at one speed with its own crew
// kept off. Until the hand on the cord has been seen nobody dies and nobody
// leaves: a fall is caught. Then Bess, the river, and Sato's bank.
import { ease } from '../game/frames';
import * as THREE from 'three';
import { disposeTree, retire } from '../render/dispose';
import { bus } from '../core/events';
import type { Game } from '../game/game';
import type { Mob } from '../game/mobs/mob';
import type { Vehicle } from '../game/train';
import { input } from '../input';
import { lookFor } from '../chars/looks';
import { atmo } from '../render/atmosphere';
import { lights, type PointLight } from '../render/lit';
import { rideSpeed } from '../world/ride-path';
import { ahead, DOWN_FOR, ducked, FLOOR, IDLE, lost, type OpeningMode, readRoof, ROOF_EVERY, ROOF_FLAG, roofText, RUN, startS, TELL, WARN } from './opening-logic';
import type { Story } from './story';

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
/**
 * Storm light. It is dust, not rain (STORY.md): the whole gorge full of it, lit from inside by a sun
 * nobody can see, amber on the line and violet at the bottom.
 */
const OPEN = 0.86;
const BANK = 1.0;
const BORE = 0.78;
const DUST = 0.5;
const HAZE = 0.0016;
/** Which cars the lookouts stand on (from the engine: 0), and how far along. */
const LOOKOUTS: readonly [car: number, z: number][] = [[5, 0.5], [3, 0], [2, 1]];
/** The longest the tender is held (s). */
export const HOLD_MOST = 30;
/** Whoever is at the engine before the country is in holds the tender till it is: at most so many more come at them, from
 *  this car (too far back to be seen through the gust), so long after the one before is down (s). */
const MORE = { most: 4, car: 5, z: 0.5, after: 2.5 } as const;

/** The tops of the freight on a flatcar that one can spring from, front to back (rolling.ts `cargo`): x, y, z on the car. */
const CASES: readonly (readonly [number, number, number])[] = [[-0.4, 1.86, 1.9], [0.6, 1.75, -2.2]];

/** The lens at the drifter's shoulder, in front of the cupola. */
const CLOSE = { rank: 'ride', arm: 2.1, lift: 0.2 } as const;

/** The shortest pause before the first cue (s). */
const BREATH = 0.6;
/** Seconds since the drifter was chosen, or the game asked for by its address (game.ts marks it); 0 if nobody did. */
export function sinceChoice(now = performance.now()): number {
  const m = performance.getEntriesByName?.('boot:choice ready')[0];
  return m ? Math.max(0, now - m.startTime) / 1000 : 0;
}

export class Opening {
  on = false;
  /** The lit roof can show before the first instruction. A quest card
   * started in that short gap would flash, disappear and then return. */
  waitingForCue = false;
  private walked = false;
  /** The words for the first steps, as they stand on the picture ('' while they do not). */
  private told = '';
  /** How long this body has stood with nothing asked of it and nobody near (s); the voice has called; who is on the way. */
  private stood = 0;
  private urged = false;
  private comer: Mob | null = null;
  /** Off the train; the bank is next. */
  private wet = false;
  private t = 0;
  private offFor = 0;
  private safe = new THREE.Vector3();
  private safeOn: Vehicle | null = null;
  private sinceRoll = 99;
  private warned = false;
  private rollCue = false;
  private through = false;
  private fighters: Mob[] = [];
  /** The lookouts that are down (a bit each, by LOOKOUTS), and since when that and his place were kept in the save (s). */
  private down = 0;
  private keptFor = 0;
  private rain: THREE.LineSegments | null = null;
  private flash = 0;
  private strikeIn = 4;
  private mouth = 0;
  private waitingFrom: number | null = null;
  /** Pushing at the freight on a flatcar and getting nowhere (s). */
  private stopped = 0;
  private tellAt = 0;
  private called = false;
  /** The storm blowing itself out, 0 to 1 from when he is free on the bank. A save loaded there finds it over. */
  private lull = 1;
  private wasZ = 0;
  private gain = 0;
  caught = 0;
  /** How often at each gap (car and end) or side. */
  private falls = new Map<string, number>();
  /** A lantern on the near end of every car: the next roof, and the gap before it. */
  private lanterns: { car: number; post: THREE.Group; light: PointLight }[] = [];
  private clear = atmo.uFogDensity.value;
  /** The tunnel's two lights (the cab's glow ahead, its bounce behind the lens), and how far they are up. */
  private bore: PointLight[] = [];
  private boring = 0;

  constructor(
    private readonly g: Game,
    private readonly st: Story,
  ) {
    bus.on('player:roll', () => (this.sinceRoll = 0));
  }

  /** In the water, or under the title: nothing to press. */
  get busy(): boolean {
    return this.on && this.wet;
  }

  /** All the lookouts are alerted at once. A guard four cars away
   * does not have the drifter in a fight on this roof. */
  get guarding(): boolean {
    const p = this.g.player.pos;
    return this.fighters.some(m => !m.dead && !m.gone && m.wpos.distanceToSquared(p) < 36);
  }

  /** How hard it is blowing where the drifter is, 0 to 1 (the sound asks). */
  get blowing(): number {
    return this.rain?.visible ? (this.on ? 1 : 1 - this.lull) : 0;
  }

  /** Reloaded on the roofs (game/here.ts): the car he was on, where on it, and where the train was. The save has it too, for Continue. */
  from: { car: Vehicle; at: THREE.Vector3; s: number } | null = null;

  start(mode: OpeningMode): void {
    const g = this.g;
    const tr = g.train;
    // Keep the cue timing, but the player can move on the first roof frame.
    const less = (full: number): number => Math.max(BREATH, full - sinceChoice());
    this.on = true;
    this.waitingForCue = mode === 'roof';
    this.walked = false;
    this.t = 0;
    this.st.page.black(mode === 'river' ? 1 : 0, 0);
    this.st.signal();
    tr.scripted = true;
    this.mouth = g.world.rail.portals.find((p) => p.out < 0)?.s ?? 527;
    if (mode === 'river') {
      this.wet = true;
      void this.st.bringFirst(['river']);
      this.st.later(less(3.4), () => {
        this.st.commit('hand');
      });
      return;
    }
    tr.hold('story', RUN);
    tr.speed = RUN;
    const last = tr.vehicles[7]!;
    tr.jump(startS(this.mouth, last.off, tr.path.length));
    this.waitingFrom = g.terrain.finishTrack ? tr.s : null;
    const top = last.model.decks[0]!;
    this.put(last, _v.set(0, top.y + 0.06, top.maxZ - 0.8));
    g.player.yaw = g.cam.yaw = last.yaw;
    g.cam.pitch = -0.12;
    g.cam.cutArm(CLOSE.arm, CLOSE.lift);
    // The train and scenery choose detail before CameraRig's first update.
    // Seed their eye here, or frame one draws the distant train at arm's length.
    const roof = readRoof(g.state.getFlag(ROOF_FLAG), tr.vehicles.length, tr.path.length);
    const from = this.from ?? (roof && { car: tr.vehicles[roof.car]!, at: this.inside(tr.vehicles[roof.car]!, new THREE.Vector3(...roof.at)).clone(), s: roof.s });
    this.down = roof?.down ?? 0;
    if (from) {
      tr.jump(from.s);
      this.put(from.car, from.at);
      g.player.yaw = from.car.yaw;
      if (from.car !== last) g.cam.director.cutTo(from.car.yaw, -0.12);
      // (he has to find his feet first)
      g.player.iframes = Math.max(g.player.iframes, 3);
    }
    g.gfx.camera.position.copy(g.player.pos);
    for (const [i, [car, z]] of LOOKOUTS.entries()) {
      const v = tr.vehicles[car]!;
      if (this.down & (1 << i)) continue;
      const m = g.mobs.spawn('tin_cutthroat', 0, v.frame.y, z, Math.PI, { frame: v.frame, camp: 'opening', level: 1, rare: false });
      if (m) this.fighters[i] = m;
    }
    this.hang();
    this.storm(true);
    const cue = less(2.6);
    this.st.later(cue + 0.6, () => {
      this.waitingForCue = false;
      this.teach();
    });
    // who this is, and who is up front; then somebody sees them
    this.st.later(cue + 0.2, () => this.st.bark('103.01'));
    this.st.later(cue + 2.9, () => this.st.bark('1.01'));
    // (whoever is in the scenes this ride ends in is brought by game.ts, once the country stands)
    // the coach: people at the windows, and a hand held to the glass
    const coach = tr.vehicles[4]!;
    const y = coach.model.decks.at(-1)!.y;
    const looks = ['townswoman_a', 'townsman_b', 'miner'];
    // (three cars ahead, behind glass and dust: one after another once the ride is under way, not all in the first frame)
    looks.forEach((k, i) => this.st.later(1 + i * 0.5, () => {
      if (this.on) this.st.cast.bring(`coach${i}`, lookFor(k), 40 + i, coach.node).at(i % 2 ? 0.7 : -0.7, y, 1.6 - i * 1.6, i % 2 ? Math.PI / 2 : -Math.PI / 2).anim.play('sit', { exclusive: false });
    }));
  }

  private hang(): void {
    const iron = new THREE.MeshBasicMaterial({ color: 0x1c1512 });
    const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.9, 0.7) });
    const pole = new THREE.CylinderGeometry(0.025, 0.035, 0.8, 5).translate(0, 0.4, 0);
    const cap = new THREE.ConeGeometry(0.13, 0.12, 6).translate(0, 1.06, 0);
    const pane = new THREE.CylinderGeometry(0.075, 0.09, 0.2, 6).translate(0, 0.9, 0);
    this.bore = [0xffa04c, 0xff9a62].map((c, i) => lights.add(new THREE.Vector3(0, -9999, 0), c, i ? 5 : 7, { priority: 7, flicker: i ? 0 : 0.12, intensity: 0 }));
    this.g.train.vehicles.forEach((v, car) => {
      const top = v.model.decks[0];
      if (!top || car === 0) return;
      const post = new THREE.Group();
      post.add(new THREE.Mesh(pole, iron), new THREE.Mesh(cap, iron), new THREE.Mesh(pane, glass));
      // (a roof falls away from its walk: near the middle, and sunk a little into the slope)
      post.position.set(-0.62, top.y - 0.14, top.minZ + 0.25);
      v.node.add(post);
      this.lanterns.push({ car, post, light: lights.add(new THREE.Vector3(0, -9999, 0), 0xffb35c, 9, { priority: 3, flicker: 0.18, intensity: 1.1 }) });
    });
  }

  /** The lamps that matter burn: the car underfoot and the next two. The rest are only glass. */
  private lamplight(): void {
    const tr = this.g.train;
    const on = tr.riding ?? this.safeOn;
    const here = on ? tr.vehicles.indexOf(on) : 7;
    for (const l of this.lanterns) {
      const near = l.car <= here && l.car >= here - 2;
      if (near) this.g.train.toWorld(tr.vehicles[l.car]!, _w.copy(l.post.position).setY(l.post.position.y + 0.95), l.light.pos);
      else l.light.pos.set(0, -9999, 0);
    }
    this.borelight();
  }

  /**
   * In the bore everybody is dark on dark. The glow of the cab comes down the roofs from the front and
   * edges whoever is up there; what comes back off the rock behind the lens is enough to read a face by.
   */
  private borelight(): void {
    if (!this.bore.length) return;
    const g = this.g;
    const pl = g.player;
    const dark =g.world.rail.kindAt(g.train.s - 30) === 'tunnel' && !this.wet;
    const want = dark ? 1 : 0;
    this.boring += (want - this.boring) * ease(0.06, this.g.realDt);
    const yaw = (g.train.riding ?? g.train.loco).yaw;
    const cam = g.gfx.camera.position;
    const [rim, fill] = this.bore as [PointLight, PointLight];
    rim.pos.set(pl.pos.x + Math.sin(yaw) * 2.6 + Math.cos(yaw) * 0.9, pl.pos.y + 2.2, pl.pos.z + Math.cos(yaw) * 2.6 - Math.sin(yaw) * 0.9);
    _w.set(cam.x - pl.pos.x, 0, cam.z - pl.pos.z).setLength(1.9);
    fill.pos.set(pl.pos.x + _w.x + _w.z * 0.5, pl.pos.y + 1.9, pl.pos.z + _w.z - _w.x * 0.5);
    rim.intensity = 1.7 * this.boring;
    fill.intensity = 0.6 * this.boring;
  }

  private douse(): void {
    // All posts share the same three meshes' geometry and two materials.
    if (this.lanterns.length) disposeTree(this.lanterns[0]!.post);
    for (const l of this.lanterns) {
      if (l !== this.lanterns[0]) retire(l.post);
      lights.remove(l.light);
    }
    this.lanterns.length = 0;
    for (const l of this.bore) lights.remove(l);
    this.bore.length = 0;
  }

  private put(v: Vehicle, local: THREE.Vector3): void {
    const pl = this.g.player;
    this.g.train.toWorld(v, local, _w);
    pl.placeUnchecked(_w.x, _w.y, _w.z);
    pl.platformVel.set(0, 0, 0);
    pl.ghost = false;
    pl.mode = 'move';
    pl.grounded = true;
    this.g.train.riding = v;
    this.safe.copy(local);
    this.safeOn = v;
    this.offFor = 0;
  }

  /** How one walks, in the words of whatever is in this player's hands, up until they have done it. */
  private teach(): void {
    if (this.walked || this.waitingForCue || this.st.page.names) return;
    const how = this.st.keyName('move');
    if (this.st.page.hinting && this.told === how) return;
    this.told = how;
    this.st.page.hint('Get to Sam on the engine', how, 600, null, 'move');
  }

  /** Nobody is left to stand on a roof and wonder: they are called to, and then one of the lookouts comes for them. */
  private idle(dt: number): void {
    const g = this.g;
    if (this.waitingForCue || !g.train.riding) return;
    const near = this.guarding;
    this.stood = near || Math.hypot(input.moveX, input.moveY) > 0.25 ? 0 : this.stood + dt;
    if (this.stood > IDLE.call && !this.urged) {
      this.urged = true;
      this.st.bark('103.02');
    }
    if (this.stood > IDLE.come && !this.comer) {
      const p = g.player.pos;
      this.comer = this.fighters.filter((m) => !m.dead && !m.gone && m.frame).sort((a, b) => a.wpos.distanceToSquared(p) - b.wpos.distanceToSquared(p))[0] ?? null;
      if (this.comer) this.st.bark('103.03');
    }
    if (this.comer) this.come(this.comer);
  }

  /** The next car on the way to the rider: along the roof, over the freight, and across the gap. */
  private come(m: Mob): void {
    const tr = this.g.train;
    if (m.dead || m.gone || !m.frame) return void (this.comer = null);
    if (m.going) return;
    const to = tr.vehicles.indexOf(tr.riding!);
    const at = tr.vehicles.findIndex((v) => v.node === m.frame!.node);
    if (at < 0 || to < 0 || at === to) return void (this.comer = null);
    const way = to > at ? 1 : -1;
    const v = tr.vehicles[at]!;
    const next = tr.vehicles[at + way]!;
    const f = this.g.mobs.deckUnder?.(tr.toWorld(next, _v.set(0, next.model.decks[0]!.y, 0), _w));
    if (!f) return void (this.comer = null);
    const from = m.frame;
    const side = way > 0 ? from.minZ : from.maxZ;
    // where they come down on the next car
    const far = way > 0 ? f.maxZ - 0.3 : f.minZ + 0.3;
    if (this.leapt !== at) {
      this.leapt = at;
      const legs: { to: THREE.Vector3; s: number; up: number }[] = [];
      const last = m.pos.clone();
      const step = (x: number, y: number, z: number, up: number): void => {
        const p = new THREE.Vector3(x, y, z);
        legs.push({ to: p, s: Math.max(0.3, last.distanceTo(p) / 5.5), up });
        last.copy(p);
      };
      // (the freight on a flatcar has no way round: over the tops of it)
      if (v.model.kind === 'flatcar') for (const c of CASES) if ((c[2] - m.pos.z) * way < -0.4 && (c[2] - side) * way > 0.4) step(c[0], c[1], c[2], 0.7);
      step(0, from.y, side, v.model.kind === 'flatcar' ? 0.5 : 0);
      // across: to the top of the leap over the next car's lip, in this car's own measure
      const lip = tr.toLocal(v, tr.toWorld(next, _v.set(0, f.y + 0.7, far + way * 0.5), _w), new THREE.Vector3());
      step(lip.x, Math.max(lip.y, from.y + 0.6), lip.z, 0.3);
      m.go(legs);
      m.setAggro(true);
      return;
    }
    if (m.hopTo(f, 0, far)) this.leapt = -1;
  }
  private leapt = -1;

  /** Does the bank stand, and all there is round it, and is everybody here who is in the scene? What comes after the hand on the cord is played there. */
  private get landed(): boolean {
    const g = this.g;
    return !g.terrain?.finishGround && (!g.late || g.late.solid) && this.st.peopled('hand');
  }

  /** Is the tender being held till then; how many more have come; and how long nobody has (s). */
  private holding = false;
  private more = 0;
  private lullFor = 0;
  /** So long the tender has been held (s). */
  private heldFor = 0;

  /** On a slow line somebody quick is at the engine before the country is there. The story waits for it in play: a black picture in the middle of it looked like a crash. */
  private holdOn(dt: number): void {
    const g = this.g;
    if (!this.holding) {
      this.holding = true;
      // (nobody need call them to the engine now: they are at it)
      this.urged = true;
      this.st.page.hint('Hold the tender', 'They are coming over the roofs', 4);
    }
    const up = this.fighters.filter((m) => !m.dead && !m.gone);
    if (up.length) {
      this.lullFor = 0;
      const p = g.player.pos;
      this.comer ??= up.reduce((a, b) => (b.wpos.distanceToSquared(p) < a.wpos.distanceToSquared(p) ? b : a));
      return;
    }
    if ((this.lullFor += dt) < MORE.after || this.more >= MORE.most) return;
    this.more++;
    this.lullFor = 0;
    const v = g.train.vehicles[MORE.car]!;
    const m = g.mobs.spawn('tin_cutthroat', 0, v.frame.y, MORE.z, 0, { frame: v.frame, camp: 'opening', level: 1, rare: false });
    // (after the three whose places the save keeps)
    if (m) this.fighters[LOOKOUTS.length + this.more - 1] = m;
  }

  /** Runs after the train has carried everybody. */
  update(dt: number): void {
    if (!this.on) {
      if (this.st.step('mq01') === 1 || this.st.step('mq01') === 2) this.under(dt);
      else if (this.rain) this.storm(false);
      return;
    }
    const g = this.g;
    const pl = g.player;
    const tr = g.train;
    this.t += dt;
    this.sinceRoll += dt;
    this.weather(dt);
    this.lamplight();
    if (this.waitingFrom !== null) {
      tr.hold('story', g.terrain.finishTrack ? rideSpeed(this.waitingFrom, tr.s, tr.path.length) : RUN);
      if (!g.terrain.finishTrack) this.waitingFrom = null;
    }
    this.behind();
    if (this.wet) return;
    // nobody dies up here
    g.state.save.hp = Math.max(g.state.save.hp, Math.ceil(g.state.maxHp * FLOOR));
    if (this.st.director.scene) return;

    this.fall(dt);
    if ((this.keptFor += dt) > ROOF_EVERY && this.safeOn) {
      this.keptFor = 0;
      this.fighters.forEach((m, i) => { if (m.dead && i < LOOKOUTS.length) this.down |= 1 << i; });
      const { x, y, z } = this.safe;
      g.state.setFlag(ROOF_FLAG, roofText({ car: tr.vehicles.indexOf(this.safeOn), at: [x, y, z], s: tr.s, down: this.down }));
    }

    // The train carries an idle rider too. Only their own stick or keys count.
    if (!this.walked && input.moveY > .25) {
      this.walked = true;
      this.st.page.hush('move');
      // (the coach's first lesson is learned: it came up a minute later, off the train)
      g.state.setFlag?.('coach:move', 1);
    }
    if (!this.walked) this.teach();
    this.idle(dt);

    // ---- the freight on a flatcar has no way round: say so once
    // (pl.speed is what the stick asks for; this is what the boots get, along the car)
    const on2 = tr.riding;
    const z = on2 ? tr.toLocal(on2, pl.pos, _v).z : 0;
    this.gain += ((Math.abs(z - this.wasZ) / Math.max(dt, 1e-3)) - this.gain) * Math.min(1, dt * 8);
    this.wasZ = z;
    // At the end of the freight the hand on the ladder takes over.
    // Never ask for Jump over a climb, including a jump already named.
    const climb = this.g.rpg.climbOffered;
    if (climb && this.st.page.names === 'jump') this.st.page.hush();
    this.stopped = freight(on2) && !climb && input.moveY > 0.4 && this.gain < 0.8 ? this.stopped + dt : 0;
    if (this.stopped > 0.5 && this.t > this.tellAt && !(this.warned && !this.through)) {
      this.tellAt = this.t + 8;
      this.st.page.hint('Over the top', this.st.keyName('jump'), 3, 'jump');
    }

    // ---- the tunnel
    const v = tr.riding;
    if (v && !this.through) {
      tr.toLocal(v, pl.pos, _v);
      const away = ahead(tr.s - v.off + _v.z, this.mouth, tr.path.length);
      const roof = _v.y > 3;
      if (!this.warned && away < RUN * WARN) {
        this.warned = true;
        this.st.bark('1.02');
        if (roof) this.st.page.hint('GET DOWN', '', WARN, 'dodge');
      }
      // Keep the early shout, but a roll on that beat would be over at
      // the mouth. Name the control only while pressing it will work.
      if (!this.rollCue && roof && away < RUN * DOWN_FOR) {
        this.rollCue = true;
        this.st.page.hint('GET DOWN', this.st.keyName('dodge'), DOWN_FOR, 'dodge');
      }
      if (this.warned && away > tr.path.length / 2) {
        this.through = true;
        if (this.st.page.names === 'dodge') this.st.page.hush();
        if (!ducked(this.sinceRoll, roof)) {
          g.sound.cue('hit_heavy', pl.pos);
          g.cam.shake(0.9);
          g.hitstop(0.08);
          pl.anim.play('stagger');
          this.st.page.hint('Tunnel', 'Next time: down', 1.6);
        }
        this.st.later(5, () => this.st.bark('1.03'));
      }
    }

    // ---- the tender
    if (v && tr.vehicles.indexOf(v) <= 1 && pl.grounded) {
      // (nobody holds it for ever: on a line that brings nothing the story goes on, and waits before the bank, as it always did)
      if (this.landed || (this.heldFor += dt) > HOLD_MOST) this.hand();
      else this.holdOn(dt);
    }
  }

  /**
   * Before the caboose's cupola the lens stands close: from a whole arm away the first picture of the game was
   * the cupola's roof and two lit windows, with the drifter from the belt up over the top of it.
   */
  private behind(): void {
    const tr = this.g.train;
    const dir = this.g.cam.director;
    const last = tr.vehicles[7]!;
    if (!this.wet && tr.riding === last && tr.toLocal(last, this.g.player.pos, _v).z > 0.9) dir.ask('caboose', CLOSE);
    else dir.drop('caboose');
  }

  /** A fall is caught. */
  private fall(dt: number): void {
    const pl = this.g.player;
    const tr = this.g.train;
    const on = tr.riding;
    if (on) {
      this.offFor = 0;
      if (pl.grounded) {
        tr.toLocal(on, pl.pos, this.safe);
        this.safeOn = on;
      }
    } else this.offFor += dt;
    if (this.safeOn) {
      tr.toLocal(this.safeOn, pl.pos, _v);
      if (lost({ riding: !!on, offFor: this.offFor, under: this.safe.y - _v.y, away: Math.hypot(_v.x, _v.z), over: this.over(), grounded: pl.grounded && pl.mode !== 'leap' })) this.haul();
    }
  }

  /** How far the body is over the lowest deck it could still come down on: this car's or a neighbour's. Null: only the ground. */
  private over(): number | null {
    const tr = this.g.train;
    const i = tr.vehicles.indexOf(this.safeOn!);
    let y: number | null = null;
    for (const v of [tr.vehicles[i - 1], this.safeOn, tr.vehicles[i + 1]]) {
      if (!v) continue;
      tr.toLocal(v, this.g.player.pos, _w);
      for (const d of v.model.decks) if (_w.x > d.minX - 0.5 && _w.x < d.maxX + 0.5 && _w.z > d.minZ - 2 && _w.z < d.maxZ + 2) y = Math.max(y ?? -Infinity, _w.y - d.y);
    }
    return y;
  }

  /** Somebody has you by the coat. */
  private haul(): void {
    const g = this.g;
    this.caught++;
    const v = this.safeOn!;
    const l = g.train.toLocal(v, g.player.pos, _v);
    const side = Math.abs(this.safe.z) < v.model.decks[0]!.maxZ - 1.2 && Math.abs(l.x) > 1.2;
    const gap = `${g.train.vehicles.indexOf(v)}${side ? 'side' : l.z > 0 ? 'ahead' : 'back'}`;
    const times = (this.falls.get(gap) ?? 0) + 1;
    this.falls.set(gap, times);
    this.st.page.black(1, 0);
    this.st.page.black(0, 0.5);
    this.put(this.safeOn!, this.inside(this.safeOn!, this.safe));
    g.player.anim.play('stagger');
    g.cam.shake(0.5);
    g.sound.cue('land', g.player.pos);
    if (times < TELL) this.st.page.hint('Not yet', 'You have hold of the edge', 1.4);
    else if (side) this.st.page.hint('Keep to the middle', 'The roof drops away at the sides', 4);
    else this.st.page.hint('Run at the gap', 'Straight off the end, and do not stop', 4);
  }

  /** A spot well inside the deck a body went off. */
  private inside(v: Vehicle, l: THREE.Vector3): THREE.Vector3 {
    let deck = v.model.decks[0]!;
    for (const d of v.model.decks) if (Math.abs(d.y - l.y) < Math.abs(deck.y - l.y)) deck = d;
    return _v.set(THREE.MathUtils.clamp(l.x, deck.minX + 0.6, deck.maxX - 0.6), deck.y + 0.06, THREE.MathUtils.clamp(l.z, deck.minZ + 0.7, deck.maxZ - 0.7));
  }

  /** The hand on the whistle cord. The train is over the river when Bess swings. */
  private hand(): void {
    if (!this.st.play('hand')) return;
    this.fighters.forEach((m) => (m.gone = true)); // (with holes in it: those that were down)
    this.fighters.length = 0;
    this.wet = true;
  }

  /** The bank, by Sato: out of the river, and the quest goes on from there. */
  bank(): void {
    const g = this.g;
    // Keep the cut to black until the bank is solid. The saved opening:bank
    // trigger retries this transition when the country has arrived.
    if (g.terrain.finishGround || (g.late && !g.late.solid)) {
      this.st.page.black(1, 0);
      return;
    }
    g.late?.cut();
    if (!this.st.fadeTo('river', 3, () => {
      this.st.page.black(0, 1.2);
      this.on = false;
      g.train.scripted = false;
      this.lull = 0;
    })) return;
    this.on = true;
    this.wet = true;
    this.st.page.black(1, 0);
    this.st.cast.clear();
    this.douse();
    g.train.hold('story', null);
    delete g.state.save.flags[ROOF_FLAG];
    const pl = g.player;
    pl.anim.stopAll();
    pl.platformVel.set(0, 0, 0);
    pl.ghost = false;
    pl.mode = 'move';
    this.st.beside('sato');
    g.state.revive(1);
    pl.iframes = 2;
    this.st.page.title('Brasscap Mesa', 'End of the Line', 2.6);
  }

  // ---------------------------------------------------------------- weather

  private storm(on: boolean): void {
    const g = this.g;
    if (!on) {
      if (this.rain) disposeTree(this.rain);
      this.rain = null;
      g.gfx.fx.exposure = 1;
      g.gfx.fx.desat = 0;
      atmo.uFogDensity.value = this.clear;
      atmo.uDust.value = 0;
      atmo.uDustCool.value = 0;
      return;
    }
    // grit on the wind, streaming past the lens: long and level, a few of them glowing
    const n = 260;
    const p = new Float32Array(n * 6);
    const c = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = (Math.random() - 0.5) * 26;
      const y = Math.random() * 12;
      const z = (Math.random() - 0.5) * 26;
      const l = 0.12 + Math.random() * 0.5;
      p.set([x, y, z, x - WIND[0] * l, y - WIND[1] * l, z - WIND[2] * l], i * 6);
      const e = i % 9 === 0 ? 2.4 : 0.5 + Math.random() * 0.4;
      c.set([e, e * 0.5, e * 0.26, 0, 0, 0], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.rain.frustumCulled = false;
    g.gfx.scene.add(this.rain);
  }

  /** On the bank it is still blowing, and dies down in half a minute: the violet shade and the lift come out of the dust. */
  private under(dt: number): void {
    if (!this.called) {
      // paid for, and waiting: nobody stands a quarter of a minute in the rain for a cage
      this.called = true;
      this.g.rides.lift('long_drop')?.park(0);
    }
    this.t += dt;
    if (!this.st.director.scene) this.lull = Math.min(1, this.lull + dt / 30);
    if (this.lull === 1) return void (this.rain && this.storm(false));
    if (!this.rain) this.storm(true);
    const over = THREE.MathUtils.smoothstep(this.lull, 0, 1);
    const cam = this.g.gfx.camera.position;
    const up = THREE.MathUtils.smoothstep(this.g.player.pos.y, 60, 190);
    this.weather(dt);
    const fx = this.g.gfx.fx;
    fx.exposure = THREE.MathUtils.lerp(Math.max(BANK, fx.exposure), 1, up);
    atmo.uFogDensity.value = THREE.MathUtils.lerp(HAZE, this.clear, Math.max(up, over));
    atmo.uDust.value = DUST * (1 - up) * (1 - over);
    atmo.uDustCool.value = over;
    this.rain!.visible = up < 0.6 && over < 0.7 && this.g.gfx.skyAt(cam.x, cam.y, cam.z) > 0.1;
  }

  private weather(dt: number): void {
    const g = this.g;
    if (!this.rain) return;
    const cam = g.gfx.camera.position;
    const inside = this.on && g.world.rail.kindAt(g.train.s - 30) === 'tunnel';
    this.rain.visible = !inside;
    // (it wraps by its own box, so it never runs out)
    const run = (this.t * 11) % 26;
    this.rain.position.set(cam.x + WIND[0] * run - 13 * WIND[0], cam.y - 6, cam.z + WIND[2] * run - 13 * WIND[2]);
    this.strikeIn -= dt;
    if (this.strikeIn <= 0 && !inside) {
      this.strikeIn = 5 + Math.random() * 6;
      this.flash = 1;
      this.st.later(0.8 + Math.random(), () => g.sound.cue('thunder_far'));
    }
    this.flash = Math.max(0, this.flash - dt * 3.5);
    g.gfx.fx.exposure = (inside ? BORE : this.on ? OPEN : BANK) + this.flash * this.flash * 0.9;
    atmo.uFogDensity.value = HAZE;
    atmo.uDust.value = inside ? 0.12 : DUST;
  }
}

/** Which way it blows, across the line and a little down. */
const WIND = [0.93, -0.08, 0.36] as const;
const freight = (v: Vehicle | null): boolean => v?.model.kind === 'flatcar';
