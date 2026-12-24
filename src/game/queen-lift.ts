// The second half of the Silver Queen: she takes the coach.
//
// Sato runs for the high trestle, and she is lying across it. The train stops
// with the coach over the middle of the river, and her tail comes up out of the
// water, goes round the coach, and lifts it off the rails with twenty-one people
// in it and every lamp lit. Her head is on the other side of the train and goes
// on fighting. Three places on the coil can be hurt; each that is torn open lets
// the coach down a little.
//
// Nobody can be lost here: the coach is only ever moved by `aloft` (train.ts),
// which goes back to nothing when the hunt ends, by whatever door.
import * as THREE from 'three';
import { layAlong } from '../chars/queenBody';
import { QueenTail, thickAt } from '../chars/queenTail';
import { count } from '../chars/queenShell';
import { bus } from '../core/events';
import { RAIL_Y, RIVER_Y } from '../world/layout';
import type { Finish, Intro, Stage } from './boss-stage';
import type { Game } from './game';
import type { Mob } from './mobs/mob';
import { QueenFoe } from './mobs/queen-foe';
import { QUEEN, QUEEN_LAST } from './queen-logic';
import type { Vehicle } from './train';

export const LIFT = {
  /** The coach, the car the drifter fights from behind it, and the one with nobody in it. */
  coach: 4,
  stand: 5,
  caboose: 7,
  /** Where along the line the coach stops: the middle of the second trestle. */
  over: 342,
  /** Metres before the stop where she is seen across the rails. */
  seen: 24,
  /** How high she holds it up to be seen, m; how high it hangs with 0, 1, 2 and 3 grips left (what is to be shot at is before them then, and not over their heads); and how far out and round for every metre up. */
  top: 9,
  high: [1.8, 3.2, 4.6, 6] as const,
  out: 0.5,
  turn: 0.045,
  /** While it is fought for it hangs turned this far, rad: its whole side, with every window lit, is to whoever stands on the car behind. */
  shows: 0.68,
  /** To the right of the train, where the sun is; her head is on the other side. */
  side: -1 as -1 | 1,
  size: 1.2,
  /** How often she goes round the near end of it, and where the two ends are, m from its middle. */
  turns: 1.15,
  ends: [5.7, 4.6] as const,
  /** Hits to tear a grip open, and seconds before the next can be. */
  hits: 5,
  next: 1.6,
  /** The picture of it: the lens on the rails, on her tail coming, on the coach going up; seconds. */
  round: 3.4,
  lifts: 6.6,
  under: 8.2,
  long: 13,
  /** Nobody has torn this place open, or rung the caboose, for so long: those aboard do it themselves, s. */
  help: 42,
  /** So much of their health the drifter has at the least when the fight for the coach begins. */
  breath: 0.6,
  /** Every car knocks, this often while she will not let go, s. */
  knocks: 5.5,
} as const;

/** The last shot, seconds after it: it goes up in her teeth, she falls (the music's second hit), the river has her. */
export const SHOT = { goes: 0.12, falls: 1.1, water: 2.45, kill: 2.7, end: 4.6 } as const;

/** Josiah Pell's calls, each with its answer (script.ts, 99). All seven are aboard: story/passengers.ts COACH. */
const ROLL = [['99.23'], ['99.24', '99.01'], ['99.25', '99.10'], ['99.26', '99.06'], ['99.27', '99.03'], ['99.28', '99.04'], ['99.29', '99.09']] as const;

const ease = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _p: [number, number, number] = [0, 0, 0];
const _t: [number, number, number] = [0, 0, 0];

