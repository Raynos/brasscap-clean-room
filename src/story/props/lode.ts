// The silver in the Sump and at the winch is one hide. Each plate is a
// scalloped fan with a rolled lip, a tarnished root and a ridge down its back.
// +z faces the lens. Around the eye two courses part along the same seam.
import { WAKES } from '../sets/marks';
import * as THREE from 'three';
import { attribute, vec3 } from 'three/tsl';
import { take } from './kept';
import { metal } from './stuff';

const { sin, cos, PI, abs, max } = Math;
const ease = THREE.MathUtils.smoothstep;

const rings = [0, 0.58, 0.86, 0.96, 1, 1.01];
const facets = 12;

export function scales(rows: number, cols: number, lid = 0): THREE.Mesh {
  const xyz: number[] = [], rgb: number[] = [], faces: number[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const seed = 83 * j + 71 * i;
      const cx = (i - (cols - 1) / 2 + (j % 2) * 0.5) * 0.49;
      const cy = lid ? (j + 0.86) * 0.29 : (j - rows / 2) * 0.29;
      const at = xyz.length / 3;
      for (const [k, r] of rings.entries()) {
        for (let n = 0; n <= facets; n++) {
          const a = 2 * PI * n / facets;
          const u = cos(a) * r;
          const v = sin(a) * r;
          const x = cx + u * (0.29 + 0.058 * v) + 0.03 * sin(seed) * v;
          let y = cy + 0.33 * v + 0.026 * sin(5 * x + j);
          // A flattened, overlapping first course seals the eye. A round lip
          // here would let the gold shine through each gap before the knock.
          if (lid && !j) y = max(-0.035, y - 0.18 * (1 - ease(y, 0.18, 0.49)));
          const crown = 0.083 * (1 - r * r) + 0.045 * (1 - abs(u)) - 0.076 * v;
          const z = crown - (k === 5 ? 0.074 : 0) + 0.018 * sin(seed + a * 2) * r + 0.026 * sin(4 * x + y);
          xyz.push(x, y * (lid || 1), z);
          const c = (0.6 + 0.23 * sin(seed) - 0.16 * v) * [0.44, 0.28, 0.13, 0.54, 0.19, 0.016][k];
          rgb.push(c * 0.68, c * 0.83, c, k === 3 ? 0.9 : k > 3 ? 0.09 : 0.32 + 0.14 * cos(seed));
          if (!k || !n) continue;
          const b = at + k * (facets + 1) + n, p = b - facets - 1;
          if (lid === -1) faces.push(p - 1, p, b, p - 1, b, b - 1);
          else faces.push(p - 1, b, p, p - 1, b - 1, b);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 4));
  g.setIndex(faces);
  // (a lid has its own when it is laid on the eye: `open`)
  if (!lid) g.computeVertexNormals();
  else g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(xyz.length), 3));
  const mat = metal({ scale: 0.3, lit: lid ? { kind: 'lid', by: () => vec3(1, 0.27, 0.037).mul(attribute('spill', 'float')) } : undefined });
  if (lid) {
    g.setAttribute('spill', new THREE.Float32BufferAttribute(new Float32Array(xyz.length / 3), 1));
  }
  return new THREE.Mesh(g, mat);
}

/** The side view with Pim looks left along the wall. Keep the plates in
 * the lamp beam whole. Further down the seam use alternate spokes of the
 * same fans, with the same normals, and omit what lies behind the lens. */
export function sumpWall() {
  const rows = 18, cols = 17;
  const mesh = scales(rows, cols);
  const g = mesh.geometry;
  const whole = g.index!.count;
  const index = Array.from(g.index!.array);
  const stride = facets + 1;
  // The first course is below the drained waterline.
  for (let j = 1; j < rows; j++) {
    for (let i = 0; i <= 10; i++) {
      const at = (j * cols + i) * rings.length * stride;
      const lit = i >= 5 && i <= 9 && j <= 8;
      const step = lit ? 1 : 2;
      let prev = at;
      for (const k of lit ? [1, 2, 3, 4, 5] : [2, 3, 5]) {
        const next = at + k * stride;
        for (let n = step; n <= facets; n += step) {
          if (prev !== at) index.push(prev + n - step, next + n, prev + n);
          index.push(prev + n - step, next + n - step, next + n);
        }
        prev = next;
      }
    }
  }
  const side = index.length - whole;
  g.setIndex(index);
  g.setDrawRange(0, whole);
  return { mesh, profile(on: boolean) { g.setDrawRange(on ? whole : 0, on ? side : whole); } };
}

