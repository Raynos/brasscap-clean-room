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
import type { Intro, Stage } from './boss-stage';
import type { Game } from './game';
import type { Mob } from './mobs/mob';
import { QueenFoe } from './mobs/queen-foe';
import { QUEEN } from './queen-logic';
import type { Vehicle } from './train';

export const LIFT = {
  /** The coach, and the car the drifter fights from behind it. */
  coach: 4,
  stand: 5,
  /** Where along the line the coach stops: the middle of the second trestle. */
  over: 342,
  /** Metres before the stop where she is seen across the rails. */
  seen: 24,
  /** How high the coach hangs with 3, 2, 1 and 0 grips left, m; and how far out and round for every metre up. */
  high: [2.2, 4.2, 6.6, 9] as const,
  out: 0.5,
  turn: 0.045,
  /** To the right of the train, where the sun is; her head is on the other side. */
  side: -1 as -1 | 1,
  size: 1.2,
  /** How often she goes round it. */
  turns: 1.4,
  /** Hits to tear a grip open, and seconds before the next can be. */
  hits: 5,
  next: 1.6,
  /** The picture of it: the lens on the rails, on her tail coming, on the coach going up; seconds. */
  round: 3.4,
  lifts: 6.6,
  under: 8.2,
  long: 13,
} as const;

const ease = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _p: [number, number, number] = [0, 0, 0];
const _t: [number, number, number] = [0, 0, 0];

/** The line her tail lies on, from the tip: round the coach, off its outer side, and down into the river. In the coach's own frame. */
export function coil(out: THREE.Vector3[], open: number, down: number): number {
  const { size, turns, side } = LIFT;
  const step = 0.7;
  let a = Math.PI / 2 - Math.PI * 2 * turns;
  let z = -3.9;
  let n = 0;
  const put = (x: number, y: number, zz: number): void => {
    (out[n++] ??= new THREE.Vector3()).set(x, y, zz);
  };
  while (a < Math.PI / 2) {
    const thick = thickAt(n * step, size);
    const r = (1.95 + thick * 0.92) * (1 + open);
    put(side * r * Math.sin(a), 2.55 + r * Math.cos(a), z);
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
  /** off: she has not got it. turn: it is being shown. held: the fight for it. let: it is on its way down. */
  state: 'off' | 'turn' | 'held' | 'let' = 'off';
  /** Grips left. */
  grips = 3;
  private struck = 0;
  private waitT = 0;
  private up = 0;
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
    a.up = this.up + 0.22 * sway * Math.sin(this.t * 0.9);
    a.out = LIFT.side * LIFT.out * this.up;
    a.turn = -LIFT.side * LIFT.turn * this.up;
    a.roll = sway * (0.05 * Math.sin(this.t * 0.7) + LIFT.side * -0.06);
    if (this.up < 0.02) a.up = a.out = a.turn = a.roll = 0;
  }

  private bring(foe: QueenFoe): QueenTail {
    if (!this.tail) {
      this.tail = new QueenTail(foe.body, LIFT.size);
      this.g.gfx.scene.add(this.tail.mesh);
      this.mark = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 1.5, 0.3), transparent: true, opacity: 0.85, depthWrite: false }));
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
      this.grips = 3;
      this.up = 0;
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
      this.up = LIFT.high[3];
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
    this.open = 0.9 * (1 - ease(t, L.lifts - 1.3, L.lifts - 0.2));
    const go = ease(t, L.lifts, L.long - 1);
    this.up = L.high[3] * go;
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
      // from out over the river, on the side she comes up: the lit windows, and her round them
      this.by(L.over - 11 + (t - L.round) * 0.7, L.side * 17, RAIL_Y + 2.2, this.from);
      this.by(L.over, L.side * 1, RAIL_Y + 2.4 + this.up * 0.4, this.to);
      stage.look(this.from, this.to, 48, 70, cut);
    } else {
      // from below: the coach against the sky
      const u = (t - L.under) / (L.long - L.under);
      this.by(L.over - 17 + u * 2, L.side * 7.5, RAIL_Y - 1.4, this.from);
      this.to.copy(c.position);
      this.to.y += 1.4;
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
    for (const d of [24, 16.5, 10]) {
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
    g.vfx.burst(at.pos, { shape: 'drop', n: 14, speed: [4, 11], up: 2, life: [0.3, 0.7], size: [0.08, 0.2], color: [1.6, 2.2, 3], gravity: 13 });
    g.sound.cue('knock_iron', at.pos, 0.8);
    if (this.struck < LIFT.hits) return;
    g.combat.gongs.delete(this.spots[3 - this.grips]!);
    this.grips--;
    this.struck = 0;
    this.waitT = LIFT.next;
    g.cam.shake(0.7);
    g.hitstop(0.08);
    g.sound.cue('queen_roar', at.pos, 1);
    bus.emit('script', { key: 'queen:grip', value: this.grips });
  }

  /** Every frame of the fight after the turn. */
  update(dt: number, m: Mob): void {
    if (this.state !== 'held' && this.state !== 'let') return;
    const foe = m.body;
    if (!(foe instanceof QueenFoe)) return;
    this.t += dt;
    const want = this.state === 'let' ? 0 : LIFT.high[this.grips]!;
    // (it drops as if let slip, and is caught)
    this.up += (want - this.up) * (1 - Math.exp(-dt * (this.state === 'let' ? 1.6 : 3.4)));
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
        this.mark.position.copy(now.pos);
        this.mark.scale.setScalar(0.85 + 0.2 * Math.sin(this.t * 7) + 0.09 * this.struck);
      }
    }
    if (this.state === 'let' && this.up < 0.03) this.end();
  }

  /** She lets it down, and it is a coach on its rails again. */
  letDown(): void {
    this.disarm();
    if (this.state !== 'off') this.state = 'let';
  }

  /** At once, whatever was going on: a death, a load, the end of the hunt. */
  end(): void {
    this.state = 'off';
    this.up = 0;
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
