// After the winch. The first thing to move is the stone under an empty glove.
// Five knocks, the same gaps the drifter heard on iron in the cage.
import * as THREE from 'three';
import { lookFor } from '../../chars/looks';
import { SAM_ABOARD } from '../drifters';
import { Hand } from '../props/hand';
import { HANDS } from '../hands-ahead';
import { Lantern } from '../props/lamp';
import { take } from '../props/kept';
import { LodeEye, scales } from '../props/lode';
import { at, forge, painted, rivets } from '../props/plate';
import { glass, glaze, metal } from '../props/stuff';
import { feel, lastWord, setPose } from './pose';
import { WAKES } from './marks';
import { SceneSet } from './set';

const ease = THREE.MathUtils.smoothstep;
export const MINE = {
  eye: 1, exposure: 0.86, vignette: 1.08, dust: 0.21,
  sun: [0.13, 0.13, 0.2], sky: [0.15, 0.19, 0.29], ground: [0.06, 0.052, 0.07],
  cool: [0.13, 0.2, 0.32], warm: { from: [-0.71, 0.23, 0.4], color: [1.13, 0.41, 0.08] },
} as const;

function gauntlet(): THREE.Group {
  const hand = new Hand(HANDS.wakes()).pose('flat');
  // Bands of brass and a row of studs across the back of the knuckles.
  const pieces = [
    painted(new THREE.CylinderGeometry(0.056, 0.041, 0.14, 24), 0x514842, 0.5, at(0, 0.068, 0)),
    ...rivets([-0.02, -0.076, -0.034], [-0.021, -0.076, 0.034], 4, 0.006, 0xd29b45, 0.85),
  ];
  for (const y of [0.003, 0.018, 0.124]) pieces.push(painted(new THREE.CylinderGeometry(0.044 + y * 0.1, 0.044 + y * 0.1, 0.008, 24), 0xb88b46, 0.72, at(0, y, 0)));
  hand.root.add(forge(metal(), pieces));
  hand.root.rotation.set(0, Math.PI / 2, 2.7, 'ZXY');
  return hand.root;
}

function rail(on: THREE.Group): THREE.Group {
  // A thumb's width of dry oak in front of the Brass Bell, facing Main Street.
  on.add(forge(glaze(), [
    painted(new THREE.BoxGeometry(2.8, 0.09, 0.24), 0x713d23, 0.31, at(0, -0.045, 0)),
    painted(new THREE.BoxGeometry(2.8, 0.023, 0.02), 0xaf7939, 0.68, at(0, -0.036, 0.12)),
  ]));
  const tray = new THREE.Group();
  const cups = [], drink = [];
  for (let i = -3; i <= 3; i++) {
    const x = 0.136 * i, z = 0.032 * Math.sin(i * 11), h = 0.024 + 0.021 * (1 + Math.sin(i * 7));
    const profile = [[0, 0], [0.031, 0], [0.036, 0.005], [0.042, 0.095], [0.042, 0.1], [0.039, 0.101], [0.038, 0.096], [0.033, 0.014], [0, 0.012]];
    cups.push(painted(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 20), 0xffffff, 1, at(x, 0, z)));
    drink.push(painted(new THREE.CylinderGeometry(0.035, 0.032, h, 20), 0x994510, 0.82, at(x, 0.014 + h / 2, z)));
  }
  tray.add(forge(glass(0xffddaf), cups), forge(glaze(), drink));
  on.add(tray);
  return tray;
}

/** What the glove lies on. */
export const silver = (): THREE.Mesh => scales(6, 7);

export class WakesSet extends SceneSet {
  private readonly lanterns: Lantern[] = [];
  private readonly eye = take('eye', () => new LodeEye());
  private readonly glove = gauntlet();
  private tray!: THREE.Group;
  private knock = 0;
  private shot = -1;
  private keyLight!: ReturnType<SceneSet['lamp']>;

