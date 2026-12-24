// The Silver Queen as the mob runtime drives her: her body (chars/queenBody.ts)
// behind the face every enemy has. The hunt (game/queen.ts) says where she
// stands and, under the rock, lays her along the train.
import * as THREE from 'three';
import { silverBead } from '../../chars/queenSilver';
import { BITE_PITCH, QUEEN_SIZE, QueenBody, jawAgainst, restingPose, type QueenPose } from '../../chars/queenBody';
import { BY_TAIL, type QueenMove } from '../../chars/queenMoves';
import { castsDynamic } from '../../render/shadows';
import { BORE } from '../queen-logic';
import type { Body } from './body';
import type { Attack } from './types';

const smooth = (a: number, b: number, t: number): number => THREE.MathUtils.smoothstep(t, a, b);

/** The last of the warning, when her head comes: before this she only rears and gapes. */
export const LUNGE = 0.3;
/** How far she opens for a bite: in the open, and under the timbers. */
/** Seconds she takes to go into the shape of a move. */
const INTO = 0.55;
/** How much of the end of a move she holds the shape for. */
const HELD = 0.62;
/** For the two done with her tail: seconds for her head to go under, and for the tail to come up; and from how far down, m. */
const DUCK = 0.7;
const SHOW = 0.4;
const DEEP = 16;
/** How wide she opens for each of the others. */
const JAW: Record<QueenMove, number> = { spit: 0.42, slam: 0, sweep: 0, coil: 0, breath: 1.15, below: 0.18 };
const GAPE = { open: 1.1, bore: 0.72 } as const;

/** Seconds her tail takes from one side to the other: it is over the mark when the warning is up. */
export const SWEEP = 0.62;

/** How far through its blow a move is, `t` seconds in: every one of them is there at `windup`. */
export function actAt(move: QueenMove, t: number, windup: number): number {
  switch (move) {
    case 'sweep':
      return THREE.MathUtils.clamp((t - windup) / SWEEP + 0.5, 0, 1);
    case 'coil':
      return smooth(windup - 0.42, windup, t);
    case 'below':
      return THREE.MathUtils.clamp((t - windup + 0.3) / 0.3, 0, 1);
    case 'breath':
    case 'spit':
      return THREE.MathUtils.clamp((t - windup) / 0.9, 0, 1);
    case 'slam':
      return 0;
  }
}

export interface BiteState {
  /** 0 watching .. 1 there. */
  lunge: number;
  jaw: number;
  landed: boolean;
}

/**
 * A bite at `t` seconds: she draws back and opens over the warning, comes in
 * the last LUNGE of it, and her teeth are there at `windup` exactly. They stay
 * in for most of `recover`. `shut`: the jaw's angle when they meet something.
 */
export function biteAt(t: number, windup: number, recover: number, gape: number, shut: number): BiteState {
  const from = windup - LUNGE;
  const u = THREE.MathUtils.clamp((t - from) / LUNGE, 0, 1);
  const free = windup + recover * 0.62;
  const back = smooth(free, windup + recover + 0.35, t);
  // (a little back first, then all of it at once)
  const lunge = t < from ? -0.12 * smooth(0, from, t) : t < windup ? -0.12 + 1.12 * u * u * u : 1 - back;
  const open = gape * smooth(0.1, windup * 0.6, t);
  const jaw = t < windup ? open : THREE.MathUtils.lerp(THREE.MathUtils.lerp(open, shut, smooth(windup, windup + 0.07, t)), 0, back);
  return { lunge, jaw, landed: t >= windup };
}

export class QueenFoe implements Body {
  readonly root = new THREE.Object3D();
  readonly materials: THREE.ShaderMaterial[];
  readonly armored = false;
  readonly body = new QueenBody();
  readonly p: QueenPose = restingPose();
  /** Bites that have landed: the hunt dents the car and shakes it when this goes up. */
  bites = 0;
  /** The spot of the bite under way, in the frame she stands in. */
  readonly mark = new THREE.Vector3();
  /** How far the head has come for it, -0.12 .. 1. */
  lunge = 0;
  /** The near side of the car, metres in front of her (out in the open). */
  wall = 17.5;
  private sunk = 1;
  /** What she is at: a bite under the rock, or one of the six moves in the open. */
  act: { kind: 'bite' | QueenMove; t: number; windup: number; recover: number; loosed?: boolean } | null = null;
  /** Blows of the other moves that have landed (a slam or a bite is in `bites`). */
  readonly struck = { n: 0, move: 'sweep' as QueenMove };
  /** Which way along the train she works from: it changes every time. */
  private way: 1 | -1 = 1;
  /** From this end only (the coach hangs there, and she is to be seen with it); 0: from either. */
  only: 0 | 1 | -1 = 0;
  /** The drop at her lips before she spits. */
  private readonly drop = silverBead();
  private hurt = 0;
  private deadT = -1;

