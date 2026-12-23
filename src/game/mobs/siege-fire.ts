// This exchange never books an attack, casts a damage ray, or emits a kill.
// At the gate the two reports, smoke and streaks precede the streamed bodies.
import { Group, Mesh, Vector3, type ShaderMaterial } from 'three';
import { MeshBuilder } from '../../chars/build';
import { makeLit } from '../../render/lit';
import { input } from '../../input';
import { Household, hallway } from './ranch-house';
import type { HumanBody } from './body';
import type { Game } from '../game';
import type { Mob } from './mob';
import type { SpawnDef } from './mobs';

const from = new Vector3(),
  to = new Vector3(),
  dir = new Vector3();
const out = new Vector3(-1, 0, 0);
const order = [1, 5, 3, 7] as const;
const cadence = [0.88, 1.07, 0.84, 1.18, 0.93, 0.89, 1.12, 0.92];
type Line = { s: SpawnDef; mob: Mob | null; nextAt: number };

export class RanchFire {
  private house = new Household();
  private lastReply = -10;
  private next = 0;
  private shots = 0;
  private reply = 0;
  private cursor = 0;
  private broken?: Mesh<import('three').BufferGeometry, ShaderMaterial>;
  private door?: Group;
  private elapsed = 0;
  private looking = false;

  begin(): void {
    this.clean();
    this.next = 0.42;
    this.reply = 1.35;
    this.shots = this.cursor = 0;
  }

  update(g: Game, dt: number, posts: readonly Line[], distance: number): void {
    if (distance > 95 || g.state.dead) return;
    this.next -= dt;
    this.reply -= dt;
    if (distance < 55) this.house.defend(g, dt, this.reply < 0.4 ? -this.reply : g.time - this.lastReply < 0.7 ? g.time - this.lastReply : -1);
    const peek = this.shots % 7 === 5;
    // One rise per beat, alternating ends. A lone survivor still gets time to load.
    let chosen: Line | undefined;
    for (let i = 0; i < order.length; i++) {
      const post = posts[order[(this.cursor + i) % order.length]];
      if (!post || post.nextAt) continue;
      const m = post.mob;
      if (m && (!m.mem.siegeHold || m.busy || g.time - (m.mem.lastVolley ?? -10) < 2.2)) continue;
      chosen = post;
      this.cursor = (this.cursor + i) % order.length;
      if (this.next <= 0.4 && m) {
        m.mem.siegePhase = -this.next;
        m.mem.peek = Number(peek);
      }
      break;
    }
    for (const { mob: m, s } of posts) {
      if (!m || !m.mem.siegeHold) continue;
      const elapsed = g.time - (m.mem.lastVolley ?? -10);
      const phase = m.mem.siegePhase ?? (elapsed < 0.7 ? elapsed : -1);
      (m.body as HumanBody).anim.siege(phase, s.z > 250 ? 0.7 : 1.2, !!m.mem.peek);
      delete m.mem.siegePhase;
    }
    if (this.next > 0 && this.reply > 0) return;
    const y = g.terrain.heightAt(448, 248.75);
    // Walt shoots wide, into dirt beside the line. In particular these pellets
    // must never kill the last gunhand for a player who is still on the bridge.
    if (this.reply <= 0) {
      const foe = posts.find((b) => b.mob && !b.mob.dead) ?? posts.find((b) => !b.nextAt);
      if (!foe) return;
      this.lastReply = g.time;
      this.reply = 3.6 + (this.shots % 3) * 0.46;
      this.next = Math.max(this.next, 0.38);
      from.set(447.76, y + 2.12, 251.45);
      this.house.shoot(from);
      const x = foe.s.x - 1.3,
        z = foe.s.z + 1.45;
      to.set(x, g.terrain.heightAt(x, z) + 0.08, z);
      dir.subVectors(to, from).normalize();
      g.sound.cue('shot_coachgun', from);
      g.vfx.muzzle(from, dir, 1.7, true, 'coachgun');
      for (const sign of [-1, 0, 1]) {
        to.x = x + sign * 0.42;
        g.vfx.tracer(from, to, 0.032, [6, 3.9, 1.6]);
      }
      g.vfx.impact(to, out, 'dirt');
      return;
    }
    if (!chosen) {
      this.next = 0.41;
      return;
    }
    {
      const { s, mob: m } = chosen;
      this.cursor = (this.cursor + 1) % order.length;
      this.next = cadence[this.shots++ % cadence.length]!;
      if (peek) {
        if (m) m.mem.lastVolley = g.time;
        return;
      }
      if (m) {
        m.mem.lastVolley = g.time;
        m.body.muzzle(from);
        m.body.fire();
      } else from.set(s.x, g.terrain.heightAt(s.x, s.z) + 1.46, s.z);
      const south = s.z > 250;
      const glass = south && !this.broken && distance < 45;
      const z = south ? 251.45 : 246.05;
      to.set(447.91, y + (glass ? 2.19 : 1.75 + 0.17 * (this.shots % 5)), z + (glass ? 0.24 : this.shots % 2 ? 0.52 : -0.51));
      dir.subVectors(to, from).normalize();
      g.sound.cue('shot_revolver', from);
      g.vfx.muzzle(from, dir, 1);
      if (distance > 30) {
        // The pen rails and lintel hide a pistol at the far end of the Longrope.
        // Let its powder smoke clear the fence and hang between reports.
        const far = Math.min(1, (distance - 30) / 40);
        g.vfx.glint(from, 0.4 + far * 0.62, 0.12, [5, 2.6, 0.65]);
        g.vfx.burst(from, {
          shape: 'steam',
          n: 4,
          dir,
          cone: 0.56,
          speed: [0.7, 2.1],
          up: 2.65,
          drag: 0.32,
          life: [2.6, 3.9],
          size: [0.32 + far * 0.32, 0.46 + far * 0.45],
          grow: 2.25,
          color: [1.15, 1.1, 1],
          alpha: 0.78,
        });
      }
      g.vfx.tracer(from, to, Math.min(0.092, 0.033 + distance * 0.0008), [6, 3.3, 1.15]);
      g.vfx.impact(to, out, 'wood');
      if (distance > 35) g.vfx.dust(to, 2.2, [0.92, 0.62, 0.34], out);
      if (glass) this.pane(g);
      return;
    }
  }

