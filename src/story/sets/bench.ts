// "Sit. Breathe." After the river the two of them are on the bench at the
// Halt, side by side, and stay there until the drifter gets up: any step, a
// jump, a shot. It is play and not a scene: Sato talks sitting down, and the
// view is the player's from the first frame.
import type { HumanAnim } from '../../chars/humanAnim';
import type { Game } from '../../game/game';
import type { NpcActor } from '../../game/rpg/npcs';
import { input } from '../../input';
import { nearestTrackS, trackFrame } from '../../world/rail';
import { PLATFORM } from '../../world/places/halt';

/** The bench by the south stair (world/places/canyon.ts), in the Halt's own frame; it faces the line. */
const BENCH = { x: -7.6, z: 4.6, top: 0.47 } as const;
/** Feet this far out from it, clear of its solid; and each this far from the middle of it. */
const FEET = 0.52;
const APART = 0.42;
/** Round from straight ahead of them, for the lens: before them and to the side, the line behind it. */
const LOOKS = Math.PI - 0.75;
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
    g.cam.yaw = yaw + LOOKS;
  }

  private pose(a: HumanAnim): void {
    a.seat ??= { y: BENCH.top, z: -FEET };
    if (!a.isPlaying('sit')) a.play('sit', { exclusive: false });
  }

  update(): boolean {
    const g = this.g;
    const pl = g.player;
    const n = this.sato;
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