  constructor() {
    this.root.add(this.body.mesh);
    this.materials = [this.body.material as unknown as THREE.ShaderMaterial];
    this.p.t = 3;
    castsDynamic(this.root);
    this.body.mesh.visible = false;
    this.drop.visible = false;
    this.drop.userData.cost = 'queen';
    this.body.spine[0]!.add(this.drop);
    for (let i = 0; i < 28; i++) this.shells.push({ at: new THREE.Vector3(), r: 1 });
  }

  side(): 1 | -1 {
    return this.way;
  }

  private readonly shells: { at: THREE.Vector3; r: number }[] = [];
  /** Out of the ground and in the shape of a move: a ball at every joint of her that is clear of it. */
  balls(): readonly { at: THREE.Vector3; r: number }[] | null {
    const p = this.p;
    if (p.bore || !p.move || p.into < 0.5) return null;
    for (let i = 0; i < 28; i++) {
      const b = this.shells[i]!;
      this.body.joint(i, b.at);
      b.r = Math.max(0.7, i < 16 ? 3 : 3 * Math.min(1, (27.6 - i) / 10));
    }
    return this.shells;
  }

  /** What to shoot at: her head, or the near side of the loop, or a third of the way down her tail. */
  mass(out: THREE.Vector3): boolean {
    const p = this.p;
    if (p.bore || !p.move || p.into < 0.5) return false;
    this.body.joint(p.move === 'coil' ? 17 : BY_TAIL.has(p.move) ? 22 : 1, out);
    return true;
  }

  get height(): number {
    return this.p.bore ? 3.6 : 22;
  }
  get radius(): number {
    return this.p.bore ? 1.7 : 3.4;
  }

  /** Lay her along the train under the rock, or stand her up in the open. */
  bore(on: boolean): void {
    if (this.p.bore === on) return;
    this.p.bore = on;
    this.root.scale.setScalar(on ? QUEEN_SIZE.bore : 1);
    this.p.raised = 0;
    this.p.snap = 0;
    this.p.jaw = 0;
    this.act = null;
    this.lunge = 0;
    this.p.move = null;
    this.p.into = 0;
    this.drop.visible = false;
  }

  setMove(): void {}

  /** Where the blow goes: in her frame, and from where she stands and faces. */
  strikeAt(at: THREE.Vector3, pos: THREE.Vector3, yaw: number, way?: 1 | -1): void {
    this.mark.copy(at);
    // (under the rock her teeth come down at their feet, not round them: whoever stood still is seen to be bitten)
    if (this.p.bore) this.mark.z -= BORE.short;
    const dx = at.x - pos.x;
    const dz = at.z - pos.z;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    this.p.aim.set(dx * c - dz * s, at.y - pos.y, dx * s + dz * c);
    // (the train runs along the frame's z)
    this.way = way ?? (this.only || (-this.way as 1 | -1));
    this.p.rail.set(-s * this.way, 0, c * this.way);
  }

  attack(a: Attack): void {
    const kind = this.p.bore ? 'bite' : a.kind === 'spit' ? 'spit' : a.kind === 'deck' ? a.move : a.kind === 'aoe' && a.anim === 'below' ? 'below' : 'slam';
    this.act = { kind, t: 0, windup: a.windup, recover: Math.max(0.2, a.recover) };
    if (kind === 'bite') return;
    this.p.move = kind;
    this.p.warn = 0;
    this.p.act = 0;
    if (a.kind === 'deck') this.p.half = a.half;
  }

  aim(): void {}
  fire(): void {}
  setAir(): void {}
  setSunk(v: number): void {
    this.sunk = v;
  }

  flinch(strength: number): void {
    this.hurt = Math.min(0.3, this.hurt + strength * 0.25);
    this.body.material.uniforms.uFlash!.value = 0.3;
  }
  stagger(): void {
    this.hurt = 0.3;
    // (made to let go)
    const a = this.act;
    if (this.p.bore || !a || a.kind === 'bite' || a.loosed || a.t >= a.windup) return;
    if (a.kind === 'slam') this.act = null;
    else {
      // (straight to the end of it, without the blow)
      a.loosed = true;
      a.t = a.windup + (BY_TAIL.has(a.kind) ? 0.45 : a.recover * HELD);
    }
  }
  die(): void {
    this.deadT = 0;
    this.act = null;
  }

