// @ts-nocheck
// The render base's light: the room's painted ambient as a light every lit
// material receives, the sun with shadow maps drawn only as often as they
// change, and the game's lamps and flashes as real point lights.
import * as THREE from 'three/webgpu';
import { Fn, abs, dot, float, max, mix, normalWorld, normalize, positionWorld, shadow, shadowPositionWorld, smoothstep, texture3D, uniform, vec3, vec4 } from 'three/tsl';
import { SUN_DIR } from '../render/atmosphere';
import { lighting, lights } from '../render/lit';
import { LAYER_SHADOW_FAR, LAYER_SHADOW_NEAR } from '../render/shadows';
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
export const skyVis = probe.sample(positionWorld.sub(probeO).mul(probeInv)).r;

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
    const a = mix(air.groundCol, air.skyCol, up.mul(up).mul(up.mul(-2).add(3))).toVar();
    // light bounced off the sunlit walls reaches faces turned from the sun
    const back = max(dot(n.xz, normalize(air.sunDir.xz)).negate(), 0);
    a.addAssign(air.groundCol.mul(back).mul(0.35));
    // and every wall catches the glow of the bright ground in front of it
    a.addAssign(air.groundCol.mul(float(1).sub(abs(n.y))).mul(0.42));
    // anywhere that sees a sliver of sky also sees sunlit rock (mines get none of this)
    const open = smoothstep(0, 0.1, skyVis);
    const skyEff = skyVis.add(open.mul(0.74).mul(float(1).sub(skyVis)));
    a.addAssign(air.groundCol.mul(0.92).add(air.skyCol.mul(0.3)).mul(open).mul(float(1).sub(skyVis)).mul(5.5));
    // underground there is no sky at all: what fills the dark there is lamp light gone round many
    // corners, a dim warm dusk that keeps the rock readable between the lamps
    const cave = vec3(0.1, 0.068, 0.06).mul(float(1).sub(open));
    builder.context.irradiance.addAssign(a.mul(skyEff).add(vec3(0.01, 0.009, 0.016)).add(cave).mul(Math.PI * dial('amb', 1.2)));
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
}

class TierLight extends THREE.Object3D {
  target = new THREE.Object3D();
  shadow: any;
  castShadow = true;
}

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
  readonly tiers: { def: ShadowTier; lw: TierLight; node: any; mat: any; at: THREE.Vector3; drawn: boolean }[] = [];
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
      this.tiers.push({ def, lw, node: shadow(lw, sh), mat: uniform(sh.matrix), at: new THREE.Vector3(1e9, 0, 0), drawn: false });
    }
  }

  build(builder: any) {
    builder.addSequentialNode(this); // so `updateBefore` here runs before the maps are drawn
    return super.build(builder);
  }

  setup() {
    return Fn((builder: any) => {
      this.setupShadowPosition(builder);
      // how far inside a map the point is: 1 in the middle, 0 at its edge
      const inside = (m: any) => {
        const c = m.mul(vec4(shadowPositionWorld, 1)).xyz;
        const e = abs(c.xy.sub(0.5)).mul(2);
        return float(1).sub(smoothstep(0.84, 0.98, max(e.x, e.y)));
      };
      const n = this.tiers.length;
      // beyond the widest map there is nothing to say: lit. (Read past its edge, the map smeared its
      // last texels into stripes across the far desert.)
      const lit = mix(vec4(1), vec4(this.tiers[n - 1].node), inside(this.tiers[n - 1].mat)).toVar('sunShadow');
      for (let i = n - 2; i >= 0; i--) lit.assign(mix(lit, vec4(this.tiers[i].node), inside(this.tiers[i].mat)));
      // no sun underground, whatever the maps think
      return lit.mul(smoothstep(0, 0.03, skyVis)).mul(cloudShade(positionWorld));
    })();
  }

  private place(t: any, centre: THREE.Vector3, r: number, depth: number): void {
    const cam = t.lw.shadow.camera;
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
    t.lw.position.copy(SUN_DIR).multiplyScalar(depth * 0.68).add(_c);
    t.lw.target.position.copy(_c);
    t.lw.updateMatrixWorld(true);
    t.lw.target.updateMatrixWorld(true);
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
const LAMP_GAIN = 1.5;
/** Softer than the true inverse square: a lamp does not burn out the post it hangs on, and reaches
 *  further. The intensity is matched to the true law at half the lamp's radius. */
const LAMP_DECAY = 1.6;

export class Lamps {
  private pool: THREE.PointLight[] = [];
  private scored: { l: any; s: number }[] = [];
  /** Slots in use last frame. */
  live = 0;

  constructor(scene: THREE.Scene, n: number) {
    for (let i = 0; i < n; i++) {
      const p = new THREE.PointLight(0xffffff, 0, 1, LAMP_DECAY);
      p.position.set(0, -9999, 0);
      scene.add(p);
      this.pool.push(p);
    }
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
      sc.push({ l, s: d - l.radius * 1.5 - l.priority * 40 });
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
      let k = l.intensity;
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
