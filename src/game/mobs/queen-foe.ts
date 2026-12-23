// The Silver Queen as the mob runtime drives her: her body (chars/queenBody.ts)
// behind the face every enemy has. The hunt (game/queen.ts) says where she
// stands and, under the rock, lays her along the train.
import * as THREE from 'three';
import { BITE_PITCH, QUEEN_SIZE, QueenBody, jawAgainst, restingPose, type QueenPose } from '../../chars/queenBody';
import { castsDynamic } from '../../render/shadows';
import { BORE } from '../queen-logic';
import type { Body } from './body';
import type { Attack } from './types';

const smooth = (a: number, b: number, t: number): number => THREE.MathUtils.smoothstep(t, a, b);

/** The last of the warning, when her head comes: before this she only rears and gapes. */
export const LUNGE = 0.3;
/** How far she opens for a bite: in the open, and under the timbers. */
const GAPE = { open: 1.1, bore: 0.72 } as const;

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
  private act: { kind: 'bite' | 'spit'; t: number; windup: number; recover: number } | null = null;
  private hurt = 0;
  private deadT = -1;

  constructor() {
    this.root.add(this.body.mesh);
    this.materials = [this.body.material as unknown as THREE.ShaderMaterial];
    this.p.t = 3;
    castsDynamic(this.root);
    this.body.mesh.visible = false;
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
  }

  setMove(): void {}

  /** Where the blow goes: in her frame, and from where she stands and faces. */
  strikeAt(at: THREE.Vector3, pos: THREE.Vector3, yaw: number): void {
    this.mark.copy(at);
    // (under the rock her teeth come down at their feet, not round them: whoever stood still is seen to be bitten)
    if (this.p.bore) this.mark.z -= BORE.short;
    const dx = at.x - pos.x;
    const dz = at.z - pos.z;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    this.p.aim.set(dx * c - dz * s, at.y - pos.y, dx * s + dz * c);
  }

  attack(a: Attack): void {
    this.act = { kind: a.kind === 'spit' ? 'spit' : 'bite', t: 0, windup: a.windup, recover: Math.max(0.2, a.recover) };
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
    const a = this.act;
    if (a) {
      const was = a.t;
      a.t += dt;
      if (a.kind === 'bite') {
        const gap = this.wall - (p.aim.z - QUEEN_SIZE.bite * Math.cos(BITE_PITCH) + QUEEN_SIZE.tooth * Math.sin(BITE_PITCH));
        const b = biteAt(a.t, a.windup, a.recover, p.bore ? GAPE.bore : GAPE.open, p.bore ? 0.04 : jawAgainst(gap) - QUEEN_SIZE.shut);
        this.lunge = b.lunge;
        snap = p.bore ? THREE.MathUtils.clamp(b.lunge, 0, 1) : Math.max(0, b.lunge);
        jaw = b.jaw;
        if (b.landed && was < a.windup) this.bites++;
        // worrying at it
        if (b.landed && b.lunge > 0.95) jaw += 0.05 * (0.5 + 0.5 * Math.sin(a.t * 19));
      } else jaw = 0.8 * smooth(0.1, a.windup * 0.8, a.t) * (1 - smooth(a.windup + 0.2, a.windup + a.recover, a.t));
      if (a.t > a.windup + a.recover + 0.35) this.act = null;
    } else {
      this.lunge = 0;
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
    this.body.mesh.visible = p.bore || p.raised > 0.01;
    if (!this.body.mesh.visible) return;
    // (the rise eases at both ends)
    const r = p.raised;
    p.raised = r * r * (3 - 2 * r);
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
    this.body.dispose();
  }
}
