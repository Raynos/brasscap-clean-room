import * as THREE from 'three';
import type { WeaponModel } from '../chars/weapons';
import { reloadLength, roundsIn, type Reload } from './hands-logic';
import type { Vfx } from './vfx';
import type { Viewmodel } from './viewmodel';

const at = new THREE.Vector3(), side = new THREE.Vector3(), drift = new THREE.Vector3();

/** Does it throw its cases as it fires? */
const throws = (g: WeaponModel) => g.cls === 'crank' || !!g.mouth;

/** Follows the combat clock. Spent cases and heat are visual only. */
export class GunCycle {
  private gun: WeaponModel | null = null;
  private heat = 0;
  private smoke = 0;
  private lever = -1;
  private plan: Reload | null = null;
  private thrown = 0;
  private empty = 0;
  private firedLeft = false;
  /** Cases a gun that runs by itself has yet to throw: one for each shot, and none when it is loaded. */
  private running = 0;

  equip(gun: WeaponModel | null) {
    if (gun === this.gun) return;
    this.gun = gun;
    this.heat = this.smoke = this.thrown = this.empty = this.running = 0;
    this.plan = null;
    this.lever = -1;
    this.firedLeft = false;
  }

  fire(gun: WeaponModel | null, left: boolean) {
    gun?.action?.fire();
    if (gun?.cls === 'lever') this.lever = 0.204;
    if (gun && throws(gun)) this.running++;
    this.heat = Math.min(4, this.heat + 1);
    this.firedLeft = left;
  }

  update(dt: number, vm: Viewmodel, fx: Vfx, camera: THREE.Camera, third: boolean, aim: number,
    pair: WeaponModel | null, load: { plan: Reload; t: number } | null) {
    const gun = this.gun;
    if (!gun?.ranged) return;
    const cls = gun.cls;
    const p = load?.plan, t = load?.t ?? 0;
    const open = p ? THREE.MathUtils.smoothstep(t, 0, p.open) *
      (1 - THREE.MathUtils.smoothstep(t, reloadLength(p) - p.close, reloadLength(p))) : 0;
    gun.action?.advance(dt, open, aim);
    pair?.action?.advance(dt, open, aim);
    side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    if (this.lever >= 0 && (this.lever -= dt) <= 0) {
      this.lever = -1;
      if (third) gun.mesh.localToWorld(at.set(-0.024, 0.04, 0.09));
      else vm.breech(camera, at, false);
      // Top ejection sends the case above the receiver into the open view.
      fx.eject(at, drift.copy(side).multiplyScalar(-0.55), false);
    }
    for (; this.running > 0; this.running--) {
      if (third) gun.mesh.localToWorld(cls === 'crank' ? at.set(-0.045, 0.012, 0.16) : at.set(-0.03, 0.03, 0.09));
      else vm.breech(camera, at, false);
      fx.eject(at, drift.copy(side).multiplyScalar(0.8), cls === 'coachgun');
    }
    if (p && p !== this.plan) {
      this.plan = p;
      // Interrupted reloads can leave empty chambers. Do not eject
      // their brass twice when the player returns to the same weapon.
      this.thrown = Math.min(this.empty, p.rounds);
    }
    if (p && cls !== 'lever' && !throws(gun) && t >= p.open * 0.73) {
      const n = cls === 'revolvers' ? Math.min(p.rounds, 2 * (1 + Math.floor(Math.max(0, t - p.open) / p.each))) : p.rounds;
      const left = cls === 'revolvers' && this.thrown >= Math.ceil(p.rounds / 4) * 2;
      if (left) side.negate();
      while (this.thrown < n) {
        if (third) (left && pair ? pair : gun).mesh.localToWorld(at.set(0, 0.03, 0.045));
        else vm.breech(camera, at, left);
        fx.eject(at, side, cls === 'coachgun');
        this.thrown++;
      }
      this.empty = Math.max(0, this.thrown - roundsIn(p, t));
    }
    this.heat = Math.max(0, this.heat - dt * 0.54);
    this.smoke -= dt;
    if (this.heat > 2.12 && !load && this.smoke <= 0) {
      this.smoke = 0.165;
      const hot = this.firedLeft && pair ? pair : gun;
      if (third) hot.mesh.localToWorld(at.copy(hot.tip));
      else vm.muzzle(camera, at);
      drift.copy(side).multiplyScalar(this.firedLeft ? -0.86 : 0.86);
      drift.y = 0.58;
      fx.barrelSmoke(at, drift);
    }
  }
}