/** The line her tail lies on, from the tip: round the coach, off its outer side, and down into the river. In the coach's own frame. */
export function coil(out: THREE.Vector3[], open: number, down: number): number {
  const { size, turns, side, ends } = LIFT;
  const step = 0.7;
  // round the end the drifter stands at, where she is thin; along the roof; and off behind: the windows are clear
  let a = -Math.PI * 2 * turns;
  let z = -ends[0];
  let n = 0;
  const put = (x: number, y: number, zz: number): void => {
    (out[n++] ??= new THREE.Vector3()).set(x, y, zz);
  };
  const over = Math.PI / 2;
  while (a < over) {
    const thick = thickAt(n * step, size);
    const r = (1.95 + thick * 0.92) * (1 + open);
    put(side * r * Math.sin(a), 2.55 + r * Math.cos(a), z);
    const far = ends[1] - thick * 0.9;
    if (a >= 0 && a < 0.35 && z < far) {
      // (over the roof she goes a little across it, so that the turns do not begin square)
      a += 0.35 * (step / (far + ends[0]));
      z += step * 0.98;
      if (z >= far) a = 0.36;
      continue;
    }
    // (each turn beside the last: she is as wide as she is thick there)
    const axial = (thick * 1.75) / (Math.PI * 2);
    const da = step / Math.hypot(r, axial);
    a += da;
    z += axial * da;
  }
  // off it, over and down to the water
  const e = out[n - 1]!;
  const [x0, y0, z0] = [e.x, e.y, e.z];
  const x3 = side * (Math.abs(x0) + 5);
  for (let i = 1; i <= 60; i++) {
    const u = i / 60;
    const w = 1 - u;
    put(
      w ** 3 * x0 + 3 * w * w * u * x0 + 3 * w * u * u * x3 + u ** 3 * x3,
      w ** 3 * y0 + 3 * w * w * u * (y0 - 7) + 3 * w * u * u * (down + 12) + u ** 3 * (down - 34),
      z0 + 5 * u * u,
    );
  }
  return n;
}

/** The point `d` metres along a row of points; past the end, on from it. */
export function alongRow(pts: readonly THREE.Vector3[], n: number, d: number, out: THREE.Vector3): THREE.Vector3 {
  let left = Math.max(0, d);
  for (let i = 1; i < n; i++) {
    const l = pts[i]!.distanceTo(pts[i - 1]!);
    if (left <= l) return out.copy(pts[i - 1]!).lerp(pts[i]!, l > 0 ? left / l : 0);
    left -= l;
  }
  out.copy(pts[n - 1]!);
  out.y -= left;
  return out;
}

export class QueenLift {
  /**
   * off: she has not got it. turn: it is being shown. held: the fight for it. last: torn open three times, and she
   * keeps what she has: only brass will take her off it. let: it is on its way down.
   */
  state: 'off' | 'turn' | 'held' | 'last' | 'let' = 'off';
  /** The plate on the caboose has been rung, and she has gone for it. */
  rung = false;
  /** Grips left. */
  grips = 3;
  /** A grip has been torn open, and this many are left: the hunt takes it out of her health. */
  torn: ((left: number) => void) | null = null;
  private struck = 0;
  private waitT = 0;
  private up = 0;
  /** How far it has come round to show them its windows, 0 to 1. */
  private show = 0;
  /** How far she has dragged it off to the side after her last grip was torn, 0 to 1. */
  private drag = 0;
  private slip = 1e3;
  private open = 1;
  private tail: QueenTail | null = null;
  private row: THREE.Vector3[] = [];
  private n = 0;
  private spots: { d: number; pos: THREE.Vector3; radius: number; struck: () => void }[] = [];
  private mark: THREE.Mesh | null = null;
  private puff = 0;
  private t = 0;

  constructor(private readonly g: Game) {}

  get coach(): Vehicle {
    return this.g.train.vehicles[LIFT.coach]!;
  }

  /** The head of the train here, and the coach is over the river. */
  get stopAt(): number {
    return LIFT.over + this.coach.off;
  }

