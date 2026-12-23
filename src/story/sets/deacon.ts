// 5. The Deacon (docs/v3/art/scenes/the-deacon.jpg). His hands on the bell
// rope, counting knots; his face as he sees who has come in; and over his
// shoulder, down the nave, who it is.
//
// The acting is Motion's (chars/acting.ts, deacon_count), and it carries the
// rope: the scene hangs a rope on its mark. A blow ends the scene at once.
import * as THREE from 'three';
import { MeshBuilder } from '../../chars/build';
import { lookFor } from '../../chars/looks';
import { rideMaterial } from '../../game/rides';
import type { Mob } from '../../game/mobs/mob';
import type { Actor } from '../actors';
import { feel } from './pose';
import { SceneSet } from './set';

const CLIP = 'deacon_count';
const LONG = 6;
/** On the sanctuary's lower step, his face to the north wall and the great door on his left; the rope comes down off a viga. */
export const DEACON = { x: 98.26, y: 336.28, z: 221.52, yaw: -2.67 } as const;
/** Who has come in: up the runner from the door. */
export const NAVE = { x: 90.4, y: 336.15, z: 219.2, yaw: Math.PI / 2 } as const;
/** Inside the great door, on the church's own floor. */
export const inNave = (p: { x: number; y: number; z: number }): boolean => p.x > 87.2 && p.x < 98 && Math.abs(p.z - 219.2) < 4 && Math.abs(p.y - NAVE.y) < 1.6;
/** From his boots up to the viga the rope hangs from. */
const VIGA = 5.4;

export class DeaconSet extends SceneSet {
  private him!: Actor;
  private rope!: THREE.Mesh;
  private foe: Mob | undefined;

  enter(): void {
    const g = this.g;
    const at = this.space('nave', DEACON.x, DEACON.y, DEACON.z, DEACON.yaw);
    // the one there is to fight is out of the picture until it is over
    this.foe = g.mobs.list.find((m) => m.def.id === 'boss_deacon' && !m.dead);
    this.after(() => this.foe && (this.foe.body.root.visible = true));
    this.him = this.bring('deacon', lookFor('boss_deacon'), 51, at).at(0, 0, 0, 0);
    this.rope = new THREE.Mesh(rope().geometry(), rideMaterial());
    this.after(() => {
      this.rope.removeFromParent();
      this.rope.geometry.dispose();
    });
    this.player();
    // the low sun through the west door on his face; the candles behind him on one edge
    this.lamp([1.5, 1.9, 1.0], 0xff9a5c, 3.4, { on: at, intensity: 1.15 });
    this.lamp([-0.75, 1.75, -0.8], 0xffa03c, 2.6, { on: at, intensity: 1.25, flicker: 0.12 });
    this.update(0);
  }

  private player(): void {
    const pl = this.g.player;
    pl.teleport(NAVE.x, NAVE.y, NAVE.z, NAVE.yaw);
    pl.anim.stopAll();
    this.g.cam.yaw = NAVE.yaw;
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    if (name === 'deacon') return out.set(DEACON.x, DEACON.y, DEACON.z);
    if (name === 'rope') return this.rope.getWorldPosition(out);
    return null;
  }

  override update(t: number): void {
    if (this.foe) this.foe.body.root.visible = false;
    // (kept to the scene's own clock, so it is right after a cut, and when his other body arrives in the middle)
    const a = this.him.anim;
    if (a.acting?.name !== CLIP) a.play(CLIP);
    a.scrub(CLIP, Math.min(0.999, t / LONG));
    const hand = a.acting?.marks.rope;
    if (hand && this.rope.parent !== hand) hand.add(this.rope);
    const pl = this.g.player;
    pl.yaw = NAVE.yaw;
    feel(pl.human, {}, [0, 0.05]);
  }

  /** The drifter in the nave, and him where he was standing: he has let go of the rope. */
  override leave(): void {
    this.him.anim.stop(CLIP);
    if (this.foe) this.foe.pos.set(DEACON.x, DEACON.y, DEACON.z);
  }
}

/** Two inches of hemp, a knot for every night's work. Its middle is between his hands. */
function rope(): MeshBuilder {
  const b = new MeshBuilder();
  const HEMP = 0x9c7440;
  b.rod([0, -1.5, 0], [0, VIGA, 0], 0.019, 0.019, 8, HEMP, 0);
  for (let y = -1.32; y < VIGA; y += 0.33) {
    b.blob(0, y, 0, 0.041, 0.036, 0.041, 9, 6, 0x8a6234, 0);
    b.rod([-0.026, y - 0.018, 0.026], [0.03, y + 0.018, 0.018], 0.014, 0.012, 6, 0xb88a4e, 0);
  }
  return b;
}
