// @ts-nocheck
// The render base's light: the room's painted ambient as a light every lit
// material receives, the sun with shadow maps drawn only as often as they
// change, and the game's lamps and flashes as real point lights.
import * as THREE from 'three/webgpu';
import { Fn, abs, clamp, dot, float, max, min, mix, normalWorld, normalWorldGeometry, normalize, positionWorld, pow, shadow, shadowPositionWorld, smoothstep, texture3D, uniform, vec3, vec4 } from 'three/tsl';
import { SUN_DIR } from '../render/atmosphere';
import { lighting, lights } from '../render/lit';
import { LAYER_SHADOW_FAR, LAYER_SHADOW_NEAR, pickNear } from '../render/shadows';
import { APRON, ZONE } from '../world/layout';
import { air, dial, cloudShade } from './air';
import { bakePools, poolLight, poolTier } from './pools';

// ------------------------------------------------------------ sky visibility
// The baked probe volume (10 m cells): how much sky a point sees. Terrain
// loads it into `lighting.uProbe`; `syncProbe` carries it over.
const blank = new THREE.Data3DTexture(new Uint8Array([255]), 1, 1, 1);
blank.format = THREE.RedFormat;
blank.needsUpdate = true;
const probe = texture3D(blank);
const probeO = uniform(new THREE.Vector3());
const probeInv = uniform(new THREE.Vector3(1, 1, 1));
/** 0 underground, 1 under open sky, at the fragment being shaded. */
// (The probes cover the zone. Rock that stands past its edge read the edge cell, and where that
// cell lay inside a cliff the rock beyond it was unlit: a black tower in the gap behind the camp.
// Out there it is open country.)
const probeAt = positionWorld.sub(probeO).mul(probeInv);
const probeIn = smoothstep(-0.02, 0.0, min(min(probeAt.x, float(1).sub(probeAt.x)), min(probeAt.z, float(1).sub(probeAt.z))));
export const skyVis = mix(float(1), probe.sample(probeAt).r, probeIn);

/** How much sky a point sees, read from the probe on the CPU: 0 underground, 1 in the open. */
export function skyAtPoint(p: THREE.Vector3): number {
  const img: any = (probe.value as any)?.image;
  if (!img?.data || img.width < 2) return 1;
  const { width: nx, height: ny, depth: nz, data } = img;
  const g = (v: number, o: number, inv: number, n: number) => Math.min(n - 1.001, Math.max(0, (v - o) * inv * n - 0.5));
  const x = g(p.x, probeO.value.x, probeInv.value.x, nx);
  const y = g(p.y, probeO.value.y, probeInv.value.y, ny);
  const z = g(p.z, probeO.value.z, probeInv.value.z, nz);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const at = (i: number, j: number, k: number) => data[(k * ny + j) * nx + i] / 255;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const fx = x - x0;
  const fy = y - y0;
  const row = (j: number, k: number) => lerp(at(x0, j, k), at(x0 + 1, j, k), fx);
  return lerp(lerp(row(y0, z0), row(y0 + 1, z0), fy), lerp(row(y0, z0 + 1), row(y0 + 1, z0 + 1), fy), z - z0);
}

export function syncProbe(): void {
  const t = lighting.uProbe.value;
  if (t && probe.value !== t) probe.value = t;
  probeO.value.copy(lighting.uProbeO.value);
  probeInv.value.copy(lighting.uProbeInv.value);
}