  private pane(g: Game): void {
    g.sound.cue('glass_break', to);
    g.vfx.burst(to, {
      shape: 'chip',
      n: 16,
      dir: out,
      cone: 1.25,
      speed: [1.5, 4.5],
      life: [0.32, 0.7],
      color: [1.5, 2.7, 3.1],
      size: [0.055, 0.15],
      gravity: 13,
      up: 1.2,
    });
    // A ragged hole persists in the upper light after the fragments drop.
    const b = new MeshBuilder();
    b.poly(
      [
        [0, 0, 0],
        [0, 0.16, 0.065],
        [0, 0.11, 0.11],
        [0, 0.18, 0.2],
        [0, 0.03, 0.17],
        [0, -0.11, 0.22],
        [0, -0.07, 0.08],
        [0, -0.16, 0.01],
        [0, -0.1, -0.06],
        [0, -0.15, -0.16],
        [0, 0.02, -0.13],
        [0, 0.16, -0.2],
        [0, 0.1, -0.04],
        [0, 0.16, 0.065],
      ],
      0x160f13,
      0,
      0,
      true,
    );
    this.broken = new Mesh(b.geometry(), makeLit());
    this.broken.position.copy(to);
    this.broken.position.x = 447.914;
    this.broken.name = 'Lazy K broken pane';
    g.gfx.scene.add(this.broken);
  }

  /** The original house is a solid batch. A moving front panel reveals the
   * unlit hall for the handoff, then closes over it and releases its meshes. */
  open(g: Game): void {
    this.elapsed = 0;
    this.looking = !g.state.dead && !g.horse?.mounted;
    if (this.looking) g.combat?.putAway();
    g.rpg?.npcs?.placeAll();
    this.house.walk(g);
    const frame = (this.door = new Group());
    frame.name = 'Lazy K front door';
    frame.position.set(447.976, g.terrain.heightAt(448, 248.75) + 0.39, 248.23);
    frame.rotation.y = -Math.PI / 2;
    const hall = new MeshBuilder();
    hall.box(0.52, 1.075, 0, 1.04, 2.15, 0.02, 0x180f0c);
    hallway(hall);
    hall.box(0.49, 0.095, 0.012, 0.94, 0.17, 0.02, 0x53321e);
    const panel = new MeshBuilder();
    panel.box(0.52, 1.075, 0.05, 1.035, 2.15, 0.055, 0x773227);
    for (const x of [0.07, 0.97]) panel.box(x, 1.075, 0.088, 0.115, 2.15, 0.03, 0x983a2b);
    for (const h of [0.1, 0.89, 2.07]) panel.box(0.52, h, 0.091, 0.85, 0.12, 0.03, 0x913829);
    for (const x of [0.31, 0.73]) {
      panel.box(x, 0.49, 0.084, 0.35, 0.54, 0.02, 0x60271e);
      for (const h of [1.21, 1.74]) panel.box(x, h, 0.082, 0.38, 0.49, 0.015, 0xb2773c);
    }
    panel.box(0.94, 1, 0.133, 0.085, 0.09, 0.11, 0xd3a44e, 0.6);
    const mat = makeLit();
    frame.add(new Mesh(hall.geometry(), mat), new Mesh(panel.geometry(), mat));
    g.gfx.scene.add(frame);
    g.sound.cue('door', frame.position);
  }

  finish(g: Game, dt: number): void {
    if (!this.door) {
      this.house.release();
      if (this.broken) this.clean();
      return;
    }
    this.elapsed += dt;
    // Follow Walt out of the door, then hand the view to the bay. The first
    // look input ends the assist for good, even if the thumb stops again.
    if (this.looking) {
      const t = this.elapsed, p = g.player.pos, h = g.horse;
      if (t > 3.4 || g.state.dead || h?.mounted || Math.abs(input.lookX) + Math.abs(input.lookY) > 0.002) this.looking = false;
      else {
        const bay = t > 1.95 && h?.present;
        const dx = (bay ? h.pos.x : 447.66 - 1.4 * t) - p.x;
        const dz = (bay ? h.pos.z : 248.75) - p.z;
        if (Math.hypot(dx, dz) > 1.1) g.cam.director?.follow('play', Math.atan2(dx, dz), 4, dt, { pitch: -0.12, after: 0.2 });
      }
    }
    const u = Math.max(0, Math.min(1, this.elapsed / 0.48, (6 - this.elapsed) / 0.82));
    this.door.children[1]!.rotation.y = -1.95 * u * u * (3 - 2 * u);
    if (this.elapsed >= 6) this.clean();
  }

  private clean(): void {
    this.house.stop();
    this.house.release();
    if (this.broken) {
      this.broken.removeFromParent();
      this.broken.geometry.dispose();
      this.broken.material.dispose();
      this.broken = undefined;
    }
    if (this.door) {
      this.door.removeFromParent();
      for (const child of this.door.children) (child as Mesh).geometry.dispose();
      ((this.door.children[0] as Mesh).material as ShaderMaterial).dispose();
      this.door = undefined;
    }
  }
}
