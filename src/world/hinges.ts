// What moves in the town's own cells, and what is not always there. A shutter's
// leaf is modelled where it hangs open, in with everything else, and swings by
// moving its own few hundred vertices; a thing that comes or goes is folded to a
// point. No draw of its own for either.
//
//   dresser.hinges.close('guns-shutters', t)   0 open against the wall, 1 shut
//   dresser.hinges.hands('guns-shutters')      where each leaf is taken hold of, now
//   dresser.hinges.stand('guns-shutters')      where whoever shuts them stands, and faces
//   dresser.hinges.show('cistern-bell', true)  a piece that was modelled with `piece`
//
// All of these may be asked before the land is there: it comes up as it was left.
import { Vector3, type BufferAttribute, type Mesh } from 'three';
import type { MeshBuilder } from '../chars/build';

/** A leaf in the frame of its builder: its pin, how far it turns to shut (radians about up), where a hand takes it, and who stands where to do it. */
export interface Leaf {
  pin: readonly [x: number, z: number];
  sweep: number;
  hand: readonly [x: number, y: number, z: number];
  stand: { at: readonly [x: number, y: number, z: number]; facing: number };
}

/** The same in the world, with the vertices it is made of: plain numbers, so a worker can send it. */
export interface LeafSpan {
  key: string;
  start: number;
  end: number;
  /** Not there until it is asked for. */
  away?: boolean;
  /** (Of a leaf.) */
  hung?: {
    pin: { x: number; z: number };
    sweep: number;
    hand: { x: number; y: number; z: number };
    stand: { x: number; y: number; z: number; facing: number };
  };
}

interface Bound {
  span: LeafSpan;
  put(angle: number, away: boolean): void;
}

export class Hinges {
  private pending = new WeakMap<MeshBuilder, LeafSpan[]>();
  private bound = new Map<string, Bound[]>();
  private shut = new Map<string, [number, number]>();
  private shown = new Map<string, boolean>();

  private span(key: string, m: MeshBuilder, build: () => void, more: Pick<LeafSpan, 'away' | 'hung'>): void {
    const start = m.count;
    build();
    if (m.count === start) return;
    const spans = this.pending.get(m) ?? [];
    spans.push({ key, start, end: m.count, ...more });
    this.pending.set(m, spans);
  }

  /** Model a leaf, open, with `build`. */
  record(key: string, m: MeshBuilder, leaf: Leaf, build: () => void): void {
    const p = m.xf(leaf.pin[0], 0, leaf.pin[1]);
    const pin = { x: p.x, z: p.z };
    const h = m.xf(...leaf.hand);
    const hand = { x: h.x, y: h.y, z: h.z };
    const s = m.xf(...leaf.stand.at);
    this.span(key, m, build, { hung: { pin, sweep: leaf.sweep, hand, stand: { x: s.x, y: s.y, z: s.z, facing: leaf.stand.facing } } });
  }

  /** Model a thing that can come and go; `there`: whether it is there to begin with. */
  piece(key: string, m: MeshBuilder, there: boolean, build: () => void): void {
    this.span(key, m, build, there ? {} : { away: true });
  }

  spans(m: MeshBuilder): LeafSpan[] | undefined {
    return this.pending.get(m);
  }

  bindSpans(spans: LeafSpan[] | undefined, mesh: Mesh): void {
    if (!spans) return;
    // (a far block's merge moves all of a cell's indices by one amount: retire.ts)
    const first = mesh.geometry.index!.getX(0);
    for (const span of spans) {
      const { start, end } = span;
      const n = end - start;
      const rest = mesh.geometry.getAttribute('position').array.slice(start * 3, end * 3);
      const { x: px, z: pz } = span.hung?.pin ?? { x: 0, z: 0 };
      const put = (angle: number, away: boolean): void => {
        const g = mesh.geometry;
        const from = g.index!.getX(g.drawRange.start) - first + start;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const pos = g.getAttribute('position') as BufferAttribute;
        for (let i = 0; i < n; i++) {
          const k = away ? 0 : i * 3;
          const x = rest[k]! - px;
          const z = rest[k + 2]! - pz;
          pos.array[(from + i) * 3] = angle ? px + x * c + z * s : rest[k]!;
          pos.array[(from + i) * 3 + 1] = rest[k + 1]!;
          pos.array[(from + i) * 3 + 2] = angle ? pz - x * s + z * c : rest[k + 2]!;
        }
        pos.addUpdateRange(from * 3, n * 3);
        // (the way its wood runs is not turned with it: the page lets go of that list once it is on the card, render/letgo.ts,
        // and folded back or shut the slats lie the same way)
        pos.needsUpdate = true;
      };
      const list = this.bound.get(span.key) ?? [];
      list.push({ span, put });
      this.bound.set(span.key, list);
      if (span.away || this.shut.get(span.key) || this.shown.has(span.key)) this.settle(span.key, [list[list.length - 1]!]);
    }
  }

  // The left leaf as seen from the street has positive sweep. Keep
  // this independent of the order the two spans arrive from the worker.
  private angle(key: string, sweep: number): number {
    return sweep * (this.shut.get(key)?.[sweep < 0 ? 1 : 0] ?? 0);
  }

  private settle(key: string, list = this.bound.get(key) ?? []): void {
    for (const { span, put } of list) put(this.angle(key, span.hung?.sweep ?? 0), !(this.shown.get(key) ?? !span.away));
  }

  /** 0 open against the wall, 1 shut. Omit the second angle to swing the pair together. */
  close(key: string, t: number, second = t): void {
    const left = Math.min(1, Math.max(0, t));
    const right = Math.min(1, Math.max(0, second));
    const old = this.shut.get(key);
    if (left === (old?.[0] ?? 0) && right === (old?.[1] ?? 0)) return;
    this.shut.set(key, [left, right]);
    this.settle(key);
  }

  /** Whether a piece is there. */
  show(key: string, on: boolean): void {
    if (this.shown.get(key) === on) return;
    this.shown.set(key, on);
    this.settle(key);
  }

  /** Where each leaf is taken hold of, as it stands now: the one on the left as the street sees it first. */
  hands(key: string): Vector3[] {
    return (this.bound.get(key) ?? []).flatMap(({ span: { hung } }) => {
      if (!hung) return [];
      const { pin, hand, sweep } = hung;
      const turn = this.angle(key, sweep);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const [x, z] = [hand.x - pin.x, hand.z - pin.z];
      return [new Vector3(pin.x + x * c + z * s, hand.y, pin.z - x * s + z * c)];
    });
  }

  /** The boots of whoever shuts them, inside, and the way they face (yaw: 0 looks along +z). */
  stand(key: string): { x: number; y: number; z: number; facing: number } | undefined {
    return this.bound.get(key)?.[0]?.span.hung?.stand;
  }

  /** Every pair there is. */
  keys(): string[] {
    return [...this.bound].filter(([, l]) => l[0]!.span.hung).map(([k]) => k);
  }
}
