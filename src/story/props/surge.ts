// A travelling ridge on the river, centred where the Queen breaks the surface.
// Water climbs the steep front and folds over. Only the crest goes white.
import * as THREE from 'three';
const { PI, sin, cos, exp } = Math;

export class Surge {
  private readonly sheet = new THREE.PlaneGeometry(1, 1, 112, 28);
  private readonly tint = new THREE.Float32BufferAttribute(new Float32Array(this.sheet.attributes.position.count * 4), 4);
  readonly root = new THREE.Mesh(this.sheet, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));

  constructor() {
    this.sheet.setAttribute('color', this.tint);
    // The river is itself translucent, drawn at 2. Draw the froth on top.
    this.root.renderOrder = 3;
    this.root.frustumCulled = false;
  }

  update(t: number, radius: number, height: number): void {
    this.root.visible = height > 0.005;
    if (!this.root.visible) return;
    const p = this.sheet.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = (i % 113) * 2 * PI / 112;
      const u = Math.floor(i / 113) / 28;
      const chop = sin(11 * a - 1.5 * t) * 0.13 + cos(27 * a + 3 * t) * 0.08 + sin(42 * a + 6 * t) * 0.05;
      const front = u - 0.65 + 0.09 * chop;
      const k = exp(-front * front * (front > 0 ? 68 : 16));
      const r = Math.max(0, radius + 6 * front + chop + 0.36 * k * height);
      const y = height * k * (1 + chop) - 0.11 * (1 - k) + 0.038 * sin(8 * r + 5 * t + a * 14);
      p.setXYZ(i, r * cos(a), y, r * sin(a));
      const lace = 0.6 + 0.24 * sin(73 * a + u * 42 + 6 * t) + 0.16 * sin(23 * a - u * 77 + t * 4);
      const white = THREE.MathUtils.smoothstep(k + 0.18 * lace, 0.83, 1.11) * lace;
      const opacity = Math.min(1, height * 2) * (Math.min(1, 4 * k) + 0.19 * sin(PI * u));
      this.tint.setXYZW(i, 0.016 + white, 0.115 + k * 0.08 + white, 0.13 + k * 0.11 + white, opacity);
    }
    p.needsUpdate = this.tint.needsUpdate = true;
  }
}
