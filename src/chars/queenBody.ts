// The Silver Queen's body: one skinned mesh (queenShell.ts) on a spine of 28
// bones and a jaw, posed from numbers. Two ways to lie: reared up out of the
// ground beside the train, and under the rock with her chin on the roofs and
// the rest of her back along the cars. Metres; her own scale.
import * as T from 'three/webgpu';
import { LAYER_SHADOW_MOVE } from '../render/shadows';
import { retire } from '../render/dispose';
import {
  cameraPosition,
  dot,
  float,
  fract,
  sin as waveSin,
  max as nmax,
  mix,
  normalWorld,
  normalize,
  positionGeometry,
  positionLocal,
  positionWorld,
  pow,
  reflect,
  smoothstep,
  texture,
  vec2,
  vec3,
  vec4,
  uniform,
  vertexColor,
} from 'three/tsl';
import type { ShaderMaterial } from 'three';
import { makeLit } from '../render/lit';
import { cloudTexture } from '../base/detail';
import { air } from '../base/air';
import { count, inside, loosePlates, pitch, plateRoot, queenGeometry, radius } from './queenShell';
import { BY_TAIL, jointsOf, shapeOf, swellAt, type QueenMove } from './queenMoves';
import { QueenBreath } from './queenBreath';

// Gloss doubles as a material selector. Reserve 255 for the iris.
// Reflect the two hemispheres and a thin band of bright horizon in native silver.
function queenMaterial(wet = uniform(0), flow = uniform(0), height = uniform(0), light = uniform(1)) {
  const m = makeLit({ side: T.DoubleSide, wrap: 0.12, rim: 0.28 }) as unknown as T.MeshStandardNodeMaterial;
  if (!m.colorNode) return m as unknown as ShaderMaterial; // (no renderer under it: a test)
  const gloss = vertexColor().a;
  const metal = smoothstep(0.56, 0.9, gloss);
  const eye = smoothstep(0.97, 1, gloss);
  const p = positionGeometry;
  const cloud = texture(cloudTexture(), vec2(p.x.add(p.z.mul(0.49)), p.y.sub(p.z.mul(0.35))).mul(0.31));
  const grain = cloud.g.mul(0.82).add(cloud.b.mul(0.72)).add(0.18);
  const dir = normalize(positionWorld.sub(cameraPosition));
  const r = reflect(dir, normalWorld);
  const sky = mix(air.groundCol.mul(0.32), air.skyCol, smoothstep(-0.26, 0.15, r.y));
  const band = pow(nmax(float(1).sub(r.y.abs()), 0), 12);
  const fresnel = pow(float(1).sub(nmax(dot(dir.negate(), normalWorld), 0)), 3);
  const sheen = sky
    .add(vec3(0.92, 1.04, 1.27).mul(band))
    .mul(metal.mul(metal).mul(metal))
    .mul(fresnel.add(0.14));
  // Water fills the pits in the ore and leaves a tighter reflection.
  // A broken drying line travels from the sunny crown down to the water.
  // Use the posed height so the underside of the jaw stays wet as it opens.
  const above = positionLocal.y.sub(height);
  const top = smoothstep(-21, 3.6, above).mul(0.48).add(smoothstep(-5, 3.6, above).mul(0.52));
  const depth = smoothstep(0, 0.29, wet.sub(top.mul(0.64)).add(cloud.b.sub(0.5).mul(0.1)).sub(0.05));
  const rock = smoothstep(0.52, 0.61, gloss);
  const flesh = smoothstep(0.17, 0.22, gloss).mul(float(1).sub(smoothstep(0.33, 0.37, gloss)));
  const film = depth.mul(nmax(rock, flesh)).mul(float(1).sub(eye));
  const damp = mix(vec3(1), mix(vec3(0.29, 0.19, 0.24), vec3(0.17, 0.27, 0.47), rock), film);
  // Each ledge has a single high point in the packed gloss channel.
  // Keep the hard reflection narrow as the plate turns toward the sky.
  const spark = smoothstep(0.893, 0.955, gloss).mul(float(1).sub(eye)).mul(band.mul(1.8).add(fresnel).add(0.78));
  const silver = mix(vec3(1), vec3(0.56, 0.82, 1.08), rock);
  m.metalnessNode = metal.mul(0.52);
  m.roughnessNode = mix(float(0.78).sub(metal.mul(0.27)), float(0.19), film);
  // A close frequency of flaking metal. Both samples stay in rest space.
  const fleck = texture(cloudTexture(), vec2(p.x.add(p.y.mul(0.45)), p.z.sub(p.y.mul(0.71))).mul(1.27));
  const worn = smoothstep(0.62, 0.81, fleck.g).mul(metal);
  // Thin streaks break across the lower bevels. The run follows the
  // cheek on the skull and the long axis on the upright part of the neck.
  const neck = smoothstep(0.2, 3.6, p.z.negate());
  const across = mix(p.z, p.y, neck).add(p.x.mul(0.43));
  const down = mix(p.y, p.z, neck);
  const strand = fract(across.mul(1.63).add(cloud.g.mul(0.18))).sub(0.5).abs();
  const drop = fract(down.mul(0.52).add(flow.mul(1.45)).add(waveSin(across.mul(3.7))));
  const runs = float(1).sub(smoothstep(0.008, 0.048, strand)).mul(smoothstep(0.65, 0.99, drop));
  const glint = smoothstep(0.8, 0.88, gloss).mul(smoothstep(0.44, 0.73, fleck.g)).mul(smoothstep(0.42, 0.91, band.add(fresnel)));
  const lip = float(1).sub(smoothstep(0.004, 0.018, gloss.sub(0.31).abs()));
  const shine = lip.mul(smoothstep(0.1, 0.82, band.add(fresnel))).mul(cloud.g.add(0.08));
  // The hollow of her mouth takes an eighth of the light and none of a blow's flash: a dark throat, and her teeth against it.
  const hollow = float(1).sub(smoothstep(0.006, 0.009, gloss.sub(inside).abs()));
  // Direct sun still lights the iris after its glow dies. Darken the
  // glass as well, without changing the material's alpha.
  const glass = float(1).sub(eye.mul(float(1).sub(light)).mul(0.98));
  m.colorNode = m.colorNode!.mul(grain).mul(fleck.b.mul(0.42).add(0.77)).add(worn.mul(0.12)).mul(float(1).sub(hollow.mul(0.88))).mul(vec4(damp.mul(silver).mul(glass), 1));
  m.emissiveNode = vec3(m.emissiveNode as T.Node<'vec3'>)
    .mul(float(1).sub(hollow.mul(0.94))).mul(glass)
    .add(sheen.mul(worn.mul(1.2).add(0.74)).mul(float(1).sub(eye)))
    .mul(damp)
    .add(vec3(0.69, 0.91, 1.17).mul(film).mul(runs.mul(0.87).add(glint.mul(1.6)).add(shine)))
    .add(vec3(1.53, 1.81, 2.23).mul(spark))
    .add(vec3(4.8, 1.02, 0.012).mul(eye).mul(light));
  return m as unknown as ShaderMaterial;
}

