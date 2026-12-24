// The first sight of the Silver Queen, fourteen seconds of it, once.
//
// The train is out of the tunnel and runs beside the river, quietly. Something
// swells along the water, from the last car to the first. She breaks out behind
// the coach, climbs the bank and runs up along the cars, and goes on coming: the
// lens rides back along her with the lit windows below for the measure, until one
// sees that she is as long as the train. Then the name.
//
// She is drawn half as big again here as she fights (SIGHT.size): in the fight
// only her neck is ever out of the ground, and nobody can hold the two together.
import * as THREE from 'three';
import { count, pitch } from '../chars/queenShell';
import { layAlong } from '../chars/queenBody';
import { bus } from '../core/events';
import { RAIL_Y, RIVER_Y } from '../world/layout';
import type { Intro, Stage } from './boss-stage';
import type { Game } from './game';
import type { Mob } from './mobs/mob';
import { QueenFoe } from './mobs/queen-foe';
import { QUEEN } from './queen-logic';

export const SIGHT = {
  /** The head of the train here when it begins, m along the line; and how fast it goes then, m/s. */
  from: 413,
  speed: 6,
  /** Not begun later than this: the tunnel is at 532. */
  latest: 426,
  /** How much bigger than in the fight. */
  size: 1.5,
  /** Where her road leaves the river, m along the line, and how long the climb is. */
  out: 380,
  climb: 26,
  /** How far off the rails (to the right, where the river is) she swims, and runs. */
  swims: -25,
  runs: -12,
  /** Seconds: she breaks the water, the lens turns back along her, the poster (the music's hit). */
  breaks: 2.6,
  back: 4.6,
  hit: 10,
  long: 14,
  /** Her head is this far along the line when it breaks the water, and beside the engine at the hit. */
  first: 380,
  last: 467,
  /** The lens of the poster stands by the line here, and goes back before the train: 19 m, and the stone of the tunnel's mouth is at 526 (it went into it, and her name stood on a wall). */
  poster: 504,
} as const;

const ease = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const _p: [number, number, number] = [0, 0, 0];
const _t: [number, number, number] = [0, 0, 0];

/** 0 to 1 at an uneven pace: a third as fast at four tenths of the way. */
const lingers = (u: number): number => u - (0.66 / (2 * Math.PI)) * (Math.sin(2 * Math.PI * (u - 0.42)) + Math.sin(2 * Math.PI * 0.42));

/** How far along the line her head is at `t`. */
export function headAt(t: number): number {
  const { breaks, hit, first, last } = SIGHT;
  const v = (last - first) / (hit - breaks);
  // (with the train at the end: she has caught it)
  return t < hit ? first + (t - breaks) * v : last + (t - hit) * SIGHT.speed;
}

/** Her road: how far off the rails and how high she is at `s` along the line. It stands still, and she runs through it. */
export function road(s: number, out = { lat: 0, y: 0 }): { lat: number; y: number } {
  const { swims, runs, climb } = SIGHT;
  const up = ease(s, SIGHT.out - climb * 0.35, SIGHT.out + climb * 0.65);
  const wave = 0.5 - 0.5 * Math.cos(((s - SIGHT.out - 6) / 27) * Math.PI * 2);
  out.lat = mix(swims, runs, up) + 1.3 * Math.sin(s / 7.5) * up;
  // (swimming, her back is just out of the water)
  out.y = mix(RIVER_Y - 3.9 + 0.9 * Math.sin(s / 4.2), RAIL_Y + 0.6 + 7.4 * wave, up);
  return out;
}

/** Where the lens of the poster is at `t`: along the line, off it, and how high. */
export function posterAt(t: number): { s: number; lat: number; y: number } {
  const u = (t - SIGHT.hit) / (SIGHT.long - SIGHT.hit);
  return { s: SIGHT.poster + 0.8 * SIGHT.speed * (t - SIGHT.hit), lat: -4.3, y: RAIL_Y + 1.8 - 0.3 * u };
}

export class QueenSight implements Intro {
  readonly boss = QUEEN;
  readonly name = 'The Silver Queen';
  readonly sub = 'As long as the train';
  readonly long = SIGHT.long;
  readonly named = SIGHT.hit + 0.5;
  private readonly at = Array.from({ length: count }, () => new THREE.Vector3());
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly r = { lat: 0, y: 0 };
  private shot = -1;
  private wake = 0;
  private roared = 0;

  constructor(private readonly g: Game) {}

  /** Is the train where it can be played? */
  ready(): boolean {
    const { train } = this.g;
    return !!train.riding && train.s >= SIGHT.from && train.s < SIGHT.latest;
  }

  begin(m: Mob): void {
    this.shot = -1;
    this.roared = 0;
    this.wake = 0;
    const foe = m.body;
    if (foe instanceof QueenFoe) foe.root.scale.setScalar(SIGHT.size);
    this.g.combat.lend('bare');
    bus.emit('music:hit', { id: 'ending_sight' });
  }

  /** A point by the line: `s` along it, `lat` off it (+ to the train's left), `y` up. */
  private by(s: number, lat: number, y: number, out: THREE.Vector3): THREE.Vector3 {
    const { path } = this.g.train;
    const L = path.length;
    const w = ((s % L) + L) % L;
    path.at(w, _p);
    path.tangent(w, _t);
    const l = Math.hypot(_t[0], _t[2]) || 1;
    return out.set(_p[0] + (_t[2] / l) * lat, y, _p[2] - (_t[0] / l) * lat);
  }