  enter(): void {
    this.hideDrifter();
    this.away('sam', 'mags');
    const stone = this.space('stone', 398, 6.43, 415, 0);
    stone.rotation.x = -Math.PI / 2;
    const floor = take('silver', silver);
    floor.scale.set(0.5, 0.5, 0.09);
    stone.add(floor, this.glove);
    this.glove.position.set(-0.014, -0.061, 0.05);

    const seam = this.space('seam', 398, 8.68, 413.5, 0);
    seam.add(this.eye.root);
    const row = this.space('lamps', 398, 7.22, 416, -Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const l = new Lantern();
      l.root.position.set((i - 1) * 0.099, i * 0.28, -0.48 * i);
      row.add(l.root);
      this.lanterns.push(l);
    }
    const boards = this.g.terrain.heightAt(242, 74);
    this.tray = rail(this.space('rail', 235.65, boards + 1.44, 75.65, Math.PI / 2));
    const hands = this.space('hands', 398, 6, 416.5, Math.PI);
    for (const [i, x] of [0, -0.33, 0.37].entries()) {
      const a = this.bring(i ? 'hand' + i : 'sam', i ? { ...lookFor('miner'), lean: true, shirt: 0x171421, skin: 0x39251f } : SAM_ABOARD, 212 + i, hands);
      a.at(x, i * 0.265, -0.95 * i, -x * 0.43);
      lastWord(a, () => {
        const turn = ease(this.t, 13.23 + 0.14 * i, WAKES.breath - 0.23 + 0.24 * i);
        setPose(a.human, { head: [-0.37 * (1 - turn) + 0.07 * turn, -0.84 * (1 - turn), 0.04], chest: [-0.11 + 0.21 * turn, -0.42 * (1 - turn), 0] });
        feel(a.human, { wide: 0.52, browUp: 0.4, jaw: 0.14 }, [0, 0.12 - turn * 0.12]);
      });
    }
    this.grade(MINE);
    this.keyLight = this.lamp([0, 0, 0], 0xffac61, 2.05, { flicker: 0.045 });
    this.keyLight.light.moves = true;
  }

  override update(t: number, dt: number): void {
    const now = t + dt;
    const shot = now < 3 ? 0 : now < 6 ? 1 : now < 10 ? 2 : now < WAKES.mine ? 3 : 4;
    if (shot !== this.shot) {
      this.shot = shot;
      const where = ['stone', 'lamps', 'seam', 'rail', 'hands'][shot];
      for (const [name, place] of this.spaces) place.visible = name === where;
      this.keyLight.on = this.spaces.get(where)!;
      this.keyLight.at.fromArray([[-0.36, 0.1, 0.23], [-0.43, 0.38, 0.24], [-1.44, -0.22, 0.94], [-0.68, 0.54, 0.54], [-0.52, 1.79, 0.64]][shot]);
      this.keyLight.light.color.setHex(shot === 0 ? 0xff913a : 0xffac61);
      this.keyLight.light.intensity = [1.13, 0.1, 0.09, 0.24, 1.42][shot];
      this.grade(shot === 3 ? { sun: [2.4, 1.32, 0.76], sky: [0.46, 0.52, 0.65], ground: [0.44, 0.28, 0.23], cool: [0.62, 0.64, 0.8] } : MINE);
    }
    if (shot === 0) {
      const beats = WAKES.knocks;
      if (now >= beats[this.knock]) {
        this.g.sound.cue('knock_iron', undefined, 0.86);
        this.knock++;
      }
      const age = now - (beats[this.knock - 1] ?? -1);
      const jump = Math.exp(-age * 10) * Math.sin(36 * age);
      this.glove.position.z = 0.05 + jump * 0.009;
      this.spaces.get('stone')!.children[0].position.y = this.knock * 0.007 + 0.009 * jump;
    }
    if (shot === 1) for (const [i, l] of this.lanterns.entries()) {
      l.update(this.g.gfx.camera.position);
      const u = (l.flame.material as THREE.ShaderMaterial).uniforms;
      u.uLean.value = 0.46 * ease(now - i * 0.07, WAKES.wicks, WAKES.thin);
      u.uSeed.value = i * 18.2;
    }
    if (shot === 2) this.eye.open(now);
    if (shot === 3) this.tray.position.x = -0.026 * ease(now, WAKES.glass, WAKES.glass + 0.74) + 0.001 * Math.sin(62 * now) * ease(now, 10.4, 11.12) * (1 - ease(now, 11.51, 12.24));
  }
}
