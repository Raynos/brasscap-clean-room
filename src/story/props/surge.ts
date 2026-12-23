// One continuous surface. Before the breach the whole span lifts. After the
// fall a breaker runs from the far bank through the bents towards the lens.
import * as THREE from 'three';
const { sin, cos, exp } = Math;
const across = 152, rows = 64;
const ease = THREE.MathUtils.smoothstep;

// Metres across the front, fraction of height. Double back under the lip.
const profile = new THREE.CatmullRomCurve3([
  [-8, 0], [-3, 0.045], [-1.3, 0.14], [-0.3, 0.39], [0, 0.68],
  [-0.26, 0.85], [-0.82, 0.87], [-1.06, 0.8], [-0.9, 0.94],
  [-0.48, 1], [0.32, 0.96], [1.65, 0.69], [4.6, 0.22], [9, 0.055], [14, 0],
].map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(rows);

export class Surge {
  private readonly sheet = new THREE.PlaneGeometry(1, 1, across, rows);
  private readonly tint = new THREE.Float32BufferAttribute(new Float32Array(this.sheet.attributes.position.count * 4), 4);
  readonly root = new THREE.Mesh(this.sheet, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  private air?: THREE.InstancedMesh;
  private readonly bubble = new THREE.Matrix4();

  constructor() {
    this.sheet.setAttribute('color', this.tint);
    this.root.material.forceSinglePass = true;
    this.root.renderOrder = 3; // translucent river draws at 2
    this.root.frustumCulled = false;
  }

  /** Entrained air rises through the green water as the crest passes.
   * One draw, a bright rim and one dark underside on each clear bead. */
  private wash(t: number, front: number): void {
    const amount = ease(-front, 2.8, 5.8) * (1 - ease(-front, 7.6, 9.2));
    if (!amount) {
      if (this.air) this.air.visible = false;
      return;
    }
    if (!this.air) {
      const g = new THREE.IcosahedronGeometry(1, 1);
      const p = g.attributes.position, rgba = [];
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const rim = 1 - Math.abs(0.74 * x + 0.67 * z);
        const sheen = ease(y - 0.37 * x, 0.44, 0.91);
        rgba.push(0.06 + sheen, 0.31 + sheen, 0.34 + sheen, 0.06 + 0.53 * rim * rim + 0.37 * sheen);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
      this.air = new THREE.InstancedMesh(g, mat, 88);
      this.air.frustumCulled = false;
      this.air.renderOrder = 4;
      this.root.add(this.air);
    }
    this.air.visible = true;
    const age = (-front - 2.8) / 6.73;
    for (let i = 0; i < this.air.count; i++) {
      const seed = 57.13 * i;
      const radius = (0.007 + 0.022 * Math.pow(sin(seed * 2.3), 6)) * amount;
      const x = -3.56 - 1.93 * age + 0.78 * cos(seed) + 0.09 * sin(6 * t + i);
      const y = 0.64 + 1.27 * sin(seed * 0.19) + (1.17 + 0.43 * cos(i)) * age;
      const z = -4.41 + 0.84 * sin(seed) + 0.11 * sin(2 * t + seed);
      this.bubble.makeScale(radius, radius * (1.13 + 0.2 * cos(i + t * 12)), radius).setPosition(x, y, z);
      this.air.setMatrixAt(i, this.bubble);
    }
    this.air.instanceMatrix.needsUpdate = true;
  }

  update(t: number, height: number, front?: number): void {
    this.root.visible = height > 0.005;
    if (!this.root.visible) return;
    if (front !== undefined) this.wash(t, front);
    const p = this.sheet.attributes.position;
    const alpha = Math.min(1, height * 1.7);
    for (let col = 0; col <= across; col++) {
      const z = (col / across - 0.5) * 54;
      const edge = 1 - ease(Math.abs(z), 13, 27);
      const crest = 1 + 0.048 * sin(0.91 * z + 2 * t) + 0.027 * cos(2.3 * z - 4 * t);
      for (let j = 0; j <= rows; j++) {
        const i = (rows - j) * (across + 1) + col;
        if (front === undefined) {
          const dx = (j / rows - 0.5) * 48;
          // Broad shoulders displace the river unevenly. Break up the
          // concentric rings where the current tears past the bents.
          const r = Math.hypot(dx + 1.14 * sin(z * 0.48 + t), z * 0.79 + 0.7 * sin(dx * 0.79));
          const mound = exp(-0.006 * r * r) * edge;
          const ripples = sin(1.23 * r - t * 5 + 0.73 * sin(z)) + 0.56 * cos(2 * dx + z + t) + 0.36 * sin(z * 3.63 - t * 4);
          const k = mound * (1 + 0.05 * ripples);
          p.setXYZ(i, 10 + dx, height * k - 0.05, z);
          const light = Math.min(1, height * 0.32) * k * (0.77 + 0.18 * ripples);
          this.tint.setXYZW(i, 0.023 + 0.68 * light, 0.17 + 0.92 * light, 0.21 + 0.79 * light, alpha * Math.min(0.94, 2 * mound));
        } else {
          const q = profile[j];
          const k = q.y * edge;
          const drift = 0.011 * z * z + 0.15 * sin(0.93 * z - t * 2);
          p.setXYZ(i, front + q.x + drift, height * k * crest - 0.04, z);
          const strand = 0.5 + 0.3 * sin(5 * z - 0.24 * j + t * 4) + 0.2 * sin(8.7 * z + j + t * 8);
          const lip = (1 - ease(Math.abs(j - 33 + strand * 3), 2, 5)) * (1.26 + 1.33 * strand);
          const sun = k * k * (0.72 + 0.28 * strand);
          this.tint.setXYZW(i, 0.01 + 0.17 * sun + lip, 0.11 + 0.66 * sun + lip, 0.14 + 0.43 * sun + lip,
            alpha * ease(k, 0, 0.19) * (0.94 - 0.19 * sun + 0.09 * lip - 0.34 * ease(-front, 2.3, 5.8)));
        }
      }
    }
    p.needsUpdate = this.tint.needsUpdate = true;
  }
}
