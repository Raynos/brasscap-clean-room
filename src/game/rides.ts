// Things that carry the drifter that are not the train: mine cages and the
// Long Drop. Each is a fixed Rapier body that we teleport (see train.ts for
// why), with the rider moved by exactly the same amount before they walk.
import * as THREE from 'three';
import { audio, type LoopHandle } from '../audio';
import { MeshBuilder, shade, type Col } from '../chars/build';
import { hash1 } from '../core/noise';
import { GROUP, GROUPS_PLATFORM, GROUPS_RAIL, GROUPS_WORLD, RAPIER } from '../physics/physics';
import { makeLit } from '../render/lit';
import { castsDynamic } from '../render/shadows';
import { LONG_DROP } from '../world/places/canyon';
import type { Game, System } from './game';

const QUERY_PLATFORM = (0xffff << 16) | GROUP.PLATFORM;
const _v = new THREE.Vector3();
const _down = new THREE.Vector3(0, -1, 0);
const _t3 = { x: 0, y: 0, z: 0 };

const TIMBER: Col = 0x5a4130;
const PLANK: Col = 0x8a6a48;
const IRON: Col = 0x2f2c2a;

let mat: THREE.ShaderMaterial | null = null;
function rideMaterial(): THREE.ShaderMaterial {
  if (!mat) {
    mat = makeLit({ rim: 0.3 });
    mat.uniforms.uTint!.value.setScalar(0.8);
  }
  return mat;
}

export interface LiftDef {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Floor heights at the two stops. */
  top: number;
  bottom: number;
  /** Top speed, m/s. */
  speed: number;
  /** Height of the sheave above the top stop (where the rope comes from). */
  head: number;
  /** Where the cage waits on a new game. */
  start: 'top' | 'bottom';
}

type LiftState = 'top' | 'bottom' | 'down' | 'up';

/** How fast a cage may be going `left` metres from its stop, to pull up gently. */
export function liftSpeed(left: number, gone: number, top: number, accel = 5): number {
  const up = Math.sqrt(2 * accel * Math.max(0, gone) + 0.6);
  const brake = Math.sqrt(2 * accel * 0.8 * Math.max(0, left) + 0.25);
  return Math.min(top, up, brake);
}

export class Lift {
  readonly def: LiftDef;
  readonly node = new THREE.Group();
  state: LiftState;
  y: number;
  /** Signed speed, m/s. */
  v = 0;
  private body: RAPIER.RigidBody;
  private gates: RAPIER.Collider[] = [];
  private stops: { top: RAPIER.Collider; bottom: RAPIER.Collider };
  private floor: RAPIER.Collider;
  private rope: THREE.Mesh;
  private gateBars: THREE.Object3D[] = [];
  /** Where the colliders are now (`y` is where they were asked to be). */
  private cy: number;
  private loop: LoopHandle | null = null;
  private g: Game;
  private called = false;