  update(dt: number): void {
    const p = this.p;
    const slow = this.deadT >= 0 ? Math.max(0, 1 - this.deadT) : 1;
    p.t += dt * slow;
    this.hurt *= Math.exp(-dt * 6);
    const fl = this.body.material.uniforms.uFlash!;
    fl.value = fl.value < 0.01 ? 0 : fl.value * Math.exp(-dt * 14);
    // up in a second and a half, down in one
    const up = this.sunk > 0.5 && this.deadT < 0 ? 0 : 1;
    p.raised = THREE.MathUtils.clamp(p.raised + (up ? dt / 1.5 : -dt), 0, 1);
    let snap = 0;
    let jaw = 0;
    let duck = 1;
    const a = this.act;
    if (a) {
      const was = a.t;
      a.t += dt;
      if (a.kind === 'bite' || a.kind === 'slam') {
        const gap = this.wall - (p.aim.z - QUEEN_SIZE.bite * Math.cos(BITE_PITCH) + QUEEN_SIZE.tooth * Math.sin(BITE_PITCH));
        const b = biteAt(a.t, a.windup, a.recover, p.bore ? GAPE.bore : GAPE.open, p.bore ? 0.04 : jawAgainst(gap) - QUEEN_SIZE.shut);
        this.lunge = b.lunge;
        snap = p.bore ? THREE.MathUtils.clamp(b.lunge, 0, 1) : Math.max(0, b.lunge);
        // (folded over them she keeps it shut until she drops: it is her snout that points)
        jaw = a.kind === 'slam' ? b.jaw * smooth(a.windup - 0.5, a.windup - 0.2, a.t) : b.jaw;
        if (b.landed && was < a.windup) this.bites++;
        // worrying at it
        if (b.landed && b.lunge > 0.95) jaw += 0.05 * (0.5 + 0.5 * Math.sin(a.t * 19));
      } else {
        jaw = JAW[a.kind] * smooth(0.1, a.windup * 0.7, a.t) * (1 - smooth(a.windup + (a.kind === 'breath' ? 1.2 : 0.2), a.windup + a.recover, a.t));
        if (a.t >= a.windup && was < a.windup) {
          this.struck.n++;
          this.struck.move = a.kind;
        }
      }
      if (a.kind !== 'bite') {
        // into the shape of it in the first of the warning, and out of it when it has landed (a slam goes on into the bite)
        p.warn = Math.min(1, a.t / a.windup);
        if (!a.loosed) p.act = actAt(a.kind, a.t, a.windup);
        const end = a.windup + (BY_TAIL.has(a.kind) ? 0.45 : a.recover * HELD);
        if (BY_TAIL.has(a.kind)) {
          // her head goes under, and then her tail comes up; and the other way about
          const show = a.kind === 'coil' ? 1.2 : SHOW;
          const gone = end + (a.kind === 'coil' ? 1.1 : DUCK);
          p.into = a.t > DUCK && a.t < gone ? 1 : 0;
          p.dip = DEEP * (1 - smooth(DUCK, DUCK + show, a.t) + smooth(end, gone, a.t));
          duck = 1 - smooth(0, DUCK, a.t) + smooth(gone, gone + 1, a.t);
        } else {
          p.dip = 0;
          const off = a.kind === 'slam' ? smooth(a.windup - LUNGE, a.windup - 0.04, a.t) : smooth(end, a.windup + a.recover + 0.35, a.t);
          p.into = smooth(0, INTO, a.t) * (1 - off);
        }
      }
      if (BY_TAIL.has(a.kind as QueenMove) ? a.t > a.windup && duck >= 1 : a.t > a.windup + a.recover + 0.35) {
        this.act = null;
        p.into = 0;
      }
    } else {
      this.lunge = 0;
      // (called off half way: back to her watching)
      p.into = Math.max(0, p.into - dt / 0.5);
      if (p.into <= 0) p.move = null;
      jaw = 0.07 * (0.5 + 0.5 * Math.sin(p.t * 1.6));
    }
    p.snap = snap;
    p.toss = this.hurt;
    if (this.deadT >= 0) {
      this.deadT += dt;
      p.limp = smooth(0, 1.6, this.deadT);
      p.snap *= 1 - p.limp;
      jaw = THREE.MathUtils.lerp(jaw, 0.4, p.limp);
    }
    p.jaw = jaw;
    // one drop, swelling at her lips until it goes
    const spit = a?.kind === 'spit' && a.t < a.windup ? smooth(0.25, a.windup * 0.8, a.t) : 0;
    this.drop.visible = spit > 0.02;
    if (this.drop.visible) {
      this.drop.position.set(0, -0.75 - 0.35 * spit, QUEEN_SIZE.bite + 0.5);
      this.drop.scale.set(0.95 * spit, (0.95 + 0.07 * Math.sin(p.t * 11)) * spit, 0.95 * spit);
    }
    this.body.mesh.visible = p.bore || p.raised > 0.01;
    if (!this.body.mesh.visible) return;
    // (the rise eases at both ends)
    const r = p.raised;
    p.raised = r * r * (3 - 2 * r) * duck;
    this.body.pose(p);
    p.raised = r;
  }

  head(out: THREE.Vector3): THREE.Vector3 {
    const skull = this.body.spine[0]!;
    skull.updateWorldMatrix(true, false);
    return skull.localToWorld(out.set(0, 0.4, QUEEN_SIZE.mouth));
  }
  muzzle(out: THREE.Vector3): THREE.Vector3 {
    return this.head(out);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.drop.geometry.dispose();
    this.drop.material.dispose();
    this.body.dispose();
  }
}
