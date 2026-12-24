// A living face on the processor: which moves are on and by how much, a blink, a look, a spoken line. It rewrites the
// points of one head, and only when something moved, so a crowd costs nothing and a phone needs no morph textures.
import type { FolkFile, FolkInfo, MoveRun, PieceInfo } from './file';
import { floats, view } from './file';
import type * as THREE from 'three';

export interface Line {
  /** the names of the moves, in the order of the weights */
  moves: string[];
  /** [seconds, weight, weight, …] in order of time */
  keys: number[][];
  dur?: number;
}

/** a feeling: held under everything else, and spoken over */
export const MOODS: Record<string, Record<string, number>> = {
  plain: {},
  wry: { smileL: 0.55, smileR: 0.12, squint: 0.35, browOutL: 0.5, press: 0.1 },
  warm: { smileL: 0.6, smileR: 0.55, squint: 0.5, browUp: 0.15 },
  hard: { browDownL: 0.85, browDownR: 0.9, squint: 0.45, press: 0.4, frown: 0.25 },
  startled: { wide: 0.9, browUp: 0.8, browOutL: 0.6, browOutR: 0.6, jaw: 0.18 },
  sad: { browUp: 0.8, frown: 0.5, lidsDown: 0.25 },
};

/** the weights of a spoken line at a time */
export function spoken(line: Line, t: number, out: Record<string, number>): void {
  const k = line.keys;
  if (!k.length || t <= k[0]![0]! || t >= k[k.length - 1]![0]!) return;
  let i = 1;
  while (i < k.length - 1 && k[i]![0]! < t) i++;
  const a = k[i - 1]!;
  const b = k[i]!;
  let f = (t - a[0]!) / Math.max(1e-4, b[0]! - a[0]!);
  f = f * f * (3 - 2 * f);
  line.moves.forEach((name, n) => {
    out[name] = (out[name] ?? 0) + a[n + 1]! + (b[n + 1]! - a[n + 1]!) * f;
  });
}

interface Move { ids: Uint16Array; by: Float32Array; turn: Float32Array }

/** one mesh whose points a face moves */
export class Soft {
  private moves: Record<string, Move> = {};
  private P0: Float32Array;
  private N0: Float32Array;
  private N: Float32Array;
  private on: Record<string, number> = {};
  private from = Infinity;
  private to = -1;
  private balls: { ids: number[]; c: [number, number, number]; yaw: number; pitch: number }[] = [];

  constructor(file: FolkFile, info: PieceInfo, private geo: THREE.BufferGeometry) {
    const p = geo.attributes.position!.array as Float32Array;
    const n = geo.attributes.normal!.array as Int8Array; // (by fours, 127 to one)
    this.P0 = p.slice();
    this.N0 = new Float32Array(p.length);
    for (let i = 0, k = 0; i < n.length; i += 4) for (let c = 0; c < 3; c++) this.N0[k++] = n[i + c]! / 127;
    this.N = this.N0.slice();
    for (const [name, r] of Object.entries(info.moves ?? {}) as [string, MoveRun][]) {
      const m = { ids: view(file.data, r.ids) as Uint16Array, by: floats(file.data, r.by), turn: floats(file.data, r.turn) };
      this.moves[name] = m;
      for (const i of m.ids) {
        if (i < this.from) this.from = i;
        if (i > this.to) this.to = i;
      }
    }
    const part = geo.attributes.part;
    if (part)
      for (const side of [0, 1]) {
        const ids: number[] = [];
        for (let i = 0; i < part.count; i++) if (Math.round(part.array[i * 4]!) === side + 1) ids.push(i);
        if (!ids.length) continue;
        this.balls.push({ ids, c: file.info.eyes[side]!, yaw: 0, pitch: 0 });
        this.from = Math.min(this.from, ids[0]!);
        this.to = Math.max(this.to, ids[ids.length - 1]!);
      }
    const all = new Set<number>();
    for (const k in this.moves) for (const i of this.moves[k]!.ids) all.add(i);
    for (const b of this.balls) for (const i of b.ids) all.add(i);
    this.touched = Uint32Array.from([...all].sort((a, b) => a - b));
  }
  /** Every point that any of it can move: a third or so of those from `from` to `to`. */
  private touched: Uint32Array;

