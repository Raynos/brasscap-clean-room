// June Kessler rides against you: up on her palomino beside the drifter at the chalk line, a word, and twice round the
// ranch on a line of her own (june-logic.ts says where and how fast; june-body.ts is what the mare meets of her). After
// it she pulls up, has a word to say about it, rides back to the rail and gets down, and is June in her yard again.
import * as THREE from 'three';
import { forwardSeat } from '../../chars/gait';
import { B } from '../../chars/humanoid';
import { MareSeat } from '../../chars/mareSeat';
import { STEED, Steed, STEEDS } from '../../chars/steed';
import { castsDynamic } from '../../render/shadows';
import type { ActivityDef } from '../data/activities';
import type { Game } from '../game';
import { approach, clamp, gaitOf, HORSE, riderPost, smooth, steer, wrap } from '../horse-logic';
import type { NpcActor } from '../rpg/npcs';
import { HorseBody } from './june-body';
import { farOf, gateMarks, JuneRide, Loop, type Rival } from './june-logic';

/** Where the palomino stands while nobody races: by the hitching rail in the yard, her head over it. */
const RAIL = { x: 409.3, z: 262.6, yaw: -1.35 };
/** From where she pulls up, back down the roped lane (stands.ts) to the rail. */
const HOME: readonly (readonly [x: number, z: number])[] = [[418.6, 257.4], [413.4, 261.6], [RAIL.x, RAIL.z]];
/** On her own feet from there: behind the palomino, and between the post with the lantern (activities.ts) and the line. */
const WALK: readonly (readonly [x: number, z: number])[] = [[411.4, 263.4], [412.8, 261.4]];
/** Side by side at the line: she has the inside, m from the middle of the lane (+ is to the right). */
const HERS = 1.8;
const YOURS = -1.6;
/** Seconds: to black, and of the whole start, the words and the count in it. */
const DARK = 0.4;
export const START = 4.6;
/** She gets down in this long. */
const DOWN = 0.95;
/** The palomino is made and seen within this of her, m. */
const SEEN = 95;
const ANKLE = new THREE.Vector3(...STEED.ankle);

/** What she says (story/script.ts 106): before it, the first time and after; and how it went. */
const WORDS = {
  first: '106.01',
  again: '106.02',
  beaten: ['106.11', '106.12'],
  won: ['106.21', '106.22'],
  near: '106.23',
} as const;

type State = 'home' | 'line' | 'race' | 'stand' | 'back' | 'down';

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _way = { x: 0, z: 0, yaw: 0 };

export class June {
  private readonly loop = new Loop();
  private readonly marks: number[];
  private readonly seat = new MareSeat();
  private horse: Steed | null = null;
  private body: HorseBody | null = null;
  private state: State = 'home';
  private ride: JuneRide | null = null;
  private readonly him: Rival = { x: 0, z: 0, v: 0, far: 0 };
  /** Feet of the palomino, how she goes and how she leans. */
  private readonly pos = new THREE.Vector3(RAIL.x, 0, RAIL.z);
  private yaw = RAIL.yaw;
  private rate = 0;
  private speed = 0;
  private pitch = 0;
  private t = 0;
  private leg = 0;
  private held = 0;
  private look = 0;
  private glance = 0;
  private next = 2;
  private word = '';
  private wordIn = 0;
  private count = 0;
  private waited = 0;
  private atLine = false;

  constructor(
    private readonly g: Game,
    def: ActivityDef,
  ) {
    const half = def.checkpoints!.length / 2;
    this.marks = gateMarks(this.loop, def.checkpoints!.slice(0, half));
    this.pos.y = g.terrain.heightAt(RAIL.x, RAIL.z);
  }

  private get actor(): NpcActor | undefined {
    return this.g.rpg.npcs.get('june');
  }

  /** She is there, and could be up in a moment. */
  get here(): boolean {
    const a = this.actor;
    return !!a?.human && !a.coming && !a.talking && a.place === 'race_start' && this.horse !== null;
  }