  constructor(g: Game, def: LiftDef) {
    this.g = g;
    this.def = def;
    this.state = def.start;
    this.y = this.cy = def.start === 'top' ? def.top : def.bottom;
    const HW = 1.2;
    const H = 2.5;

    // ---- the cage: a plank floor, four posts, a roof frame, rails on the blind sides
    const m = new MeshBuilder();
    for (let k = 0; k < 8; k++) m.box(-HW + (k + 0.5) * 0.3, -0.05, 0, 0.28, 0.1, 2 * HW, shade(PLANK, 0.78 + 0.3 * hash1(k * 3.3 + def.x)), 0);
    m.box(0, -0.17, 0, 2 * HW + 0.1, 0.14, 2 * HW + 0.1, IRON, 0.3);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) m.box(sx * (HW - 0.06), H / 2, sz * (HW - 0.06), 0.12, H, 0.12, IRON, 0.35);
      // side rails and a cross of flat bar
      m.box(sx * (HW - 0.06), 1.05, 0, 0.06, 0.08, 2 * HW, IRON, 0.35);
      m.box(sx * (HW - 0.06), 0.5, 0, 0.05, 0.06, 2 * HW, IRON, 0.35);
      m.rod([sx * (HW - 0.06), 0.1, -HW + 0.1], [sx * (HW - 0.06), 1.0, HW - 0.1], 0.02, 0.02, 4, IRON, 0.35);
      m.rod([sx * (HW - 0.06), 1.0, -HW + 0.1], [sx * (HW - 0.06), 0.1, HW - 0.1], 0.02, 0.02, 4, IRON, 0.35);
      // shoes that run on the guide wires
      m.box(sx * (HW + 0.1), H - 0.1, 0, 0.16, 0.2, 0.24, IRON, 0.4);
      m.box(sx * (HW + 0.1), 0.1, 0, 0.16, 0.2, 0.24, IRON, 0.4);
    }
    // roof: a frame, a tin bonnet, the bridle the rope takes
    m.box(0, H + 0.05, 0, 2 * HW + 0.1, 0.1, 2 * HW + 0.1, TIMBER, 0);
    m.taper(0, H + 0.1, 0, 2 * HW + 0.3, 0.42, 2 * HW + 0.3, 0.25, 0.25, 0x7f8388, 0.4);
    m.cyl(0, H + 0.5, H + 0.9, 0, 0.07, 0.07, 6, IRON, 0.4);
    // a lantern under the bonnet and the brake lever
    m.box(0.7, H - 0.3, -0.7, 0.2, 0.28, 0.2, [6.5, 3.4, 1.0], 0);
    m.box(0.7, H - 0.12, -0.7, 0.26, 0.06, 0.26, IRON, 0.3);
    m.rod([-0.9, 0, 0.75], [-0.98, 1.25, 0.9], 0.03, 0.03, 4, 0xb53a2a, 0.2);
    m.blob(-0.98, 1.3, 0.9, 0.07, 0.07, 0.07, 5, 3, 0xb8893a, 0.5);
    const cage = new THREE.Mesh(m.geometry(), rideMaterial());
    cage.frustumCulled = false;
    this.node.add(cage);
    // drop chains across the two open sides while she moves
    for (const sz of [-1, 1]) {
      const b = new MeshBuilder();
      b.box(0, 1.0, sz * (HW - 0.06), 2 * HW - 0.2, 0.06, 0.05, 0xb53a2a, 0.2);
      b.box(0, 0.55, sz * (HW - 0.06), 2 * HW - 0.2, 0.04, 0.04, IRON, 0.3);
      const bar = new THREE.Mesh(b.geometry(), rideMaterial());
      bar.frustumCulled = false;
      this.node.add(bar);
      this.gateBars.push(bar);
    }
    // the rope, stretched from the bridle to the sheave
    const rg = new THREE.CylinderGeometry(0.035, 0.035, 1, 5);
    rg.translate(0, 0.5, 0);
    const rb = new MeshBuilder();
    rb.cyl(0, 0, 1, 0, 0.035, 0.035, 5, 0x8a7a5a, 0);
    this.rope = new THREE.Mesh(rb.geometry(), rideMaterial());
    this.rope.position.y = H + 0.9;
    this.rope.frustumCulled = false;
    this.node.add(this.rope);
    castsDynamic(this.node);
    this.node.position.set(def.x, this.y, def.z);
    g.gfx.scene.add(this.node);

    // ---- solid
    const w = g.physics.world;
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(def.x, this.y, def.z));
    let grp = GROUPS_PLATFORM;
    const box = (hx: number, hy: number, hz: number, x: number, y: number, z: number) => w.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setCollisionGroups(grp).setFriction(1), this.body);
    this.floor = box(HW + 0.05, 0.12, HW + 0.05, 0, -0.12, 0);
    // everything above the floor only fences the rider in: the camera looks straight through it
    grp = GROUPS_RAIL;
    box(0.06, 0.6, HW, -(HW - 0.06), 0.6, 0);
    box(0.06, 0.6, HW, HW - 0.06, 0.6, 0);
    box(HW + 0.1, 0.1, HW + 0.1, 0, H + 0.15, 0);
    this.gates.push(box(HW, 0.6, 0.05, 0, 0.6, -(HW - 0.03)), box(HW, 0.6, 0.05, 0, 0.6, HW - 0.03));
    // a bar across each landing while the cage is away, so nobody walks into the shaft
    const stop = (y: number) => w.createCollider(RAPIER.ColliderDesc.cuboid(HW + 0.3, 0.7, HW + 0.3).setTranslation(def.x, y + 0.7, def.z).setCollisionGroups(GROUPS_WORLD));
    this.stops = { top: stop(def.top), bottom: stop(def.bottom) };
    this.syncSolids();

    // ---- prompts
    const at = { x: def.x, y: this.y, z: def.z };
    this.anchor = at;
    g.rpg.interact.add({
      id: `lift:${def.id}`,
      pos: at,
      radius: 1.5,
      label: 'Throw the lever',
      icon: 'interact',
      kind: 'lift',
      priority: 0.8,
      enabled: () => (this.state === 'top' || this.state === 'bottom') && this.aboard(),
      use: () => this.go(),
    });
    for (const end of ['top', 'bottom'] as const) {
      g.rpg.interact.add({
        id: `lift:${def.id}:call:${end}`,
        pos: { x: def.x, y: def[end], z: def.z + (end === 'top' ? -2.4 : 2.6) },
        radius: 3.2,
        label: 'Ring for the cage',
        icon: 'interact',
        kind: 'lift',
        priority: 0.5,
        enabled: () => this.state !== end && !this.called && !this.aboard(),
        use: () => this.call(end),
      });
    }
  }

  private anchor: { x: number; y: number; z: number };

  /** Is the drifter standing on the cage floor? */
  aboard(): boolean {
    const pl = this.g.player;
    if (Math.abs(pl.pos.x - this.def.x) > 1.25 || Math.abs(pl.pos.z - this.def.z) > 1.25) return false;
    return pl.pos.y > this.cy - 0.4 && pl.pos.y < this.cy + 1.6;
  }

  go(): void {
    if (this.state === 'top') this.state = 'down';
    else if (this.state === 'bottom') this.state = 'up';
    else return;
    this.called = false;
    this.g.sound.cue('coupler_clank', this.node.position);
    this.g.cam.shake(0.25);
    this.syncSolids();
  }

  call(end: 'top' | 'bottom'): void {
    if (this.state === end) return;
    this.called = true;
    this.g.sound.cue('train_bell', this.node.position);
    if (this.state === 'top' || this.state === 'bottom') this.go();
  }

  private syncSolids(): void {
    const moving = this.state === 'down' || this.state === 'up';
    // the way in at the top is the north side (the pier); the way out at the bottom is the south
    const shut = [this.state !== 'top', this.state !== 'bottom'];
    for (let i = 0; i < 2; i++) {
      this.gates[i]!.setEnabled(shut[i]!);
      this.gateBars[i]!.visible = shut[i]!;
    }
    void moving;
    this.stops.top.setEnabled(this.state !== 'top');
    this.stops.bottom.setEnabled(this.state !== 'bottom');
  }

  /** Before the drifter moves: the colliders are where we last asked; carry the rider there. */
  pre(): void {
    const dy = this.y - this.cy;
    this.cy = this.y;
    this.node.position.y = this.cy;
    if (dy !== 0 && this.riding) {
      const pl = this.g.player;
      pl.carry(pl.pos.x, pl.pos.y + dy, pl.pos.z, 0);
    }
  }

  private riding = false;

  update(dt: number): void {
    const g = this.g;
    const d = this.def;
    const pl = g.player;
    // who is on the floor
    this.riding = false;
    if (pl.grounded && Math.abs(pl.pos.x - d.x) < 1.6 && Math.abs(pl.pos.z - d.z) < 1.6) {
      _v.set(pl.pos.x, pl.pos.y + 0.5, pl.pos.z);
      const h = g.physics.raycast(_v, _down, 1.3, QUERY_PLATFORM);
      this.riding = !!h && h.collider.handle === this.floor.handle;
    }
    if (!this.riding && this.aboard() && (this.state === 'down' || this.state === 'up')) this.riding = true;

    if (this.state === 'down' || this.state === 'up') {
      const dir = this.state === 'down' ? -1 : 1;
      const target = dir < 0 ? d.bottom : d.top;
      const from = dir < 0 ? d.top : d.bottom;
      const left = Math.abs(target - this.y);
      const gone = Math.abs(this.y - from);
      const sp = liftSpeed(left, gone, d.speed);
      this.v = dir * sp;
      this.y += this.v * dt;
      if ((dir < 0 && this.y <= target) || (dir > 0 && this.y >= target)) {
        this.y = target;
        this.v = 0;
        this.state = dir < 0 ? 'bottom' : 'top';
        this.called = false;
        this.syncSolids();
        g.sound.cue('coupler_clank', this.node.position);
        if (this.riding) {
          g.cam.shake(0.35);
          g.vfx.dust(_v.set(d.x, this.y, d.z), 2);
        }
      }
      if (!this.loop) this.loop = audio.loop('lift_winch', { pos: this.node.position });
      this.loop.setPos(this.node.position);
      this.loop.setPitch(0.6 + (Math.abs(this.v) / d.speed) * 0.7);
      this.loop.setVol(0.4 + (Math.abs(this.v) / d.speed) * 0.6);
      // the wind of the drop
      if (this.riding && Math.abs(this.v) > 8) g.cam.fovPunch = Math.max(g.cam.fovPunch, 0.03);
    } else if (this.loop) {
      this.loop.stop(0.4);
      this.loop = null;
    }
    _t3.x = d.x;
    _t3.y = this.y;
    _t3.z = d.z;
    this.body.setTranslation(_t3, false);
    // the rope pays out from the sheave
    this.rope.scale.y = Math.max(0.5, d.top + d.head - (this.cy + 3.4));
    this.anchor.y = this.cy;
  }
}

export class Rides implements System {
  readonly lifts: Lift[] = [];
  private g: Game;

  constructor(g: Game) {
    this.g = g;
    this.lifts.push(new Lift(g, { id: 'long_drop', name: 'The Long Drop', x: LONG_DROP.x, z: LONG_DROP.z, top: LONG_DROP.top, bottom: LONG_DROP.bottom, speed: 17, head: 7.2, start: 'top' }));
  }

  lift(id: string): Lift | undefined {
    return this.lifts.find((l) => l.def.id === id);
  }

  pre(_dt: number): void {
    for (const l of this.lifts) l.pre();
  }

  update(dt: number): void {
    for (const l of this.lifts) l.update(dt);
    void this.g;
  }
}