const smooth = (a: number, b: number, t: number) => T.MathUtils.smoothstep(t, a, b);
const mixN = T.MathUtils.lerp;
// A crest crosses one 2.25 m joint in 0.30 s. The scales and roll follow
// the pressure wave, even where the train turns underneath her.
const crest = (t: number, i: number) => t * 2.1 - i * 0.63;
const { sin, cos, acos, min, max } = Math;

/** Her numbers, metres at full size, the hinge of the jaw at the origin and her nose toward +z. */
export const QUEEN_SIZE = {
  /** How far ahead of the hinge her biting teeth are, and how far below it their points come. */
  bite: 4.4,
  tooth: 1.35,
  /** Where the middle of her mouth is, ahead of the hinge. */
  mouth: 3.3,
  /** The hinge over whatever her chin rests on. */
  chin: 2.3,
  /** Her size under the rock: she has to come over the roofs and under the timbers. */
  bore: 0.64,
  /** The lower jaw's angle at rest. */
  shut: 0.116,
} as const;

/** Head down this much in a bite from the side, radians. */
export const BITE_PITCH = 0.5;

/**
 * How far open her jaw is when its teeth meet a wall `gap` metres ahead of the
 * hinge (her head down by BITE_PITCH): the upper teeth stand on the roof, the
 * lower ones stop at the side of the car.
 */
