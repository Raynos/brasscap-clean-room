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

  constructor() {
    this.sheet.setAttribute('color', this.tint);
    this.root.material.forceSinglePass = true;
    this.root.renderOrder = 3; // translucent river draws at 2
    this.root.frustumCulled = false;
  }

  update(t: number, height: number, front?: number): void {
    this.root.visible = height > 0.005;
    if (!this.root.visible) return;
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
          const r = Math.hypot(dx, z * 0.93);
          const mound = exp(-0.006 * r * r) * edge;
          const ripples = sin(1.48 * r - t * 5 + 0.37 * sin(z)) + 0.39 * cos(2 * dx + z + t);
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
            alpha * ease(k, 0, 0.19) * (0.96 - 0.19 * sun + 0.09 * lip));
        }
      }
    }
    p.needsUpdate = this.tint.needsUpdate = true;
  }
}
