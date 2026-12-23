// The bead forming between her teeth and the volley in flight share
// the same metal. Smooth normals catch the sky and a small hard sun.
import * as T from 'three/webgpu';
import { cameraPosition, dot, float, mix, normalWorld, normalize, positionWorld, reflect, smoothstep, vec3 } from 'three/tsl';

function bead() {
  const geo = new T.IcosahedronGeometry(1, 1);
  geo.deleteAttribute('uv');
  const p = geo.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i));
    p.setXYZ(i, p.getX(i) * (1 - 0.24 * t), p.getY(i) + 0.26 * t * t, p.getZ(i) * (1 - 0.24 * t));
  }
  return geo;
}

function silver() {
  const mat = new T.MeshBasicNodeMaterial();
  const ray = normalize(positionWorld.sub(cameraPosition));
  const r = reflect(ray, normalWorld);
  const band = float(1).sub(smoothstep(0.03, 0.15, r.y.abs()));
  const rim = smoothstep(0.66, 0.94, dot(ray, normalWorld).add(1));
  const sun = smoothstep(0.91, 0.984, dot(r, normalize(vec3(-0.45, 0.72, 0.49))));
  mat.colorNode = mix(vec3(0.055, 0.044, 0.092), vec3(0.42, 0.74, 1.14), smoothstep(-0.1, 0.68, r.y))
    .add(vec3(0.72, 1.2, 1.46).mul(band.add(rim)))
    .add(vec3(4.5, 5.7, 6).mul(sun));
  return mat;
}

export function silverBead() {
  return new T.Mesh(bead(), silver());
}

export class SilverVolley {
  readonly mesh = new T.InstancedMesh(bead(), silver(), 24);
  private matrix = new T.Matrix4();
  private axis = new T.Vector3(0, -1, 0);
  private turn = new T.Quaternion();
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
    this.turn.setFromUnitVectors(this.axis, direction);
    this.matrix.compose(from.position, this.turn, from.scale);
    m.setMatrixAt(m.count++, this.matrix);
    m.visible = true;
    m.instanceMatrix.needsUpdate = true;
  }
}
