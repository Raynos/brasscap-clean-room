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
import type { Mark, SceneDef, Shot } from './scene-def';
import { lineSecs } from './script';

/** The camera, as thinly as a scene can use it. */
export interface Lens {
  /** Hold this pose for this frame. `cut`: it is a new shot, do not ease from the last. */
  show(pose: Pose, cut: boolean): void;
  /** Give the lens back to play. `cut` after a skip. */
  release(cut: boolean): void;
  /** Is there nothing solid between a lens here and what it looks at? */
  clear(from: Vector3, to: Vector3): boolean;
}

export interface Stage {
  /** Take the player by the hand (cannot move, cannot be hurt, foes stand off), or let go. */
  hold(on: boolean): void;
  /** Where a mark is now, or null if they are not here. Heights are added by the director. */
  mark(name: string, out: Vector3): Vector3 | null;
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
  /** It has been given. */
  tapped = false;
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
    this.tapped = false;
    if (!def.free) this.stage.hold(true);
    return true;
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
      }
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
    if (s.tap && !this.tapped && this.t >= s.tap.t) this.waiting = true;
    if (!s.free) this.frame(s, aspect);
    if (this.t >= s.length && !this.waiting) this.stop('end');
  }

  private say(s: SceneDef): void {
    let now: string | null = null;
    for (const l of s.lines ?? []) if (this.t >= l.t && this.t < l.t + lineSecs(l.id)) now = l.id;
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
    let i = 0;
    while (i + 1 < s.shots.length && this.t >= s.shots[i + 1]!.t) i++;
    const cut = i !== this.shot;
    const base = s.shots[i]!;
    const d: Shot = { ...base, ...(aspect < 1 ? base.tall : null) };
    const subjects: Subject[] = [];
    for (const m of d.frame) {
      const at = this.at(m, new Vector3());
      if (at) subjects.push({ at, r: d.room ?? 0.35 });
    }
    // (nobody in it is here: the last shot holds rather than looking at nothing)
    if (!subjects.length) return;
    const end = s.shots[i + 1]?.t ?? s.length;
    const u = Math.min(1, Math.max(0, (this.t - base.t) / Math.max(0.01, end - base.t)));
    const push = 1 + ((d.push ?? 1) - 1) * u * u * (3 - 2 * u);
    if (d.from) {
      const from = this.at(d.from, new Vector3());
      if (!from) return;
      const look = new Vector3();
      for (const q of subjects) look.addScaledVector(q.at, 1 / subjects.length);
      if (cut) this.shot = i;
      this.lens.show({ pos: from, look, fov: aspect < 1 ? Math.min(75, d.fov * 1.35) : d.fov }, cut);
      return;
    }
    const yaw = this.stage.yaw(s);
    const pose = (swing: number) => frameShot(subjects, yaw + (d.az + swing) * RAD, d.el * RAD, d.fov, aspect, push);
    if (cut) {
      this.shot = i;
      this.swing = 0;
      this.subject.set(0, 0, 0);
      for (const q of subjects) this.subject.addScaledVector(q.at, 1 / subjects.length);
      this.swing = SWINGS.find((w) => this.lens.clear(pose(w).pos, this.subject)) ?? 0;
    }
    this.lens.show(pose(this.swing), cut);
  }
}