// ------------------------------------------------------------ ambient
/** The room's painted ambient: violet sky above, warm rock bounce below and from the sunlit walls. */
export class MesaAmbient extends THREE.Light {
  constructor() {
    super();
    this.type = 'MesaAmbient';
  }
}
class MesaAmbientNode extends THREE.AnalyticLightNode {
  setup(builder: any) {
    const n = normalWorld;
    const up = n.y.mul(0.5).add(0.5);
    // the sky that fills a shadow is the lavender one overhead, not a blue one: shade on red earth
    // is red-brown in every target, and under a blue fill it went purple and a third too dark
    const a = mix(air.groundCol, vec3(0.62, 0.41, 0.54), up.mul(up).mul(up.mul(-2).add(3))).toVar();
    // Light bounced off sunlit walls and ground reaches a wall in shade, but only a little: given a
    // third of the ground's glow, a face turned from the sun was as orange as one turned to it, and
    // no mesa had a lit side and a shaded side.
    const back = max(dot(n.xz, normalize(air.sunDir.xz)).negate(), 0);
    a.addAssign(air.groundCol.mul(back).mul(0.05));
    a.addAssign(air.groundCol.mul(float(1).sub(abs(n.y))).mul(0.06));
    // anywhere that sees a sliver of sky also sees sunlit rock (mines get none of this)
    const open = smoothstep(0, 0.1, skyVis);
    const skyEff = skyVis.add(open.mul(0.74).mul(float(1).sub(skyVis)));
    // (mostly as the lavender of the sky it sees past that rock: lit by the rock's own orange at full
    // strength, a canyon in shade glowed the same red as the mesa in the sun above it)
    // (and it comes in sideways, off the walls, so a wall takes it whole and level ground a part of
    // it: at full strength on the ground of a half-open place it was many times the low sun's own
    // light there, and no post, cart or rider at Perdition or the stockade threw a shadow)
    const sideways = mix(float(0.3), float(1), float(1).sub(abs(n.y)))
      // (and from the sunlit rock, which a wall turned to the sun has its back to: that wall looks
      // at the shaded side of everything, and given the whole fill a sunlit cliff went pale yellow)
      // (deep in a canyon less is held back: a slope there that faces the low sun stands in the far
      // wall's shadow all the same, and cut like a sunlit face it was a near-black wedge, 54,22,40,
      // under the west portal with every fallen rock on it glowing)
      .mul(mix(float(1), builder.material?.userData?.ground ? mix(float(0.3), float(0.62), float(1).sub(smoothstep(0.25, 0.5, skyVis))) : float(0.4), smoothstep(-0.2, 0.5, dot(n, air.sunDir))));
    // (a canyon's own wall takes more of it, and warmer, than a thing standing out on the floor: a
    // shaded wall was a fifth darker and more magenta than its painting, while a stockade's logs and
    // a trestle's posts, upright and so given the whole of it, stood ochre against that dark rock)
    const ground = !!builder.material?.userData?.ground;
    // (deep in a canyon, that is: a mesa's side out in the open sees half the sky and keeps the
    // share it had, or the sunlit buttes go yellow)
    const deep = float(1).sub(smoothstep(0.25, 0.5, skyVis));
    const fill = ground ? mix(vec3(0.85, 0.66, 0.42), vec3(0.8, 0.8, 0.42), deep) : vec3(0.85, 0.66, 0.42);
    const fillK = ground ? pow(float(1).sub(skyVis), 3).mul(dial('wallfill', 30)) : pow(float(1).sub(skyVis), 1.5).mul(dial('propfill', 5.2));
    // The fill has a direction: it comes off the sunlit rock across the way and the lit ground below
    // it. Even from all sides, every block of a shaded cliff took the same of it however it was
    // turned, and the cliff over Perdition and the Needle in the west wall's shadow were one smooth
    // skin with lines drawn on. Only the block's turn from the face it is part of counts, so a
    // wall's tone as a whole is what it was.
    const from = normalize(vec3(air.sunDir.x.negate(), -0.4, air.sunDir.z.negate()));
    const relief = ground ? clamp(dot(n.sub(normalWorldGeometry), from).mul(dial('relief', 1)).add(1.07), 0.66, 1.5) : float(1);
    a.addAssign(mix(air.groundCol.mul(0.92).add(air.skyCol.mul(0.3)), fill, 0.85).mul(open).mul(fillK).mul(sideways).mul(relief));
    // In a dust storm the air itself is lit: the low sun is scattered through the dust, so a rock in
    // a cliff's shade still has a glowing side, toward the sun, and a duller one. Without it the
    // Needle in a storm was one flat mauve, where its painting burns orange in the veil.
    const toSun = dot(n, air.sunDir).mul(0.5).add(0.5);
    a.addAssign(vec3(1.0, 0.5, 0.24).mul(air.dust).mul(toSun.mul(toSun).mul(0.65).add(0.35)).mul(dial('storm', 2)));
    // underground there is no sky at all: what fills the dark there is lamp light gone round many
    // corners, a dim warm dusk that keeps the rock readable between the lamps
    // (violet, not warm: a lamp's pool then stands warm against the shade, where one warm tone
    // everywhere made a mine a single orange)
    // (and it has a direction, or a cave's wall and roof are one flat plum with no rock in it: more
    // from below, where the lamps stand and the lit floor is, and more from one side than the other,
    // so each block of the wall has a lighter face and a darker)
    const caveSide = dot(n, vec3(0.62, -0.45, 0.64)).mul(0.5).add(0.5);
    const cave = mix(vec3(0.05, 0.03, 0.13), vec3(0.12, 0.095, 0.21), caveSide.mul(caveSide)).mul(float(1).sub(open));
    builder.context.irradiance.addAssign(a.mul(skyEff).add(vec3(0.01, 0.009, 0.016)).add(cave).mul(Math.PI * dial('amb', 1.8)));
    // the fixed lamps, from their baked map (only on a tier that lights by pools: see pools.ts)
    if (poolTier.on) builder.context.irradiance.addAssign(poolLight().mul(dial('pool', 1)));
  }
}
MesaAmbient.registerNode(MesaAmbientNode);

