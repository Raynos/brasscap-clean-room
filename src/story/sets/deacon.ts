// 5. The Deacon (docs/v3/art/scenes/the-deacon.jpg). His hands on the bell
// rope, counting knots; his face as he sees who has come in; and over his
// shoulder, down the nave, who it is.
//
// The acting is Motion's (chars/acting.ts, deacon_count), and it carries the
// rope: the scene hangs a rope on its mark. A blow ends the scene at once.
import * as THREE from 'three';
import { lookFor } from '../../chars/looks';
import { BELL_ROPE } from '../../world/props/hands-on';
import type { Mob } from '../../game/mobs/mob';
import type { Actor } from '../actors';
import { bellGloves } from '../props/bell-gloves';
import { feel } from './pose';
import { SceneSet } from './set';

const CLIP = 'deacon_count';
const LONG = 6;
/** At the rope north of the altar, facing down the nave. */
const YAW = -1.95;
/** Who has come in: up the runner from the door. */
export const NAVE = { x: 90.4, y: 336.15, z: 219.2, yaw: Math.PI / 2 } as const;
/** Inside the great door, on the church's own floor. */
export const inNave = (p: { x: number; y: number; z: number }): boolean => p.x > 87.2 && p.x < 98 && Math.abs(p.z - 219.2) < 4 && Math.abs(p.y - NAVE.y) < 1.6;
export class DeaconSet extends SceneSet {
  private him!: Actor;
  private foe: Mob | undefined;

  enter(): void {
    const g = this.g;
    const home = g.rides.bellRope.position;
    const at = this.space('nave', home.x - 0.355 * Math.sin(YAW), home.y - BELL_ROPE.rest, home.z - 0.355 * Math.cos(YAW), YAW);
    const hold = new THREE.Group();
    at.add(hold);
    this.spaces.set('hold', hold);
    // the one there is to fight is out of the picture until it is over
    this.foe = g.mobs.list.find((m) => m.def.id === 'boss_deacon' && !m.dead);
    if (this.foe) this.after(this.foe.waitForEntrance());
    this.after(() => this.foe && (this.foe.body.root.visible = true));
    this.him = this.bring('deacon', { ...lookFor('boss_deacon'), height: 1 }, 51, at).at(0, 0, 0, 0);
    bellGloves(this.him.human);
    this.after(() => g.rides.bellRope.hang());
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
    if (name === 'deacon') return out.copy(this.spaces.get('nave')!.position);
    if (name === 'rope') return this.g.rides.bellRope.getWorldPosition(out);
    return null;
  }

  override update(t: number): void {
    if (this.foe) this.foe.body.root.visible = false;
    // (kept to the scene's own clock, so it is right after a cut, and when his other body arrives in the middle)
    const a = this.him.anim;
    if (a.acting?.name !== CLIP) a.play(CLIP);
    a.scrub(CLIP, Math.min(0.999, t / LONG));
    const hand = a.acting?.marks.rope;
    if (hand) {
      hand.getWorldPosition(this.g.rides.bellRope.position);
      this.spaces.get('hold')!.position.y = hand.position.y;
    }
    const pl = this.g.player;
    pl.yaw = NAVE.yaw;
    feel(pl.human, {}, [0, 0.05]);
  }

  /** The drifter in the nave, and him where he was standing: he has let go of the rope. */
  override leave(): void {
    this.him?.anim.stop(CLIP);
    if (this.foe) this.foe.pos.copy(this.spaces.get('nave')!.position);
  }
}
