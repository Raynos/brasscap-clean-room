// The surface at Pim's feet. A reflected ray sees either the lamp, the
// silver or the dark overhead. No reflection camera or extra draw pass.
import * as THREE from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import {
  abs, cameraPosition, clamp, cos, dot, exp, float, floor, fract, length, max, mix,
  normalize, positionLocal, positionWorld, reflect, sin, smoothstep, uniform, vec2, vec3, vec4,
} from 'three/tsl';
import { metal } from './stuff';

export class Sump {
  readonly mesh: THREE.Mesh;
  readonly lamp = uniform(new THREE.Vector3());
  readonly time = uniform(0);
  readonly drop = uniform(0);
  readonly surge = uniform(1);
  readonly level = uniform(0);
  readonly middle = uniform(0);
  readonly boots = [uniform(new THREE.Vector3()), uniform(new THREE.Vector3())];

  constructor(wall: THREE.Mesh) {
    const m = new MeshBasicNodeMaterial();
    const p = positionLocal, t = this.time;
    // Short, crossing ripples, then the rings from one last drop.
    const chop = sin(p.z.mul(48).add(p.x.mul(9)).sub(t.mul(4.7)))
      .add(sin(p.z.mul(87).sub(p.x.mul(13)).add(t.mul(6.4))).mul(0.61))
      .add(sin(p.z.mul(137).add(p.x.mul(32)).sub(t.mul(8.7))).mul(0.32));
    const across = cos(p.x.mul(23).add(p.z.mul(39)).add(t.mul(3.8)));
    const d = p.xz.sub(vec2(0.4, 0.67)), r = max(length(d), 0.001);
    const phase = r.sub(this.drop.mul(0.65));
    const rings = cos(phase.mul(78)).mul(exp(phase.mul(phase).mul(-62)))
      .mul(smoothstep(0, 0.04, this.drop)).mul(0.09);
    const slope = vec2(across.mul(0.029), chop.mul(0.075)).mul(this.surge)
      .add(d.div(r).mul(rings));
    const n = normalize(vec3(slope.x, 1, slope.y));
    const eye = normalize(cameraPosition.sub(positionWorld));
    const ray = reflect(eye.negate(), n);
    const grazing = float(1).sub(clamp(dot(n, eye), 0, 1));

    // Where the mirrored ray intersects the wall, the offset rows of
    // scales run at the same pitch as the real ones. Blur the silver in
    // the troughs, keep the narrow ridge on a crest.
    const run = max(p.z.sub(0.17), 0).div(max(ray.z.negate(), 0.24));
    const y = ray.y.mul(run).add(positionWorld.y.sub(this.middle)).div(0.444);
    const x = ray.x.mul(run).add(p.x).div(0.818).add(floor(y).mul(0.5));
    const u = fract(x).sub(0.5);
    const seam = abs(fract(y.sub(u.mul(u).mul(1.35))).sub(0.5));
    const silver = smoothstep(0.32, 0.49, seam).mul(0.31).add(ray.y.mul(0.25)).add(0.32);
    const depths = vec3(0.035, 0.066, 0.084);
    const sheen = vec3(0.31, 0.42, 0.55).mul(silver);
    const water = mix(depths, sheen, grazing.mul(0.74));

    // Use angular distance to the flame, so its broken column follows
    // the swinging bail and disappears when the lamp leans out of view.
    const light = normalize(this.lamp.sub(positionWorld));
    const miss = ray.sub(light);
    const error = dot(miss, miss);
    const fire = exp(error.mul(-225)).mul(4.2).add(exp(error.mul(-21)).mul(0.53));
    const glint = vec3(1.72, 0.67, 0.15).mul(fire);
    // The boot and its reflection meet at the sole. Project the lower
    // legs into the water too, so Pim never floats above a pool of light.
    const shadows = this.boots.map(boot => {
      const delta = boot.xz.sub(positionWorld.xz);
      const along = clamp(dot(delta, ray.xz).div(max(dot(ray.xz, ray.xz), 0.001)), 0, 3);
      const height = along.mul(ray.y);
      const away = length(delta.sub(ray.xz.mul(along)));
      const leg = float(1).sub(smoothstep(0.039, 0.088, away)).mul(float(1).sub(smoothstep(0.24, 0.48, height)));
      const foot = float(1).sub(smoothstep(0.04, 0.18, length(delta)));
      return float(1).sub(max(leg, foot).mul(0.82));
    });
    m.colorNode = vec4(water.add(glint).mul(shadows[0]!).mul(shadows[1]!), 1);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 10).rotateX(-Math.PI / 2).translate(0, 0, 4.7), m);

    // A wet band clings to the plates as the water falls away. Give this
    // mesh its own metal so the eye in the later scene stays untouched.
    const steel = metal({ scale: 0.3, own: true });
    const above = positionWorld.y.sub(this.level).add(sin(positionWorld.x.mul(42)).mul(0.006));
    const rim = float(1).sub(smoothstep(0.002, 0.024, abs(above)));
    const damp = float(1).sub(smoothstep(0.014, 0.24, above));
    steel.emissiveNode = steel.emissiveNode.add(vec3(0.18, 0.43, 0.45).mul(rim.add(damp.mul(0.26))));
    wall.material = steel;
  }
}
