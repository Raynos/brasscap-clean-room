// The stampede as it is seen: the lead and a river of longhorns behind him, four abreast, each in his own place
// on the way they all go (a tail thirty metres long that hung straight out behind the lead would sweep the yard at
// every corner), their legs at the pace they are going. herd-logic.ts says where they are and which way they face; happenings.ts, why.
import * as THREE from 'three';
import { Batch } from './batch';
import { overRim, type HerdEnd } from './herd-logic';
import { alongRoute, routeLength } from './logic';
import { Steer } from './steer';
import { tier } from '../../base/tier';
import { STAMPEDE_LANES, STAMPEDE_ROUTES } from '../data/happenings';
import type { ExtraSite } from '../data/extras-sites';

/** Coats: some steers to each, and each lot in a step of its own (one shape a coat, so no two beside each other keep time). */
const HIDES = [[0xa65b34, 1], [0x88482b, 2], [0xa95129, 0], [0xc48a55, 3], [0x6b3a26, 1]] as const;
/** So many abreast, and between one and the next, m: across, and nose to tail. The first row's distance behind the lead. */
const ABREAST = 4;
const ACROSS = 1.8;
const AFTER = 2.75;
const FIRST = 3.4;
/** They begin to part so many metres before a post, and pass it with this much to spare, m. */
const PARTS = 7;
const SPARE = 0.8;
/** Corners are rounded over so many metres before and after. */
const ROUND = 3;

/** Where the `i`th runs (0 the lead): metres to the right of the way, and behind the lead. (That they fit between the pens: herd.world.test.ts.) */
export function placeOf(i: number, middle: number, out: { lat: number; back: number }): typeof out {
  if (!i) {
    out.lat = out.back = 0;
    return out;
  }
  const j = i - 1;
  const row = Math.floor(j / ABREAST);
  out.lat = middle + ((j % ABREAST) - (ABREAST - 1) / 2) * ACROSS + (row % 2 ? 0.25 : -0.25) + Math.sin(j * 7.1) * 0.1;
  out.back = FIRST + row * AFTER + Math.cos(j * 3.3) * 0.42;
  return out;
}

/** How far to the side one goes who runs `lat` metres to the right of the way at `w`, so as to pass every post. */
export function partFor(posts: readonly (readonly [number, number, number])[], w: { x: number; z: number; dx: number; dz: number }, lat: number): number {
  let by = 0;
  for (const [px, pz, r] of posts) {
    const ahead = (px - w.x) * w.dx + (pz - w.z) * w.dz;
    if (Math.abs(ahead) > PARTS) continue;
    const off = lat - ((px - w.x) * w.dz - (pz - w.z) * w.dx);
    const need = r + SPARE - Math.abs(off);
    if (need <= 0) continue;
    const u = Math.min(1, (1 - Math.abs(ahead) / PARTS) * 1.6);
    by += (off < 0 ? -need : need) * u * u * (3 - 2 * u);
  }
  return by;
}

/** The way `s` metres along, past either end of it too, its corners rounded; and which way it goes there. */
export function wayAt(route: readonly ExtraSite[], long: number, s: number, out: { x: number; z: number; dx: number; dz: number }): typeof out {
  let x = 0;
  let z = 0;
  let dx = 0;
  let dz = 0;
  for (let k = -1; k <= 1; k++) {
    const at = s + k * ROUND;
    const a = alongRoute(route, at, _along);
    const more = at < 0 ? at : Math.max(0, at - long);
    const px = a.x + a.dx * more;
    const pz = a.z + a.dz * more;
    x += px / 3;
    z += pz / 3;
    dx += px * k;
    dz += pz * k;
  }
  const l = Math.hypot(dx, dz) || 1;
  out.x = x;
  out.z = z;
  out.dx = dx / l;
  out.dz = dz / l;
  return out;
}