// ------------------------------------------------------------ sun shadows
export interface ShadowTier {
  /** Half-width of the map on the ground, metres; 0 fits the whole zone and is drawn once. */
  radius: number;
  size: number;
  /** Redraw every this many frames (and whenever the focus has left the middle of the map). */
  every: number;
  bias: number;
  normalBias: number;
  /**
   * A near map that holds only the casters within this many metres of the focus toward the sun
   * (and receivers up to `behind` metres past it). Whatever stands further toward the sun shadows
   * from the zone map, read where the receiver's ray to the sun crosses the near map's front face,
   * so it still darkens what it always did. Unset: the map runs 380 m toward the sun.
   */
  reach?: number;
  behind?: number;
}

class TierLight extends THREE.Object3D {
  target = new THREE.Object3D();
  shadow: any;
  castShadow = true;
}

/**
 * A shadow node on a map that another node draws: the zone map's own node draws it (`slide` unset);
 * a twin (`slide` set) reads it at the receiver moved toward the sun by `slide`, and never draws.
 */
class SharedMapShadow extends THREE.ShadowNode {
  constructor(
    light: any,
    sh: any,
    private pool: { rt: any },
    private slide: ((p: any) => any) | null,
  ) {
    super(light, sh);
  }
  setupRenderTarget(sh: any, builder: any) {
    return (this.pool.rt ??= super.setupRenderTarget(sh, builder));
  }
  setupShadowPosition({ context, material }: any) {
    const p = material.receivedShadowPositionNode || context.shadowPositionWorld || positionWorld;
    shadowPositionWorld.assign(this.slide ? this.slide(p) : p);
  }
  updateBefore(frame: any) {
    if (!this.slide) super.updateBefore(frame);
  }
}

/** The way to the sun, as a node. */
const SUN = vec3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z);
const _o = new THREE.Matrix4();
const _oi = new THREE.Matrix4();
const _c = new THREE.Vector3();
const _z = new THREE.Vector3();

