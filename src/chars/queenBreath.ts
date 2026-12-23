// A single volume with its long axis along the roof. Looking in from
// the side, a ray crosses very little spray at the edge, and several
// rolling banks of water in the middle. No copies of the colour buffer.
import * as T from 'three/webgpu';
import { cameraPosition, dot, float, length, max, mix, modelWorldMatrixInverse, normalize, positionGeometry, positionWorld, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { cloudTexture } from '../base/detail';

const forward = new T.Vector3(0, 0, 1);
const fade = 0.52;

export class QueenBreath {
  private readonly age = uniform(0);
  private readonly strength = uniform(0);
  private readonly hero = uniform(new T.Vector3());
  private readonly direction = new T.Vector3();
  private readonly source = new T.Vector3();
  private last = -Infinity;
  private start = 0;
  private reach = 0;
  readonly mesh = new T.Mesh(new T.SphereGeometry(1, 14, 9), new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }));

  constructor() {
    const { mesh } = this;
    mesh.name = 'River mist';
    mesh.userData.cost = 'queen';
    mesh.visible = false;
    const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
    const p = positionGeometry;
    const through = normalize(p.sub(eye));
    const depth = max(dot(p, through).mul(-2), 0);
    // Integrate along the chord of the unit sphere. In its own frame
    // the moving noise stays on the train, even on a bend in the rails.
    const cloud = cloudTexture();
    let density: T.Node<'float'> = float(0);
    for (let i = 0; i < 5; i++) {
      const q = p.add(through.mul(depth.mul((i + 0.5) / 5)));
      const z = q.z.sub(this.age.mul(2.6));
      const uv = vec2(z.mul(0.71).add(q.x.mul(0.27)), q.y.mul(0.42).sub(q.x.mul(0.32)));
      const noise = texture(cloud, uv);
      const width = q.z.mul(0.24).add(0.64).add(noise.g.sub(0.5).mul(0.39));
      const radius = length(q.xy.add(noise.rb.sub(0.5).mul(0.29)));
      const inside = float(1).sub(smoothstep(width.mul(0.2), width, radius));
      const end = float(1).sub(smoothstep(0.63, 1, q.z.abs()));
      density = density.add(inside.mul(end).mul(noise.r.mul(0.82).add(0.33)));
    }
    const veil = density.mul(depth).mul(0.129).min(0.72).mul(this.strength);
    // Thin the near spray only over the drifter. Measure in metres at
    // their chest, so this works at both ends of a long camera arm.
    const ray = normalize(positionWorld.sub(cameraPosition));
    const chest = this.hero.add(vec3(0, 1, 0)).sub(cameraPosition);
    const offset = chest.sub(ray.mul(dot(ray, chest)));
    const clear = smoothstep(0.25, 0.92, length(offset.mul(vec3(1, 0.48, 1))));
    mesh.material.opacityNode = veil.mul(clear.mul(0.81).add(0.19));
    mesh.material.colorNode = mix(vec3(0.28, 0.73, 0.92), vec3(1.27, 1.77, 1.87), smoothstep(-0.72, 0.8, p.y.add(p.z.mul(0.24))));
  }

  // The hunt sends both ends in world coordinates on its existing
  // spray beat. Keep them in the moving Queen's frame between beats.
  emit(parent: T.Object3D, mouth: T.Vector3, roof: T.Vector3, hero: T.Vector3, clock: number, elapsed: number) {
    if (this.mesh.parent !== parent) parent.add(this.mesh);
    this.hero.value = hero;
    parent.worldToLocal(this.source.copy(mouth));
    parent.worldToLocal(this.direction.copy(roof)).sub(this.source);
    this.reach = this.direction.length() + 1.8;
    this.direction.normalize();
    this.mesh.quaternion.setFromUnitVectors(forward, this.direction);
    this.start = clock - elapsed;
    this.last = clock;
    this.update(clock, true);
  }

  update(clock: number, blowing: boolean) {
    const left = clock - this.last;
    this.mesh.visible = blowing && left < fade;
    if (!this.mesh.visible) return;
    const t = this.age.value = Math.max(0, clock - this.start);
    this.strength.value = T.MathUtils.smoothstep(t, 0, 0.14) * (1 - T.MathUtils.smoothstep(left, 0.12, fade));
    const length = Math.min(this.reach, 0.25 + t * 27);
    const width = Math.min(2.85, 0.63 + length * 0.17) + left * 0.6;
    this.mesh.scale.set(width, width * 0.84, length * 0.5);
    this.mesh.position.copy(this.source).addScaledVector(this.direction, length * 0.5);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
