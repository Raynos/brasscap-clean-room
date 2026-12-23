// The Lazy K is the same eight spawn records the tracker knows, but the save,
// not a respawn timer, decides how many posts are still manned.
import type { Game } from '../game';
import { besieged } from '../siege-logic';
import { RanchFire } from './siege-fire';
import type { Mob } from './mob';
import type { HumanBody } from './body';
import type { SpawnDef } from './mobs';

interface Post {
  s: SpawnDef;
  nextAt: number;
  mob: Mob | null;
}

const NORTH = 'lazy_k.siege_north';
const SOUTH = 'lazy_k.siege_south';

export class Siege {
  private readonly posts: Post[] = [];
  private readonly awake = new Set<string>();
  private readonly fire = new RanchFire();
  private here = false;
  private counted = 0;
  private ran = false;
  private runUntil = 0;

  register(post: Post): boolean {
    if (post.s.camp !== NORTH && post.s.camp !== SOUTH) return false;
    if (!this.posts.includes(post)) {
      post.nextAt = Infinity;
      this.posts.push(post);
    }
    return true;
  }

  /** Leave corpses with the normal cleanup for quest enemies, and the tracker with an empty post. */
  private clear(g: Game, post: Post): void {
    const m = post.mob;
    if (m?.dead) m.spawnId = '';
    else if (m) g.mobs.despawn(m);
    post.mob = null;
  }

  update(g: Game, dt: number): void {
    if (!this.posts.length) return;
    const q = g.state.save.quests.mq03;
    const p = g.player.pos;
    const range = Math.hypot(p.x - 430, p.z - 250);
    if (!besieged(q) || range > 105 || Math.abs(p.y - 250.6) > 45) {
      if (this.here) {
        if (q?.objective === 3 && range < 105) this.fire.open(g);
        this.here = false;
        this.awake.clear();
        this.ran = false;
        for (const post of this.posts) {
          this.clear(g, post);
          post.nextAt = Infinity;
        }
      }
      this.fire.finish(g, dt);
      return;
    }
    const count = q!.objective === 2 ? q!.count : 0;
    if (!this.here) {
      this.here = true;
      this.fire.begin();
      // Old saves store a count, not eight identities. Keep a gun on each
      // side as long as possible, including when only one or two remain.
      this.counted = count;
      for (const [i, post] of this.posts.entries()) post.nextAt = [0, 4, 2, 6, 1, 5, 3, 7].indexOf(i) < count ? Infinity : 0;
    }
    if (g.state.dead || range > 60) this.awake.clear();
    for (const post of this.posts) {
      const m = post.mob;
      if (!m) continue;
      if (m.dead || m.hurt > 0 || (!g.state.dead && !g.zipline?.on && m.wpos.distanceToSquared(p) <= 12 * 12)) this.awake.add(m.camp);
      if (m.dead) {
        this.clear(g, post);
        // Deaths on the approach (or outside the region) were not credited.
        // They get relief once the kill step is live, never a phantom kill.
        if (this.counted < count) {
          this.counted++;
          post.nextAt = Infinity;
        } else post.nextAt = g.time + 3;
      }
    }
    // A kill elsewhere in the region can also satisfy the existing objective.
    while (this.counted < count) {
      const post = this.posts.find((b) => b.nextAt !== Infinity && !b.mob?.aggro) ?? this.posts.find((b) => b.nextAt !== Infinity);
      if (!post) break;
      if (post.mob) {
        post.mob.spawnId = '';
        g.mobs.dismiss(post.mob);
        post.mob = null;
      }
      post.nextAt = Infinity;
      this.counted++;
    }

    let committed = 0;
    for (const post of this.posts) {
      const { s } = post;
      if (post.nextAt === Infinity) continue;
      if (!post.mob && (post.nextAt === 0 || (q!.objective === 2 && post.nextAt <= g.time))) {
        // Same streaming radius as any other camp. Beyond it only the shots
        // and their impacts are needed, not eight extra human skeletons.
        if (Math.hypot(s.x - p.x, s.z - p.z) < 66) {
          const m = g.mobs.spawn(s.def, s.x, g.terrain.heightAt(s.x, s.z), s.z, s.yaw, { camp: s.camp, rare: false });
          if (m) {
            m.spawnId = s.id;
            post.mob = m;
            post.nextAt = 0;
          }
        }
      }
      const m = post.mob;
      if (!m) continue;
      if (m.aggro || m.state === 'notice') committed++;
    }
    // Count the short notice before aggro too. A shot across the yard cannot
    // let a second wave book four places while the first four are turning.
    for (const { mob: m } of this.posts) {
      if (!m || m.state === 'return') continue;
      m.mem.siegeGate = Number(m.camp === NORTH && m.def.brain === 'melee' && m.z < 239);
      const held = !m.aggro && m.state !== 'notice';
      const engage = !g.state.dead && this.awake.has(m.camp) && range <= 60;
      if (held && (!engage || committed >= 4)) {
        m.mem.siegeHold = 1;
        m.mem.siegeRun = 0;
        if (m.def.brain === 'gunner') m.body.aim(0.94, 0.025);
        continue;
      }
      if (held) {
        committed++;
        m.alerted = true;
      }
      if (m.mem.siegeHold) {
        m.mem.siegeHold = 0;
        (m.body as HumanBody).anim.siege();
        m.body.aim(0, 0);
      }
      // The last one breaks for the open yard, still a real, vulnerable
      // eighth target. Cornered or caught, he fights by the usual rules.
      if (count === 7 && !this.ran && !m.busy && !g.state.dead) {
        this.ran = true;
        this.runUntil = g.time + 1.7;
        m.mem.escapeX = 430 - m.x;
        m.mem.escapeZ = 249 - m.z;
        m.body.signal?.('panic', 1.35);
      }
      m.mem.siegeRun = count === 7 && this.runUntil > g.time && !g.state.dead ? 1 : 0;
      (m.body as HumanBody).anim.siegeRun(m.mem.siegeRun ? 1.7 - (this.runUntil - g.time) : undefined);
    }
    this.fire.update(g, dt, this.posts, range);
  }
}
