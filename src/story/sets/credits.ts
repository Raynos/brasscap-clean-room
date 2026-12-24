// Everybody is home, and somebody has walked down the street to see it: the
// names of the book go up over it, and what the game is made with (credits.ts).
import * as THREE from 'three';
import { heardFrom } from '../../game/train-call';
import { atmo } from '../../render/atmosphere';
import { CREDITS } from '../credits';
import { SceneSet } from './set';

const _v = new THREE.Vector3();
/** The last of the evening: the sun is off the roofs, and what is lit is lit by somebody. */
const DUSK = { exposure: 0.95, bloom: 0.5, sun: [1.35, 0.62, 0.5], sky: [0.3, 0.33, 0.8], ground: [0.22, 0.17, 0.3] } as const;
/** The line, below the edge, where it comes nearest to the town. */
const BELOW = { x: 262, y: 24, z: 212 } as const;
/** Five kitchens: the pots of their chimneys. */
const POTS = [[212.6, 257.6, 58], [212.6, 261.4, 45.5], [212.4, 257.4, 89.5], [246.4, 262, 75.2], [251, 257.2, 37.5]] as const;
const UP = new THREE.Vector3(0.1, 1, -0.06);
type P3 = [number, number, number];

export class CreditsSet extends SceneSet {
  private tolled = false;
  private called = false;
  private puff = 0;
  private shut = false;
  private day!: { exposure: number; bloom: number; sun: P3; sky: P3; ground: P3 };

  enter(): void {
    // (its shot is laid in metres of the world)
    this.space('world', 0, 0, 0, 0);
    this.g.rpg.town.peopled(7);
    this.after(() => {
      this.st.page.credits(null);
      // (whoever has seen it to its end gets up out of the black on Main Street)
      this.st.page.black(0, 1.8);
    });
    const { exposure, bloom } = this.g.gfx.fx;
    const [sun, sky, ground] = [atmo.uSunCol, atmo.uSkyCol, atmo.uGroundCol].map((u) => u.value.toArray() as P3) as [P3, P3, P3];
    this.day = { exposure, bloom, sun, sky, ground };
  }

  update(t: number): void {
    this.st.page.credits(Math.max(0, Math.min(1, (t - CREDITS.up) / (CREDITS.down - CREDITS.up))), this.st.name);
    // the light goes while they are read
    const k = THREE.MathUtils.smoothstep(t, 4, CREDITS.down - 6);
    const mix = (a: P3, b: readonly number[]): P3 => [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * k) as P3;
    const { day } = this;
    this.grade({
      exposure: day.exposure + (DUSK.exposure - day.exposure) * k, bloom: day.bloom + (DUSK.bloom - day.bloom) * k,
      sun: mix(day.sun, DUSK.sun), sky: mix(day.sky, DUSK.sky), ground: mix(day.ground, DUSK.ground),
    });
    // supper is on
    if (t - this.puff > 1) this.puff = t;
    for (; this.puff < t; this.puff += 0.09) {
      const pot = POTS[Math.floor(this.puff / 0.09) % POTS.length]!;
      this.g.vfx.burst(_v.set(pot[0], pot[1], pot[2]), { shape: 'steam', n: 1, speed: [0.8, 1.2], dir: UP, cone: 0.12, life: [5, 7], size: [0.3, 0.45], grow: 4.5, color: [0.62, 0.55, 0.66], alpha: 0.3, drag: 0.12, gravity: -0.12 });
    }
    // from down there, and nothing after it
    if (t >= CREDITS.four && !this.called) {
      this.called = true;
      this.st.signal(heardFrom(new THREE.Vector3(), BELOW, this.g.gfx.camera.position));
    }
    if (t >= CREDITS.black && !this.shut) {
      this.shut = true;
      this.st.page.black(1, 1.4);
    }
    // the bell, once, with the last of the names
    if (t >= CREDITS.down - 8 && !this.tolled) {
      this.tolled = true;
      this.g.sound.cue('bell_toll', _v.set(240, 262, 60));
    }
  }
}
