// Local -Y points into the wind. A broad, uneven front pulls a sheet of
// river water after it. The trailing edge narrows and tears into droplets.
import * as T from 'three/webgpu';
import { cameraPosition, dot, float, mix, normalWorld, normalize, positionGeometry, positionWorld, sin, smoothstep, vec3 } from 'three/tsl';
import type { Vfx } from '../game/vfx';

function water(flying: boolean) {
  const xyz: number[] = [], faces: number[] = [];
  const vertex = (x: number, y: number, z: number) => xyz.push(x, y, z) / 3 - 1;
  const nose = vertex(-0.11, -1.04, 0.04);
  // Height, two radii, offset of the centre of the sheet, how far its lip is torn up and down.
  const shape = [
    [-0.96, 0.27, 0.22, -0.1, 0.02],
    [-0.81, 0.51, 0.42, -0.08, 0.05],
    [-0.43, 0.8, 0.66, 0.02, 0.08],
    [0.04, 0.76, 0.57, 0.06, 0.1],
    [0.57, 0.52, 0.3, -0.07, 0.2],
    [1.21, 0.27, 0.13, -0.26, 0.29],
  ] as const;
  // One smooth skin through them. Its lobes run along the jet and hardly
  // turn: a third of a turn from ring to ring put a crease down its side.
  const n = 12, m = 7;
  for (let j = 0; j < m; j++) {
    const at = j / (m - 1) * (shape.length - 1), k0 = Math.min(shape.length - 2, Math.floor(at)), f = at - k0;
    const [y, w, h, offset, tear] = shape[k0]!.map((v, c) => T.MathUtils.lerp(v, shape[k0 + 1]![c]!, f)) as [number, number, number, number, number];
    const start = xyz.length / 3;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 * i / n + 0.06 * at;
      const r = 1 + 0.1 * Math.sin(a * 3 + at * 0.4);
      const lift = y + tear * Math.sin(a * 2 + 1.1);
      vertex(offset + w * Math.cos(a) * r, flying ? lift : lift * 0.78, h * Math.sin(a) * r + 0.12 * Math.sin(y * 3));
      const k = start + i, next = start + (i + 1) % n;
      if (!j) faces.push(nose, k, next);
      else faces.push(k - n, k, next, k - n, next, next - n);
    }
  }
  const tip = vertex(-0.48, flying ? 2.12 : 1.34, -0.17);
  for (let i = 0; i < n; i++) faces.push(tip, tip - n + (i + 1) % n, tip - n + i);

  // A thin second tongue, two beads breaking off the shoulders, two
  // already behind it. The bead at the mouth still hangs from the lip.
  const fleck = (x: number, y: number, z: number, r: number, stretch: number, bend: number) => {
    const low = vertex(x - bend, y - stretch * 0.6, z);
    const high = vertex(x + bend, y + stretch, z + 0.07);
    vertex(x + r, y, z);
    vertex(x, y, z + r);
    vertex(x - r, y, z);
    vertex(x, y, z - r);
    for (let i = 0; i < 4; i++) {
      const k = high + 1 + i, next = high + 1 + (i + 1) % 4;
      faces.push(low, k, next, high, next, k);
    }
  };
  if (flying) {
    fleck(0.49, 0.86, 0.15, 0.16, 0.93, 0.22);
    fleck(-0.85, 0.59, 0.21, 0.095, 0.33, -0.1);
    fleck(0.35, 1.98, -0.41, 0.12, 0.31, -0.03);
    fleck(-0.61, 2.45, -0.19, 0.13, 0.34, -0.07);
    fleck(0.04, 2.94, 0.25, 0.08, 0.21, 0.04);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

function river() {
  const mat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const p = positionGeometry;
  const view = normalize(cameraPosition.sub(positionWorld));
  const facing = dot(view, normalWorld).clamp(0, 1);
  // Folded streaks of silver in the water, lit through the underside too.
  const ripple = sin(p.x.mul(11).add(p.z.mul(7)).add(sin(p.y.mul(5).add(p.x.mul(4))).mul(1.8)));
  const fold = normalWorld.y.mul(0.54).add(ripple.mul(0.38)).add(normalWorld.x.mul(0.41));
  const foam = smoothstep(0.61, 0.95, fold.abs()).mul(smoothstep(-0.6, 0.6, ripple));
  const light = smoothstep(-0.89, 0.7, fold);
  const tail = smoothstep(0.2, 1.8, p.y);
  const rim = float(1).sub(smoothstep(0.08, 0.7, facing));
  const glimmer = foam.mul(0.56).add(tail.mul(0.31)).add(rim.mul(0.32)).min(1);
  const water = mix(vec3(0.08, 0.47, 0.55), vec3(0.39, 1.04, 1.21), light);
  mat.colorNode = mix(water, vec3(1.6, 2.17, 2.27), glimmer);
  mat.opacityNode = facing.mul(0.24).add(0.31).add(glimmer.mul(0.36));
  return mat;
}

export function silverBead() {
  return new T.Mesh(water(false), river());
}

// Keep the original allowance of one trail drop and twelve sparks. Heavy
// spray fans out first, while the finer mist hangs above the impact.
export function riverSpray(fx: Pick<Vfx, 'burst'>, at: T.Vector3, end: boolean) {
  if (!end) {
    fx.burst(at, { shape: 'drop', n: 1, spread: 0.31, speed: [0.3, 1.8], life: [0.15, 0.31], size: [0.1, 0.25], color: [0.69, 1.63, 1.86], gravity: 9 });
    return;
  }
  fx.burst(at, { shape: 'drop', n: 9, spread: 0.24, speed: [2.2, 6.4], up: 3.1, life: [0.28, 0.62], size: [0.14, 0.42], color: [0.84, 1.92, 2.12], gravity: 15, drag: 1.15 });
  fx.burst(at, { n: 4, spread: 0.32, speed: [0.6, 2.3], up: 1.25, life: [0.38, 0.78], size: [0.52, 1.04], grow: 2.3, alpha: 0.31, color: [0.74, 1.59, 1.91], drag: 2.2 });
}

export class SilverVolley {
  /** At once, in the air: she spits seven at the most, and not again till they are down. */
  static readonly most = 12;
  readonly mesh = new T.InstancedMesh(water(true), river(), SilverVolley.most);
  private matrix = new T.Matrix4();
  private axis = new T.Vector3(0, -1, 0);
  private turn = new T.Quaternion();
  private roll = new T.Quaternion();
  constructor(scene: T.Object3D) {
    this.mesh.userData.cost = 'queen';
    this.mesh.name = 'Spat silver';
    this.mesh.frustumCulled = false;
    this.reset();
    scene.add(this.mesh);
  }

  reset() {
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  add(from: T.Mesh, direction: T.Vector3) {
    const m = this.mesh;
    if (m.count >= SilverVolley.most) return;
    // Each pool entry rolls independently even when a neighbouring shot ends.
    this.turn.setFromUnitVectors(this.axis, direction);
    this.turn.multiply(this.roll.setFromAxisAngle(this.axis, from.id * 2.4 + from.rotation.x * 0.24));
    this.matrix.compose(from.position, this.turn, from.scale);
    m.setMatrixAt(m.count++, this.matrix);
    m.visible = true;
    m.instanceMatrix.needsUpdate = true;
  }
}