  frame(m: Mob, t: number, dt: number, stage: Stage): void {
    const g = this.g;
    const foe = m.body;
    if (!(foe instanceof QueenFoe)) return;
    const head = headAt(t);
    const { mesh } = foe.body;
    const S = SIGHT;
    // ---- she
    mesh.visible = true;
    if (mesh.visible) {
      // at the end her neck stands up beside the engine, and she looks along the train
      const rear = ease(t, S.hit - 1.6, S.hit + 0.6);
      layAlong((d, out) => {
        const s = head - d;
        const at = road(s, this.r);
        const up = rear * (1 - ease(d, 2, 34));
        return this.by(s + 7 * up, at.lat + 1.5 * up, at.y + 9.5 * up * up + 2 * (1 - rear) * (1 - ease(d, 0, 12)), out);
      }, S.size, this.at);
      mesh.updateWorldMatrix(true, false);
      for (const p of this.at) mesh.worldToLocal(p);
      const roar = ease(t, S.hit - 0.1, S.hit + 0.5) * (1 - ease(t, S.long - 1.4, S.long - 0.5));
      foe.body.soak(RIVER_Y);
      foe.p.laid = this.at;
      foe.body.pose({ ...foe.p, laid: this.at, t: foe.p.t, limp: 0, jaw: 0.12 + 0.85 * roar, toss: -0.75 * rear + 0.2 * roar, look: 0 });
      foe.body.lod(this.at[0]!.distanceTo(mesh.worldToLocal(this.v.copy(g.gfx.camera.position))) * S.size);
    }
    // ---- the water, and what the bank is made of
    this.wake -= dt;
    if (this.wake <= 0) {
      this.wake = 0.05;
      // the wash of her back, from the last car on, before anything else of her is seen
      if (t < S.breaks + 1) {
        for (let i = 0; i < 3; i++) {
          this.by(head - 1 - Math.random() * 26, S.swims + (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random()), RIVER_Y, this.v);
          g.vfx.ring(this.v, 0.8, 4.5, 0.9, [1.25, 1.63, 1.84]);
          g.vfx.burst(this.v, { shape: 'drop', n: 5, speed: [2, 6], up: 3, spread: 1.2, life: [0.4, 0.9], size: [0.2, 0.5], color: [1.2, 1.7, 1.9], gravity: 12, alpha: 0.85 });
        }
      }
      if (mesh.visible && foe.body.wakeAt(this.v, RIVER_Y, t * 19)) g.vfx.queenWake(this.v, true, 1, undefined, foe.body.breach);
      if (t > S.breaks + 0.6) {
        for (let k = 0; k < 2; k++) {
          const s = head - Math.random() * Math.min(70, Math.max(1, head - S.out - 12));
          const at = road(s, this.r);
          if (at.y < RAIL_Y + 3) g.vfx.dust(this.by(s, at.lat + (Math.random() - 0.5) * 4, at.y - 2.4, this.v), 2.4);
        }
      }
    }
    if (t >= S.breaks && this.roared === 0) {
      this.roared = 1;
      g.cam.shake(0.5);
      g.sound.cue('queen_roar', this.by(S.first, S.swims, RIVER_Y, this.v).clone(), 0.7);
    }
    if (t >= S.hit && this.roared === 1) {
      this.roared = 2;
      g.cam.shake(0.8);
      stage.white();
      g.sound.cue('queen_roar', this.by(head, S.runs, RAIL_Y + 10, this.v).clone(), 1.4);
    }
    // ---- the lens
    const s = g.train.s;
    const n = t < S.breaks ? 0 : t < S.hit ? 1 : 2;
    const cut = n !== this.shot;
    this.shot = n;
    if (n === 0) {
      // over the cars, the river beside them
      this.by(s - 92, 9, RAIL_Y + 15, this.from);
      this.by(s - 34, -10, RAIL_Y - 2, this.to);
      stage.look(this.from, this.to, 46, 62, cut);
    } else if (n === 1) {
      // with her head as far as the coach, and then back along her, car after car, while she goes on coming
      // (slowest at the coach: the faces at its windows, and her behind them)
      const go = lingers(ease(t, S.back, S.hit - 0.2));
      const by = t < S.back ? mix(head - 2, s - 30, ease(t, S.breaks, S.back)) : s - mix(30, 76, go);
      this.by(by - 5, 9.5, RAIL_Y + 7.2, this.from);
      this.by(by + 4, -9, RAIL_Y + 3.6, this.to);
      stage.look(this.from, this.to, 54, 74, cut);
    } else {
      // from before the engine: the train on one side of the picture, all of her on the other
      const u = (t - S.hit) / (S.long - S.hit);
      // (the lens goes back before them, so that all of her head stays in the picture while the name is on it)
      const l = posterAt(t);
      this.by(l.s, l.lat, l.y, this.from);
      this.by(s - 4, -6, RAIL_Y + 8.6 + 0.6 * u, this.to);
      stage.look(this.from, this.to, 54, 78, cut);
    }
  }

  over(m: Mob): void {
    this.g.combat.lend(null);
    const foe = m.body;
    if (!(foe instanceof QueenFoe)) return;
    foe.p.laid = null;
    foe.root.scale.setScalar(1);
    foe.p.look = 0;
    foe.p.toss = 0;
  }
}

/** Metres of her there are, drawn that big. */
export const sightLength = (): number => (count - 1) * pitch * SIGHT.size;
