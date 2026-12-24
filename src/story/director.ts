// The scene director: one scene at a time, from data (scene-def.ts).
//
// The rules, each with a test (director.test.ts):
//  - A scene ends once, in stop(), however it ends: watched, skipped, a death,
//    a blow struck, the page closed and opened again.
//  - What it changes is changed once and is the same however much was watched.
//    The outcome is committed by one flag, so a scene cut short by a reload is
//    neither lost nor paid twice.
//  - Seen once, never played again: not after a death, not after a reload.
//  - While it has the player, nothing can hurt them, and they are given back
//    exactly as they were.
//
// It knows nothing of the game. Lens is the camera and Stage is everything
// else; story.ts makes both out of today's game. The lead plugs the one camera
// director in by writing another Lens (three methods).
import { Vector3 } from 'three';
import { frameShot, type Pose, type Subject } from './frame';
import type { Laid, Mark, P3, SceneDef, Shot } from './scene-def';
import { heldSecs } from './held';

/** The camera, as thinly as a scene can use it. */
export interface Lens {
  /** Hold this pose for this frame. `cut`: it is a new shot, do not ease from the last. */
  show(pose: Pose, cut: boolean, o?: Look): void;
  /** Give the lens back to play. `cut` after a skip. */
  release(cut: boolean): void;
  /** Is there nothing solid between a lens here and what it looks at? */
  clear(from: Vector3, to: Vector3): boolean;
}

/** How a shot is taken, beyond where from. */
export interface Look {
  /** Laid out by hand: what is near the lens is meant to be there, and nothing fades. */
  laid?: boolean;
  /** Metres from the lens to what is sharp (0: all of it), and how shallow it is. */
  focus?: number;
  open?: number;
}

export interface Stage {
  /** Take the player by the hand (cannot move, cannot be hurt, foes stand off), or let go. */
  hold(on: boolean): void;
  /** Where a mark is now, or null if they are not here. Heights are added by the director. */
  mark(name: string, out: Vector3): Vector3 | null;
  /** A point of one of the scene's own places, in the world; null if there is no such place now. */
  place?(space: string, p: P3, out: Vector3): Vector3 | null;
  /** Has the player moved or looked round since the last frame? (free scenes with shots) */
  reins?(): boolean;
  /** They have the lens back. */
  taken?(): void;
  /** The way the scene faces (radians). */
  yaw(def: SceneDef): number;
  /** Something happens (the scene's events). */
  act(event: string): void;
  /** Say a line (its voice, when there is one); null: silence. */
  say(id: string | null): void;
  seen(id: string): boolean;
  /** Record the outcome: kept in the save, sent as `scene:<id>`. */
  commit(id: string): void;
  dead(): boolean;
}

export type Why = 'end' | 'skip' | 'dead' | 'yield';
/** Hold this long to skip (seconds). */
export const SKIP_HOLD = 0.8;
/** A blow ends a scene only after this: a swing already on its way is not an answer. */
export const YIELD_AFTER = 0.7;
/** The lens may swing round this far to see past what stands in its way, nearest first. */
const SWINGS = [0, 20, -20, 40, -40, 70, -70, 110, -110, 180];
const RAD = Math.PI / 180;

export class SceneDirector {
  scene: SceneDef | null = null;
  t = 0;
  /** The line on screen (its script number). */
  line: string | null = null;
  /** How far a skip has been held, 0 to 1. */
  held = 0;
  /** Waiting for the one tap. */
  waiting = false;
  private waited = 0;
  /** It has been given. */
  tapped = false;
  /** A free scene's lens has been taken back by the player. */
  taken = false;
  last: { id: string; why: Why } | null = null;
  private did = 0;
  private shot = -1;
  private swing = 0;
  private readonly subject = new Vector3();

  constructor(
    private readonly lens: Lens,
    private readonly stage: Stage,
  ) {}

  /** Start one. False if it was seen before, another is on, or the player is dead. */
  play(def: SceneDef): boolean {
    if (this.scene || this.stage.dead() || this.stage.seen(def.id)) return false;
    this.scene = def;
    this.t = 0;
    this.did = 0;
    this.shot = -1;
    this.held = 0;
    this.waiting = false;
    this.waited = 0;
    this.tapped = false;
    this.taken = false;
    if (!def.free) this.stage.hold(true);
    return true;
  }