// A domed amber iris. Threads spread from a ragged collarette to the black
// limbus. The pupil sits beneath the reflections, and can narrow independently.
export function iris(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(2.6, 1.66, 128, 72);
  const p = g.getAttribute('position');
  const colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const r = Math.hypot(x, y), a = Math.atan2(y, x);
    const thread = 0.52 + 0.23 * sin(79 * a + 4 * r) + 0.16 * sin(147 * a - 5 * r) + 0.09 * sin(31 * a + 13 * r);
    const ring = 0.42 + 0.043 * sin(18 * a) + 0.021 * cos(39 * a);
    const edge = 1 - ease(r - 0.045 * thread, 0.49, 0.61);
    const stria = 0.22 + thread * (0.7 + 0.8 * ease(r, 0.21, 0.55));
    const fire = edge * stria * (0.61 - 0.68 * y) * (0.36 + 0.38 * thread + 1.85 * Math.exp(-abs(r - ring) * 53));
    const rim = 0.16 * max(0, 1 - abs(r - 0.65) * 18) * (0.4 + thread);
    const vein = max(0, 1 - 20 * abs(sin(y * 27 + sin(x * 8 + y * 4) + 0.16 * sin(x * 24))));
    const flesh = ease(r, 0.61, 0.76) * (1 - ease(r, 0.77, 1.14)) * (0.7 + 0.15 * sin(y * 46 + x * 7) + 0.15 * thread);
    colors.push(0.013 + fire * 1.74 + rim + flesh * 0.29, 0.009 + fire * (0.24 + thread * 0.24) + rim * 0.54 + flesh * (0.15 - vein * 0.08), 0.016 + 0.04 * fire + rim * 0.32 + flesh * 0.16);
    p.setZ(i, 0.27 - 0.23 * r * r);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
}

const seam = (x: number) => 0.095 * x + 0.017 * sin(5 * x);
const arch = (x: number) => max(0, 1 - (x / 1.065) ** 2);

// The inner lid turns back into the socket. The narrow first fold carries a
// broken reflection, then a bruise-coloured hollow, then the roots of silver.
const lip = [
  // distance from aperture, depth, red, green, blue
  [0, 0, 0.035, 0.012, 0.014], [0.006, 0.13, 0.42, 0.19, 0.12],
  [0.01, 0.22, 1.32, 0.83, 0.54], [0.018, 0.31, 0.38, 0.15, 0.11],
  [0.036, 0.46, 0.13, 0.043, 0.043], [0.054, 0.67, 0.047, 0.018, 0.026],
  [0.074, 0.9, 0.21, 0.089, 0.084], [0.094, 1, 0.35, 0.14, 0.092],
  [0.122, 0.92, 0.085, 0.028, 0.032], [0.19, 0.56, 0.014, 0.009, 0.012],
];
function lining() {
  const g = new THREE.PlaneGeometry(1, 1, 96, lip.length - 1);
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  return mesh;
}

/** What three's `computeVertexNormals` gives, number for number, straight from the lists: she opens her eye over two seconds, and
 *  three's own, which hands every corner about as an object, took more than half of each frame of it on a phone. */
export function normalsOf(g: THREE.BufferGeometry): void {
  const p = g.attributes.position.array, i = g.index!.array, normal = g.attributes.normal as THREE.BufferAttribute;
  const q = normal.array;
  q.fill(0);
  for (let k = 0; k < i.length; k += 3) {
    const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3;
    const cx = p[c] - p[b], cy = p[c + 1] - p[b + 1], cz = p[c + 2] - p[b + 2];
    const ax = p[a] - p[b], ay = p[a + 1] - p[b + 1], az = p[a + 2] - p[b + 2];
    const x = cy * az - cz * ay, y = cz * ax - cx * az, z = cx * ay - cy * ax;
    q[a] += x; q[a + 1] += y; q[a + 2] += z;
    q[b] += x; q[b + 1] += y; q[b + 2] += z;
    q[c] += x; q[c + 1] += y; q[c + 2] += z;
  }
  for (let k = 0; k < q.length; k += 3) {
    const x = q[k], y = q[k + 1], z = q[k + 2];
    const by = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    q[k] = x * by; q[k + 1] = y * by; q[k + 2] = z * by;
  }
  normal.needsUpdate = true;
}

/** What of a lid's corner is the same however far it is open: its place, how far it is pulled up, and how much light spills on it. */
function corners(rest: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, down: boolean) {
  const n = rest.count, x = new Float64Array(n), y = new Float64Array(n), z = new Float64Array(n), pull = new Float64Array(n), glow = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    x[k] = rest.getX(k);
    const own = rest.getY(k), arc = arch(x[k]);
    y[k] = own + seam(x[k]);
    z[k] = rest.getZ(k);
    pull[k] = (down ? -0.43 : 0.55) * arc * (1 - ease(abs(own), 0, 1.86));
    glow[k] = arc * Math.exp(-5.8 * abs(own)) * (0.09 + 0.36 * ease(z[k], -0.02, 0.14));
  }
  return { x, y, z, pull, glow };
}

