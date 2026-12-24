// A foe under somebody it cannot reach. Two bruisers stood inside the steps of the
// bench trail, heads through the treads, after a drifter one flight up: they made
// straight for them along the ground, and there is no nav mesh to tell them of the
// foot of the stair. This looks for it: a small search outwards over the ground a
// walker can take, a few steps of it a frame and one foe at a time.
import * as THREE from 'three';
import type { Physics } from '../../physics/physics';

/** The search's grid, m, and how far from where it stands and over how many spots it looks. */
const CELL = 0.6;
const REACH = 15;
const MOST = 1400;
/** Tried a frame, of the eight ways off a spot. */
const EDGES = 20;
/** What a walker takes in its stride, up and down, over a third of a cell (mob.ts: KNEE, and its drop). */
const KNEE = 0.55;
const CHEST = 0.95;
const UP = 0.4;
const DOWN = 1.2;
/** Low rock a foe may still pass under with its head bent, m: a tall one goes through a door a man goes through. */
export const DOOR = 1.85;

const _o = new THREE.Vector3();
const _d = new THREE.Vector3();
const UPWARD = new THREE.Vector3(0, 1, 0);

/** How much room there is over feet at (x, y, z), up to `tall`. */
export function headroom(ph: Physics, x: number, y: number, z: number, tall: number): number {
  // (from the knee: under the low end of a stair the steps are at its chest)
  if (tall <= KNEE) return tall;
  const h = ph.raycast(_o.set(x, y + KNEE, z), UPWARD, tall - KNEE);
  return h ? KNEE + h.dist : tall;
}

export interface Spot {
  x: number;
  y: number;
  z: number;
}

interface Node extends Spot {
  g: number;
  f: number;
  from: Node | null;
  done: boolean;
  /** How much is over it here, up to as tall as it is. */
  room: number;
  /** And how much is beside it, up to what it needs. */
  wide: number;
}

const WAYS: readonly [number, number][] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

export class WayRound {
  /** Null while it is still looking; empty if there is no way. */
  path: Spot[] | null = null;
  private readonly open: Node[] = [];
  private readonly seen = new Map<string, Node>();
  private readonly tall: number;
  private at: Node | null = null;
  /** What `walk` found over the end of it. */
  private room = 0;
  private wide = 0;
  private readonly need: number;
  private k = 0;

  constructor(
    private readonly ph: Physics,
    private readonly from: Spot,
    private readonly to: Spot,
    private readonly radius: number,
    height: number,
  ) {
    this.tall = Math.min(height, DOOR);
    // (a stair is a metre and a half between its rails, and the grid falls on it as it likes: no more than leaves it a lane)
    this.need = Math.min(0.3, radius * 0.6);
    const n: Node = { x: from.x, y: from.y, z: from.z, g: 0, f: 0, from: null, done: false, room: headroom(ph, from.x, from.y, from.z, this.tall), wide: 0 };
    this.open.push(n);
    this.seen.set(this.key(0, 0, n.y), n);
  }

  private key(i: number, j: number, y: number): string {
    return `${i},${j},${Math.round(y / 1.2)}`;
  }

  /** One frame's worth of looking. */
  look(edges = EDGES): void {
    for (let e = 0; e < edges && !this.path; e++) {
      if (!this.at) {
        const n = this.next();
        if (!n) {
          this.path = [];
          return;
        }
        if (Math.hypot(n.x - this.to.x, n.z - this.to.z) < 1.1 && Math.abs(n.y - this.to.y) < 1) {
          this.path = this.back(n);
          return;
        }
        this.at = n;
        this.k = 0;
      }
      this.edge(this.at, WAYS[this.k++]!);
      if (this.k === WAYS.length) this.at = null;
    }
  }

  private next(): Node | null {
    if (this.seen.size > MOST) return null;
    let best = -1;
    for (let i = 0; i < this.open.length; i++) if (best < 0 || this.open[i]!.f < this.open[best]!.f) best = i;
    if (best < 0) return null;
    const n = this.open[best]!;
    this.open[best] = this.open[this.open.length - 1]!;
    this.open.pop();
    n.done = true;
    return n;
  }

