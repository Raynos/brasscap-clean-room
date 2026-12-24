// A rope from one point to another, for the bosses' set pieces: one draw, made
// once, nothing new each frame. (The drifter's own is lariat.ts, Lou's lou.ts.)
import * as THREE from 'three';
import { makeLit } from '../render/lit';
import { Strand } from './lariat';
import { sag } from './lariat-logic';

const N = 16;
const HEMP = new THREE.Color(0xc79a55);

export class RopeLine {
  readonly mesh: THREE.Mesh;
  private readonly pos = new Float32Array(N * 4 * 3);
  private readonly strand: Strand;

  constructor(scene: THREE.Object3D, thick = 0.045) {
    this.strand = new Strand(N, thick, 0);
    const col = new Float32Array(N * 16);
    for (let i = 0; i < N * 4; i++) {
      const sh = i % 2 ? 0.78 : 1;
      col.set([HEMP.r * sh, HEMP.g * sh, HEMP.b * sh, 0], i * 4);
    }
    const idx: number[] = [];
    this.strand.indices(idx);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, makeLit({ rim: 0.5, side: THREE.DoubleSide }));
    this.mesh.name = 'boss rope';
    this.mesh.frustumCulled = false;
    // (it is wanted in the frame it is thrown: render/firsts.ts)
    this.mesh.userData.now = true;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** From `a` to `b`; `slack` 0 is taut; `out` 0..1 is how much of it has flown so far. */
  draw(a: THREE.Vector3, b: THREE.Vector3, slack = 0.15, out = 1): void {
    const dist = a.distanceTo(b) * out;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const p = this.strand.pts[i]!.lerpVectors(a, b, u * out);
      p.y -= sag(u, dist, slack);
    }
    this.strand.write(this.pos);
    (this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    this.mesh.visible = true;
  }

  hide(): void {
    this.mesh.visible = false;
  }
}