/**
 * The sun's shadow from maps of different reach, nearest first. Each is a box
 * round the focus, so turning the camera never invalidates one: the nearest
 * is redrawn every frame, wider ones a few times a second, and the map of the
 * whole zone once, because the sun never moves and the world never changes.
 * A map and its matrix are left as drawn, so a stale map still agrees with
 * itself.
 */
export class SunShadowNode extends THREE.ShadowBaseNode {
  readonly tiers: { def: ShadowTier; lw: TierLight; node: any; mat: any; at: THREE.Vector3; drawn: boolean; beyond?: any }[] = [];
  /** The point the near maps centre on (the drifter). */
  readonly focus = new THREE.Vector3(ZONE / 2, ZONE / 2, ZONE / 2);
  /** Set when the static world has changed (it is built once, so: once). */
  farDirty = true;
  private frame = -1;
  private tick = 0;

  constructor(light: THREE.DirectionalLight, defs: ShadowTier[]) {
    super(light);
    _o.lookAt(SUN_DIR, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    _oi.copy(_o).invert();
    for (const def of defs) {
      const lw = new TierLight();
      const sh = light.shadow.clone();
      sh.mapSize.set(def.size, def.size);
      sh.bias = def.bias;
      sh.normalBias = def.normalBias;
      sh.autoUpdate = false;
      sh.needsUpdate = false;
      sh.camera.layers.set(def.radius ? LAYER_SHADOW_NEAR : LAYER_SHADOW_FAR);
      lw.shadow = sh;
      this.tiers.push({ def, lw, node: def.radius ? shadow(lw, sh) : new SharedMapShadow(lw, sh, this.zoneMap, null), mat: uniform(sh.matrix), at: new THREE.Vector3(1e9, 0, 0), drawn: false });
    }
    // a near map with a reach reads the zone map for what stands beyond it (see ShadowTier.reach)
    const zone = this.tiers[this.tiers.length - 1]!;
    for (const t of this.tiers) {
      if (!t.def.reach || !t.def.radius) continue;
      const span = t.def.reach + (t.def.behind ?? 60);
      // the receiver slid toward the sun onto the map's front face, 2 m short of it (an overlap, not a gap)
      t.beyond = new SharedMapShadow(zone.lw, zone.lw.shadow, this.zoneMap, (p: any) =>
        p.add(SUN.mul(clamp(t.mat.mul(vec4(p, 1)).z, 0, 1).mul(span).sub(2).max(0))),
      );
    }
  }
  /** The zone map, drawn by its own node and read by the twins. */
  private zoneMap: { rt: any } = { rt: null };

  build(builder: any) {
    builder.addSequentialNode(this); // so `updateBefore` here runs before the maps are drawn
    return super.build(builder);
  }

  setup() {
    return Fn((builder: any) => {
      this.setupShadowPosition(builder);
      const P = vec3(shadowPositionWorld).toVar('sunAt');
      // how far inside a map the point is: 1 in the middle, 0 at its edge (and, for a map with a
      // reach, 0 in front of its front face or past its back)
      const inside = (m: any, deep = false) => {
        const c = m.mul(vec4(P, 1)).xyz;
        const e = abs(c.xy.sub(0.5)).mul(2);
        const k = float(1).sub(smoothstep(0.84, 0.98, max(e.x, e.y)));
        return deep ? k.mul(smoothstep(0, 0.03, c.z)).mul(smoothstep(1, 0.95, c.z)) : k;
      };
      const n = this.tiers.length;
      // beyond the widest map there is nothing to say: lit. (Read past its edge, the map smeared its
      // last texels into stripes across the far desert.)
      const lit = mix(vec4(1), vec4(this.tiers[n - 1].node), inside(this.tiers[n - 1].mat)).toVar('sunShadow');
      // what the casters close by leave lit, whatever a cliff a furlong off does (maps with a reach only)
      const local = vec4(1).toVar('sunLocal');
      for (let i = n - 2; i >= 0; i--) {
        const t = this.tiers[i]!;
        if (!t.beyond) {
          lit.assign(mix(lit, vec4(t.node), inside(t.mat)));
          continue;
        }
        const far = vec4(t.beyond).toVar();
        const near = vec4(t.node).toVar();
        lit.assign(mix(lit, near.mul(far), inside(t.mat, true)));
        local.assign(mix(local, near, inside(t.mat, true)));
      }
      // The evening glow. A place in a mesa's shadow is not lit evenly: the whole bright sky round
      // the sunken sun still shines on it from the sun's side, a broad soft key in rose. So where a
      // far cliff hides the sun, a part of its light still comes, from the same quarter, and what
      // stands close by still shadows it. Half the country lies in cliff shadow at this hour; without
      // the glow nothing there had a lit side, and no post, fence or rider threw a shadow.
      // (twice the sun's own strength, and less blue than it was: a wall in shade was a third darker
      // and more magenta than its painting)
      const glow = vec4(2.8, 3.0, 3.7, 0);
      lit.addAssign(float(1).sub(lit).mul(local).mul(glow));
      // no sun underground, whatever the maps think
      return lit.mul(smoothstep(0, 0.03, skyVis)).mul(cloudShade(positionWorld));
    })();
  }

  private place(t: any, centre: THREE.Vector3, r: number, depth: number): void {
    const cam = t.lw.shadow.camera;
    // a map with a reach starts `reach` metres toward the sun from the focus (its bias kept in metres)
    const reach = t.def.reach;
    const ahead = reach ? reach + 1 : depth * 0.68;
    if (reach) {
      depth = reach + 1 + (t.def.behind ?? 60);
      t.lw.shadow.bias = (t.def.bias * 559) / (depth - 1);
    }
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 1;
    cam.far = depth;
    cam.updateProjectionMatrix();
    // snap the centre to whole texels in light space so the map does not swim
    const texel = (2 * r) / t.def.size;
    _c.copy(centre).applyMatrix4(_oi);
    _c.x = Math.round(_c.x / texel) * texel;
    _c.y = Math.round(_c.y / texel) * texel;
    _c.applyMatrix4(_o);
    t.lw.position.copy(SUN_DIR).multiplyScalar(ahead).add(_c);
    t.lw.target.position.copy(_c);
    t.lw.updateMatrixWorld(true);
    t.lw.target.updateMatrixWorld(true);
    if (reach) {
      // the short box leaves out big casters whose box is wide of it (see pickNear)
      cam.position.copy(t.lw.position);
      cam.lookAt(_c);
      cam.updateMatrixWorld(true);
      pickNear(cam);
    }
    t.lw.shadow.needsUpdate = true;
    t.at.copy(centre);
    t.drawn = true;
  }

  updateBefore(frame: any) {
    if (frame.frameId === this.frame) return;
    this.frame = frame.frameId;
    this.tick++;
    const parent = this.light.parent;
    this.tiers.forEach((t, i) => {
      if (t.lw.parent === null && parent) parent.add(t.lw, t.lw.target);
      if (t.def.radius === 0) {
        if (!this.farDirty && t.drawn) return;
        // the whole zone, apron and all
        const half = ZONE / 2;
        const r = Math.hypot(half + APRON, half + APRON) * 1.02;
        this.place(t, _z.set(half, half, half), r, 1500);
        this.farDirty = false;
        return;
      }
      const moved = t.at.distanceTo(this.focus) > t.def.radius * 0.22;
      const due = (this.tick + i * 3) % t.def.every === 0;
      if (moved || due || !t.drawn) this.place(t, this.focus, t.def.radius, 560);
    });
  }

  dispose() {
    for (const t of this.tiers) {
      t.lw.parent?.remove(t.lw, t.lw.target);
      t.lw.shadow.dispose();
      t.node.dispose();
    }
    super.dispose();
  }
}

/**
 * The sun's colour on surfaces: the room's deep gold, pulled part of the way
 * to white so that paint, cloth and leaves keep their own hue in it (lit by
 * the pure gold, every surface in the zone lands on the same orange).
 */
function sunColour(): THREE.Color {
  const c = new THREE.Color(5.4, 3.0, 1.25);
  const grey = c.r * 0.3 + c.g * 0.5 + c.b * 0.2;
  return c.lerp(new THREE.Color(grey, grey, grey), dial('sunwhite', 0.35));
}

/** The sun and its shadow. */
export function makeSun(defs: ShadowTier[]): { sun: THREE.DirectionalLight; shadows: SunShadowNode } {
  const sun = new THREE.DirectionalLight(sunColour(), Math.PI * dial('sun', 1));
  sun.position.copy(SUN_DIR).multiplyScalar(600).add(new THREE.Vector3(ZONE / 2, ZONE / 2, ZONE / 2));
  sun.target.position.set(ZONE / 2, ZONE / 2, ZONE / 2);
  sun.castShadow = true;
  const shadows = new SunShadowNode(sun, defs);
  sun.shadow.shadowNode = shadows;
  return { sun, shadows };
}

// ------------------------------------------------------------ lamps
/**
 * The game's point lights (`lights` in render/lit.ts: street lamps, fires,
 * muzzle flashes) as real lights. A fixed pool, so the count the renderer
 * sees never changes; each frame the ones that matter most to the camera
 * take the slots.
 */
/** Real lights fall off faster than the old painted pools did; this much more keeps a lamp's reach. */
/**
 * Which lamps go in the baked pool map: the ones that never move or die and are small enough to be a
 * pool on a floor. A cavern's arc lamp, which lights the walls and roof forty metres off, stays real.
 */
const pooled = (l: any) => l.ttl === Infinity && l.radius < 24;
const LAMP_GAIN = 2.4;
/** Softer than the true inverse square: a lamp does not burn out the post it hangs on, and reaches
 *  further. The intensity is matched to the true law at half the lamp's radius. */
const LAMP_DECAY = 1.6;

export class Lamps {
  private pool: THREE.PointLight[] = [];
  private scored: { l: any; s: number }[] = [];
  /** Slots in use last frame. */
  live = 0;