  /**
   * Bring the mesh to these weights; false if it was there already, or so near that nobody could see it
   * (`slack` times a fiftieth of a millimetre: more for a face further off, see `slackAt`). `turned`: the camera
   * is behind the head, so only the hands count, which are in the same mesh.
   */
  set(w: Record<string, number>, yaw: [number, number], pitch: number, slack = 1, turned = false): boolean {
    let same = true;
    for (const k in this.moves) if ((!turned || k === 'gripL' || k === 'gripR') && Math.abs((w[k] ?? 0) - (this.on[k] ?? 0)) > 0.002 * slack) same = false;
    for (let i = 0; !turned && i < this.balls.length; i++) {
      const b = this.balls[i]!;
      if (Math.abs(b.yaw - yaw[i]!) > 0.001 * slack || Math.abs(b.pitch - pitch) > 0.001 * slack) same = false;
    }
    if (same) return false;
    const P = this.geo.attributes.position!.array as Float32Array;
    const { N, P0, N0, touched } = this;
    for (let i = 0; i < touched.length; i++) {
      const o = touched[i]! * 3;
      P[o] = P0[o]!;
      P[o + 1] = P0[o + 1]!;
      P[o + 2] = P0[o + 2]!;
      N[o] = N0[o]!;
      N[o + 1] = N0[o + 1]!;
      N[o + 2] = N0[o + 2]!;
    }
    for (const k in this.moves) {
      const v = w[k] ?? 0;
      this.on[k] = v;
      if (Math.abs(v) < 0.002) continue;
      const { ids, by, turn } = this.moves[k]!;
      for (let i = 0, j = 0; i < ids.length; i++, j += 4) {
        const o = ids[i]! * 3;
        P[o] = P[o]! + by[j]! * v;
        P[o + 1] = P[o + 1]! + by[j + 1]! * v;
        P[o + 2] = P[o + 2]! + by[j + 2]! * v;
        N[o] = N[o]! + turn[j]! * v;
        N[o + 1] = N[o + 1]! + turn[j + 1]! * v;
        N[o + 2] = N[o + 2]! + turn[j + 2]! * v;
      }
    }
    const cx = Math.cos(-pitch);
    const sx = Math.sin(-pitch);
    for (let side = 0; side < this.balls.length; side++) {
      const b = this.balls[side]!;
      b.yaw = yaw[side]!;
      b.pitch = pitch;
      const cy = Math.cos(b.yaw);
      const sy = Math.sin(b.yaw);
      const [mx, my, mz] = b.c;
      for (let q = 0; q < b.ids.length; q++) {
        const o = b.ids[q]! * 3;
        let x = P0[o]! - mx;
        let y = P0[o + 1]! - my;
        let z = P0[o + 2]! - mz;
        let z1 = y * sx + z * cx;
        P[o] = mx + x * cy + z1 * sy;
        P[o + 1] = my + y * cx - z * sx;
        P[o + 2] = mz - x * sy + z1 * cy;
        x = N0[o]!;
        y = N0[o + 1]!;
        z = N0[o + 2]!;
        z1 = y * sx + z * cx;
        N[o] = x * cy + z1 * sy;
        N[o + 1] = y * cx - z * sx;
        N[o + 2] = -x * sy + z1 * cy;
      }
    }
    const small = this.geo.attributes.normal!.array as Int8Array;
    for (let i = 0; i < touched.length; i++) {
      const at = touched[i]!;
      const x = N[at * 3]!;
      const y = N[at * 3 + 1]!;
      const z = N[at * 3 + 2]!;
      const k = 127 / (Math.sqrt(x * x + y * y + z * z) || 1);
      small[at * 4] = Math.round(x * k);
      small[at * 4 + 1] = Math.round(y * k);
      small[at * 4 + 2] = Math.round(z * k);
    }
    this.send('position', 3);
    this.send('normal', 4);
    return true;
  }

  private send(name: string, w: number): void {
    const at = this.geo.attributes[name] as THREE.BufferAttribute;
    at.clearUpdateRanges();
    at.addUpdateRange(this.from * w, (this.to + 1 - this.from) * w);
    at.needsUpdate = true;
  }
}

/**
 * How much of a move of the face is let go by (`Soft.set`) at `far` metres through a lens of `fov` degrees: a
 * seventh of a dot on a screen two thousand dots high.
 */
export const slackAt = (far: number, fov: number): number => Math.min(30, Math.max(1, 3 * far * (Math.tan((fov * Math.PI) / 360) / 0.577)));

/** What the face does now, on its points and in the numbers its materials read (`handles` in mats.ts). */
export function showFace(f: Face, info: FolkInfo, h: any, softs: readonly Soft[], slack: number, turned = false): void {
  const { w } = f;
  for (const s of softs) s.set(w, f.yaw, f.pitch, slack, turned);
  h.shut.value.set(w.blinkL ?? 0, w.blinkR ?? 0);
  const open = (s: number, up: boolean) => {
    const lid = info.lids[s]![up ? 0 : 1]![0]!;
    const low = info.lids[s]![1]![0]!;
    const b = (s ? w.blinkR : w.blinkL) ?? 0;
    return up ? lid + (low - lid) * b - (w.lidsDown ?? 0) * 0.003 - (w.squint ?? 0) * 0.0008 + (w.wide ?? 0) * 0.0015 : low + (w.squint ?? 0) * 0.0018;
  };
  h.lids.value.set(open(0, true), open(0, false), open(1, true), open(1, false));
  h.open.value = Math.min(1, Math.max(0, (w.jaw ?? 0) * (1 - 0.8 * (w.close ?? 0)) * 2.4 + (w.upperUp ?? 0) * 0.4 + (w.lowerDown ?? 0) * 0.4));
}

