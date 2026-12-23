import { Mesh, Vector3 } from 'three';
import { MeshBuilder } from '../../chars/build';
import { buildWeapon, type WeaponModel } from '../../chars/weapons';
import { disposeTree } from '../../render/dispose';
import { makeLit } from '../../render/lit';
import type { Game } from '../game';
import type { NpcActor } from '../rpg/npcs';

function lamp(b: MeshBuilder, x: number, y: number, z: number): void {
  b.box(x, y, z, 0.145, 0.24, 0.12, [4, 1.65, 0.32]);
  for (const h of [-0.14, 0.14]) b.box(x, y + h, z, 0.2, 0.045, 0.16, 0x49301b);
  for (const dx of [-0.07, 0.07]) b.box(x + dx, y, z + 0.06, 0.013, 0.26, 0.015, 0x492d1f);
}

export function hallway(b: MeshBuilder): void {
  for (let i = 0; i < 7; i++) b.box(0.075 + i * 0.148, 1.07, 0.009, 0.146, 2.13, 0.016, i < 4 ? 0x392221 : 0x714025);
  b.box(0.52, 0.84, 0.024, 1.03, 0.07, 0.035, 0x4d2a18);
  b.box(0.85, 1.27, 0.024, 0.34, 0.05, 0.047, 0x573724);
  lamp(b, 0.86, 1.45, 0.049);
}

/** The very same actor who receives the deed. No second Walt on the porch,
 * no interaction target on the other side of the glass. */
export class Household {
  private gun?: WeaponModel;
  private window?: Mesh;
  private walt?: NpcActor;
  private exit?: NpcActor;

  defend(g: Game, dt: number, phase: number): void {
    const a = g.rpg?.npcs?.get('kessler');
    if (!a || a.place !== 'kessler_inside') return;
    if (!a.built && !a.coming) a.build(g);
    const h = a.human,
      anim = a.anim;
    if (!h || !anim) return;
    const y = g.terrain.heightAt(448, 248.75);
    if (!this.gun) {
      this.walt = a;
      const gun = (this.gun = buildWeapon('coachgun'));
      h.sockets.handR.add(gun.mesh);
      anim.weapon = gun;
      anim.carry = 'rifle';
      const b = new MeshBuilder();
      // The raised sash, the room behind it and the deep sill in front of his knees.
      b.box(0, 0.64, 0, 1.04, 1.21, 0.02, 0x713724);
      b.box(-0.27, 0.63, 0.014, 0.49, 1.17, 0.013, 0xdf813a);
      b.box(0.25, 0.63, 0.014, 0.51, 1.17, 0.013, 0x994021);
      b.box(0, 0, 0.15, 1.19, 0.085, 0.39, 0x914227);
      for (let i = 0; i < 4; i++) b.box(0, -0.13 - 0.21 * i, 0.29, 1.13, 0.207, 0.063, i % 2 ? 0xc29f7b : 0xb4916f);
      lamp(b, -0.38, 0.34, 0.089);
      this.window = new Mesh(b.geometry(), makeLit());
      this.window.position.set(447.954, y + 1.31, 251.45);
      this.window.rotation.y = -Math.PI / 2;
      g.gfx.scene.add(this.window);
    }
    h.root.position.set(447.89, y + 0.7, 251.54);
    h.root.rotation.y = -1.88;
    h.root.visible = true;
    anim.siege(phase, 'window');
    anim.update(dt);
  }

  shoot(v: Vector3): void {
    if (!this.gun) return;
    this.gun.mesh.localToWorld(v.copy(this.gun.tip));
    this.walt?.anim?.fire(1);
  }

  release(): void {
    if (this.gun) disposeTree(this.gun.mesh, []);
    if (this.window) disposeTree(this.window);
    if (this.walt?.anim) {
      this.walt.anim.siege();
      this.walt.anim.weapon = null;
      this.walt.anim.carry = 'none';
    }
    this.window = this.gun = this.walt = undefined;
  }

  walk(g: Game): void {
    this.release();
    const a = g.rpg?.npcs?.get('kessler');
    if (!a || a.place !== 'lazy_k' || a.led) return;
    this.exit = a;
    a.moveTo(447.66, g.terrain.heightAt(448, 248.75) + 0.36, 248.75, -Math.PI / 2, g);
    a.settle(g);
    let t = -0.23;
    a.led = (dt) => {
      t += dt;
      const u = Math.min(1, Math.max(0, t / 2.84));
      const v = Math.max(0, (u - 0.6) / 0.4);
      if (u === 1) this.stop();
      return { x: 447.66 - 4.06 * u, z: 248.75 + 1.45 * v, yaw: v > 0 ? -0.84 : -Math.PI / 2, speed: u <= 0 || u >= 1 ? 0 : 1.46 };
    };
  }
  stop(): void {
    if (this.exit) this.exit.led = null;
    this.exit = undefined;
  }
}