export function jawAgainst(gap: number): number {
  const down = 0.141 + acos(T.MathUtils.clamp(gap / 4.62, 0.05, 0.98));
  return T.MathUtils.clamp(down - BITE_PITCH, QUEEN_SIZE.shut, 1.15);
}

/** Where every part of her is meant to be, this instant. */
export interface QueenPose {
  /** Her own clock, for the swaying. */
  t: number;
  /** Out in the open: 0 under the ground, 1 reared up over the cars. */
  raised: number;
  /** 0 watching, 1 with her teeth in `aim`. */
  snap: number;
  /** The lower jaw's angle from shut. */
  jaw: number;
  /** Where her biting teeth go (from where she stands, +z ahead of her). */
  aim: T.Vector3;
  /** Struck: her head thrown back, radians. */
  toss: number;
  /** Dead: 0 .. 1 down. */
  limp: number;
  /** In the bore: lying along the train behind her head. */
  bore: boolean;
  /** The line's bend there, 1/m, + to her left. */
  bend: number;
  /** Her head turned across the line, radians, + to her left. */
  look: number;
  /** The roofs she comes over stand this far above the deck she bites at. */
  over: number;
  /** Metres back from her mouth to the end of the train. */
  end: number;
  /** In the open: the move she is making (queenMoves.ts), how much of her is in it, and how far through its warning and its blow. */
  move: QueenMove | null;
  into: number;
  warn: number;
  act: number;
  /** The whole of the shape is this far down in the ground yet, m: her tail comes up when her head has gone under. */
  dip: number;
  /** The train's way from where she stands (a level unit vector), toward the side she works from; and half the car. */
  rail: T.Vector3;
  half: number;
  /** A set piece lays her by hand: her joints, skull first, in her own mesh's space (`layAlong`). Nothing else above is asked then. */
  laid?: readonly T.Vector3[] | null;
}

/**
 * Her 28 joints along a line somebody drew, in the world: `line(d)` is the point `d` metres back from her skull,
 * `size` how big she is drawn. A joint is the first point a bone's length from the last, so she never stretches.
 */
export function layAlong(line: (d: number, out: T.Vector3) => T.Vector3, size: number, out: T.Vector3[]): void {
  const reach = pitch * size;
  const step = reach / 9;
  line(0, out[0]!);
  let d = 0;
  for (let j = 1; j < count; j++) {
    const prev = out[j - 1]!, at = out[j]!;
    let was = 0;
    // (a line that turns back on itself still ends: past this she goes on as she was)
    for (let n = 0; n < 60; n++) {
      d += step;
      const l = line(d, at).distanceTo(prev);
      if (l >= reach) {
        d -= step * ((l - reach) / Math.max(1e-6, l - was));
        line(d, at);
        break;
      }
      was = l;
    }
  }
}

export function restingPose(): QueenPose {
  return { t: 0, raised: 0, snap: 0, jaw: 0, aim: new T.Vector3(0, 5, 19), toss: 0, limp: 0, bore: false, bend: 0, look: 0, over: 0, end: 30, move: null, into: 0, warn: 0, act: 0, dip: 0, rail: new T.Vector3(1, 0, 0), half: 6 };
}

