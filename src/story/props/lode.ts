// The silver in the Sump and at the winch is one hide. Each plate is a
// scalloped fan with a rolled lip, a tarnished root and a ridge down its back.
// +z faces the lens. Around the eye two courses part along the same seam.
import { WAKES } from '../sets/marks';
import * as THREE from 'three';
import { metal } from './stuff';

const { sin, cos, PI, abs, max } = Math;
const ease = THREE.MathUtils.smoothstep;

export function scales(rows: number, cols: number, lid = 0): THREE.Mesh {
  const xyz: number[] = [], rgb: number[] = [], faces: number[] = [];
  const rings = [0, 0.58, 0.86, 0.96, 1, 1.01];
  const facets = 12;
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
  g.computeVertexNormals();
  return new THREE.Mesh(g, metal({ scale: 0.3 }));
}

// A domed amber iris. Threads spread from a ragged collarette to the black
// limbus. The pupil sits beneath the reflections, and can narrow independently.
function iris(): THREE.Mesh {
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
    colors.push(0.016 + fire * 1.74 + rim, 0.012 + fire * (0.24 + thread * 0.24) + rim * 0.54, 0.018 + 0.04 * fire + rim * 0.32);
    p.setZ(i, 0.27 - 0.23 * r * r);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }));
}

export class LodeEye {
  readonly root = new THREE.Group();
  private readonly gaze = iris();
  private readonly pupil = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), new THREE.MeshBasicMaterial({ color: 0x09070a }));
  private readonly lids = [scales(10, 13, 1), scales(10, 13, -1)];
  private readonly rest = this.lids.map(m => m.geometry.getAttribute('position').clone());

  constructor() {
    this.root.add(...this.lids, this.gaze);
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
    const gap = 0.13 * ease(seconds, WAKES.seam, WAKES.plates) + 0.87 * ease(seconds, WAKES.plates, WAKES.seen - 0.06);
    const look = ease(seconds, WAKES.seen, WAKES.seen + 0.35);
    this.gaze.visible = gap > 0.025;
    this.gaze.position.x = -0.13 * (1 - look);
    this.pupil.scale.set(0.235 - 0.148 * ease(seconds, WAKES.seen - 0.23, WAKES.seen + 0.81), 0.495, 0.048);
    if (gap === this.lastGap) return;
    this.lastGap = gap;
    for (const [i, m] of this.lids.entries()) {
      const rest = this.rest[i], p = m.geometry.getAttribute('position');
      for (let n = 0; n < p.count; n++) {
        const x = rest.getX(n), y = rest.getY(n);
        const arc = max(0, 1 - (x / 1.065) ** 2);
        const pull = gap * arc * (1 - ease(abs(y), 0, 1.86));
        const h = y + (i ? -0.43 : 0.55) * pull + 0.095 * x + 0.017 * sin(5 * x);
        p.setXYZ(n, x, h, rest.getZ(n) + 0.425 - 0.19 * Math.min(1.7, x * x + h * h));
      }
      p.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }
  }
}