  /** Setup or a frame threw. Do not run the remaining events or mark it seen. */
  cancel(): void {
    const s = this.scene;
    this.scene = null;
    this.line = null;
    this.held = 0;
    this.waiting = false;
    if (s && (!s.free || (s.shots.length && !this.taken))) this.lens.release(true);
  }

  /** The one way a scene ends. A death before the end leaves it unseen only if nothing has happened in it yet. */
  stop(why: Why): void {
    const s = this.scene;
    if (!s) return;
    this.scene = null;
    this.line = null;
    this.held = 0;
    this.waiting = false;
    this.last = { id: s.id, why };
    const ev = s.events ?? [];
    try {
      while (this.did < ev.length) this.stage.act(ev[this.did++]!.do);
    } finally {
      this.stage.say(null);
      if (!s.free) {
        this.lens.release(why === 'skip' || why === 'yield');
        this.stage.hold(false);
      } else if (s.shots.length && !this.taken) this.lens.release(false);
      this.stage.commit(s.id);
    }
  }

  /** The one tap: the end, or on with the rest of the scene. */
  tap(): void {
    const s = this.scene;
    if (!s || !this.waiting) return;
    this.waiting = false;
    this.tapped = true;
    if (s.tap!.t >= s.length) this.stop('end');
  }

  /** The player struck out. */
  strike(): void {
    if (this.scene?.yields && this.t >= YIELD_AFTER) this.stop('yield');
  }

  /** Once a frame, on the clock: is a skip held? A scene waiting for its tap is not skipped past it. */
  hold(down: boolean, dt: number): void {
    const s = this.scene;
    if (!s || s.free || !down) {
      this.held = 0;
      return;
    }
    this.held = Math.min(1, this.held + dt / SKIP_HOLD);
    if (this.held < 1) return;
    this.held = 0;
    if (s.tap && !this.tapped) {
      if (!this.waiting) this.to(s.tap.t);
    } else this.stop('skip');
  }

  /** Jump on, doing everything on the way. */
  private to(t: number): void {
    const s = this.scene!;
    const ev = s.events ?? [];
    this.t = t;
    while (this.did < ev.length && ev[this.did]!.t <= t) this.stage.act(ev[this.did++]!.do);
  }

  update(dt: number, aspect: number): void {
    const s = this.scene;
    if (!s) return;
    if (this.stage.dead()) return this.stop('dead');
    const wait = s.tap && !this.tapped ? s.tap.t : s.length;
    this.to(Math.min(wait, this.t + dt));
    if (this.scene !== s) return;
    this.say(s);
    if (s.tap && !this.tapped && this.t >= s.tap.t) {
      // Start the six seconds on the prompt, even if a hold jumped to
      // it. Resume on the next frame, exactly as for the player's tap.
      if (this.waiting) this.waited += dt;
      this.waiting = true;
      if (s.tap.autoAfter !== undefined && this.waited >= s.tap.autoAfter) this.tap();
      if (this.scene !== s) return;
    }
    if (!s.free) this.frame(s, aspect);
    else if (s.shots.length && !this.taken) {
      // the player's own hands are on the reins: the first step or look takes the lens back for good
      if (this.stage.reins?.()) this.take();
      else this.frame(s, aspect);
    }
    if (this.t >= s.length && !this.waiting) this.stop('end');
  }

  /** A free scene has the lens just now (and will give it up at a touch). */
  get filming(): boolean {
    const s = this.scene;
    return !!s?.free && !this.taken && !!s.shots[this.shot] && !s.shots[this.shot]!.own;
  }

  private take(): void {
    this.taken = true;
    this.lens.release(false);
    this.stage.taken?.();
  }

  private say(s: SceneDef): void {
    let now: string | null = null;
    for (const l of s.lines ?? []) if (this.t >= l.t && this.t < l.t + heldSecs(l.id)) now = l.id;
    if (now === this.line) return;
    this.line = now;
    this.stage.say(now);
  }

  private at(m: Mark, out: Vector3): Vector3 | null {
    const [name, up] = m.split('+');
    const p = this.stage.mark(name!, out);
    if (p) p.y += up ? Number(up) : 0;
    return p;
  }

