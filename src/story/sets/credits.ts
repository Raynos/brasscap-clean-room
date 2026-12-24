// Everybody is home, and somebody has walked down the street to see it: the
// names of the book go up over it, and what the game is made with (credits.ts).
import * as THREE from 'three';
import { heardFrom } from '../../game/train-call';
import { atmo } from '../../render/atmosphere';
import { lights } from '../../render/lit';
import { CREDITS } from '../credits';
import { glow } from './hand';
import { SceneSet } from './set';

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
/** The last of the evening: the sun is off the roofs, and what is lit is lit by somebody. */
const DUSK = { exposure: 0.36, bloom: 0.9, eye: 1, fog: 0.0002, lamps: 4, glow: 4, day: 0.2, sun: [0.3, 0.16, 0.27], sky: [0.23, 0.25, 0.74], ground: [0.13, 0.1, 0.24] };
/** The line, below the edge, where it comes nearest to the town. */
const BELOW = { x: 262, y: 24, z: 212 } as const;
/** Five kitchens: the pots of their chimneys. */
const POTS = [[212.6, 257.6, 58], [212.6, 261.4, 45.5], [212.4, 257.4, 89.5], [246.4, 262, 75.2], [251, 257.2, 37.5]] as const;
const UP = new THREE.Vector3(0.1, 1, -0.06);
type P3 = [number, number, number];

/** What is lit, as it is seen from far: a warm point at every lamp, no smaller than an eye finds. */
class Glows {
  readonly mesh: THREE.InstancedMesh;
  private readonly look = new THREE.MeshBasicMaterial({ map: glow(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  constructor(readonly at: readonly THREE.Vector3[]) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.look, at.length);
    this.mesh.frustumCulled = false;
  }
  face(cam: THREE.Camera, k: number): void {
    this.look.color.setRGB(1, 0.5, 0.17).multiplyScalar(k);
    this.mesh.visible = k > 0.01;
    this.at.forEach((p, i) => {
      const d = p.distanceTo(cam.position);
      // (a little toward the lens, out of its own glass)
      _w.copy(cam.position).sub(p).multiplyScalar(0.5 / Math.max(1, d)).add(p);
      this.mesh.setMatrixAt(i, _m.compose(_w, cam.quaternion, _s.setScalar(Math.max(1.1, d * 0.014))));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class CreditsSet extends SceneSet {
  private tolled = false;
  private called = false;
  private puff = 0;
  private shut = false;
  private day!: { exposure: number; bloom: number; fog: number; sun: P3; sky: P3; ground: P3 };
  /** (on the object, so that a check can turn it) */
  private readonly dusk = { ...DUSK };
  private lit!: (k: number) => void;
  /** The one that throws the shadows, and how strong it was. */
  private sun: THREE.DirectionalLight | undefined;
  private sunWas = 0;
  private glows!: Glows;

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
    this.day = { exposure, bloom, fog: atmo.uFogDensity.value, sun, sky, ground };
    this.sun = this.g.gfx.scene.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight && o.castShadow) as THREE.DirectionalLight | undefined;
    if (this.sun) {
      this.sunWas = this.sun.intensity;
      this.after(() => (this.sun!.intensity = this.sunWas));
    }
    this.lit = this.worldLamps(_v.set(228, 252, 80), 110);
    this.glows = new Glows(lights.lights.filter((l) => l.ttl === Infinity && !l.moves && l.radius <= 22 && l.intensity > 0 && l.color.r > l.color.b).map((l) => l.pos));
    this.add(this.glows.mesh);
  }

  update(t: number): void {
    this.st.page.credits(Math.max(0, Math.min(1, (t - CREDITS.up) / (CREDITS.down - CREDITS.up))), this.st.name);
    // the light goes while they are read
    const k = THREE.MathUtils.smoothstep(t, 4, CREDITS.down - 6);
    const mix = (a: P3, b: readonly number[]): P3 => [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * k) as P3;
    const { day, dusk } = this;
    const to = (a: number, b: number): number => a + (b - a) * k;
    this.grade({
      exposure: to(day.exposure, dusk.exposure), bloom: to(day.bloom, dusk.bloom), eye: dusk.eye, fog: to(day.fog, dusk.fog),
      sun: mix(day.sun, dusk.sun), sky: mix(day.sky, dusk.sky), ground: mix(day.ground, dusk.ground),
    });
    if (this.sun) this.sun.intensity = this.sunWas * to(1, dusk.day);
    // (by steps: a phone has its lamps baked, and bakes them again at each)
    this.lit(1 + (dusk.lamps - 1) * Math.round(k * 4) / 4);
    this.glows.face(this.g.gfx.camera, k * dusk.glow);
    // (nothing on the last picture; the key and the place of the button still answer)
    this.st.page.clear(t >= CREDITS.down);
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
