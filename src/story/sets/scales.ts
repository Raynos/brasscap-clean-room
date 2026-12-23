// A pocket of water running off the ledge above the Sump. The pool below
// continues draining on the quest clock, even when this insert is skipped.
import * as THREE from 'three';
import { lookFor } from '../../chars/looks';
import type { Actor } from '../actors';
import { Lantern } from '../props/lamp';
import { scales } from '../props/lode';
import { at, forge, painted } from '../props/plate';
import { glaze, metal } from '../props/stuff';
import { SCALES } from './marks';
import { SceneSet } from './set';
import { MINE } from './wakes';

const ease = THREE.MathUtils.smoothstep;
const v = new THREE.Vector3();

function pool(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(7, 4, 80, 24);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, 0.016 * Math.sin(4 * x + 18 * z) + 0.008 * Math.cos(5 * x - 30 * z));
  }
  g.computeVertexNormals();
  const sheet = [painted(g, 0x172a36, 0.95, at(0, 0, 1.62))];
  // Broken lips of reflected lantern light at the join.
  for (let i = 0; i < 50; i++) {
    const x = 1.7 * Math.sin(i * 4.084), z = 0.33 + 0.17 * Math.cos(23 * x) + (i % 4) * 0.12;
    sheet.push(painted(new THREE.OctahedronGeometry(1).scale(0.065 + 0.034 * Math.sin(i), 0.003, 0.009),
      i % 5 ? 0x738a94 : 0xfdb262, 0.83, at(x, 0.019, z)));
  }
  return forge(glaze(), sheet);
}

export class ScalesSet extends SceneSet {
  private pim!: Actor;
  private lantern!: Lantern;
  private sheet!: THREE.Mesh;
  private ripple!: THREE.Mesh;
  private hide!: THREE.Mesh;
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
    this.hide = scales(18, 17);
    this.hide.scale.set(1.67, 1.53, 1.4);
    this.hide.position.y = 3.92;
    this.sheet = pool();
    this.ripple = new THREE.Mesh(new THREE.TorusGeometry(1, 0.014, 4, 36), new THREE.MeshBasicMaterial({ color: 0xb9ada3 }));
    this.ripple.rotation.x = Math.PI / 2;
    this.ripple.position.set(0.4, 0.56, 0.67);
    bank.add(cliff, this.hide, this.sheet, this.ripple);
    this.pim = this.bring('pim', lookFor('pim'), 126, bank).at(0, 0.54, 1.04, Math.PI - 0.23);
    this.pim.anim.play('pim_lantern');
    this.lantern = new Lantern(0.85);
    bank.add(this.lantern.root);
    this.grade({ ...MINE, exposure: 0.68 });
    this.keyLight = this.lamp([0, 0, 0], 0xff9c43, 2.65, { on: bank, intensity: 0.34, flicker: 0.07 });
    // Cold light off the drained ledge catches the back of the coat in the wide shot.
    this.bounce = this.lamp([-0.54, 1.76, 1.46], 0x89b9ec, 1.53, { on: bank, intensity: 0 });
  }

  override update(t: number, dt: number): void {
    const now = t + dt, water = now < SCALES.gulp;
    this.bounce.light.intensity = 2.09 * ease(now, 6.92, 7.18);
    this.pim.anim.scrub('pim_lantern', t / 10);
    this.pim.root.visible = this.lantern.root.visible = !water;
    this.sheet.visible = water;
    this.sheet.position.set(0.09 * Math.sin(3 * t), 1.71 - 1.15 * ease(now, SCALES.drain, SCALES.gulp), 0.06 * Math.sin(7 * t));
    if (water) {
      this.keyLight.at.set(-0.62, this.sheet.position.y + 0.48, 0.78);
    } else {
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
    const drop = (t - SCALES.water) / 0.56;
    this.ripple.visible = drop > 0 && drop < 1;
    this.ripple.scale.setScalar(0.04 + 0.31 * Math.max(0, drop));
    const inhale = ease(t, SCALES.breath, SCALES.skid - 0.42) - ease(t, SCALES.skid - 0.42, SCALES.still);
    this.hide.position.z = 0.36 * inhale;
    this.hide.position.y = 3.92 + 0.12 * inhale;
    this.hide.scale.x = 1.67 + 0.08 * inhale;
  }

  override leave(): void { this.pim?.anim.stop('pim_lantern'); }
}