  private frame(s: SceneDef, aspect: number): void {
    // (told in words alone: story.ts tell())
    if (!s.shots.length) return;
    let i = 0;
    while (i + 1 < s.shots.length && this.t >= s.shots[i + 1]!.t) i++;
    const cut = i !== this.shot;
    const base = s.shots[i]!;
    if (base.own) {
      if (cut) this.lens.release(false);
      this.shot = i;
      return;
    }
    const d: Shot = { ...base, ...(aspect < 1 ? base.tall : null), laid: base.laid && { ...base.laid, ...(aspect < 1 ? base.tall?.laid : null) } };
    const end = s.shots[i + 1]?.t ?? s.length;
    const u = Math.min(1, Math.max(0, (this.t - base.t) / Math.max(0.01, end - base.t)));
    if (d.laid) {
      const pose = this.laid(d.laid, d.fov, u);
      if (!pose) return;
      this.shot = i;
      return this.lens.show(pose, cut, { laid: true, focus: this.sharp(d, pose), open: d.open });
    }
    const subjects: Subject[] = [];
    for (const m of d.frame) {
      const at = this.at(m, new Vector3());
      if (at) subjects.push({ at, r: d.room ?? 0.35 });
    }
    // (nobody in it is here: the last shot holds rather than looking at nothing)
    if (!subjects.length) return;
    const push = 1 + ((d.push ?? 1) - 1) * u * u * (3 - 2 * u);
    if (d.from) {
      const from = this.at(d.from, new Vector3());
      if (!from) return;
      const look = new Vector3();
      for (const q of subjects) look.addScaledVector(q.at, 1 / subjects.length);
      if (cut) this.shot = i;
      const pose = { pos: from, look, fov: aspect < 1 ? Math.min(75, d.fov * 1.35) : d.fov };
      this.lens.show(pose, cut, { focus: this.sharp(d, pose), open: d.open });
      return;
    }
    const yaw = this.stage.yaw(s);
    const pose = (swing: number) => frameShot(subjects, yaw + ((d.az ?? 0) + swing) * RAD, (d.el ?? 0) * RAD, d.fov, aspect, push);
    if (cut) {
      this.shot = i;
      this.swing = 0;
      this.subject.set(0, 0, 0);
      for (const q of subjects) this.subject.addScaledVector(q.at, 1 / subjects.length);
      this.swing = SWINGS.find((w) => this.lens.clear(pose(w).pos, this.subject)) ?? 0;
    }
    const at = pose(this.swing);
    this.lens.show(at, cut, { focus: this.sharp(d, at), open: d.open });
  }

  /** The lens where it was laid, `u` of the way through its move. */
  private laid(l: Laid, fov: number, u: number): Pose | null {
    if (l.hold) u = l.hold >= 1 ? 0 : Math.max(0, u - l.hold) / (1 - l.hold);
    const k = l.ease === 'even' ? u : l.ease === 'out' ? 1 - (1 - u) ** 3 : l.ease === 'in' ? u ** 3 : u * u * (3 - 2 * u);
    const mix = (a: P3, b: P3 | undefined): P3 => (b ? [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k] : a);
    const round = (a: P3, by: P3, b: P3): P3 => [0, 1, 2].map((i) => (1 - k) ** 2 * a[i]! + 2 * k * (1 - k) * by[i]! + k * k * b[i]!) as unknown as P3;
    const pos = this.stage.place?.(l.in, l.by && l.to ? round(l.from, l.by, l.to) : mix(l.from, l.to), new Vector3());
    const look = this.stage.place?.(l.in, mix(l.look, l.lookTo), new Vector3());
    if (!pos || !look) return null;
    if (l.sway) {
      // (slow, and never the same way twice: three swings that do not keep step)
      const w = this.t;
      const s = l.sway;
      pos.x += s * (Math.sin(w * 1.7) + 0.5 * Math.sin(w * 3.1 + 1));
      pos.y += s * (Math.sin(w * 2.3 + 2) * 0.8 + 0.4 * Math.sin(w * 4.7));
      pos.z += s * (Math.sin(w * 1.3 + 4) + 0.5 * Math.sin(w * 3.7 + 3));
    }
    return { pos, look, fov: l.fovTo === undefined ? fov : fov + (l.fovTo - fov) * k };
  }

  private sharp(d: Shot, p: Pose): number {
    if (d.focus === undefined) return 0;
    if (typeof d.focus === 'number') return d.focus;
    const at = this.at(d.focus, new Vector3());
    return at ? at.distanceTo(p.pos) : 0;
  }
}
