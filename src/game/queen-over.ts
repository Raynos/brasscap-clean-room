// She goes over them. Driven off at the mouth of the bore she does not go under
// the train but across it, from one side to the other. Her head goes a hand above
// the hat; the rest of her stands over the next car as an arch, both ends of it in
// the ground, with the roof and the lit windows under it to measure her by. It hurts
// nobody. The lamps in the coach go out as she passes and come back by ones.
import * as THREE from 'three';
import { layAlong } from '../chars/queenBody';
import { count } from '../chars/queenShell';
import { RAIL_Y } from '../world/layout';
import type { Game } from './game';
import type { Mob } from './mobs/mob';
import { QueenFoe } from './mobs/queen-foe';

export const OVER = {
  /** How fast she goes, m/s, and how far out on either side she leaves the ground and comes down, m. */
  speed: 27,
  far: 21,
  /** How big she is drawn, and the middle of her over the rail at the highest, m: a roof is 4.1, a hat on it 6.1. */
  size: 1,
  high: 9.2,
  /** Metres across the line from her nose to the last of her tail that one sees: she is longer, and most of an arch is up and down. */
  long: 44,
  /** How far up the train of them her head crosses, and the rest of her, m. */
  lead: [2.5, 11],
  /** Seconds before she is over them that they hear her. */
  heard: 0.8,
} as const;

/** How long it lasts, s: from the first of her out of the ground to the last of her in it. */
export const overFor = (OVER.far * 2 + OVER.long) / OVER.speed;

/** How high the middle of her is over the rail, `x` metres from the middle of the train. */
export const arch = (x: number): number => OVER.high - (OVER.high + 5) * (Math.abs(x) / OVER.far) ** 2.4;

/** How far up the train of them she crosses, with her nose `head` metres past the middle of it. */
export const leadAt = (head: number): number => OVER.lead[0] + (OVER.lead[1] - OVER.lead[0]) * THREE.MathUtils.smoothstep(head, -3, 20);

const _p: [number, number, number] = [0, 0, 0];
const _t: [number, number, number] = [0, 0, 0];
const _v = new THREE.Vector3();
const _d = new THREE.Vector3(0, -1, 0);

export class QueenOver {
  private t = -1;
  private side: 1 | -1 = 1;
  private along = 0;
  private said = 0;
  private dust = 0;
  /** Under the top of the arch, where the lamps she swallows still light her: for the light that goes with her. */
  readonly under = new THREE.Vector3();
  /** Where her tail is, in the world: the last of it with any thickness. */
  private readonly end = new THREE.Vector3();
  private readonly body = Array.from({ length: count }, () => new THREE.Vector3());

  constructor(private readonly g: Game) {}

  get on(): boolean {
    return this.t >= 0;
  }

  /** Over the place `along` metres behind the head of the train, from the side she is on. */
  start(along: number, side: 1 | -1): void {
    this.t = 0;
    this.along = along;
    this.side = side;
    this.said = 0;
  }

  stop(m: Mob | null): void {
    if (this.t < 0) return;
    this.t = -1;
    if (m?.body instanceof QueenFoe) {
      m.body.p.laid = null;
      m.body.root.scale.setScalar(1);
    }
  }

  /** After the foes have moved: she is laid by hand, and nobody's to shoot at while she is. */
  update(dt: number, m: Mob): void {
    if (this.t < 0) return;
    const { g } = this;
    const foe = m.body;
    this.t += dt;
    if (!(foe instanceof QueenFoe) || this.t > overFor) return this.stop(m);
    const path = g.train.path;
    const L = path.length;
    const head = -OVER.far + this.t * OVER.speed;
    const line = (d: number, out: THREE.Vector3): THREE.Vector3 => {
      const x = head - d;
      // (a little down the train as she goes, and never in a straight line)
      const s = g.train.s - this.along + leadAt(head) + 0.1 * x + 1.3 * Math.sin(x * 0.17);
      path.at(((s % L) + L) % L, _p);
      path.tangent(((s % L) + L) % L, _t);
      const l = Math.hypot(_t[0], _t[2]) || 1;
      const lat = -this.side * x;
      return out.set(_p[0] + (_t[2] / l) * lat, RAIL_Y + arch(x), _p[2] - (_t[0] / l) * lat);
    };
    layAlong(line, OVER.size, this.body);
    this.end.copy(this.body[count - 5]!);
    foe.root.scale.setScalar(OVER.size);
    const { mesh } = foe.body;
    mesh.visible = true;
    mesh.updateWorldMatrix(true, false);
    for (const q of this.body) mesh.worldToLocal(q);
    foe.p.laid = this.body;
    foe.body.pose({ ...foe.p, laid: this.body, limp: 0, jaw: 0.5, toss: 0, look: 0 });
    // ---- heard first; then the whole train feels her
    if (this.said === 0 && head > -OVER.heard * OVER.speed) {
      this.said = 1;
      g.sound.cue('queen_roar', line(0, _v).clone(), 1.2);
    }
    // (a hand that is still has the view turned to where she comes from, and up along her as she goes over)
    // (her head; then the arch of her, along the roofs; then the end of her tail, down into the ground)
    const tail = head - OVER.long;
    const eye = g.gfx.camera.position;
    let pitch = 0.16;
    if (head < -3) pitch = Math.min(0.5, Math.max(0.05, Math.atan2(line(0, _v).sub(eye).y, Math.hypot(_v.x, _v.z))));
    else if (tail < -10) {
      path.at((((g.train.s - this.along + 14) % L) + L) % L, _p);
      _v.set(_p[0] - eye.x, 0, _p[2] - eye.z);
    } else if (this.end.y < RAIL_Y - 1.5) {
      // (all of her is in the ground: up the train and over to the side she comes out on next, and not at the empty place)
      path.at((((g.train.s - this.along + 12) % L) + L) % L, _p);
      path.tangent((((g.train.s - this.along + 12) % L) + L) % L, _t);
      const l = Math.hypot(_t[0], _t[2]) || 1;
      _v.set(_p[0] + (_t[2] / l) * 9 * this.side - eye.x, 0, _p[2] - (_t[0] / l) * 9 * this.side - eye.z);
      pitch = 0;
    } else pitch = Math.max(-0.4, Math.min(0.3, Math.atan2(_v.copy(this.end).sub(eye).y, Math.hypot(_v.x, _v.z))));
    g.cam.director.follow('boss', Math.atan2(_v.x, _v.z), 5.5, dt, { pitch, after: 0.3 });
    line(head, this.under).y -= 4;
    if (this.said === 1 && head > -3) {
      this.said = 2;
      // (they duck: nobody has to be told to)
      g.cam.kick(-0.16);
      g.cam.shake(0.9);
      g.sound.cue('queen_plates', g.player.pos, 1.2);
    }
    if (head > 0 && head - OVER.long < 0) g.cam.shake(0.035);
    if ((this.dust -= dt) > 0) return;
    this.dust = 0.09;
    // (silver runs off her onto the roof)
    if (head > 3 && tail < -3) {
      line(head - (Math.random() * 12 - 6), _v).y -= 3;
      g.vfx.burst(_v, { shape: 'drop', n: 3, spread: 0.6, speed: [0.5, 2], dir: _d, cone: 0.5, life: [0.4, 0.8], size: [0.08, 0.22], color: [1.5, 1.75, 2.1], gravity: 16 });
    }
    for (const x of [-OVER.far * 0.86, OVER.far * 0.86]) if (head > x && head - OVER.long < x) {
      line(head - x, _v);
      g.vfx.poof(_v, [0.9, 0.6, 0.4], 3);
    }
  }
}
