// The things a scene turns on, made to be seen from a hand's breadth: a cord,
// a cuff, a chain. All built in code, in metres, y up.
import * as THREE from 'three';
import { disposeTree } from '../../render/dispose';
import { rgb } from '../../chars/build';
import { castsDynamic } from '../../render/shadows';
import { hemp, metal } from './stuff';
import { net, rod, slab, smin } from './sdf';

/** A mesh from rows of rings: `at(s, a)` gives a point for how far along (0..1) and round (0..1). */
export function sweep(rows: number, cols: number, at: (s: number, a: number, out: THREE.Vector3) => void, paint: (s: number, a: number, out: number[]) => void, mat: THREE.Material, o: { closed?: boolean } = {}): THREE.Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const v = new THREE.Vector3();
  const c = [0, 0, 0, 0];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      at(i / rows, j / cols, v);
      pos.push(v.x, v.y, v.z);
      paint(i / rows, j / cols, c);
      col.push(...c);
      uv.push(j / cols, i / rows);
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j;
        idx.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the seam is one line, not two
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i <= rows; i++) {
    const a = i * (cols + 1);
    const b = a + cols;
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  if (o.closed)
    for (let j = 0; j <= cols; j++) {
      const b = rows * (cols + 1) + j;
      v.set(n.getX(j) + n.getX(b), n.getY(j) + n.getY(b), n.getZ(j) + n.getZ(b)).normalize();
      n.setXYZ(j, v.x, v.y, v.z);
      n.setXYZ(b, v.x, v.y, v.z);
    }
  return new THREE.Mesh(g, mat);
}

/** How far out the lay of three round strands is, at an angle three times round. */
const strand = (lay: number): number => {
  const q = (((lay / (Math.PI * 2)) % 1) + 1) % 1;
  const f = ((q - 0.5) * Math.PI * 2) / 3;
  return 0.5 * Math.cos(f) + Math.sqrt(Math.max(0, 0.25 - 0.25 * Math.sin(f) ** 2));
};

/** Three-strand rope hanging from the origin down -y. */
export function rope(length: number, r = 0.0135, color = 0xa8855a): THREE.Mesh {
  const [cr, cg, cb] = rgb(color);
  const turns = length / (r * 7.2);
  const m = sweep(
    Math.ceil(length / (r * 0.4)),
    36,
    (s, a, out) => {
      const w = a * Math.PI * 2;
      const lay = w * 3 - s * turns * Math.PI * 2;
      const k = r * strand(lay);
      const wob = Math.sin(s * length * 21) * r * 0.05;
      out.set(Math.cos(w) * k + wob, -s * length, Math.sin(w) * k);
    },
    (s, a, out) => {
      const lay = a * Math.PI * 6 - s * turns * Math.PI * 2;
      const k = 0.12 + 0.88 * Math.pow(Math.max(0, (strand(lay) - 0.5) * 2), 0.7);
      out[0] = cr * k;
      out[1] = cg * k;
      out[2] = cb * k;
      out[3] = 0;
    },
    hemp(),
  );
  // (the fibres lie along the strand, not across it)
  const uv = m.geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const s = uv.getY(i);
    uv.setXY(i, uv.getX(i) * 3 - s * turns, s * length * 60);
  }
  castsDynamic(m);
  return m;
}

const cuffs = new Map<string, THREE.BufferGeometry>();
/**
 * An iron cuff lying flat about the y axis: two halves, a hinge at -x, a lock at +x with the
 * staple for its chain under it. `open`: the halves swung apart (it hangs from the hinge).
 */
