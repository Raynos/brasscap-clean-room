// "Sit. Breathe." After the river the two of them are on the bench at the
// Halt, side by side, and stay there until the drifter gets up: any step, a
// jump, a shot. It is play and not a scene: Sato talks sitting down, and the
// view is the player's from the first frame.
import * as THREE from 'three';
import type { HumanAnim } from '../../chars/humanAnim';
import type { Game } from '../../game/game';
import type { NpcActor } from '../../game/rpg/npcs';
import { input } from '../../input';
import { nearestTrackS, trackFrame } from '../../world/rail';
import { PLATFORM } from '../../world/place-data';
import { liftWalk } from '../../ui/map/long-drop';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/** The bench by the south stair (world/places/canyon.ts), in the Halt's own frame; it faces the line. */
const BENCH = { x: -7.6, z: 4.6, top: 0.47 } as const;
/** Feet this far out from it, clear of its solid; and each this far from the middle of it. */
const FEET = 0.52;
const APART = 0.42;
/** Round from straight ahead of them, for the lens: before them and to the side, the line behind it. The first from
 * which both are whole: a porch post stood between the two of them, and a lamp in the middle of the picture. */
const LOOKS = [0.75, -0.75, 0.5, -0.5, 1, -1, 0.25, -0.25, 1.25, -1.25].map((a) => Math.PI - a);
/** From a turn in the way ahead, the first of these that has nothing between the lens and their back. */
const ROUND = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.8, -0.8];
/** The arm's length, about, and how far to either side of the line to it the picture must be open (m). */
const ARM = 4.6;
const OPEN = 0.45;
/** Sato stands up again when the drifter has gone this far. */
const GONE = 26;

export class OnTheBench {
  private up = false;
  private readonly was: { x: number; y: number; z: number; yaw: number; place: string };

  /** Null where it cannot be: then they stand, as they did. */
  static sit(g: Game, sato: NpcActor): OnTheBench | null {
    const f = trackFrame(nearestTrackS(264, 206));
    const at = (x: number, z: number): [number, number] => [f.x + x * Math.cos(f.yaw) + z * Math.sin(f.yaw), f.z - x * Math.sin(f.yaw) + z * Math.cos(f.yaw)];
    const y = f.y + PLATFORM.floor;
    const mine = at(BENCH.x + FEET, BENCH.z - APART);
    const his = at(BENCH.x + FEET, BENCH.z + APART);
    for (const [x, z] of [mine, his]) if (Math.abs(g.physics.groundY(x, y + 1.2, z, 3) - y) > 0.2) return null;
    return new OnTheBench(g, sato, mine, his, y, f.yaw + Math.PI / 2);
  }

  private constructor(private readonly g: Game, private readonly sato: NpcActor, private readonly mine: [number, number], his: [number, number], private readonly y: number, yaw: number) {
    this.was = { x: sato.pos.x, y: sato.pos.y, z: sato.pos.z, yaw: sato.homeYaw, place: sato.place };
    sato.moveTo(his[0], y, his[1], yaw, g);
    sato.sits = true;
    const pl = g.player;
    pl.teleport(mine[0], y + 0.03, mine[1], yaw);
    pl.anim.stopAll();
    this.pose(pl.anim);
    const y0 = y + 0.95;
    const both = [mine, his].map(([x, z]) => ({ x, y: y0, z }));
    g.cam.yaw = yaw + (LOOKS.find((a) => OnTheBench.open(g, both, mine, y0, yaw + a)) ?? LOOKS[0]!);
  }

  /** From an arm behind `at` along `yaw`, are all of these seen, with room to either side? */
  private static open(g: Game, seen: readonly { x: number; y: number; z: number }[], at: [number, number], y: number, yaw: number): boolean {
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    return seen.every((p) => [-OPEN, 0, OPEN].every((o) => [0, 0.7].every((h) =>
      g.physics.lineOfSight(_a.set(at[0] - s * ARM + c * o, y + 0.6 + h, at[1] - c * ARM - s * o), _b.set(p.x - s * 0.35 + c * o * 0.6, p.y + h, p.z - c * 0.35 - s * o * 0.6)))));
  }

  /** The talk is over: the lens comes round to look down the way they are to go. (It was left inside the station's wall, looking at their face.) */
  private point(): void {
    const g = this.g;
    const way = liftWalk(g.player.pos)?.pts;
    const p = g.player.pos;
    const to = way?.find((q) => Math.hypot(q.x - p.x, q.z - p.z) > 3.5);
    if (!to) return;
    const yaw = Math.atan2(to.x - p.x, to.z - p.z);
    const mine = [{ x: p.x, y: this.y + 0.95, z: p.z }];
    g.cam.yaw = yaw + (ROUND.find((a) => OnTheBench.open(g, mine, this.mine, this.y + 0.95, yaw + a)) ?? 0);
    g.cam.pitch = -0.1;
  }
  private talked = false;

  private pose(a: HumanAnim): void {
    a.seat ??= { y: BENCH.top, z: -FEET };
    if (!a.isPlaying('sit')) a.play('sit', { exclusive: false });
  }

  update(): boolean {
    const g = this.g;
    const pl = g.player;
    const n = this.sato;
    const talking = g.rpg.panels.isOpen;
    if (this.talked && !talking && !this.up) this.point();
    this.talked = talking;
    if (!this.up) {
      const moved = Math.hypot(pl.pos.x - this.mine[0], pl.pos.z - this.mine[1]) > 0.25 || Math.abs(pl.pos.y - this.y) > 0.6;
      const asked = Math.hypot(input.moveX, input.moveY) > 0.2 || (['jump', 'dodge', 'attack', 'aim'] as const).some((a) => input.down(a));
      if (moved || asked || pl.mode !== 'move' || g.state.dead) this.rise();
      else this.pose(pl.anim);
    }
    // (sent somewhere by the story, he has got up to go)
    if (n.place !== this.was.place) return false;
    if (n.anim) this.pose(n.anim);
    if (!this.up || n.dist < GONE) return true;
    n.moveTo(this.was.x, this.was.y, this.was.z, this.was.yaw, g);
    return false;
  }

  private rise(): void {
    const a = this.g.player.anim;
    this.up = true;
    a.seat = null;
    a.stop('sit');
  }

  dispose(): void {
    if (!this.up) this.rise();
    this.sato.sits = false;
    const a = this.sato.anim;
    if (!a) return;
    a.seat = null;
    a.stop('sit');
  }
}