const _up = new T.Vector3(), _side = new T.Vector3(), _along = new T.Vector3(), _basis = new T.Matrix4();
/** Turn every joint down the line they lie on. Her back is carried along from the skull and rights itself a little at each, so she neither twists over an arch nor ends on her side. */
export function layBones(spine: readonly T.Bone[], at: readonly T.Vector3[], right = 0.12): void {
  _up.set(0, 1, 0);
  for (let i = 0; i < count; i++) {
    const b = spine[i]!;
    _along.subVectors(at[max(0, i - 1)]!, at[min(count - 1, i + 1)]!).normalize();
    _up.addScaledVector(_along, -_up.dot(_along)).normalize();
    _up.y += right;
    _up.addScaledVector(_along, -_up.dot(_along)).normalize();
    b.quaternion.setFromRotationMatrix(_basis.makeBasis(_side.crossVectors(_up, _along), _up, _along));
    b.position.copy(at[i]!);
    b.scale.setScalar(1);
  }
}

export class QueenBody {
  readonly near = queenGeometry(true);
  readonly far = queenGeometry(false);
  readonly wet = uniform(0);
  readonly flow = uniform(0);
  readonly hingeHeight = uniform(0);
  readonly eyeLight = uniform(1);
  readonly material = queenMaterial(this.wet, this.flow, this.hingeHeight, this.eyeLight);
  readonly mesh = new T.SkinnedMesh(this.near, this.material as unknown as T.Material);
  // The sun only needs the outline. Draw the distant skin into the moving
  // shadow map, sharing the same palette of bone matrices as the colour pass.
  readonly shadow = new T.SkinnedMesh(this.far, this.mesh.material);
  readonly spine = Array.from({ length: count }, () => new T.Bone());
  readonly mandible = new T.Bone();
  readonly plates = loosePlates.map(([i, d]) => {
    const b = new T.Bone();
    b.name = 'queen-scale-' + i;
    b.position.set(...plateRoot(i, d));
    this.spine[i]!.add(b);
    return b;
  });
  private readonly tangent = new T.Vector3();
  private readonly previous = new T.Vector3();

  constructor() {
    this.spine.forEach((b, i) => {
      b.name = i ? 'queen-spine-' + i : 'queen-skull';
      b.position.z = -pitch * i;
      this.mesh.add(b);
    });
    this.mandible.name = 'queen-jaw';
    this.spine[0]!.add(this.mandible);
    this.mesh.bind(new T.Skeleton([...this.spine, this.mandible, ...this.plates]));
    this.shadow.bind(this.mesh.skeleton, this.mesh.bindMatrix);
    this.shadow.name = 'Silver Queen shadow';
    this.shadow.layers.set(LAYER_SHADOW_MOVE);
    this.shadow.frustumCulled = false;
    this.shadow.userData.cost = 'queen';
    this.mesh.add(this.shadow);
    this.mesh.name = 'Silver Queen';
    this.mesh.userData.cost = 'queen';
    this.mesh.frustumCulled = false;
    this.pose(restingPose());
  }

  dispose(): void {
    this.mist?.dispose();
    retire(this.mesh);
    this.mesh.skeleton.dispose();
    this.material.dispose();
    this.near.dispose();
    this.far.dispose();
  }

  // Metres from the eye to the exposed neck. Hysteresis avoids swapping at every sway.
  lod(distance: number): void {
    if (distance > 48) this.mesh.geometry = this.far;
    if (distance < 41) this.mesh.geometry = this.near;
  }