export function cuff(open = 0, r = 0.0385): THREE.Group {
  const g = new THREE.Group();
  const [a, b, c] = rgb(0x6a625c);
  const half = (side: 1 | -1) => {
    const key = `${side}${r}`;
    let geo = cuffs.get(key);
    if (!geo) {
      const f = (x: number, y: number, z: number): number => {
        const rad = Math.hypot(x, z * 1.0);
        let d = Math.max(Math.abs(rad - r - 0.0035) - 0.0036, Math.abs(y) - 0.0165, -z * side - 0.0004);
        // rounded, and a raised lip at each edge
        d = smin(d, Math.max(Math.hypot(rad - r - 0.0058, Math.abs(y) - 0.0145) - 0.0036, -z * side - 0.0004), 0.003);
        if (side > 0) {
          d = smin(d, slab(x, y, z, [r + 0.011, 0, 0.005], [0.0095, 0.0125, 0.0105], 0.003), 0.004);
          d = Math.max(d, -Math.hypot(Math.hypot(x - r - 0.011, y) - 0.0001, 0) + 0.0028 + Math.max(0, 0.012 - z) * 9);
        }
        d = smin(d, rod(x, y, z, [-r - 0.0075, side > 0 ? -0.015 : -0.004, 0], [-r - 0.0075, side > 0 ? 0.004 : 0.015, 0], 0.0058, 0.0058), 0.003);
        for (const q of [0.5, 1.15, 2.1]) d = smin(d, Math.hypot(x - Math.cos(q) * (r + 0.0072), y, z - Math.sin(q) * side * (r + 0.0072)) - 0.0034, 0.0012);
        return d;
      };
      geo = net(f, [-r - 0.018, -0.022, side > 0 ? -0.008 : -r - 0.018], [r + 0.026, 0.022, side > 0 ? r + 0.018 : 0.008], 0.0019, {
        paint(x, y, z, nx, ny, nz, out) {
          // worn bright on the edges, black in the corners
          const cave = f(x + nx * 0.004, y + ny * 0.004, z + nz * 0.004) / 0.004;
          const bare = Math.max(0, 1 - f(x - nx * 0.004, y - ny * 0.004, z - nz * 0.004) / -0.0036);
          const k = 0.35 + 0.65 * Math.min(1, Math.max(0, cave));
          const e = Math.min(1, bare * 1.2);
          out[0] = (a + 0.25 * e) * k;
          out[1] = (b + 0.23 * e) * k;
          out[2] = (c + 0.21 * e) * k;
          out[3] = 0.42 + 0.4 * e;
        },
      });
      geo.userData.kept = true;
      cuffs.set(key, geo);
    }
    return new THREE.Mesh(geo, metal());
  };
  const near = half(1);
  const far = new THREE.Group();
  far.position.x = -r - 0.0075;
  const m = half(-1);
  m.position.x = r + 0.0075;
  far.add(m);
  far.rotation.y = open;
  // the staple
  const st = link(0.012, 0.0036, 0.004);
  st.position.set(r + 0.011, -0.0165, 0.004);
  g.add(near, far, st);
  g.userData.far = far;
  castsDynamic(g);
  return g;
}

/** One link of a chain: a stadium, long along y. */
export function link(half = 0.0155, wire = 0.0042, wide = 0.0085): THREE.Mesh {
  const [a, b, c] = rgb(0x6f6862);
  const run = Math.max(0.001, half - wide);
  const L = run * 4 + Math.PI * 2 * wide;
  const m = sweep(
    40,
    12,
    (s, t, out) => {
      // once round the stadium
      let d = s * L;
      let cx: number;
      let cy: number;
      let nx: number;
      let ny: number;
      if (d < run * 2) [cx, cy, nx, ny] = [wide, -run + d, 1, 0];
      else if ((d -= run * 2) < Math.PI * wide) {
        const q = d / wide;
        [nx, ny] = [Math.cos(q), Math.sin(q)];
        [cx, cy] = [nx * wide, run + ny * wide];
      } else if ((d -= Math.PI * wide) < run * 2) [cx, cy, nx, ny] = [-wide, run - d, -1, 0];
      else {
        const q = Math.PI + (d - run * 2) / wide;
        [nx, ny] = [Math.cos(q), Math.sin(q)];
        [cx, cy] = [nx * wide, -run + ny * wide];
      }
      const w = t * Math.PI * 2;
      out.set(cx + nx * Math.cos(w) * wire, cy + ny * Math.cos(w) * wire, -Math.sin(w) * wire);
    },
    (_s, t, out) => {
      const e = Math.max(0, Math.cos(t * Math.PI * 2));
      out[0] = a + 0.16 * e;
      out[1] = b + 0.15 * e;
      out[2] = c + 0.14 * e;
      out[3] = 0.5 + 0.25 * e;
    },
    metal(),
    { closed: true },
  );
  return m;
}