  private edge(n: Node, [dx, dz]: readonly [number, number]): void {
    const i = Math.round((n.x - this.from.x) / CELL) + dx;
    const j = Math.round((n.z - this.from.z) / CELL) + dz;
    const x = this.from.x + i * CELL;
    const z = this.from.z + j * CELL;
    if (Math.hypot(x - this.from.x, z - this.from.z) > REACH) return;
    const y = this.walk(n, x, z);
    if (y === null) return;
    const room = this.room;
    const wide = this.wide;
    const g = n.g + Math.hypot(x - n.x, y - n.y, z - n.z);
    const key = this.key(i, j, y);
    const was = this.seen.get(key);
    if (was && (was.done || was.g <= g)) return;
    // (height counts for more than it is: under them is not near them)
    const f = g + Math.hypot(this.to.x - x, this.to.z - z) + Math.abs(this.to.y - y) * 1.5;
    if (was) Object.assign(was, { x, y, z, g, f, from: n, room, wide });
    else {
      const m: Node = { x, y, z, g, f, from: n, done: false, room, wide };
      this.seen.set(key, m);
      this.open.push(m);
    }
  }

  /** Walk a cell as a foe's own feet do, a third of it at a time: the height it ends at, or null. */
  private walk(n: Node, x: number, z: number): number | null {
    const L = Math.hypot(x - n.x, z - n.z);
    let y = n.y;
    // (it may set out from where its head is in something, and has to go to where there is more and more room)
    let room = n.room;
    for (let s = 1; s <= 3; s++) {
      const ox = n.x + ((x - n.x) * (s - 1)) / 3;
      const oz = n.z + ((z - n.z) * (s - 1)) / 3;
      const h = this.ph.raycast(_o.set(ox, y + KNEE, oz), _d.set((x - n.x) / L, 0, (z - n.z) / L), L / 3 + this.radius);
      if (h && h.normal.y < 0.6) {
        // (the edge of a landing, seen from down the flight: its top is at the knee, and is a step by the time
        // it is reached. A wide one took it for a wall, three metres up)
        // (read off before the next ray: the hit is one record, used over)
        const dist = h.dist;
        const far = dist + 0.06;
        const top = this.ph.groundY(ox + _d.x * far, y + 1.3, oz + _d.z * far, 1.3) - y;
        if (dist < L / 3 || !(top > KNEE - 0.1 && top < KNEE + 0.1)) return null;
      }
      // (and at the chest: the end of a rail hangs over the knee, between one third and the next)
      const chest = Math.min(CHEST, room - 0.1);
      if (chest > KNEE && this.ph.raycast(_o.set(ox, y + chest, oz), _d, L / 3 + 0.1)) return null;
      const px = n.x + ((x - n.x) * s) / 3;
      const pz = n.z + ((z - n.z) * s) / 3;
      let gy = this.ph.groundY(px, y + 1.3, pz, 1.3 + DOWN);
      // (what hangs lower than that is over it, not under it: as mob.ts `ground`)
      if (gy > y + KNEE) {
        const floor = this.ph.groundY(px, y + KNEE, pz, KNEE + DOWN);
        if (floor > -Infinity) gy = floor;
      }
      if (gy === -Infinity || gy > y + UP || gy < y - DOWN) return null;
      const over = headroom(this.ph, px, gy, pz, this.tall);
      if (over < room - 0.02) return null;
      room = Math.max(room, over);
      y = gy;
    }
    // (and beside it: the way went two centimetres past the end of a stair's rail, felt for only ahead, and
    // whoever took it stood there against the rail for good)
    const wide = Math.min(this.beside(x, y, z, (z - n.z) / L, (n.x - x) / L), this.beside(x, y, z, (n.z - z) / L, (x - n.x) / L));
    if (wide < n.wide - 0.02) return null;
    this.room = room;
    this.wide = wide;
    return y;
  }

  /** How far it is clear at the knee toward (dx, dz), up to what it needs. */
  private beside(x: number, y: number, z: number, dx: number, dz: number): number {
    const h = this.ph.raycast(_o.set(x, y + KNEE, z), _d.set(dx, 0, dz), this.need);
    return h && h.normal.y < 0.6 ? h.dist : this.need;
  }

  private back(n: Node): Spot[] {
    const out: Spot[] = [];
    for (let k: Node | null = n; k?.from; k = k.from) out.push({ x: k.x, y: k.y, z: k.z });
    return out.reverse();
  }
}
