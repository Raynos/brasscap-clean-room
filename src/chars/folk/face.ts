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
  }

  /** bring the mesh to these weights; false if it was there already */
  set(w: Record<string, number>, yaw: [number, number], pitch: number): boolean {
    let same = true;
    for (const k in this.moves) if (Math.abs((w[k] ?? 0) - (this.on[k] ?? 0)) > 0.002) same = false;
    this.balls.forEach((b, i) => {
      if (Math.abs(b.yaw - yaw[i]!) > 0.001 || Math.abs(b.pitch - pitch) > 0.001) same = false;
    });
    if (same) return false;
    const P = this.geo.attributes.position!.array as Float32Array;
    const N = this.N;
    const a = this.from * 3;
    const z = (this.to + 1) * 3;
    P.set(this.P0.subarray(a, z), a);
    N.set(this.N0.subarray(a, z), a);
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
    this.balls.forEach((b, side) => {
      b.yaw = yaw[side]!;
      b.pitch = pitch;
      const cy = Math.cos(b.yaw);
      const sy = Math.sin(b.yaw);
      const cx = Math.cos(-pitch);
      const sx = Math.sin(-pitch);
      for (const i of b.ids) {
        for (const [A, A0, c] of [[P, this.P0, b.c], [N, this.N0, [0, 0, 0]]] as const) {
          const x = A0[i * 3]! - c[0]!;
          const y = A0[i * 3 + 1]! - c[1]!;
          const zz = A0[i * 3 + 2]! - c[2]!;
          const y1 = y * cx - zz * sx;
          const z1 = y * sx + zz * cx;
          A[i * 3] = c[0]! + x * cy + z1 * sy;
          A[i * 3 + 1] = c[1]! + y1;
          A[i * 3 + 2] = c[2]! - x * sy + z1 * cy;
        }
      }
    });
    const small = this.geo.attributes.normal!.array as Int8Array;
    for (let i = this.from; i <= this.to; i++) {
      const o = i * 3;
      const k = 127 / (Math.hypot(N[o]!, N[o + 1]!, N[o + 2]!) || 1);
      small[i * 4] = Math.round(N[o]! * k);
      small[i * 4 + 1] = Math.round(N[o + 1]! * k);
      small[i * 4 + 2] = Math.round(N[o + 2]! * k);
    }
    for (const [k, w] of [['position', 3], ['normal', 4]] as const) {
      const at = this.geo.attributes[k] as THREE.BufferAttribute;
      at.clearUpdateRanges();
      at.addUpdateRange(this.from * w, (this.to + 1 - this.from) * w);
      at.needsUpdate = true;
    }
    return true;
  }
}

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

  update(dt: number): void {
    const { w, held, info } = this;
    const ease = 1 - Math.exp(-dt * 7);
    for (const k of new Set([...Object.keys(held), ...Object.keys(info.rest), ...Object.keys(this.mood)])) {
      const to = (info.rest[k] ?? 0) * (Object.keys(this.mood).length ? 0.35 : 1) + (this.mood[k] ?? 0);
      held[k] = (held[k] ?? 0) + (to - (held[k] ?? 0)) * ease;
    }
    for (const k in w) w[k] = 0;
    // the mouth's own share of a mood steps back while it speaks
    let talk: Record<string, number> = {};
    if (this.line) {
      this.lineT += dt;
      spoken(this.line, this.lineT, talk);
      const end = this.line.keys[this.line.keys.length - 1]?.[0] ?? 0;
      if (this.lineT > end) this.line = null;
    }
    // (held between the sounds, so the smile does not flicker back at every closed one)
    const busy = (this.busy += ((this.line ? 1 : 0) - this.busy) * (1 - Math.exp(-dt * 9)));
    for (const k in held) w[k] = held[k]! * (/^(smile|press|frown|jaw|close|stretch)/.test(k) ? 1 - 0.85 * busy : 1);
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
    const cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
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
      else for (const k of ['blinkL', 'blinkR']) w[k] = Math.max(w[k] ?? 0, shut * shut * (3 - 2 * shut));
    }
    const shut = Math.max(w.blinkL ?? 0, w.blinkR ?? 0);
    for (const k of ['wide', 'lidsDown', 'squint']) if (w[k]) w[k] = w[k]! * (1 - shut);
    w.gripL = this.grip[0];
    w.gripR = this.grip[1];
    for (const k in w) w[k] = cl(w[k]!, 1.15);
  }
}