  /** The fill on a face in a talk's close-up (see `portrait`). Always in the scene, dark when unused. */
  private face = new THREE.PointLight(0xffe2c4, 0, 7, LAMP_DECAY);
  private faceOn = 0;
  private faceNeed = 1;

  constructor(scene: THREE.Scene, n: number) {
    for (let i = 0; i < n; i++) {
      const p = new THREE.PointLight(0xffffff, 0, 1, LAMP_DECAY);
      p.position.set(0, -9999, 0);
      scene.add(p);
      this.pool.push(p);
    }
    this.face.position.set(0, -9999, 0);
    scene.add(this.face);
  }

  /**
   * A talk's close-up looks into a face that the low sun is usually behind. Hold a reflector to it:
   * a soft warm light a little to the camera's side and above, as a photographer would. `head` is
   * the speaker's head, or null when no talk is up; it eases in and out.
   */
  portrait(head: THREE.Vector3 | null, camera: THREE.Camera, dt: number): void {
    this.faceOn += ((head ? 1 : 0) - this.faceOn) * Math.min(1, dt * 4);
    if (this.faceOn < 0.01) {
      if (this.face.intensity !== 0) {
        this.face.intensity = 0;
        this.face.position.set(0, -9999, 0);
      }
      return;
    }
    if (head) {
      _c.copy(camera.position).sub(head);
      const far = Math.max(_c.length(), 0.01);
      _c.multiplyScalar(Math.min(1.7, far * 0.7) / far);
      // to the camera's right and a little under the eye line, where it reaches in under a hat brim
      _z.set(_c.z, 0, -_c.x).normalize().multiplyScalar(0.8);
      this.face.position.copy(head).add(_c).add(_z);
      this.face.position.y -= 0.2;
      // A face the sun is already on needs a third of it: with the camera between the sun and the
      // speaker, under open sky, the whole fill on top of the sun took a face and a shirt to white.
      const sunOnIt = THREE.MathUtils.smoothstep(_c.normalize().dot(SUN_DIR), 0.1, 0.6) * skyAtPoint(head);
      this.faceNeed = 1 - 0.67 * sunOnIt;
    }
    this.face.intensity = 16 * this.faceOn * this.faceNeed;
  }