  pose(p: QueenPose): void {
    // QueenFoe marks every descendant as a caster after construction.
    this.mesh.layers.disable(LAYER_SHADOW_MOVE);
    this.mist?.update(p.t, !p.bore && p.move === 'breath' && p.limp === 0);
    if (p.laid) this.byHand(p, p.laid);
    else if (p.bore) this.along(p);
    else {
      this.reared(p);
      if (p.move && p.into > 0) this.shaped(p, p.move);
      else if (this.swollen) for (const b of this.spine) b.scale.setScalar(1);
    }
    this.swollen = !p.bore && !!p.move && p.into > 0;
    this.hingeHeight.value = this.spine[0]!.position.y;
    this.eyeLight.value = 1 - smooth(0.04, 0.58, p.limp);
    this.flexPlates(p);
  }
  /** Laid by hand: every joint where it is told; and her head is her own, down or up from the way her neck lies. */
  private byHand(p: QueenPose, at: readonly T.Vector3[]): void {
    layBones(this.spine, at);
    this.mandible.rotation.x = QUEEN_SIZE.shut + p.jaw;
    this.spine[0]!.rotateX(-p.toss);
    this.spine[0]!.rotateY(p.look);
  }
  private swollen = false;
  private mist?: QueenBreath;
  exhale(mouth: T.Vector3, roof: T.Vector3, hero: T.Vector3, elapsed: number): void {
    (this.mist ??= new QueenBreath()).emit(this.mesh, mouth, roof, hero, this.lastTime, elapsed);
  }
  private readonly joints = Array.from({ length: count }, () => new T.Vector3());
  private readonly out = new T.Vector3();
  private readonly up = new T.Vector3();
  private readonly side = new T.Vector3();
  private readonly basis = new T.Matrix4();
  private readonly turn = new T.Quaternion();

  /**
   * Out of her watching pose and into the shape of a move, laid out from the
   * mark. Her back is carried along the curve from the end that is seen, so
   * she does not twist over the top of an arch or round a loop.
   */
  private shaped(p: QueenPose, move: QueenMove): void {
    const { joints, out, up, side, tangent } = this;
    const { rail } = p;
    const k = p.into;
    const tail = BY_TAIL.has(move);
    const s = shapeOf(move, p.warn, p.act, p.half);
    // (a loop cannot come up out of the ground round a car: she comes along it)
    const round = move === 'coil';
    jointsOf(s, tail, joints, round ? p.dip * 3.7 : 0);
    const dip = round ? 0 : p.dip;
    // (out: square to the line, toward her)
    out.set(-rail.z, 0, rail.x);
    if (out.z > 0) out.negate();
    const place = (v: T.Vector3): T.Vector3 => {
      const { x: a, y: h, z: o } = v;
      return v.set(p.aim.x + rail.x * a + out.x * o, p.aim.y + h - dip, p.aim.z + rail.z * a + out.z * o);
    };
    for (const v of joints) place(v);
    up.set(rail.x * s.back[0] + out.x * s.back[2], s.back[1], rail.z * s.back[0] + out.z * s.back[2]);
    for (let n = 0; n < count; n++) {
      const i = tail && !round ? count - 1 - n : n;
      const b = this.spine[i]!;
      if (i === 0 && !tail) tangent.set(rail.x * s.nose[0] + out.x * s.nose[2], s.nose[1], rail.z * s.nose[0] + out.z * s.nose[2]).normalize();
      else tangent.subVectors(joints[max(0, i - 1)]!, joints[min(count - 1, i + 1)]!).normalize();
      up.addScaledVector(tangent, -up.dot(tangent)).normalize();
      side.crossVectors(up, tangent);
      this.turn.setFromRotationMatrix(this.basis.makeBasis(side, up, tangent));
      b.quaternion.slerp(this.turn, k);
      b.position.lerp(joints[i]!, k);
      const g = swellAt(i, mixN(1, s.swell, k));
      b.scale.set(g, g, 1);
    }
  }

  /** Where a joint of her is, in the world. */
  joint(i: number, out: T.Vector3): T.Vector3 {
    this.mesh.updateWorldMatrix(true, false);
    return this.mesh.localToWorld(out.copy(this.spine[i]!.position));
  }