  /** The race is on: black for a moment, and both of them are at the line. */
  begin(best: boolean): boolean {
    if (!this.here) return false;
    this.state = 'line';
    this.t = 0;
    this.atLine = false;
    this.word = '';
    this.count++;
    this.g.rpg.blackout(true);
    this.say(best ? WORDS.again : WORDS.first, DARK + 0.35);
    return true;
  }

  private toLine(): void {
    const { g, loop } = this;
    this.atLine = true;
    this.up();
    this.ride = new JuneRide(loop, HERS);
    this.him.far = this.him.v = 0;
    this.speed = this.rate = this.pitch = this.look = this.glance = 0;
    this.next = 2.5;
    this.waited = 0;
    // (both face up the lane, not along the bend of her line)
    const yaw = loop.at(6, 0, _way).yaw;
    loop.at(0, HERS, _way);
    this.set(_way.x, _way.z, yaw, 0, true);
    loop.at(0, YOURS, _way);
    g.horse.line(_way.x, _way.z, yaw, START);
    g.cam.director.cutTo(yaw, 0.08);
    g.rpg.blackout(false);
  }

  /** Go. */
  go(): void {
    if (this.state !== 'line') return;
    if (!this.atLine) this.toLine();
    this.state = 'race';
    this.t = 0;
  }

  /** While it runs: how far ahead of the drifter she is, m (less than nothing: behind), or null when she is not in it. */
  get lead(): number | null {
    return this.ride && this.state === 'race' ? this.ride.s - this.him.far : null;
  }

  /** She is over the line. */
  get isHome(): boolean {
    return !!this.ride?.done;
  }

  /** The drifter is home: before her or not, how far apart they are (m), and how long she has been waiting (s). Null: she was not in it. */
  finish(): { won: boolean; by: number; secs: number } | null {
    const lead = this.lead;
    if (lead === null) return null;
    const won = lead < 0;
    const n = this.count % 2;
    this.say(won ? (lead > -3 ? WORDS.near : WORDS.beaten[n]!) : WORDS.won[n]!, won ? 2.4 : 1.6);
    this.him.far = this.ride!.whole;
    this.leave();
    return { won, by: Math.abs(lead), secs: this.waited };
  }

  /** Called off: she rides home without a word. */
  off(): void {
    if (this.state === 'line') this.g.rpg.blackout(false);
    if (this.state === 'line' || this.state === 'race') {
      this.word = '';
      this.leave();
    }
  }

  private leave(): void {
    if (!this.actor?.saddled) {
      this.state = 'home';
      return;
    }
    this.state = 'stand';
    this.t = 0;
  }

  private say(id: string, after: number): void {
    this.word = id;
    this.wordIn = after;
  }

  // ---------------------------------------------------------------- the saddle

  private up(): void {
    const a = this.actor!;
    a.led = null;
    a.anim!.clearJobs();
    a.saddle(this.g, true);
    const anim = a.anim!;
    anim.play('ride', { exclusive: false });
    anim.grounded = true;
    anim.seated = 1;
    anim.reins = 1;
    anim.stirrup = ANKLE;
    a.human!.root.rotation.order = 'YXZ';
  }

  /** Out of the saddle for good: on her feet beside the palomino, and off to where she stands by day. */
  private afoot(): void {
    const a = this.actor!;
    const anim = a.anim;
    if (anim) {
      anim.stop('ride');
      anim.seated = anim.reins = anim.post = anim.forward = anim.bank = 0;
      anim.stirrup = null;
    }
    a.human?.root.rotation.set(0, this.yaw, 0);
    // (she got down on the near side, away from the rail)
    const x = this.pos.x + Math.cos(this.yaw) * 0.8;
    const z = this.pos.z - Math.sin(this.yaw) * 0.8;
    a.saddle(this.g, false);
    this.g.rpg.npcs.home(a, x, z, this.yaw, WALK);
    this.ride = null;
    this.state = 'home';
  }