  /** Where the floor under a point is (the game's physics answers); unset, a lamp is taken to hang 2.6 m up. */
  private floorOf: ((p: THREE.Vector3) => number | null) | null = null;
  set floorUnder(f: (p: THREE.Vector3) => number | null) {
    this.floorOf = f;
    this.baked = -1; // lamps baked before the floor was known are baked again
  }
  private baked = -1;
  /** Bake the fixed lamps into the pool map, again whenever their number changes (a place lighting up as it is built). */
  private bake(): void {
    let n = 0;
    for (const l of lights.lights) if (pooled(l)) n++;
    if (n === this.baked) return;
    this.baked = n;
    const fixed = [];
    for (const l of lights.lights) {
      if (!pooled(l)) continue;
      const power = 0.44 * (l.radius / 3) ** 2 * Math.PI * 2.2 * l.intensity * (1 - (l.flicker ?? 0) * 0.5) * LAMP_GAIN * Math.pow(Math.max(l.radius, 2) / 2, LAMP_DECAY - 2);
      fixed.push({ pos: l.pos, color: l.color, radius: l.radius, power, decay: LAMP_DECAY, floor: this.floorOf ? this.floorOf(l.pos) : null });
    }
    this.edge = bakePools(fixed);
  }
  /** Fixed lamps standing within 5 m of a band edge of the pool map (see pools.ts). */
  edge = 0;