  /** Re-wet the silver at the river crossing. The water runs off between surges. */
  private waterDepth = 0;
  soak(surface?: number): void {
    this.wet.value = 1;
    if (surface !== undefined) {
      this.mesh.updateWorldMatrix(true, false);
      this.waterDepth = max(0, surface - this.mesh.matrixWorld.elements[13]);
    }
  }

  readonly breach = { centre: new T.Vector3(), radius: 0 };
  /** Point on the shell at the waterline or ground, in world space.
   * Use the first exposed part, including a tail-first breach. */
  wakeAt(out: T.Vector3, surface: number, angle: number): boolean {
    this.mesh.updateWorldMatrix(true, false);
    const e = this.mesh.matrixWorld.elements;
    const above = (p: T.Vector3) => e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13] - surface;
    let a = above(this.spine[0]!.position);
    for (let i = 1; i < count; i++) {
      const prev = this.spine[i - 1]!, next = this.spine[i]!;
      const b = above(next.position);
      if (a * b <= 0 && Math.abs(a - b) > 1e-6) {
        const u = a / (a - b);
        out.lerpVectors(prev.position, next.position, u).applyMatrix4(this.mesh.matrixWorld);
        const reach = radius(i - 1 + u) * mixN(prev.scale.x, next.scale.x, u) * Math.hypot(e[0], e[1], e[2]);
        this.breach.centre.copy(out).y = surface;
        this.breach.radius = reach;
        out.x += cos(angle) * reach;
        out.z += sin(angle) * reach;
        out.y = surface;
        return true;
      }
      a = b;
    }
    return false;
  }

  // A coil can cross the bank twenty metres from the root. Refine the
  // section against the riverbed there before choosing foam or stones.
  wakeOn(out: T.Vector3, ground: number, water: number, angle: number, land: { heightAt(x: number, z: number): number }): boolean {
    for (let i = 0; i < 3; i++) {
      const surface = max(ground, water);
      if (!this.wakeAt(out, surface, angle)) return false;
      const c = this.breach.centre;
      ground = land.heightAt(c.x, c.z);
      if (ground <= water && surface === water) return true;
      if (ground > water && surface > water && Math.abs(ground - surface) < 0.35) {
        out.y = max(water, land.heightAt(out.x, out.z));
        return out.y > water;
      }
    }
    return false;
  }

  /** A drop leaves the lower lip just inside the corner of the jaw. */
  dripAt(out: T.Vector3, side: number): T.Vector3 {
    return this.mandible.localToWorld(out.set(side < 0 ? -1.13 : 1.13, -0.78, 4.43));
  }

  // The brass targets belong to the cars. The broken shell only records
  // the phases of the fight, including a late entry after a chase.
  private stage = 1;
  private breaking = 0;
  private readonly chips = loosePlates.map(() => ({
    released: false,
    origin: new T.Vector3(),
    velocity: new T.Vector3(),
    rotation: new T.Quaternion(),
  }));
  private readonly inverse = new T.Quaternion();

  fracture(phase: number) {
    if (phase <= this.stage) return;
    this.stage = phase;
    for (const geo of [this.near, this.far]) geo.setDrawRange(0, geo.index!.count);
    if (phase >= 3) this.breaking = this.lastTime;
  }

  // A plate stays in the one skin. Once its hinge breaks, solve the
  // world-space tumble back into its moving spine joint every frame.
  private shed(j: number, age: number) {
    const chip = this.chips[j]!, plate = this.plates[j]!;
    const parent = plate.parent!, side = loosePlates[j]![1];
    if (age > 1.45) {
      plate.scale.setScalar(0.0001);
      return;
    }
    if (!chip.released) {
      chip.released = true;
      plate.getWorldPosition(chip.origin);
      plate.getWorldQuaternion(chip.rotation);
      parent.getWorldQuaternion(this.inverse);
      chip.velocity.set(side * (4.1 + 0.26 * j), 1.2, -0.9).applyQuaternion(this.inverse);
      chip.velocity.y += 2.2;
    }
    plate.position.copy(chip.origin).addScaledVector(chip.velocity, age);
    plate.position.y -= 6.4 * age * age;
    parent.worldToLocal(plate.position);
    parent.getWorldQuaternion(this.inverse).invert();
    plate.quaternion.copy(this.inverse).multiply(chip.rotation);
    plate.rotateX(age * (2.3 + 0.22 * j));
    plate.rotateZ(side * age * 2.7);
    plate.scale.setScalar(max(0.0001, 1 - smooth(1.1, 1.45, age)));
  }

  private lastTime = 0;
  // Each hanging edge catches up a little after its part of the spine.
  private flexPlates(p: QueenPose): void {
    if (p.limp > 0 && this.stage < 3) this.fracture(3);
    const elapsed = Math.max(0, p.t - this.lastTime);
    this.lastTime = this.flow.value = p.t;
    this.wet.value = Math.max(0, this.wet.value - elapsed / 4.5);
    for (let j = 0; j < loosePlates.length; j++) {
      const [i, d] = loosePlates[j]!;
      const ripple = max(0, sin(crest(p.t, i) - 0.42));
      const age = p.t - this.breaking + 2.1 * p.limp - 0.41 - j * 0.19;
      const crack = this.stage === 1 ? 0 : 0.12 + 0.06 * sin(i * 1.74);
      const tear = this.stage >= 3 ? 0.56 * smooth(-0.37, 0, age) : 0;
      const lift = (0.027 + 0.085 * ripple * ripple + 0.19 * p.snap) * (1 - p.limp) + crack + tear;
      this.plates[j]!.rotation.set(lift * 0.28, -d * lift, 0);
      if (this.stage >= 3 && age >= 0) this.shed(j, age);
    }
  }

  // Integrate from the skull back down the neck. The unexposed length
  // feeds up out of the ground instead of scaling the gaps in the shell.
  private reared(p: QueenPose): void {
    const { t, raised, snap, limp } = p;
    const head = this.spine[0]!;
    const x = (0.79 + 1.2 * sin(t * 1.047)) * (1 - snap) * (1 - limp);
    // (dead, her head comes down short of the cars)
    // The hunt anchors her to the riverbed. Settle the back at the surface.
    const water = this.wet.value > 0 ? this.waterDepth : 0;
    const y = mixN(mixN(-9, 23.7, raised), water + 0.15, limp) + 1.3 * sin(Math.PI * limp);
    const z = mixN(4 + 1.5 * raised, 5, limp);
    // the hinge that puts her teeth on the mark, her head down over the edge of the roof
    const c = cos(BITE_PITCH);
    const s = sin(BITE_PITCH);
    const { bite, tooth, shut } = QUEEN_SIZE;
    head.position.set(mixN(x, p.aim.x, snap), mixN(y, p.aim.y + bite * s + tooth * c, snap), mixN(z, p.aim.z - bite * c + tooth * s, snap));
    this.mandible.rotation.x = shut + p.jaw;
    for (let i = 0; i < count; i++) {
      const b = this.spine[i]!;
      const beat = crest(t, i);
      const wave = -sin(beat) * (1 - limp);
      const watch = 0.16 + 0.137 * raised + 0.055 * wave;
      const crane = watch - 2.42 * smooth(-0.45, 4.9, i) + 0.96 * smooth(4.8, 9.4, i) - 0.58 * smooth(9.6, 14, i);
      const strike = BITE_PITCH - 1.97 * smooth(0.15, 6.6, i);
      // The head rolls free first. Unwind along the river in a broad S,
      // leaving the last turns of the tail gripping until the end.
      const release = smooth(i * 0.018, 0.61 + i * 0.014, limp);
      const lying = 0.085 * cos(i * 0.58) - 0.023;
      const a = mixN(mixN(crane, strike, snap), lying, release) - p.toss * (1 - smooth(0, 9, i));
      const standing = (0.5 + 0.13 * wave) * (1 - snap) + 0.16 * sin(i * 0.5) * snap;
      // At the trestle the channel runs diagonally away from the rails.
      const yaw = mixN(standing, (water > 0 ? 1.04 : 1.55) + 0.81 * sin(i * 0.48 + 0.36), release);
      b.rotation.set(a, yaw, 0.09 * wave + limp * 0.5 * (1 - smooth(0, 8, i)), 'YXZ');
      this.tangent.set(0, 0, 1).applyQuaternion(b.quaternion);
      // The skull finds its mark first. The lower coils continue to carry
      // weight through the strike. The chain never stretches between them.
      const load = raised * (1 - limp) * smooth(0, 3, i);
      const heave = load * (1 - snap * (1 - 0.6 * smooth(3, 10, i)));
      this.tangent.x -= heave * (0.37 * sin(beat + 0.55) + 0.067 * sin(2 * beat));
      this.tangent.z += 0.115 * heave * cos(beat);
      this.tangent.normalize();
      if (i) b.position.copy(this.spine[i - 1]!.position).addScaledVector(this.previous.add(this.tangent).normalize(), -pitch);
      this.previous.copy(this.tangent);
    }
  }

  /** Under the rock: her chin on the roof, the rest of her lying back along the cars and round the bend. */
  private along(p: QueenPose): void {
    const { t, limp } = p;
    const { mouth, chin, bore, shut } = QUEEN_SIZE;
    // the skull goes up by what the jaw comes down, so her chin stays where it lies
    const up = p.jaw * 0.92 * (1 - limp);
    const head = this.spine[0]!;
    // (turned about the middle of her mouth, which stays where the bite is)
    const look = p.look * (1 - limp);
    head.position.set(0.12 * sin(t * 1.9) * (1 - p.snap) - mouth * sin(look), chin + 0.35 * p.jaw + p.toss, -mouth * cos(look));
    this.mandible.rotation.x = shut + p.jaw;
    head.rotation.set(-up, look + p.toss * 0.5 + 0.05 * sin(t * 1.3), 0.06 * sin(t * 1.7) + p.toss * 0.4 + limp * 0.35, 'YXZ');
    for (let i = 1; i < count; i++) {
      const d = mouth + i * pitch;
      const m = d * bore;
      // (behind the last roof she is down on the track)
      const drop = smooth(p.end - 1, p.end + 7, m) * (p.over + 2.9);
      const beat = crest(t, i);
      const load = smooth(1, 5, i) * (1 - limp);
      const y = mixN(chin, 2.2, smooth(0, 3, i)) + (p.over * smooth(1, 5, i) - drop) / bore + 0.23 * cos(beat) * load;
      // Follow a circular rail arc. Measure the sway across the local track,
      // so the tail still follows the last car on a bend.
      const turn = p.bend * m;
      const arc = Math.abs(turn) > 1e-5;
      const x = arc ? d * (1 - cos(turn)) / turn : 0;
      const z = arc ? -d * sin(turn) / turn : -d;
      const sway = -mouth * sin(look) * 1.25 * (1 - smooth(1, 7, i)) - 0.53 * sin(beat) * load;
      this.spine[i]!.position.set(x + cos(turn) * sway, y, z + sin(turn) * sway);
    }
    for (let i = 1; i < count; i++) {
      const b = this.spine[i]!;
      this.tangent.subVectors(this.spine[i - 1]!.position, this.spine[min(count - 1, i + 1)]!.position).normalize();
      b.rotation.set(-Math.asin(this.tangent.y), Math.atan2(this.tangent.x, this.tangent.z), -0.135 * sin(crest(t, i) - 0.3) * (1 - limp), 'YXZ');
    }
  }
}
