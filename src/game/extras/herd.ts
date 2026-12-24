// The stampede as it is seen: the lead and seven behind him, each in his place, their legs at the pace
// they are going. herd-logic.ts says where they are and which way they face; happenings.ts, why.
import * as THREE from 'three';
import { Batch } from './batch';
import { overRim, type HerdEnd } from './herd-logic';
import { alongRoute } from './logic';
import { Steer } from './steer';
import type { ExtraSite } from '../data/extras-sites';

const BEHIND = 7;
/** Coats: a few steers to each, and each lot in a step of its own (one shape a coat, so no two beside each other keep time). */
const COATS = [[0xa65b34, 1], [0x88482b, 2], [0xa95129, 0]] as const;
/** Between one and the next, m: across, and nose to tail. */
const ACROSS = 2.9;
const AFTER = 3.3;

const _along = { x: 0, z: 0, dx: 0, dz: 1 };
const turnTo = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Herd {
  /** How fast they are going, m/s, and which way the run goes. */
  speed = 0;
  yaw = 0;
  /** Where the lead is, and the last of them. */
  readonly head = new THREE.Vector3();
  readonly rear = new THREE.Vector3();
  private readonly steers = [new Steer(true), ...COATS.map(([hide, pattern]) => new Steer(false, hide, pattern))];
  private readonly batches: Batch[];
  private readonly xz = new Float32Array((BEHIND + 1) * 2);
  private step = 0;
  private lastD = 0;
  private shown = false;

  constructor(scene: THREE.Object3D, mat: THREE.Material, private readonly heightAt: (x: number, z: number) => number) {
    this.batches = this.steers.map((s, i) => new Batch(scene, s.geometry, mat, i ? Math.ceil(BEHIND / COATS.length) : 1, 220));
    for (let i = 0; i <= BEHIND; i++) this.batches[this.lot(i)]!.add(0, 0, 0, 0, i ? 0.94 + 0.05 * (i % 3) : 1.06);
    this.clear();
  }

  private lot(i: number): number {
    return i ? 1 + ((i - 1) % COATS.length) : 0;
  }

  clear(): void {
    for (const b of this.batches) b.clear();
    this.shown = false;
    this.speed = 0;
  }

  update(dt: number, x: number, y: number, z: number): void {
    for (const b of this.batches) b.update(dt, x, y, z);
  }

  /** All of them, the lead `d` metres along and each turned about by `turn` (0..1). `over`: the run is done, and past its end they fall. */
  pose(route: readonly ExtraSite[], d: number, turn: number, dt: number, over: HerdEnd | null): void {
    const a = alongRoute(route, d, _along);
    const want = Math.atan2(a.dx, a.dz);
    if (!this.shown) {
      this.yaw = want;
      this.lastD = d;
      this.speed = 0;
    }
    this.shown = true;
    // (the route has corners: they come round them in a curve)
    this.yaw += turnTo(this.yaw, want) * Math.min(1, dt * 2.5);
    if (dt > 0) this.speed += (Math.min(9, Math.abs(d - this.lastD) / dt) - this.speed) * Math.min(1, dt * 6);
    this.lastD = d;
    const v = this.speed < 0.05 ? 0 : this.speed;
    // (a longer stride the faster they go, so that no foot slides)
    this.step = (this.step + ((v * dt) / (1.4 + 0.3 * v)) * Math.PI * 2) % (Math.PI * 2);
    const reach = v ? Math.min(0.62, 0.16 + 0.1 * v) : 0;
    const gait = Math.min(1, v / 4.5);
    for (let k = 0; k < this.steers.length; k++) this.steers[k]!.stride(this.step + k * 1.9, reach);

    const dx = Math.sin(this.yaw);
    const dz = Math.cos(this.yaw);
    const past = over ? d - over.long : 0;
    const edge = past > 0 ? this.heightAt(a.x + a.dx * over!.rim, a.z + a.dz * over!.rim) : 0;
    for (let i = 0; i <= BEHIND; i++) {
      const j = i - 1;
      const lat = i ? ((j % 3) - 1) * ACROSS + Math.sin(j * 7.1) * 0.6 : 0;
      const back = i ? AFTER * (0.85 + Math.floor(j / 3)) + Math.cos(j * 3.3) * 0.7 : 0;
      const on = Math.max(0, past) - back;
      const x = a.x + dz * lat + dx * on;
      const z = a.z - dx * lat + dz * on;
      const lot = this.lot(i);
      const beat = this.step + lot * 1.9;
      const ground = this.heightAt(x, z);
      const y = (over ? overRim(past > 0 ? on - over.rim : -1, over.speed, edge, ground) : ground) + Math.abs(Math.sin(beat)) * 0.14 * gait;
      // (each turns his own way about, and none quite square to the next)
      const face = this.yaw + (i ? Math.sin(j * 2.3) * (0.12 + 0.5 * turn) : 0) + turn * Math.PI * (i % 2 ? -1 : 1);
      const slot = i ? Math.floor(j / COATS.length) : 0;
      const b = this.batches[lot]!;
      b.set(slot, x, y, z, face, Math.sin(beat) * 0.09 * gait, i ? 0.94 + 0.05 * (i % 3) : 1.06);
      b.show(slot, true);
      this.xz[i * 2] = x;
      this.xz[i * 2 + 1] = z;
      if (!i) this.head.set(x, y, z);
      if (i === BEHIND) this.rear.set(x, ground, z);
    }
  }

  /** The nearest of them to (x, z) within `r`: how far, and the way from him to there; or null. */
  near(x: number, z: number, r: number, out: { x: number; z: number; d: number }): typeof out | null {
    out.d = r;
    for (let i = 0; i <= BEHIND; i++) {
      const ex = x - this.xz[i * 2]!;
      const ez = z - this.xz[i * 2 + 1]!;
      const d = Math.hypot(ex, ez);
      if (d >= out.d) continue;
      out.d = d;
      out.x = ex / (d || 1);
      out.z = ez / (d || 1);
    }
    return out.d < r ? out : null;
  }
}