/** The parts of a mood that the mouth takes back while it speaks. */
const MOUTH = /^(smile|press|frown|jaw|close|stretch)/;
const mouths = new Map<string, boolean>();
const ofMouth = (k: string): boolean => {
  let v = mouths.get(k);
  if (v === undefined) mouths.set(k, (v = MOUTH.test(k)));
  return v;
};
const none = (o: Record<string, number>): boolean => {
  for (const _ in o) return false;
  return true;
};
const cl = (v: number, m: number): number => Math.max(-m, Math.min(m, v));

/** decides what a face does: rest, mood, blink, look and speech, eased so nothing snaps */
export class Face {
  /** what is on now */
  readonly w: Record<string, number> = {};
  mood: Record<string, number> = {};
  /** where the eyes want to look, seen from the head: + to its left, + up (radians) */
  lookYaw = 0;
  lookPitch = 0;
  yaw: [number, number] = [0, 0];
  pitch = 0;
  /** closes the hands: left, right */
  grip: [number, number] = [0, 0];
  line: Line | null = null;
  lineT = 0;
  private held: Record<string, number> = {};
  private talk: Record<string, number> = {};
  private blinkIn = 1.4;
  private blinkT = -1;
  private busy = 0;
  private dart = 0;
  private dx = 0;
  private dy = 0;
  private r: number;

  constructor(private info: FolkInfo, seed = 1) {
    this.r = (seed * 7919) % 2147483647 || 1;
  }

  private rand(): number {
    this.r = (this.r * 48271) % 2147483647;
    return this.r / 2147483647;
  }

  say(line: Line): void {
    this.line = line;
    this.lineT = 0;
  }

  blink(): void {
    this.blinkT = 0;
  }

  /** how much of their own face is left in whatever they feel */
  stays = 0.35;

  update(dt: number): void {
    const { w, held, info } = this;
    const ease = 1 - Math.exp(-dt * 7);
    const { mood } = this;
    const rest = none(mood) ? 1 : this.stays;
    // (no lists made: this is every face near by, every frame)
    for (const k in info.rest) held[k] ??= 0;
    for (const k in mood) held[k] ??= 0;
    for (const k in held) {
      const to = (info.rest[k] ?? 0) * rest + (mood[k] ?? 0);
      held[k] = held[k]! + (to - held[k]!) * ease;
    }
    for (const k in w) w[k] = 0;
    // the mouth's own share of a mood steps back while it speaks
    const { talk } = this;
    for (const k in talk) talk[k] = 0;
    if (this.line) {
      this.lineT += dt;
      spoken(this.line, this.lineT, talk);
      const end = this.line.keys[this.line.keys.length - 1]?.[0] ?? 0;
      if (this.lineT > end) this.line = null;
    }
    // (held between the sounds, so the smile does not flicker back at every closed one)
    const busy = (this.busy += ((this.line ? 1 : 0) - this.busy) * (1 - Math.exp(-dt * 9)));
    for (const k in held) w[k] = held[k]! * (ofMouth(k) ? 1 - 0.85 * busy : 1);
    for (const k in talk) w[k] = (w[k] ?? 0) + talk[k]!;
    // stress lifts the brows a little, as it does in anyone
    w.browUp = (w.browUp ?? 0) + Math.max(0, (talk.jaw ?? 0) - 0.6) * 0.5;
    // the eyes hold a point and dart about it
    this.dart -= dt;
    if (this.dart < 0) {
      this.dart = 0.5 + this.rand() * 1.9;
      this.dx = (this.rand() - 0.5) * 0.055;
      this.dy = (this.rand() - 0.5) * 0.03;
    }
    const q = 1 - Math.exp(-dt * 34);
    const yaw = cl(this.lookYaw + this.dx, 0.6);
    this.yaw[0] += (yaw - this.yaw[0]) * q;
    this.yaw[1] = this.yaw[0];
    this.pitch += (cl(this.lookPitch + this.dy, 0.42) - this.pitch) * q;
    // the lids ride with the eyes
    w.lidsDown = (w.lidsDown ?? 0) + Math.max(0, -this.pitch) * 1.6;
    w.wide = (w.wide ?? 0) + Math.max(0, this.pitch) * 1.1;
    this.blinkIn -= dt;
    if (this.blinkIn < 0) {
      this.blinkT = 0;
      this.blinkIn = this.rand() < 0.16 ? 0.28 : 1.8 + this.rand() * 3.6;
    }
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const t = this.blinkT;
      const shut = t < 0.075 ? t / 0.075 : t < 0.115 ? 1 : 1 - (t - 0.115) / 0.17;
      if (shut <= 0) this.blinkT = -1;
      else {
        const k = shut * shut * (3 - 2 * shut);
        w.blinkL = Math.max(w.blinkL ?? 0, k);
        w.blinkR = Math.max(w.blinkR ?? 0, k);
      }
    }
    const shut = Math.max(w.blinkL ?? 0, w.blinkR ?? 0);
    if (w.wide) w.wide *= 1 - shut;
    if (w.lidsDown) w.lidsDown *= 1 - shut;
    if (w.squint) w.squint *= 1 - shut;
    w.gripL = this.grip[0];
    w.gripR = this.grip[1];
    for (const k in w) w[k] = cl(w[k]!, 1.15);
  }
}
