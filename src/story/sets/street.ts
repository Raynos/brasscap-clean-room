// The town as the drifter first sees it (after the ride up the wall): the
// supper fires lit, people already about, somebody riding in, and the bell.
// It is the world's and not the scene's: it goes on when the lens is given
// back, and puts itself away when nobody is looking.
import * as THREE from 'three';
import { take } from '../props/kept';
import { HumanAnim } from '../../chars/humanAnim';
import { B } from '../../chars/humanoid';
import { someone } from '../../chars/folk/town';
import { lookFor } from '../../chars/looks';
import { STEED, STEEDS, Steed } from '../../chars/steed';
import { riderPost } from '../../game/horse-logic';
import type { Game } from '../../game/game';
import { turnToward } from '../../game/rpg/townlife-logic';
import { disposeTree } from '../../render/dispose';
import { castsDynamic } from '../../render/shadows';
import { Steam } from '../props/steam';

/** Where smoke goes up: the telegraph office and the stage office (beside the water tower, from the lens), the sheriff's stove, Fitch's, the cook's behind the saloon. Metres over the ground. */
const FLUES: readonly [x: number, z: number, up: number][] = [[243.2, 52, 6.4], [247.6, 39, 6.2], [212.6, 56.2, 7.1], [212, 88, 6.8], [246.6, 64, 7.4]];
/** Somebody riding in: down the street, east of the well and of who stands at it, and to the rail before the depot. */
const IN: readonly [number, number][] = [[229.6, 76], [231.9, 88], [230.4, 97], [231.4, 109], [233.4, 113.6]];
const TROT = 3;
/** The drifter and the lens behind them (story/scenes.ts `lift`, its last picture), and how long (s) people go round the two. */
export const FRONT = [{ x: 222.5, z: 115.5 }, { x: 222.9, z: 120.3 }] as const;
const PICTURE = 12;
/** The fires are fed for so long (s), and the tolls of the bell. */
const FIRES = 75;
const TOLLS = [0.35, 3.3, 6.25] as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

export class TownAtDusk {
  private t = 0;
  private tolled = 0;
  private readonly smoke = take('steam', () => new Steam());
  private readonly due = FLUES.map((_, i) => i * 0.13);
  private readonly horse: Steed;
  private readonly rider: ReturnType<typeof someone>;
  private readonly anim: HumanAnim;
  private leg = 1;
  private left = 0;
  private yaw = Math.atan2(IN[1]![0] - IN[0]![0], IN[1]![1] - IN[0]![1]);

  constructor(private readonly g: Game) {
    const s = this.smoke;
    // (against a bright evening it is the dark side of smoke that is seen)
    s.look.lit.value.setRGB(0.86, 0.6, 0.52);
    s.look.dark.value.setRGB(0.2, 0.14, 0.22);
    s.look.torn.value = 0.5;
    s.wind.set(-0.8, 0, -0.2);
    g.gfx.scene.add(s.mesh);
    // (they have been burning a while)
    for (let i = 0; i < 110; i++) this.burn(0.1);

    this.horse = new Steed(STEEDS.horse_palomino!, 77);
    this.rider = someone(lookFor('townsman_b'), 77);
    const a = (this.anim = new HumanAnim(this.rider));
    this.horse.seat!.add(this.rider.root);
    this.rider.root.position.set(0, -STEED.seatDrop, 0);
    a.play('ride');
    a.grounded = true;
    a.seated = 1;
    a.stirrup = new THREE.Vector3(...STEED.ankle);
    castsDynamic(this.horse.root);
    this.horse.root.position.set(IN[0]![0], 0, IN[0]![1]);
    g.gfx.scene.add(this.horse.root);
    for (let i = 1; i < IN.length; i++) this.left += Math.hypot(IN[i]![0] - IN[i - 1]![0], IN[i]![1] - IN[i - 1]![1]);
    this.ride(0);
    g.rpg.town.keepOff = FRONT;
    g.rpg.town.peopled(7);
  }

  /** False when there is nothing left of it to see. */
  update(dt: number): boolean {
    this.t += dt;
    if (this.t > PICTURE && this.g.rpg.town.keepOff === FRONT) this.g.rpg.town.keepOff = [];
    while (this.tolled < TOLLS.length && this.t >= TOLLS[this.tolled]!) {
      this.tolled++;
      this.g.sound.cue('bell_toll', _v.set(240, 262, 60));
    }
    this.burn(dt);
    this.ride(dt);
    if (this.t < FIRES || this.smoke.count) return true;
    // (the rider is at the rail until there is nobody to see them go)
    const cam = this.g.gfx.camera;
    _v.copy(this.horse.root.position).sub(cam.position);
    return _v.length() < 25 || (_v.length() < 90 && _v.dot(cam.getWorldDirection(_w)) > 0);
  }

  dispose(): void {
    if (this.g.rpg.town.keepOff === FRONT) this.g.rpg.town.keepOff = [];
    disposeTree(this.smoke.mesh);
    disposeTree(this.rider.root, [this.rider.material]);
    disposeTree(this.horse.root);
  }

  private burn(dt: number): void {
    if (this.t < FIRES) {
      FLUES.forEach(([x, z, up], i) => {
        this.due[i]! -= dt;
        if (this.due[i]! > 0) return;
        this.due[i] = 0.5 + Math.random() * 0.14;
        _v.set(x, this.g.terrain.heightAt(x, z) + up, z);
        this.smoke.puff({ at: _v, vel: _w.set((Math.random() - 0.5) * 0.12, 0.95 + Math.random() * 0.2, 0), size: 0.5, grow: 6, life: 10, alpha: 0.62, rise: 0.02, drag: 0.09, swell: 0.12 });
      });
    }
    this.smoke.update(dt, this.g.gfx.camera.position);
  }

  private ride(dt: number): void {
    const h = this.horse;
    const p = h.root.position;
    const to = IN[Math.min(this.leg, IN.length - 1)]!;
    const dx = to[0] - p.x;
    const dz = to[1] - p.z;
    const d = Math.hypot(dx, dz);
    // (nobody is ridden over: held up a length from the drifter)
    const near = Math.hypot(this.g.player.pos.x - p.x, this.g.player.pos.z - p.z) < 3.4;
    const v = near || this.leg >= IN.length ? 0 : Math.min(TROT, Math.sqrt(2 * 1.1 * Math.max(0, this.left)) + 0.15);
    const was = this.yaw;
    if (this.leg < IN.length) {
      const step = Math.min(d, v * dt);
      if (d > 1e-4) {
        p.x += (dx / d) * step;
        p.z += (dz / d) * step;
        this.yaw = turnToward(this.yaw, Math.atan2(dx, dz), 1.6, dt);
      }
      this.left -= step;
      if (d - step < 0.05) this.leg++;
    }
    p.y = this.g.terrain.heightAt(p.x, p.z);
    h.root.rotation.y = this.yaw;
    h.speed = v;
    h.turn = THREE.MathUtils.clamp((this.yaw - was) / Math.max(dt, 1e-4), -1.5, 1.5);
    h.update(dt);
    const a = this.anim;
    a.reins = 1;
    a.reinGive = h.reinGive;
    a.post = riderPost(h.speed, (h.stride - 0.22) * Math.PI * 2);
    a.update(dt);
    h.reinTo(this.rider.rig.bones[B.handL]!, this.rider.root, a.reinHold);
  }
}
