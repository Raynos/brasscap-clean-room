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
import { portrait, vowels } from '../props/portrait';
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
  private readonly nave: Mob[] = [];
  private gloves!: ReturnType<typeof bellGloves>;
  private speak!: ReturnType<typeof portrait>;

  enter(): void {
    const g = this.g;
    const home = g.rides.bellRope.position;
    const at = this.space('nave', home.x - 0.355 * Math.sin(YAW), home.y - BELL_ROPE.rest, home.z - 0.355 * Math.cos(YAW), YAW);
    // Draw the loose end sideways, clear of the red jamb behind his hat.
    at.translateX(-0.28);
    const hold = new THREE.Group();
    at.add(hold);
    this.spaces.set('hold', hold);
    // the one there is to fight is out of the picture until it is over
    this.foe = g.mobs.list.find((m) => m.def.id === 'boss_deacon' && !m.dead);
    // The two acolytes would otherwise start up the aisle during the count.
    for (const m of g.mobs.list) {
      if (m.dead || (m !== this.foe && m.camp !== 'mission.nave')) continue;
      const visible = m.body.root.visible;
      this.nave.push(m);
      this.after(m.waitForEntrance());
      this.after(() => { m.body.root.visible = visible; });
    }
    this.him = this.bring('deacon', {
      ...lookFor('boss_deacon'), height: 1, age: 0.94, skin: 0xb47c5f, hair: 0x493930, stubble: true,
      face: { cheek: -0.009, browTilt: 0.005, eyeSize: 1.1, noseHook: 0.004 },
    }, 51, at, this.foe?.body.speaker?.()).at(0, 0, 0, 0);
    this.speak = portrait(this.him.human);
    this.gloves = bellGloves();
    this.after(this.gloves.dispose);
    this.after(() => g.rides.bellRope.hang());
    this.player();
    // the low sun through the west door on his face; the candles behind him on one edge
    this.grade({ exposure: 0.8, eye: 1, bloom: 0.2, vignette: 1.03 });
    this.lamp([1.14, 1.96, 0.48], 0xffad69, 2.5, { on: at, intensity: 0.65 });
    this.lamp([-0.8, 1.53, 0.56], 0x819dcf, 1.85, { on: at, intensity: 0.31 });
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

  override update(t: number, dt = 0): void {
    for (const m of this.nave) m.body.root.visible = false;
    if (t < this.cut(1) && t + dt >= this.cut(1)) this.him.changeAtCut();
    this.him.stage(CLIP, Math.min(0.999, t / LONG));
    this.gloves.fit(this.him.human);
    const acting = this.him.anim.acting!;
    const open = vowels(t, [2.73, 2.92, 3.14, 3.47, 3.72]);
    if ('face' in this.him.human) acting.mood.jaw = open * .47;
    else this.speak(open);
    const hand = acting.marks.rope;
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