const _d = new THREE.Vector3();
const _x = new THREE.Vector3();
const _z = new THREE.Vector3();
const _m = new THREE.Matrix4();
/**
 * A chain that hangs and swings: points and the distances between them, moved in the world and
 * drawn in it. `head` is where it is made fast; `tail`, if given, where its other end is.
 */
export class Chain {
  readonly root = new THREE.Group();
  private readonly p: THREE.Vector3[] = [];
  private readonly q: THREE.Vector3[] = [];
  private readonly links: THREE.Mesh[] = [];
  private readonly step: number;
  private started = false;
  constructor(
    n: number,
    private readonly half = 0.0155,
    wire = 0.0042,
    wide = 0.0085,
  ) {
    this.step = (half - wire) * 2;
    const first = link(half, wire, wide);
    for (let i = 0; i < n; i++) {
      const l = i ? new THREE.Mesh(first.geometry, first.material) : first;
      l.frustumCulled = false;
      this.links.push(l);
      this.root.add(l);
    }
    for (let i = 0; i <= n; i++) {
      this.p.push(new THREE.Vector3());
      this.q.push(new THREE.Vector3());
    }
    castsDynamic(this.root);
  }
  /** Where the end hangs now. */
  get end(): THREE.Vector3 {
    return this.p.at(-1)!;
  }
  /** A knock, metres a second. */
  kick(x: number, y: number, z: number): void {
    this.q.forEach((q, i) => q.sub(_d.set(x, y, z).multiplyScalar((i / this.q.length) / 60)));
  }
  update(dt: number, head: THREE.Vector3, tail: THREE.Vector3 | null = null, wind = 0): void {
    const { p, q, step } = this;
    if (!this.started) {
      this.started = true;
      p.forEach((v, i) => {
        v.copy(head);
        if (tail) v.lerp(tail, i / (p.length - 1));
        else v.y -= i * step;
        q[i]!.copy(v);
      });
    }
    // (a car that jumps along the line takes its chain with it)
    if (p[0]!.distanceToSquared(head) > 0.25) {
      _d.copy(head).sub(p[0]!);
      for (const v of p) v.add(_d);
      for (const v of q) v.add(_d);
    }
    const h = Math.min(dt, 1 / 30);
    // (what a link keeps of its swing: 0.985 a frame at sixty)
    const keep = 0.985 ** (h * 60);
    // the frame moves (a train): the links move with it, and feel only what is left over
    _d.copy(head).sub(p[0]!);
    for (let i = 1; i < p.length; i++) {
      const v = p[i]!;
      const w = q[i]!;
      v.addScaledVector(_d, keep);
      w.addScaledVector(_d, keep);
      const vx = (v.x - w.x) * keep;
      const vy = (v.y - w.y) * keep;
      const vz = (v.z - w.z) * keep;
      w.copy(v);
      v.x += vx + wind * h * h;
      v.y += vy - 9.8 * h * h;
      v.z += vz + wind * 0.3 * h * h;
    }
    p[0]!.copy(head);
    for (let k = 0; k < 14; k++) {
      for (let i = 1; i < p.length; i++) {
        _x.copy(p[i]!).sub(p[i - 1]!);
        const l = _x.length() || 1e-6;
        const e = (l - step) / l;
        if (i === 1) p[i]!.addScaledVector(_x, -e);
        else {
          p[i]!.addScaledVector(_x, -e * 0.5);
          p[i - 1]!.addScaledVector(_x, e * 0.5);
        }
      }
      if (tail) p[p.length - 1]!.copy(tail);
      p[0]!.copy(head);
    }
    // each link lies along its two points, a quarter turn from the last
    _z.set(0.3, 0, 1).normalize();
    for (let i = 0; i < this.links.length; i++) {
      _d.copy(p[i]!).sub(p[i + 1]!).normalize();
      _x.crossVectors(_d, _z);
      if (_x.lengthSq() < 1e-5) _x.set(1, 0, 0);
      _x.normalize();
      _z.crossVectors(_x, _d).normalize();
      const l = this.links[i]!;
      _m.makeBasis(_x, _d, _z);
      l.quaternion.setFromRotationMatrix(_m);
      l.position.copy(p[i]!).add(p[i + 1]!).multiplyScalar(0.5);
      if (i % 2) l.rotateY(Math.PI / 2);
    }
  }
  dispose(): void {
    disposeTree(this.root);
  }
}