  update(dt: number, cam: THREE.Vector3, time: number): void {
    lights.update(dt, cam, time); // ages the short-lived ones
    const sc = this.scored;
    sc.length = 0;
    if (poolTier.on) this.bake();
    for (const l of lights.lights) {
      // a small lamp that never moves or dies is in the baked map on a tier that lights by pools
      if (poolTier.on && pooled(l)) continue;
      const d = l.pos.distanceTo(cam);
      if (d > 150 + l.radius) continue;
      sc.push({ l, s: d - l.radius * 1.5 - l.priority * 40, d });
    }
    sc.sort((a, b) => a.s - b.s);
    const n = Math.min(this.pool.length, sc.length);
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (i >= n) {
        if (p.intensity !== 0) {
          p.intensity = 0;
          p.position.set(0, -9999, 0);
        }
        continue;
      }
      const l = sc[i].l;
      // a far lamp comes up over 50 m instead of at a line: at the line its pool stood on a cliff 160 m
      // off as a pale disc, with the lantern and its stair too far to be drawn
      let k = l.intensity * (1 - THREE.MathUtils.smoothstep(sc[i].d - l.radius, 100, 150));
      if (l.ttl !== Infinity) k *= Math.pow(Math.max(l.ttl / l.life, 0), 1.6);
      if (l.flicker > 0) {
        const ph = l.pos.x * 3.1 + l.pos.z * 1.7;
        k *= 1 - l.flicker * (0.5 + 0.3 * Math.sin(time * 11 + ph) + 0.2 * Math.sin(time * 23.7 + ph * 2.3));
      }
      p.position.copy(l.pos);
      p.color.copy(l.color);
      p.distance = l.radius;
      // as bright a third of the way out as the old painted falloff was
      p.intensity = 0.44 * (l.radius / 3) ** 2 * Math.PI * 2.2 * k * LAMP_GAIN * Math.pow(Math.max(l.radius, 2) / 2, LAMP_DECAY - 2);
    }
    this.live = n;
  }
}