const _along = { x: 0, z: 0, dx: 0, dz: 1 };
const _way = { x: 0, z: 0, dx: 0, dz: 1 };
const _place = { lat: 0, back: 0 };
const turnTo = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Herd {
  /** How fast they are going, m/s, and which way the run goes. */
  speed = 0;
  yaw = 0;
  /** Where the lead is, and the last of them. */
  readonly head = new THREE.Vector3();
  readonly rear = new THREE.Vector3();
  /** (each coat is a shape to swing the legs of, and a draw and its shadow's: a phone has two) */
  private readonly coats = HIDES.slice(0, tier.herdCoats);
  private readonly steers = [new Steer(true), ...this.coats.map(([hide, pattern]) => new Steer(false, hide, pattern))];
  private readonly batches: Batch[];
  /** How many run behind the lead. */
  readonly behind = tier.herd - 1;
  private readonly xz = new Float32Array((this.behind + 1) * 2);
  private step = 0;
  private lastD = 0;
  private shown = false;

  constructor(scene: THREE.Object3D, mat: THREE.Material, private readonly heightAt: (x: number, z: number) => number) {
    this.batches = this.steers.map((s, i) => new Batch(scene, s.geometry, mat, i ? Math.ceil(this.behind / this.coats.length) : 1, 220));
    for (let i = 0; i <= this.behind; i++) this.batches[this.lot(i)]!.add(0, 0, 0, 0, i ? 0.94 + 0.05 * (i % 3) : 1.06);
    this.clear();
  }

  private lot(i: number): number {
    return i ? 1 + ((i - 1) % this.coats.length) : 0;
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
    const long = routeLength(route);
    const a = wayAt(route, long, d, _way);
    const want = Math.atan2(a.dx, a.dz);
    if (!this.shown) {
      this.yaw = want;
      this.lastD = d;
      this.speed = 0;
    }
    this.shown = true;
    this.yaw += turnTo(this.yaw, want) * Math.min(1, dt * 4);
    if (dt > 0) this.speed += (Math.min(9, Math.abs(d - this.lastD) / dt) - this.speed) * Math.min(1, dt * 6);
    this.lastD = d;
    const v = this.speed < 0.05 ? 0 : this.speed;
    // (a longer stride the faster they go, so that no foot slides)
    this.step = (this.step + ((v * dt) / (1.4 + 0.3 * v)) * Math.PI * 2) % (Math.PI * 2);
    const reach = v ? Math.min(0.62, 0.16 + 0.1 * v) : 0;
    const gait = Math.min(1, v / 4.5);
    for (let k = 0; k < this.steers.length; k++) this.steers[k]!.stride(this.step + k * 1.9, reach);

    const lane = STAMPEDE_LANES[Math.max(0, STAMPEDE_ROUTES.indexOf(route as ExtraSite[]))]!;
    const end = over ? wayAt(route, long, long + over.rim, _way) : null;
    const edge = end && d > long ? this.heightAt(end.x, end.z) : 0;
    for (let i = 0; i <= this.behind; i++) {
      const { lat: own, back } = placeOf(i, lane.middle, _place);
      const s = d - back;
      const w = wayAt(route, long, s, _way);
      const lat = own + partFor(lane.posts, w, own);
      const x = w.x + w.dz * lat;
      const z = w.z - w.dx * lat;
      const lot = this.lot(i);
      const beat = this.step + lot * 1.9;
      const ground = this.heightAt(x, z);
      const y = (over && d > long ? overRim(s - long - over.rim, over.speed, edge, ground) : ground) + Math.abs(Math.sin(beat)) * 0.14 * gait;
      // (each turns his own way about, and none quite square to the next)
      const face = (i ? Math.atan2(w.dx, w.dz) + Math.sin(i * 2.3) * (0.09 + 0.5 * turn) : this.yaw) + turn * Math.PI * (i % 2 ? -1 : 1);
      const slot = i ? Math.floor((i - 1) / this.coats.length) : 0;
      const b = this.batches[lot]!;
      b.set(slot, x, y, z, face, Math.sin(beat) * 0.09 * gait, i ? 0.94 + 0.05 * (i % 3) : 1.06);
      b.show(slot, true);
      this.xz[i * 2] = x;
      this.xz[i * 2 + 1] = z;
      if (!i) this.head.set(x, y, z);
      if (i === this.behind) this.rear.set(x, ground, z);
    }
  }

  /** Where the `i`th of them is, on the ground. */
  at(i: number, out: THREE.Vector3): THREE.Vector3 {
    const x = this.xz[i * 2]!;
    const z = this.xz[i * 2 + 1]!;
    return out.set(x, this.heightAt(x, z), z);
  }

  /** The nearest of them to (x, z) within `r`: how far, and the way from him to there; or null. */
  near(x: number, z: number, r: number, out: { x: number; z: number; d: number }): typeof out | null {
    out.d = r;
    for (let i = 0; i <= this.behind; i++) {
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