export const LIDS = [() => scales(10, 13, 1), () => scales(10, 13, -1)] as const;

export class LodeEye {
  readonly root = new THREE.Group();
  private readonly gaze = take('iris', iris);
  private readonly unshaded = this.gaze.geometry.getAttribute('color').clone();
  private readonly rims = [lining(), lining()];
  private readonly pupil = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), new THREE.MeshBasicMaterial({ color: 0x09070a }));
  private readonly lids = [take('lid0', LIDS[0]), take('lid1', LIDS[1])];
  private readonly rest = this.lids.map((m, i) => corners(m.geometry.getAttribute('position'), !!i));

  constructor() {
    this.root.add(...this.lids, this.gaze, ...this.rims);
    this.gaze.add(this.pupil);
    this.pupil.position.z = 0.253;
    // A row of lamps reflected in the cornea, stationary when she looks round.
    for (const [x, y, size] of [[-0.22, 0.145, 0.045], [-0.157, 0.168, 0.021], [-0.11, 0.183, 0.01]]) {
      const glint = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.85, 1.4) }));
      glint.position.set(x, y, 0.308);
      glint.scale.y = 0.65;
      this.root.add(glint);
    }
    this.open(0);
  }

  private lastGap = -1;

  open(seconds: number): void {
    // Break the seal, wait on a slit for half a beat, then lift the weight.
    const gap = 0.205 * ease(seconds, WAKES.seam, WAKES.plates) + 0.795 * ease(seconds, WAKES.plates + 0.51, WAKES.seen - 0.12);
    const look = ease(seconds, WAKES.seen, WAKES.seen + 0.35);
    this.gaze.visible = gap > 0.025;
    this.gaze.position.x = -0.13 * (1 - look);
    this.pupil.scale.set(0.265 - 0.187 * ease(seconds, WAKES.seen + 0.14, WAKES.seen + 0.3), 0.495, 0.048);
    if (gap !== this.lastGap || (look > 0 && seconds < WAKES.seen + 0.45)) this.shadow(gap);
    if (gap === this.lastGap) return;
    this.lastGap = gap;
    for (const [i, m] of this.lids.entries()) {
      const rest = this.rest[i], p = m.geometry.getAttribute('position');
      const spill = m.geometry.getAttribute('spill');
      this.lining(i, gap);
      const to = p.array, lit = spill.array;
      for (let n = 0; n < p.count; n++) {
        const x = rest.x[n], h = rest.y[n] + gap * rest.pull[n];
        lit[n] = gap * rest.glow[n];
        to[n * 3] = x;
        to[n * 3 + 1] = h;
        to[n * 3 + 2] = rest.z[n] + 0.425 - 0.19 * Math.min(1.7, x * x + h * h);
      }
      p.needsUpdate = spill.needsUpdate = true;
      normalsOf(m.geometry);
    }
  }

  private lining(i: number, gap: number): void {
    const m = this.rims[i];
    m.visible = gap > 0.035;
    if (!m.visible) return;
    const { position: p, color: c } = m.geometry.attributes;
    for (let n = 0; n < p.count; n++) {
      const j = Math.floor(n / 97);
      const x = ((n % 97) / 48 - 1) * 1.095, a = arch(x);
      const [width, depth, r, g, b] = lip[j];
      const y = seam(x) + (i ? -1 : 1) * (gap * a * (i ? 0.344 : 0.445) + width * (0.75 + 0.25 * a) - 0.012);
      const bulge = x * x + y * y;
      const z = 0.29 - 0.219 * bulge + depth * (0.218 + 0.023 * sin(15 * x + i));
      p.setXYZ(n, x, y, z);
      const wet = 0.55 + 0.26 * sin(23 * x + i) + 0.16 * cos(64 * x + 2 * i);
      const k = (0.25 + 0.75 * a) * (i ? 1.04 : 0.7) * (j === 2 ? wet ** 2 * 2.8 : 0.51 + wet * 0.64);
      c.setXYZ(n, k * r, k * g, k * b);
    }
    p.needsUpdate = c.needsUpdate = true;
  }

  private shadow(gap: number): void {
    const { position, color: c } = this.gaze.geometry.attributes;
    const raw = this.unshaded.array, p = position.array, to = c.array;
    for (let n = 0; n < p.length; n += 3) {
      const x = p[n] + this.gaze.position.x;
      const y = p[n + 1] - seam(x);
      const room = gap * arch(x);
      const light = 0.054 + 0.946 * ease(room * 0.445 - y, -0.01, 0.196) * ease(room * 0.344 + y, -0.01, 0.094);
      to[n] = raw[n] * light;
      to[n + 1] = raw[n + 1] * light;
      to[n + 2] = raw[n + 2] * light;
    }
    c.needsUpdate = true;
  }
}