  /** Straight to the rail with both of them: nobody is looking, or the story wants her. */
  private snap(): void {
    this.speed = this.rate = this.pitch = 0;
    this.set(RAIL.x, RAIL.z, RAIL.yaw, 0, true);
    this.afoot();
  }

  // ---------------------------------------------------------------- every frame

  update(dt: number): void {
    const a = this.actor;
    if (!a) return;
    const g = this.g;
    const pl = g.player.pos;
    const far = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z);
    if (!this.horse) {
      if (far > SEEN - 10 || !a.human) return;
      this.make();
    }
    if (this.word && (this.wordIn -= dt) <= 0) {
      g.story?.bark(this.word);
      this.word = '';
    }
    const horse = this.horse!;
    if (this.state !== 'home') {
      // (the story sends her into the house, or the drifter is off the ranch altogether)
      if (a.place !== 'race_start' || far > SEEN + 60) return this.snap();
      this.move(dt, far);
      if ((this.state as State) === 'home') return;
    }
    const show = far < SEEN + 60 && (this.state !== 'home' || far < SEEN);
    if (horse.root.visible !== show) horse.root.visible = show;
    if (!show) return;
    this.pose(dt, a);
  }

  private make(): void {
    const g = this.g;
    const horse = (this.horse = new Steed(STEEDS.horse_palomino!, 42));
    horse.root.name = "June's palomino";
    horse.root.rotation.order = 'YXZ';
    castsDynamic(horse.root);
    g.gfx.scene.add(horse.root);
    this.body = new HorseBody(g.physics);
    this.set(RAIL.x, RAIL.z, RAIL.yaw, 0, true);
  }

  private move(dt: number, far: number): void {
    const g = this.g;
    this.t += dt;
    if (this.state === 'line') {
      if (!this.atLine && this.t >= DARK) this.toLine();
      return;
    }
    const ride = this.ride!;
    const p = g.horse.mounted ? g.horse.pos : g.player.pos;
    this.him.x = p.x;
    this.him.z = p.z;
    this.him.v = g.horse.mounted ? g.horse.speed : g.player.speed;
    if (this.state === 'race' || (this.state === 'stand' && (ride.v > 0.05 || this.t < 0.5))) {
      // (called off in the middle of it, she only pulls up)
      if (this.state === 'stand' && !ride.done) this.speed = ride.v = approach(ride.v, 0, dt, false).speed;
      ride.ride(this.state === 'stand' && !ride.done ? 0 : dt, this.him);
      if (this.state === 'race' && ride.done) this.waited += dt;
      if (this.state === 'stand' && !ride.done) ride.s += ride.v * dt;
      this.rate = wrap(ride.yaw - this.yaw) / Math.max(dt, 1e-3);
      this.speed = ride.v;
      this.set(ride.x, ride.z, ride.yaw, dt);
      return;
    }
    this.speed = Math.max(0, this.speed);
    if (this.state === 'stand') {
      this.rate = 0;
      // she waits till she has said it, and till it has been heard
      if (!this.word && this.t > 7) {
        this.state = 'back';
        this.t = this.held = this.leg = 0;
      }
      return;
    }
    if (this.state === 'back') return this.goBack(dt, far);
    if (this.t >= DOWN) this.afoot();
  }

  /** Where the race has got to for the drifter: `gate` gates behind them. */
  follow(gate: number): void {
    if (this.state !== 'race') return;
    const to = this.marks[Math.min(gate, this.marks.length - 1)]!;
    const from = gate ? this.marks[gate - 1]! : 0;
    this.him.far = Math.max(this.him.far, farOf(this.loop, this.him.x, this.him.z, from, to));
  }

  private goBack(dt: number, far: number): void {
    const [x, z] = HOME[this.leg]!;
    const last = this.leg === HOME.length - 1;
    const dx = x - this.pos.x;
    const dz = z - this.pos.z;
    const d = Math.hypot(dx, dz);
    // somebody stands before her: she waits
    const ax = this.him.x - this.pos.x;
    const az = this.him.z - this.pos.z;
    const ahead = ax * Math.sin(this.yaw) + az * Math.cos(this.yaw);
    const barred = ahead > 0 && ahead < 4 && Math.abs(ax * Math.cos(this.yaw) - az * Math.sin(this.yaw)) < 1.3;
    this.held = barred ? this.held + dt : 0;
    if ((this.t > 30 || this.held > 12) && (far > 40 || !this.inSight())) return this.snap();
    if (d < (last ? 0.6 : 2.2)) {
      if (!last) this.leg++;
      else {
        this.speed = this.rate = 0;
        this.state = 'down';
        this.t = 0;
        this.seat.begin(false, 1, DOWN);
        this.actor!.anim!.stop('ride');
      }
      return;
    }
    const off = wrap(Math.atan2(dx, dz) - this.yaw);
    const want = barred ? 0 : last ? clamp(d * 0.9, 0.7, HORSE.walk) : Math.abs(off) > 1.2 ? HORSE.walk : HORSE.trot;
    this.speed = approach(this.speed, want, dt, false).speed;
    this.rate = steer(this.rate, off, this.speed, dt, this.speed > 0.2 ? 1 : 0);
    const yaw = wrap(this.yaw + this.rate * dt);
    this.set(this.pos.x + Math.sin(yaw) * this.speed * dt, this.pos.z + Math.cos(yaw) * this.speed * dt, yaw, dt);
  }

  private inSight(): boolean {
    const cam = this.g.gfx.camera;
    cam.getWorldDirection(_v);
    return _v.dot(_w.copy(this.pos).sub(cam.position)) > 0;
  }

  /** The palomino there, on the ground. */
  private set(x: number, z: number, yaw: number, dt: number, at = false): void {
    const { g } = this;
    const y = g.physics.groundY(x, (at ? g.terrain.heightAt(x, z) : this.pos.y) + 1.4, z, 4);
    const ground = y > -Infinity ? y : g.terrain.heightAt(x, z);
    this.pos.set(x, at ? ground : this.pos.y + (ground - this.pos.y) * (1 - Math.exp(-dt * 16)), z);
    this.yaw = yaw;
    const [sx, sz] = [Math.sin(yaw) * 0.9, Math.cos(yaw) * 0.9];
    const rise = (g.terrain.heightAt(x + sx, z + sz) - g.terrain.heightAt(x - sx, z - sz)) / 1.8;
    const want = Math.atan(clamp(rise, -0.8, 0.8)) * 0.7;
    this.pitch = at ? want : this.pitch + (want - this.pitch) * (1 - Math.exp(-dt * 8));
    this.body?.at(x, this.pos.y, z, yaw);
  }

  private pose(dt: number, a: NpcActor): void {
    const horse = this.horse!;
    const root = horse.root;
    root.position.copy(this.pos);
    root.rotation.set(-this.pitch, this.yaw, 0);
    horse.speed = this.speed;
    horse.turn = clamp(this.rate, -2.5, 2.5);
    horse.brake = 0;
    if (this.state === 'home') this.idle(dt);
    else horse.lookYaw *= Math.exp(-dt * 4);
    horse.update(dt);
    root.updateMatrixWorld(true);
    this.beats(horse);
    if (this.state === 'home') return;

    const h = a.human!;
    const anim = a.anim!;
    const down = this.state === 'down';
    horse.seat!.getWorldPosition(_v);
    // (her name goes over her hat, not over the horse's back)
    a.pos.set(_v.x, _v.y - STEED.seatDrop, _v.z);
    a.yaw = a.homeYaw = this.yaw;
    if (!down) {
      h.root.position.copy(a.pos);
      h.root.rotation.set(-this.pitch, this.yaw, 0);
      anim.reinGive = horse.reinGive;
      anim.post = riderPost(horse.speed, (horse.stride - 0.22) * Math.PI * 2);
      anim.forward = forwardSeat(horse.speed);
      anim.bank += (clamp(-this.rate * this.speed * 0.012, -0.3, 0.3) - anim.bank) * (1 - Math.exp(-dt * 8));
    } else {
      anim.seated = anim.reins = anim.post = anim.forward = anim.bank = 0;
      anim.stirrup = null;
      h.root.position.set(this.pos.x + Math.cos(this.yaw) * 0.8, this.pos.y, this.pos.z - Math.sin(this.yaw) * 0.8);
      h.root.rotation.set(0, this.yaw, 0);
    }
    anim.speed = 0;
    anim.lookYaw = clamp(this.watch(dt), -1.15, 1.15);
    anim.lookPitch = 0;
    anim.update(dt, this.g.player.pos);
    // over the shoulder: past what the neck does, the waist turns with it
    const waist = clamp(this.look - anim.lookYaw, -0.9, 0.9) + this.look * 0.18;
    h.rig.bones[B.spine]!.rotateY(waist * 0.45);
    h.rig.bones[B.chest]!.rotateY(waist * 0.55);
    this.seat.pose(dt, horse, h, anim, !down, false);
    h.root.updateMatrixWorld(true);
    a.seen(dt, this.g);
  }

  /** Which way she looks, off straight ahead (+ to her left): where she is going; and over her shoulder when somebody comes up on her. */
  private watch(dt: number): number {
    const dx = this.him.x - this.pos.x;
    const dz = this.him.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const to = wrap(Math.atan2(dx, dz) - this.yaw);
    let want = 0;
    if (this.state === 'race') {
      this.next -= dt;
      if (this.next <= 0 && d < 16 && Math.abs(to) > 0.5 && Math.abs(this.rate) < 0.5) {
        this.glance = 1.1;
        this.next = d < 7 ? 2.6 : 4.5;
      }
      if ((this.glance -= dt) > 0) want = clamp(to, -2, 2);
    } else if (d < 14) want = clamp(to, -1.7, 1.7);
    this.look += (want - this.look) * (1 - Math.exp(-dt * 6));
    return this.look;
  }

  /** At the rail: she looks at who comes by, or at the ground. */
  private idle(dt: number): void {
    const h = this.horse!;
    const pl = this.g.player.pos;
    const to = wrap(Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z) - this.yaw);
    const near = Math.hypot(pl.x - this.pos.x, pl.z - this.pos.z) < 10 && Math.abs(to) < 1.9;
    const k = 1 - Math.exp(-dt * 2.5);
    const rest = !near && Math.sin(this.g.time * 0.11 + 2) > 0.3;
    h.alert += ((near ? 0.8 : 0) - h.alert) * k;
    h.lookYaw += ((near ? clamp(to, -1, 1) : 0) - h.lookYaw) * k;
    h.lookPitch += ((rest ? 0.5 : 0) - h.lookPitch) * k;
  }

  /** Her hooves are heard, and throw dust, as the mare's do. */
  private beats(horse: Steed): void {
    if (!horse.struck || this.speed < 0.3) return;
    const g = this.g;
    const near = 1 - smooth(18, 60, Math.hypot(this.him.x - this.pos.x, this.him.z - this.pos.z));
    if (near <= 0) return;
    const gait = gaitOf(this.speed);
    const vol = (gait === 'gallop' ? 0.9 : gait === 'canter' ? 0.7 : gait === 'trot' ? 0.5 : 0.35) * near;
    const dust = gait === 'gallop' ? 0.34 : gait === 'canter' ? 0.22 : gait === 'trot' ? 0.1 : 0;
    for (let i = 0; i < 4; i++) {
      if (!(horse.struck & (1 << i))) continue;
      horse.hoof(i, _v);
      _v.y = this.pos.y + 0.05;
      g.sound.hoof(_v, vol, (i < 2 ? 1.1 : 0.99) * (0.96 + Math.random() * 0.08));
      if (dust) g.vfx.dust(_v, dust, undefined, undefined, 'hoof');
    }
  }

  dispose(): void {
    this.body?.dispose();
  }
}