  /** Up is hers: nothing else about the coach's place is asked for. */
  private hang(): void {
    const a = this.coach.aloft;
    const sway = Math.min(1, this.up / 4);
    // (she will not let go: she drags it out over the river)
    a.up = this.up + 2.6 * this.drag + 0.22 * sway * Math.sin(this.t * 0.9);
    a.out = LIFT.side * (LIFT.out * this.up + 3.4 * this.drag);
    a.turn = -LIFT.side * (LIFT.turn * this.up * (1 - this.show) + LIFT.shows * this.show);
    a.roll = sway * (0.05 * Math.sin(this.t * 0.7) + LIFT.side * -0.06) + LIFT.side * -0.2 * this.drag;
    if (this.up < 0.02 && this.drag < 0.02 && this.show < 0.02) a.up = a.out = a.turn = a.roll = 0;
  }

  private bring(foe: QueenFoe): QueenTail {
    if (!this.tail) {
      this.tail = new QueenTail(foe.body, LIFT.size);
      this.g.gfx.scene.add(this.tail.mesh);
      this.mark = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 1.5, 0.3), transparent: true, opacity: 0.85, depthWrite: false }));
      this.mark.name = 'grip';
      this.g.gfx.scene.add(this.mark);
      this.mark.visible = false;
    }
    return this.tail;
  }

  /** Lay the tail where it is now. */
  private lay(foe: QueenFoe): void {
    const tail = this.bring(foe);
    const c = this.coach;
    tail.mesh.visible = this.slip < 78;
    if (!tail.mesh.visible) return;
    this.n = coil(this.row, this.open, RIVER_Y - c.node.position.y);
    c.node.updateWorldMatrix(true, false);
    tail.lay((d, out) => c.node.localToWorld(alongRow(this.row, this.n, d + this.slip, out)));
  }

  /** The turn of the fight: called by the hunt when the train has nearly stopped. */
  readonly turn: Intro = {
    boss: QUEEN,
    name: 'She Has the Coach',
    sub: 'Twenty-one aboard',
    long: LIFT.long,
    named: LIFT.under + 1.6,
    begin: (m) => {
      this.state = 'turn';
      this.rung = false;
      this.grips = 3;
      this.up = this.drag = this.show = 0;
      this.slip = 90;
      this.open = 0.9;
      this.shot = -1;
      this.said = 0;
      this.place();
      this.g.combat.lend('bare');
      if (m.body instanceof QueenFoe) this.bring(m.body);
    },
    frame: (m, t, dt, stage) => this.film(m, t, dt, stage),
    over: (m) => {
      this.g.combat.lend(null);
      this.state = 'held';
      this.idle = 0;
      this.seat();
      this.called = 0;
      this.callT = 1;
      // (a breath, while it was being shown: whoever came to it on their last legs can still fight for them)
      const { state } = this.g;
      state.save.hp = Math.max(state.save.hp, Math.round(state.maxHp * LIFT.breath));
      this.up = LIFT.top;
      this.slip = 0;
      this.open = 0;
      this.struck = 0;
      this.waitT = 0;
      if (m.body instanceof QueenFoe) {
        m.body.p.laid = null;
        m.body.p.toss = 0;
        this.arm();
      }
      this.place();
      // (the coach is ahead of the car they stand on, and up)
      this.g.cam.director.cutTo(this.g.train.vehicles[LIFT.stand]!.yaw + LIFT.side * 0.35, 0.18);
    },
  };
  private shot = -1;
  private said = 0;

  /** The drifter on the car behind it, at the end that looks at it, wherever on the train they were. */
  private place(): void {
    const { train: tr, player: pl, cam } = this.g;
    const v = tr.vehicles[LIFT.stand]!;
    const deck = v.model.decks[0]!;
    tr.toWorld(v, _v.set(0, deck.y + 0.05, deck.maxZ - 2.6), _w);
    pl.teleport(_w.x, _w.y, _w.z, v.yaw);
    cam.director.cutTo(v.yaw, 0.12);
  }

  /** A point by the line: `s` along it, `lat` to its left, `y` up. */
  private by(s: number, lat: number, y: number, out: THREE.Vector3): THREE.Vector3 {
    const { path } = this.g.train;
    path.at(s, _p);
    path.tangent(s, _t);
    const l = Math.hypot(_t[0], _t[2]) || 1;
    return out.set(_p[0] + (_t[2] / l) * lat, y, _p[2] - (_t[0] / l) * lat);
  }

  private readonly body = Array.from({ length: count }, () => new THREE.Vector3());
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();

  private film(m: Mob, t: number, dt: number, stage: Stage): void {
    const g = this.g;
    const L = LIFT;
    const foe = m.body;
    this.t += dt;
    if (!(foe instanceof QueenFoe)) return;
    const n = t < L.round ? 0 : t < L.under ? 1 : 2;
    const cut = n !== this.shot;
    this.shot = n;
    // ---- her tail, up out of the river and round it; then she takes the weight
    this.slip = mix(80, 0, ease(t, L.round - 0.3, L.lifts - 0.7));
    this.open = 0.4 * (1 - ease(t, L.lifts - 1.3, L.lifts - 0.2));
    const go = ease(t, L.lifts, L.long - 1);
    this.up = L.top * go;
    this.hang();
    this.lay(foe);
    // ---- the rest of her, across the rails before the engine
    foe.body.mesh.visible = n === 0;
    if (n === 0) {
      const s = this.stopAt + 17;
      const go2 = t * 7;
      layAlong((d, out) => {
        const x = d - 34 + 14 - go2;
        const arch = Math.exp(-((x / 13) ** 2));
        return this.by(s + 2.5 * Math.sin(x * 0.12), -x, RIVER_Y - 7 + (RAIL_Y + 3.4 - RIVER_Y + 7) * arch, out);
      }, 1.35, this.body);
      foe.root.scale.setScalar(1.35);
      foe.body.mesh.updateWorldMatrix(true, false);
      for (const p of this.body) foe.body.mesh.worldToLocal(p);
      foe.p.laid = this.body;
      foe.body.soak(RIVER_Y);
      foe.body.pose({ ...foe.p, laid: this.body, limp: 0, jaw: 0.1, toss: 0, look: 0 });
    } else foe.root.scale.setScalar(1);
    // ---- what is heard
    if (this.said === 0) {
      this.said = 1;
      bus.emit('script', { key: 'say', value: '99.22' });
    }
    if (this.said === 1 && t > L.lifts - 0.3) {
      this.said = 2;
      g.cam.shake(0.9);
      g.sound.cue('queen_bite', this.coach.node.position, 1.2);
      bus.emit('music:hit', { id: 'queen_turn' });
    }
    this.splash(dt);
    // ---- the lens
    const c = this.coach.node;
    if (n === 0) {
      this.by(g.train.s - 9, 2.6, RAIL_Y + 5.6, this.from);
      this.by(g.train.s + 26, 0, RAIL_Y + 3, this.to);
      stage.look(this.from, this.to, 50, 74, cut);
    } else if (n === 1) {
      // from the side she does not come up on: the lit windows, and her round them
      this.by(L.over - 7 + (t - L.round) * 0.6, -L.side * 18, RAIL_Y + 1.8, this.from);
      this.by(L.over, 0, RAIL_Y + 2.6 + this.up * 0.5, this.to);
      stage.look(this.from, this.to, 48, 70, cut);
    } else {
      // from below, side on: the whole row of windows going up against the sky
      const u = (t - L.under) / (L.long - L.under);
      this.by(L.over - 9 + u * 3, -L.side * 12.5, RAIL_Y + 0.4, this.from);
      this.to.copy(c.position);
      this.to.y += 1.7;
      stage.look(this.from, this.to, 46, 70, cut);
    }
  }

  /** Water where she leaves the river. */
  private splash(dt: number): void {
    this.puff -= dt;
    if (this.puff > 0 || !this.tail?.mesh.visible) return;
    this.puff = 0.09;
    const c = this.coach.node;
    for (let i = 1; i < this.n; i++) {
      c.localToWorld(_v.copy(this.row[i]!));
      if (_v.y > RIVER_Y) continue;
      const a = Math.random() * Math.PI * 2;
      _v.set(_v.x + Math.cos(a) * 3.4, RIVER_Y, _v.z + Math.sin(a) * 3.4);
      this.g.vfx.queenWake(_v, true, 0.8);
      return;
    }
  }

  /** The three places that can be hurt, each of them turned to the drifter. */
  private arm(): void {
    this.disarm();
    // (all three on the loop at the drifter's end: on its one side, on the other, and over the first)
    for (const d of [14.5, 7, 17]) {
      const spot = { d, pos: new THREE.Vector3(0, -999, 0), radius: 1.15, struck: () => this.hit() };
      this.spots.push(spot);
    }
  }
  private disarm(): void {
    for (const s of this.spots) this.g.combat.gongs.delete(s);
    this.spots = [];
    if (this.mark) this.mark.visible = false;
  }

  /** The place that is open now. */
  get target(): { pos: THREE.Vector3; left: number } | null {
    const s = this.state === 'held' && this.waitT <= 0 ? this.spots[3 - this.grips] : undefined;
    return s ? { pos: s.pos, left: LIFT.hits - this.struck } : null;
  }

  private hit(): void {
    const at = this.target;
    if (!at) return;
    const g = this.g;
    this.struck++;
    this.idle = 0;
    g.vfx.burst(at.pos, { shape: 'drop', n: 14, speed: [4, 11], up: 2, life: [0.3, 0.7], size: [0.08, 0.2], color: [1.6, 2.2, 3], gravity: 13 });
    g.sound.cue('knock_iron', at.pos, 0.8);
    if (this.struck < LIFT.hits) return;
    g.combat.gongs.delete(this.spots[3 - this.grips]!);
    this.grips--;
    this.struck = 0;
    this.torn?.(this.grips);
    if (this.grips === 0) this.keep();
    this.waitT = LIFT.next;
    g.cam.shake(0.7);
    g.hitstop(0.08);
    g.sound.cue('queen_roar', at.pos, 1);
    bus.emit('script', { key: 'queen:grip', value: this.grips });
  }

  /** Every frame of the fight after the turn. */
  update(dt: number, m: Mob): void {
    if (this.state === 'off' || this.state === 'turn') return;
    if (this.state === 'last') {
      this.knock(dt);
      // (the brass on the empty car, behind them, once Sam has said it)
      if (this.told > 1) for (const [p, gong] of this.g.combat.gongs) if ((p as { v?: Vehicle }).v === this.g.train.vehicles[LIFT.caboose]) {
        this.turnTo(gong.pos, dt);
        break;
      }
    }
    if (this.state === 'held') this.roll(dt);
    if (this.state !== 'let' && this.helped(dt)) {
      if (this.state === 'last') this.ring();
      else {
        this.struck = LIFT.hits - 1;
        this.waitT = 0;
        this.hit();
      }
      return;
    }
    const foe = m.body;
    if (!(foe instanceof QueenFoe)) return;
    this.t += dt;
    const want = this.state === 'let' ? 0 : LIFT.high[this.grips]!;
    // (it drops as if let slip, and is caught)
    this.up += (want - this.up) * (1 - Math.exp(-dt * (this.state === 'let' ? 1.6 : 3.4)));
    this.show += ((this.state === 'let' ? 0 : 1) - this.show) * (1 - Math.exp(-dt * 1.7));
    this.drag += ((this.state === 'last' ? 1 : 0) - this.drag) * (1 - Math.exp(-dt * (this.state === 'last' ? 0.35 : 1.8)));
    if (this.state === 'let') this.slip = Math.min(90, this.slip + dt * 26);
    this.hang();
    this.lay(foe);
    this.splash(dt);
    this.waitT -= dt;
    const c = this.coach.node;
    const eye = this.g.player.pos;
    for (const s of this.spots) {
      c.localToWorld(alongRow(this.row, this.n, s.d + this.slip, s.pos));
      _v.set(eye.x, eye.y + 1.4, eye.z).sub(s.pos).normalize();
      s.pos.addScaledVector(_v, thickAt(s.d, LIFT.size) * 0.95);
    }
    const now = this.target;
    const spot = this.spots[3 - this.grips];
    if (now && spot && !this.g.combat.gongs.has(spot)) this.g.combat.gongs.set(spot, spot);
    if (this.mark) {
      this.mark.visible = !!now;
      if (now) {
        this.turnTo(now.pos, dt);
        this.mark.position.copy(now.pos);
        this.mark.scale.setScalar(0.85 + 0.2 * Math.sin(this.t * 7) + 0.09 * this.struck);
      }
    }
    if (this.state === 'let' && this.up < 0.03 && this.drag < 0.02 && this.show < 0.02) {
      // (down on its rails; she is still at the empty car, and the last shot is still owed her)
      const { rung } = this;
      this.end();
      this.rung = rung;
    }
  }

  /** For whoever does not turn the view themselves: to what is to be shot at. */
  private turnTo(at: THREE.Vector3, dt: number): void {
    const { cam } = this.g;
    const eye = this.g.gfx.camera.position;
    const [x, y, z] = [at.x - eye.x, at.y - eye.y, at.z - eye.z];
    cam.director.follow('boss', Math.atan2(x, z), 2.4, dt, { pitch: Math.atan2(y, Math.hypot(x, z)), after: 0.8 });
  }

  private idle = 0;
  /** Never a dead end: they have crowbars in there, and Sam has a hammer. */
  private helped(dt: number): boolean {
    this.idle += dt;
    if (this.idle < LIFT.help) return false;
    this.idle = 0;
    return true;
  }

  /** On the roof of the car behind the coach, face to it: whoever was elsewhere on the train, or off it. */
  seat(): void {
    const { train: tr, player: pl } = this.g;
    const v = tr.vehicles[LIFT.stand]!;
    const deck = v.model.decks[0]!;
    tr.toWorld(v, _v.set(0, deck.y + 0.05, (deck.minZ + deck.maxZ) / 2), _w);
    pl.teleport(_w.x, _w.y, _w.z, v.yaw);
  }

  private callT = 0;
  private called = 0;
  /** In the coach the schoolteacher has them answer to their names, for as long as she holds it. */
  private roll(dt: number): void {
    if (this.called >= ROLL.length) return;
    this.callT -= dt;
    if (this.callT > 0) return;
    this.callT = this.called ? 3.6 : 4.4;
    for (const id of ROLL[this.called++]!) bus.emit('script', { key: 'say', value: id });
  }

  private knockT = 0;
  private told = 0;
  /** She will not let go: Sam has them all knock, and then he thinks of the caboose. */
  private knock(dt: number): void {
    this.knockT -= dt;
    if (this.knockT > 0) return;
    this.knockT = LIFT.knocks;
    bus.emit('music:hit', { id: 'ending_knock' });
    this.g.cam.shake(0.12);
    if (this.told < 2) bus.emit('script', { key: 'say', value: this.told++ ? '99.31' : '99.30' });
  }

  /** Torn open for the last time: from here it is the brass on the caboose. */
  private keep(): void {
    this.state = 'last';
    this.idle = 0;
    this.knockT = 0.9;
    this.told = 0;
    this.disarm();
  }

  /** The empty car has been rung. */
  ring(): void {
    if (this.state !== 'last') return;
    this.rung = true;
    this.letDown();
  }

  private readonly jaws: THREE.Vector3[] = Array.from({ length: 41 }, () => new THREE.Vector3());
  private readonly curve = new THREE.CatmullRomCurve3(Array.from({ length: 6 }, () => new THREE.Vector3()), false, 'centripetal');
  /** Her head over the rails with the caboose across her teeth; `up`: how high she has it; `fall`: how far she is gone. */
  private bite(foe: QueenFoe, up: number, fall: number, jaw: number, toss: number): void {
    const { train: tr } = this.g;
    const v = tr.vehicles[LIFT.caboose]!;
    const s = tr.s - v.off;
    const S = 1.45;
    const side = -LIFT.side;
    const drop = 34 * fall * fall;
    const p = this.curve.points;
    // from the hinge of her jaw back: out over the side, a high neck, and down into the river
    this.by(s, side * (5.2 + 9 * fall), RAIL_Y + 3.2 + up - drop, p[0]!);
    this.by(s + 1, side * (12 + 10 * fall), RAIL_Y + 6.5 + up - drop * 0.9, p[1]!);
    this.by(s + 4, side * (19 + 9 * fall), RAIL_Y + 5 + up * 0.6 - drop * 0.8, p[2]!);
    this.by(s + 8, side * (23 + 7 * fall), RAIL_Y - 5 - drop * 0.6, p[3]!);
    this.by(s + 11, side * 26, RIVER_Y - 8 - drop * 0.5, p[4]!);
    this.by(s + 12, side * 27, RIVER_Y - 70, p[5]!);
    this.curve.updateArcLengths();
    for (let i = 0; i < 41; i++) this.curve.getPoint(i / 40, this.jaws[i]!);
    layAlong((d, out) => alongRow(this.jaws, 41, d, out), S, this.body);
    foe.root.scale.setScalar(S);
    const { mesh } = foe.body;
    mesh.visible = true;
    mesh.updateWorldMatrix(true, false);
    for (const q of this.body) mesh.worldToLocal(q);
    foe.p.laid = this.body;
    foe.body.soak(RIVER_Y);
    foe.body.pose({ ...foe.p, laid: this.body, limp: fall, jaw, toss, look: 0 });
    // the car goes where her teeth go
    const a = v.aloft;
    a.up = up + 1.1 - drop;
    a.out = side * 9 * fall;
    a.roll = 0.16 * Math.sin(this.t * 2.3) * (1 - fall);
    a.turn = 0.12 * Math.sin(this.t * 1.7);
  }

  /** The drifter at the back of the car they stand on, their face to her. */
  private turnBack(): void {
    const { train: tr, player: pl } = this.g;
    const v = tr.vehicles[LIFT.stand]!;
    const deck = v.model.decks[0]!;
    tr.toWorld(v, _v.set(-0.35, deck.y + 0.05, deck.minZ + 1.6), _w);
    pl.placeUnchecked(_w.x, _w.y, _w.z);
    pl.yaw = v.yaw + Math.PI;
    pl.human.root.rotation.set(0, pl.yaw, 0);
  }

  private past = 0;
  /** The last blow of the game: one ball, into a car with nobody in it. */
  readonly finish: Finish = {
    boss: QUEEN, at: QUEEN_LAST, label: 'Fire', sub: 'There is nobody in it', sting: 'queen_finish',
    kill: SHOT.kill, end: SHOT.end,
    ready: () => this.rung,
    begin: () => {
      this.shot = -1;
      this.past = 0;
      this.g.combat.lend('iron');
      this.turnBack();
    },
    hold: (m, t, dt, _n, s) => {
      this.t += dt;
      const foe = m.body;
      if (!(foe instanceof QueenFoe)) return;
      this.turnBack();
      const up = 5.4 * ease(t, 0, 1.6) + 0.35 * Math.sin(this.t * 1.3);
      this.bite(foe, up, 0, 0.62 + 0.05 * Math.sin(this.t * 11), 0.12 * Math.sin(this.t * 2.1));
      this.aimed(s, 0, this.shot !== 0);
      this.shot = 0;
    },
    blow: (m, t, dt, _n, s) => {
      this.t += dt;
      const g = this.g;
      const foe = m.body;
      if (!(foe instanceof QueenFoe)) return;
      this.turnBack();
      const v = g.train.vehicles[LIFT.caboose]!;
      const fall = ease(t, SHOT.falls, SHOT.water + 0.2);
      this.bite(foe, 5.4, fall, 0.62 + 0.5 * ease(t, 0, 0.4), 0.9 * ease(t, SHOT.goes, 0.6) * (1 - 0.6 * fall));
      foe.body.eyeLight.value = 1 - ease(t, 0.6, 1.4);
      if (this.past === 0) {
        this.past = 1;
        g.player.anim.play('duel_draw');
        bus.emit('sfx', { name: 'shot_revolver' });
      }
      if (this.past === 1 && t >= SHOT.goes) {
        this.past = 2;
        v.node.visible = false;
        foe.head(_v);
        g.vfx.explosion(_v, 11);
        g.vfx.poof(_v, [0.95, 0.75, 0.5], 4);
        for (let i = 0; i < 3; i++) g.vfx.burst(_v, { n: 26, spread: 2, speed: [6, 22], dir: _w.set(0, 1, 0), cone: 1.5, life: [0.9, 2.2], size: [0.14, 0.6], color: i ? [0.5, 0.14, 0.09] : [1.6, 1.9, 2.5], gravity: 13 });
        bus.emit('sfx', { name: 'explosion', pos: { x: _v.x, y: _v.y, z: _v.z } });
        g.cam.shake(1);
        s.white();
      }
      if (this.past === 2 && t >= SHOT.water) {
        this.past = 3;
        g.cam.shake(0.8);
        for (let i = 0; i < 6; i++) {
          this.by(g.train.s - v.off + (i - 2.5) * 3, -LIFT.side * (13 + 2 * i), RIVER_Y, _v);
          g.vfx.queenWake(_v, true, 1);
          g.vfx.burst(_v, { shape: 'drop', n: 20, spread: 2, speed: [8, 19], dir: _w.set(0, 1, 0), cone: 0.5, life: [0.9, 1.8], size: [0.2, 0.6], color: [1.1, 1.6, 1.8], gravity: 14, alpha: 0.9 });
        }
      }
      this.aimed(s, t, false);
    },
    over: (m) => {
      this.g.combat.lend(null);
      this.g.player.anim.stop('duel_draw');
      if (m.body instanceof QueenFoe && m.dead) m.body.body.mesh.visible = false;
    },
  };

  /** Over their shoulder, down the last two cars, at her with the caboose in her teeth. */
  private aimed(s: Stage, t: number, cut: boolean): void {
    const { train: tr } = this.g;
    const v = tr.vehicles[LIFT.stand]!;
    const deck = v.model.decks[0]!;
    const back = ease(t, SHOT.falls, SHOT.end);
    tr.toWorld(v, _v.set(LIFT.side * 1.5, deck.y + 1.9 + back, deck.minZ + 4.9), this.from);
    const c = tr.vehicles[LIFT.caboose]!;
    this.by(tr.s - c.off, -LIFT.side * (2.5 + 5 * back), RAIL_Y + 7.2 - 7 * back, this.to);
    s.look(this.from, this.to, 46, 72, cut);
  }

  /** She lets it down, and it is a coach on its rails again. */
  letDown(): void {
    this.disarm();
    if (this.state !== 'off') this.state = 'let';
  }

  /** At once, whatever was going on: a death, a load, the end of the hunt. */
  end(): void {
    this.state = 'off';
    if (!this.g.train.vehicles[LIFT.coach]) return;
    this.rung = false;
    const last = this.g.train.vehicles[LIFT.caboose];
    if (last) {
      Object.assign(last.aloft, { up: 0, out: 0, turn: 0, roll: 0 });
      last.node.visible = true;
    }
    this.up = this.drag = this.show = 0;
    this.hang();
    this.disarm();
    if (this.mark) {
      this.mark.removeFromParent();
      this.mark.geometry.dispose();
      (this.mark.material as THREE.Material).dispose();
      this.mark = null;
    }
    this.tail?.dispose();
    this.tail = null;
  }
}
