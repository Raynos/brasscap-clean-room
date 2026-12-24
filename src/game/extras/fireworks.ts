// A crate of rockets by the town board. Lit, it goes up over Main Street for most of a minute: thrown sparks and a flash for
// each, out of the pool of sparks the game has already, so a sky full of it is no draw more than a gunfight. It frightens
// nobody (it is not told as a shot) and hurts nobody.
import * as THREE from 'three';
import type { Game } from '../game';

type Rgb = [number, number, number];
/** Gold, red, green, blue, violet, white: brighter than the evening sky they stand against. */
const COLOURS: readonly Rgb[] = [[7, 4.2, 1], [7, 1.1, 0.8], [1.2, 5.5, 1.8], [1.4, 2.6, 7.5], [5.2, 1.6, 6.8], [6, 5.6, 5]];

interface Rocket {
  /** Seconds from the match to its leaving, and in the air to its burst. */
  at: number;
  fuse: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  col: number;
  big: boolean;
  trail: number;
}

/** What goes up and when: one by one, then in pairs, then all that is left at once. They lean out over Main Street, to the north, so that
 * whoever lights the fuse has them before the eye over the roofs and not on top of the hat. The same every time but for the wind. */
export function programme(at: { x: number; y: number; z: number }): Omit<Rocket, 'trail'>[] {
  const out: Omit<Rocket, 'trail'>[] = [];
  const add = (t: number, i: number, big = false): void => {
    out.push({ at: t, fuse: 1.15 + (i % 3) * 0.18, from: new THREE.Vector3(at.x, at.y + 0.5, at.z), to: new THREE.Vector3(at.x + (((i * 7) % 11) / 10 - 0.5) * 32, at.y + 19 + ((i * 5) % 12), at.z - 30 - ((i * 4) % 9) * 2), col: i % COLOURS.length, big });
  };
  let t = 2.2, i = 0;
  for (; i < 7; i++, t += 2.6) add(t, i);
  for (let k = 0; k < 6; k++, t += 2.2) {
    add(t, i++);
    add(t + 0.35, i++);
  }
  for (let k = 0; k < 9; k++) add(t + 1 + k * 0.33, i++, k === 8);
  return out;
}

export class Fireworks {
  private live: Rocket[] = [];
  private t = 0;
  private readonly p = new THREE.Vector3();
  private readonly down = new THREE.Vector3(0, -1, 0);

  constructor(private readonly g: Game, private readonly at: THREE.Vector3) {}

  get going(): boolean {
    return this.live.length > 0;
  }

  light(): void {
    if (this.going) return;
    this.t = 0;
    this.live = programme(this.at).map((r) => ({ ...r, trail: 0 }));
    this.g.sound.cue('fuse_light', this.at, 0.8);
  }

  update(dt: number): void {
    if (!this.going) return;
    const g = this.g;
    this.t += dt;
    // (out of the street, or in a fight, the rest of the crate stays unlit)
    if (g.player.pos.distanceToSquared(this.at) > 160 ** 2 || g.mobs.inCombat > 0) {
      this.live.length = 0;
      return;
    }
    for (const r of this.live) {
      const u = (this.t - r.at) / r.fuse;
      if (u < 0) continue;
      if (r.trail === 0) g.sound.cue('lariat_throw', r.from, 0.8);
      if (u >= 1) {
        this.burst(r);
        r.trail = -1;
        continue;
      }
      // up fast and slowing, a thread of sparks behind
      r.trail += dt;
      this.p.lerpVectors(r.from, r.to, 1 - (1 - u) ** 2);
      g.vfx.burst(this.p, { shape: 'spark', n: 1, speed: [0.5, 2], dir: this.down, cone: 0.4, life: [0.3, 0.6], size: [0.5, 0.9], color: [7, 4, 1], add: true, gravity: 3 });
    }
    this.live = this.live.filter((r) => r.trail >= 0);
  }

  private burst(r: Rocket): void {
    const g = this.g, c = COLOURS[r.col]!, k = r.big ? 1.6 : 1;
    g.vfx.burst(r.to, { shape: 'spark', n: r.big ? 90 : 64, speed: [13 * k, 18 * k], life: [1.3, 2.2], size: [1.5, 2.6], color: c, vary: 0.3, add: true, gravity: 3.2, drag: 1.1 });
    g.vfx.burst(r.to, { shape: 'spark', n: 16, speed: [4 * k, 8 * k], life: [1.4, 2.4], size: [1.1, 1.9], color: COLOURS[(r.col + 1) % COLOURS.length]!, add: true, gravity: 2.4, drag: 0.8 });
    g.vfx.star(r.to, { n: 8, r: 3.2 * k, w: 0.3, life: 0.14, c0: [8, 7, 5], c1: c, add: true });
    g.sound.cue('explosion_far', r.to, r.big ? 1 : 0.6);
  }
}
