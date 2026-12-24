// The brass on the cars. She hunts by the ring of metal: a plate hangs on each
// side of every roof, and the one that is struck is where she strikes next.
// A plate she has bitten is gone. (What she makes of it: queen-logic.ts `Lure`,
// brains.ts `queenFight`.)
import * as THREE from 'three';
import { MeshBuilder, type Col } from '../chars/build';
import { makeLit } from '../render/lit';
import type { Game } from './game';
import { Lure, plateSpots } from './queen-logic';
import type { Vehicle } from './train';

export interface Plate {
  v: Vehicle;
  /** Which side of the train it hangs on: +1 its left (the frame's +x). */
  side: number;
  /** Its foot, in the car's own frame. */
  at: THREE.Vector3;
  /** The middle of the brass, in the world. */
  pos: THREE.Vector3;
  gone: boolean;
  /** Seconds since it was struck. */
  t: number;
}

/** Waist high, so that it stands clear of the roof and a sweep of anything reaches it. */
const UP = 0.78;
const R = 0.4;

const _m = new THREE.Matrix4();
const _l = new THREE.Matrix4();
const _none = new THREE.Matrix4().makeScale(0, 0, 0);
const _up = new THREE.Vector3(0, 1, 0);

function plateGeometry(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const iron = 0x2b2422;
  m.box(0, 0.03, 0, 0.34, 0.06, 0.3, iron, 0.3);
  for (const s of [-1, 1]) m.rod([s * 0.12, 0.04, 0], [s * (R + 0.07), UP, 0], 0.028, 0.028, 5, iron, 0.4);
  m.rod([-R - 0.07, UP, 0], [R + 0.07, UP, 0], 0.03, 0.03, 5, iron, 0.4);
  // a dished plate with a turned rim and a boss, the brass of the engine's bands (brighter than
  // that and it is taken for a lamp)
  const disc = (r: number, thick: number, col: Col): void => {
    m.push().translate(0, UP, 0).rotate(Math.PI / 2, 0, 0);
    m.cyl(0, -thick / 2, thick / 2, 0, r, r, 24, col, 0.55);
    m.pop();
  };
  disc(R, 0.05, 0x6b4a1e);
  disc(R * 0.9, 0.075, 0xb8893a);
  disc(R * 0.5, 0.09, 0x4a3214);
  disc(R * 0.42, 0.11, 0xb8893a);
  m.blob(0, UP, 0, 0.07, 0.07, 0.1, 8, 4, 0xe0b45a, 0.6);
  return m.geometry();
}

export class QueenBrass {
  readonly lure = new Lure();
  private plates: Plate[] = [];
  private mesh: THREE.InstancedMesh | null = null;
  private on = false;

  constructor(private g: Game) {}

  /** Up for the hunt, every one of them whole; down after it. */
  hang(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    const g = this.g;
    this.lure.clear();
    this.lure.rung = 0;
    for (const p of this.plates) g.combat.gongs.delete(p);
    this.plates = [];
    if (!on) {
      if (this.mesh) this.mesh.visible = false;
      return;
    }
    for (const v of g.train.vehicles) {
      const deck = v.model.decks[0];
      if (v === g.train.loco || !deck) continue;
      for (const s of plateSpots(deck)) {
        const p: Plate = { v, side: s.side, at: new THREE.Vector3(s.x, deck.y, s.z), pos: new THREE.Vector3(), gone: false, t: 99 };
        this.plates.push(p);
        g.combat.gongs.set(p, { pos: p.pos, radius: R + 0.12, struck: () => this.ring(p) });
      }
    }
    if (!this.mesh) {
      this.mesh = new THREE.InstancedMesh(plateGeometry(), makeLit({}), this.plates.length);
      this.mesh.name = 'queen brass';
      this.mesh.frustumCulled = false;
      g.gfx.scene.add(this.mesh);
    }
    this.mesh.visible = true;
  }

  private ring(p: Plate): void {
    if (p.gone) return;
    const g = this.g;
    p.t = 0;
    this.lure.ring(this.plates.indexOf(p), g.time);
    g.sound.cue('knock_iron', p.pos, 1.4);
    g.sound.cue('bell_toll', p.pos, 0.35);
    g.vfx.ring(p.pos, 0.3, 3.2, 0.5, [5, 3, 0.9]);
    g.hitstop(0.03);
  }

  /** She goes by under this car: its brass sings, and calls nobody. */
  stir(v: Vehicle): void {
    const g = this.g;
    for (const p of this.plates) {
      if (p.v !== v || p.gone) continue;
      p.t = 0;
      g.sound.cue('bell_toll', p.pos, 0.3);
      g.vfx.ring(p.pos, 0.3, 1.8, 0.9, [2.6, 1.5, 0.45]);
      g.vfx.dust(p.pos, 0.8);
    }
  }

  /** Is a plate of this car the one she was called to? */
  rungOn(v: Vehicle): boolean {
    return this.called()?.v === v;
  }

  /** The plates of a car are whole again: they are wanted. */
  mend(v: Vehicle): void {
    this.lure.clear();
    for (const p of this.plates) {
      if (p.v !== v || !p.gone) continue;
      p.gone = false;
      this.g.combat.gongs.set(p, { pos: p.pos, radius: R + 0.12, struck: () => this.ring(p) });
    }
  }

  /** The plate she has been called to, or null. */
  called(): Plate | null {
    const i = this.lure.target(this.g.time);
    const p = i === null ? undefined : this.plates[i];
    return p && !p.gone ? p : null;
  }

  /** Her teeth came down at `at` (world). Was it on the plate that called her? It goes with them. */
  bitten(at: THREE.Vector3): boolean {
    const p = this.called();
    if (!p || p.pos.distanceTo(at) > 3) return false;
    p.gone = true;
    this.g.combat.gongs.delete(p);
    this.lure.clear();
    this.g.vfx.burst(p.pos, { n: 18, speed: [4, 11], dir: _up, cone: 1.2, life: [0.4, 0.9], size: [0.04, 0.12], color: [4, 2.4, 0.7], add: true, gravity: 14 });
    return true;
  }

  update(dt: number): void {
    const mesh = this.mesh;
    if (!this.on || !mesh) return;
    for (let i = 0; i < mesh.count; i++) {
      const p = this.plates[i];
      if (!p || p.gone) {
        mesh.setMatrixAt(i, _none);
        continue;
      }
      p.t += dt;
      const car = p.v.model.mesh;
      car.updateWorldMatrix(true, false);
      // (it swings on its yoke while it sounds)
      _l.makeRotationX(0.5 * Math.exp(-p.t * 1.6) * Math.sin(p.t * 22)).setPosition(p.at);
      mesh.setMatrixAt(i, _m.multiplyMatrices(car.matrixWorld, _l));
      p.pos.set(0, UP, 0).applyMatrix4(_m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
