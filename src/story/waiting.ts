// The four people who move in the third shot. They start in the same
// places, with the same grips, as when the player passed them in play.
import { Mesh, Object3D, Vector3 } from 'three';
import { MeshBuilder } from '../chars/build';
import { disposeTree } from '../render/dispose';
import { makeLit } from '../render/lit';
import { Cast, type Actor } from './actors';
import { clothes, HELP } from './passengers';
import { helpers } from './platform';
import { handTo, lastWord, setPose } from './sets/pose';
import { DECK, heading, station } from './underhalt';

function carpetbag(): Mesh {
  const m = new MeshBuilder();
  m.box(0, -0.214, 0, 0.16, 0.25, 0.43, 0x774032);
  m.box(0, -0.106, 0, 0.176, 0.062, 0.443, 0x41261c);
  for (const z of [-0.131, 0.131]) {
    m.box(0, -0.211, z, 0.172, 0.274, 0.035, 0x382a20);
    m.box(0, -0.164, z, 0.18, 0.043, 0.047, 0xcf9851);
    m.rod([0, -0.094, z], [0, 0, z * 0.38], 0.014, 0.014, 5, 0x3e261b);
  }
  m.rod([0, 0, -0.055], [0, 0, 0.055], 0.018, 0.018, 6, 0x3e261b);
  return new Mesh(m.geometry(), makeLit({ wrap: 0.23 }));
}

const grip = new Vector3(), elbow = new Vector3();
export class Carriers {
  private cast = new Cast();
  private bag = carpetbag();
  readonly people: Actor[];
  constructor(on: Object3D) {
    const marks = [...helpers(), station([-2, 3, DECK])];
    this.people = HELP.map((p, i) => {
      const a = this.cast.bring(p.name, { ...clothes(p), lean: true }, p.lamp, on);
      const at = marks[i]!;
      a.anim.still = true;
      return a.at(at.x, at.y, at.z, heading(0) - Math.PI / 2);
    });
    const [, will, , bridget] = this.people;
    for (const i of [0, 2]) {
      const a = this.people[i]!, s = i - 1;
      lastWord(a, () => {
        setPose(a.human, { chest: [0.08, 0, -s * 0.12], head: [0.14, s * 0.36, 0] });
        handTo(a.human, s < 0 ? 'L' : 'R', will!.root.localToWorld(grip.set(s * 0.09, 1.14, -0.14)), elbow.set(-s, -1, -1));
      });
    }
    lastWord(will!, () => {
      setPose(will!.human, { spine: [0.22, 0, 0], chest: [0.16, 0, 0.12], head: [0.37, 0.08, 0.12] });
      for (const s of [-1, 1]) {
        const a = this.people[1 + s]!;
        handTo(will!.human, s < 0 ? 'R' : 'L', a.root.localToWorld(grip.set(0.02 * s, 1.4, 0.097)), elbow.set(s, 1, -0.6));
      }
    });
    on.add(this.bag);
    lastWord(bridget!, () => {
      const h = bridget!.human;
      handTo(h, 'R', bridget!.root.localToWorld(grip.set(-0.32, 0.8, 0.034)), elbow.set(-1, -1, -1));
      h.sockets.handR.getWorldPosition(this.bag.position);
      on.worldToLocal(this.bag.position);
      this.bag.rotation.y = bridget!.root.rotation.y;
    });
  }
  approach(k: number): void {
    for (const [i, a] of this.people.entries()) {
      const bag = i === 3;
      const along = bag ? 1.16 - k * 4.1 : 3.18 + k * 0.86 + (i - 1) * 0.5;
      const out = bag ? 3.06 - k * 0.4 : 6.45 - 4.08 * k;
      const p = station([along, out, DECK]);
      a.at(p.x, p.y, p.z, heading(along) + (bag ? -3.04 : -1.36));
      a.anim.speed = k < 1 ? 1.61 : 0;
    }
  }
  update(dt: number): void {
    this.cast.update(dt);
  }
  dispose(): void {
    disposeTree(this.bag);
    this.cast.clear();
  }
}
