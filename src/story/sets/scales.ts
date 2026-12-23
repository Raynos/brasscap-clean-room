// A pocket of water running off the ledge above the Sump. The pool below
// continues draining on the quest clock, even when this insert is skipped.
import * as THREE from 'three';
import { lookFor } from '../../chars/looks';
import { B } from '../../chars/skeleton';
import type { Actor } from '../actors';
import { Lantern } from '../props/lamp';
import { sumpWall } from '../props/lode';
import { at, forge, painted } from '../props/plate';
import { metal } from '../props/stuff';
import { Sump } from '../props/sump';
import { SCALES } from './marks';
import { SceneSet } from './set';
import { MINE } from './wakes';

const ease = THREE.MathUtils.smoothstep;
const v = new THREE.Vector3();

export class ScalesSet extends SceneSet {
  private pim!: Actor;
  private lantern!: Lantern;
  private pool!: Sump;
  private runoff!: THREE.InstancedMesh;
  private readonly bead = new THREE.Matrix4();
  private wall!: ReturnType<typeof sumpWall>;
  private keyLight!: ReturnType<SceneSet['lamp']>;
  private bounce!: ReturnType<SceneSet['lamp']>;

  enter(): void {
    this.hideDrifter();
    this.away('pim');
    const bank = this.space('bank', 164.13, 10.4, 81.11, 0);
    const cliff = forge(metal(), [
      painted(new THREE.BoxGeometry(14, 8.8, 0.41), 0x262730, 0.19, at(0, 3.87, -0.32)),
      painted(new THREE.BoxGeometry(9, 0.54, 2.37), 0x413632, 0.27, at(0, 0.27, 0.94)),
    ]);
    this.wall = sumpWall();
    this.wall.mesh.scale.set(1.67, 1.53, 1.4);
    this.wall.mesh.position.y = 3.92;
    this.pool = new Sump(this.wall.mesh);
    this.runoff = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x98afbb }), 42);
    this.runoff.frustumCulled = false;
    bank.add(cliff, this.wall.mesh, this.pool.mesh, this.runoff);
    this.pim = this.bring('pim', { ...lookFor('pim'), plume: 0xd9a13a, scarfTails: true }, 126, bank).at(0, 0.54, 1.04, Math.PI - 0.23);
    this.lantern = new Lantern(0.85);
    bank.add(this.lantern.root);
    this.grade({ ...MINE, exposure: 0.68 });
    this.keyLight = this.lamp([0, 0, 0], 0xff9c43, 2.65, { on: bank, intensity: 0.34, flicker: 0.07 });
    // Cold light off the drained ledge catches the back of the coat in the wide shot.
    this.bounce = this.lamp([-0.54, 1.76, 1.46], 0x89b9ec, 1.53, { on: bank, intensity: 0 });
    this.lamp([1.65, 3.23, 0.91], 0x6faedb, 4.8, { on: bank, intensity: 0.95 });
  }

  override update(t: number, dt: number): void {
    const now = t + dt, water = now < SCALES.gulp;
    this.bounce.light.intensity = 2.09 * ease(now, 6.92, 7.18);
    // A streamed body arrives with a fresh animator. Pose it on this
    // frame, before reading the bail, so the lantern stays in the hand.
    const anim = this.pim.anim;
    const arrived = anim.acting?.name !== 'pim_lantern';
    if (arrived) anim.play('pim_lantern');
    anim.scrub('pim_lantern', t / this.def.length);
    if (arrived) anim.update(0);
    this.pim.root.visible = this.lantern.root.visible = !water;
    const body = this.pim.human;
    // Cast.update still saw the previous camera on the cut. Give the
    // triangles back to the wall as soon as the lens is behind Pim.
    if ('pin' in body && now >= this.cut(2) && body.pin !== 'mid') {
      body.pin = 'mid';
      body.update?.(0, this.g.gfx.camera, null);
    }
    this.wall.profile(!water && now < this.cut(2));
    const level = 1.71 - 1.163 * ease(now, SCALES.drain, SCALES.gulp);
    this.pool.mesh.position.y = level;
    this.keyLight.light.intensity = water ? 0.32 : 0.59;
    if (water) {
      for (const boot of this.pool.boots) boot.value.setScalar(-100);
      this.keyLight.at.set(0.025, level + 0.44, 0.34);
    } else {
      const bones = this.pim.human.rig.bones;
      bones[B.footL]!.getWorldPosition(this.pool.boots[0]!.value);
      bones[B.footR]!.getWorldPosition(this.pool.boots[1]!.value);
      const bail = this.pim.anim.acting?.marks.lantern;
      if (bail) {
        this.spaces.get('bank')!.worldToLocal(bail.getWorldPosition(v));
        this.lantern.root.position.copy(v);
        this.lantern.root.position.y -= 0.358 * 0.85;
      }
      this.lantern.root.rotation.z = 0.08 * Math.sin(6 * t) + 0.31 * Math.sin(11 * t) * ease(t, SCALES.gasp, SCALES.skid);
      this.lantern.update(this.g.gfx.camera.position);
      this.keyLight.at.copy(this.lantern.root.position);
      this.keyLight.at.y += 0.11;
    }
    const origin = this.spaces.get('bank')!.position;
    this.pool.lamp.value.copy(this.keyLight.at).add(origin);
    this.pool.level.value = origin.y + level;
    this.pool.time.value = t;
    this.pool.surge.value = 1.3 - 0.96 * ease(now, 2.85, 3.77);
    this.pool.drop.value = Math.max(0, now - SCALES.water);
    // Water sheds from the lips just uncovered. Beads accelerate out of
    // a thin stream, disappearing as soon as they meet the moving surface.
    let n = 0;
    for (let i = 0; water && i < 42; i++) {
      const row = i % 7;
      const age = t - 0.87 - 0.23 * row - 0.132 * Math.floor(i / 7);
      const y = 1.69 - 0.14 * row - 4.9 * age * age;
      if (age < 0 || y <= level) continue;
      const x = 0.43 * Math.sin(2.68 * row) + 0.018 * Math.cos(5 * i);
      const r = 0.0035 + 0.0017 * Math.sin(i);
      this.bead.makeScale(r, r + age * 0.088, r).setPosition(x, y, 0.27 + age * 0.17);
      this.runoff.setMatrixAt(n++, this.bead);
    }
    this.runoff.count = n;
    this.runoff.instanceMatrix.needsUpdate = true;
    const inhale = ease(t, SCALES.breath, SCALES.skid - 0.42) - ease(t, SCALES.skid - 0.42, SCALES.still);
    this.wall.mesh.position.z = 0.36 * inhale;
    this.wall.mesh.position.y = 3.92 + 0.12 * inhale;
    this.pool.middle.value = origin.y + this.wall.mesh.position.y;
    this.wall.mesh.scale.x = 1.67 + 0.08 * inhale;
  }

  override leave(): void { this.pim?.anim.stop('pim_lantern'); }
}
