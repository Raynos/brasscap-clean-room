// Things that carry the drifter that are not the train: the Long Drop and
// the mine cages. Each is a fixed Rapier body that we teleport (see train.ts
// for why), with the rider moved by exactly the same amount before they walk.
import * as THREE from 'three';
import { audio, type LoopHandle } from '../audio';
import { MeshBuilder, shade, type Col } from '../chars/build';
import { bus } from '../core/events';
import { hash1 } from '../core/noise';
import { GROUP, GROUPS_PLATFORM, GROUPS_RAIL, GROUPS_WORLD, RAPIER } from '../physics/physics';
import { lights, makeLit, type PointLight } from '../render/lit';
import { castsDynamic } from '../render/shadows';
import { HOUSES } from '../world/houses';
import { SHAFTS } from '../world/mines';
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
export function rideMaterial(): THREE.ShaderMaterial {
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
  /** Floor heights of the stops, bottom first. */
  stops: number[];
  /** Per stop, the open side of the cage: +1 south (+z), -1 north (-z), 0 both. */
  sides: number[];
  /** Top speed, m/s. */
  speed: number;
  /** Height of the sheave above the top stop (where the rope comes from). */
  head: number;
  /** Stop the cage waits at on a new game. */
  start: number;
  /** Save flag that unchains the cage (quests hand it out); absent = free to use. */
  lock?: string;
  /** Save flag that lets the cage be sent DOWN from its top stop (the winding house key); coming up is always free. */
  lockDown?: string;
}

/** How fast a cage may be going `left` metres from its stop, to pull up gently. */
export function liftSpeed(left: number, gone: number, top: number, accel = 5): number {
  const up = Math.sqrt(2 * accel * Math.max(0, gone) + 0.6);
  const brake = Math.sqrt(2 * accel * 0.8 * Math.max(0, left) + 0.25);
  return Math.min(top, up, brake);
}

/** The stop a lever sends the cage to from stop `at` (`dir` +1 up, -1 down), or -1. */
export function nextStop(stops: readonly number[], at: number, dir: number): number {
  const n = at + dir;
  return n >= 0 && n < stops.length ? n : -1;
}

const HW = 1.2;
const H = 2.5;

export class Lift {
  readonly def: LiftDef;
  readonly node = new THREE.Group();
  /** Index of the stop the cage is standing at, or -1 while it moves. */
  at: number;
  /** Stop it is heading for (== at when standing). */
  target: number;
  private from: number;
  y: number;
  /** Signed speed, m/s. */
  v = 0;
  riding = false;
  private body: RAPIER.RigidBody;
  private gates: RAPIER.Collider[] = [];
  private blocks: RAPIER.Collider[] = [];
  private chains: THREE.Object3D[] = [];
  private floor: RAPIER.Collider;
  private rope: THREE.Mesh;
  private gateBars: THREE.Object3D[] = [];
  /** Where the colliders are now (`y` is where they were asked to be). */
  private cy: number;
  private loop: LoopHandle | null = null;
  private g: Game;
  private carried = false;
  private anchors: { x: number; y: number; z: number }[] = [];
  /** The cage carries its own lantern down the dark. */
  private lamp: PointLight;

  constructor(g: Game, def: LiftDef) {
    this.g = g;
    this.def = def;
    this.at = this.target = this.from = def.start;
    this.y = this.cy = def.stops[def.start]!;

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
      // shoes that run on the guides
      m.box(sx * (HW + 0.1), H - 0.1, 0, 0.16, 0.2, 0.24, IRON, 0.4);
      m.box(sx * (HW + 0.1), 0.1, 0, 0.16, 0.2, 0.24, IRON, 0.4);
    }
    // roof: a frame, a tin bonnet, the bridle the rope takes
    m.box(0, H + 0.05, 0, 2 * HW + 0.1, 0.1, 2 * HW + 0.1, TIMBER, 0);
    m.taper(0, H + 0.1, 0, 2 * HW + 0.3, 0.42, 2 * HW + 0.3, 0.25, 0.25, 0x7f8388, 0.4);
    m.cyl(0, H + 0.5, H + 0.9, 0, 0.07, 0.07, 6, IRON, 0.4);
    // a lantern under the bonnet, and the two levers: brass up on the west post, red down on the east
    m.box(0.95, H - 0.3, -0.95, 0.12, 0.2, 0.12, [4.2, 2.3, 0.7], 0);
    m.box(0.95, H - 0.17, -0.95, 0.18, 0.05, 0.18, IRON, 0.3);
    m.box(0.95, H - 0.43, -0.95, 0.16, 0.04, 0.16, IRON, 0.3);
    m.rod([-0.92, 0, 0.2], [-1.0, 1.25, 0.32], 0.03, 0.03, 4, IRON, 0.3);
    m.blob(-1.0, 1.3, 0.32, 0.075, 0.075, 0.075, 5, 3, 0xb8893a, 0.5);
    m.rod([0.92, 0, 0.2], [1.0, 1.25, 0.08], 0.03, 0.03, 4, IRON, 0.3);
    m.blob(1.0, 1.3, 0.08, 0.075, 0.075, 0.075, 5, 3, 0xb53a2a, 0.3);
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
    const rb = new MeshBuilder();
    rb.cyl(0, 0, 1, 0, 0.035, 0.035, 5, 0x8a7a5a, 0);
    this.rope = new THREE.Mesh(rb.geometry(), rideMaterial());
    this.rope.position.y = H + 0.9;
    this.rope.frustumCulled = false;
    this.node.add(this.rope);
    castsDynamic(this.node);
    this.node.position.set(def.x, this.y, def.z);
    g.gfx.scene.add(this.node);
    this.lamp = lights.add(new THREE.Vector3(def.x + 0.6, this.y + 2.0, def.z - 0.6), 0xffa550, 11, { flicker: 0.12, priority: 0.4 });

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
    // at each landing: a block in the shaft while the cage is away, and a chain you can see
    for (const sy of def.stops) {
      this.blocks.push(w.createCollider(RAPIER.ColliderDesc.cuboid(HW + 0.3, 0.7, HW + 0.3).setTranslation(def.x, sy + 0.7, def.z).setCollisionGroups(GROUPS_WORLD)));
      const c = new MeshBuilder();
      for (const s of [-1, 1]) {
        c.box(0, 0.95, s * (HW + 0.22), 2 * HW + 0.5, 0.05, 0.05, 0xb53a2a, 0.2);
        c.box(s * (HW + 0.22), 0.95, 0, 0.05, 0.05, 2 * HW + 0.5, 0xb53a2a, 0.2);
        for (const t of [-1, 1]) c.box(s * (HW + 0.22), 0.5, t * (HW + 0.22), 0.07, 1.0, 0.07, IRON, 0.3);
      }
      const chain = new THREE.Mesh(c.geometry(), rideMaterial());
      chain.position.set(def.x, sy, def.z);
      g.gfx.scene.add(chain);
      this.chains.push(chain);
    }
    this.syncSolids();

    // ---- prompts: the two levers in the cage, and a bell at every landing
    for (const dir of [1, -1]) {
      const a = { x: def.x - dir * 0.85, y: this.y, z: def.z + 0.2 };
      this.anchors.push(a);
      g.rpg.interact.add({
        id: `lift:${def.id}:${dir > 0 ? 'up' : 'down'}`,
        pos: a,
        radius: 1.35,
        label: dir > 0 ? 'Lever: up' : 'Lever: down',
        icon: 'interact',
        kind: 'lift',
        priority: 0.8,
        enabled: () => this.at >= 0 && nextStop(def.stops, this.at, dir) >= 0 && this.aboard(),
        use: () => this.lever(dir),
      });
    }
    def.stops.forEach((sy, i) => {
      const side = def.sides[i] || 1;
      g.rpg.interact.add({
        id: `lift:${def.id}:call:${i}`,
        pos: { x: def.x, y: sy, z: def.z + side * 2.6 },
        radius: 3.2,
        label: 'Ring for the cage',
        icon: 'interact',
        kind: 'lift',
        priority: 0.5,
        enabled: () => this.at >= 0 && this.at !== i && !this.aboard(),
        use: () => this.send(i),
      });
    });
  }

  /** Is the drifter standing on the cage floor? */
  aboard(): boolean {
    const pl = this.g.player;
    if (Math.abs(pl.pos.x - this.def.x) > 1.25 || Math.abs(pl.pos.z - this.def.z) > 1.25) return false;
    return pl.pos.y > this.cy - 0.4 && pl.pos.y < this.cy + 1.6;
  }

  private locked(): boolean {
    const l = this.def.lock;
    if (!l) return false;
    return !this.g.state.getFlag(l) && !new URLSearchParams(location.search).has('unlock');
  }

  /** Sent down from the top, by somebody standing up there, without the winding house key? */
  private keyed(stop: number): boolean {
    const l = this.def.lockDown;
    if (!l || stop >= this.at) return false;
    const top = this.def.stops[this.def.stops.length - 1]!;
    if (this.g.player.pos.y < top - 8) return false;
    return !this.g.state.getFlag(l) && !new URLSearchParams(location.search).has('unlock');
  }

  /** Throw a lever in the cage. */
  lever(dir: number): void {
    const n = nextStop(this.def.stops, this.at, dir);
    if (n < 0) return;
    if (this.locked()) {
      bus.emit('toast', { text: 'The cage is chained. It wants a lift token.', kind: 'warn' });
      this.g.sound.cue('coupler_clank', this.node.position);
      return;
    }
    this.send(n);
  }

  /** Send the cage to a stop. */
  send(stop: number): void {
    if (this.at < 0 || stop === this.at || stop < 0 || stop >= this.def.stops.length) return;
    if (this.locked()) {
      bus.emit('toast', { text: 'The cage is chained. It wants a lift token.', kind: 'warn' });
      return;
    }
    if (this.keyed(stop)) {
      bus.emit('toast', { text: 'The winding house is locked. Somebody in town has the key.', kind: 'warn' });
      this.g.sound.cue('coupler_clank', this.node.position);
      return;
    }
    this.from = this.at;
    this.target = stop;
    this.at = -1;
    this.carried = this.aboard();
    this.g.sound.cue(this.carried ? 'coupler_clank' : 'train_bell', this.node.position);
    if (this.carried) {
      this.g.cam.shake(0.25);
      bus.emit('ride:started', { kind: 'lift', id: this.def.id });
    }
    this.syncSolids();
  }

  private syncSolids(): void {
    const side = this.at >= 0 ? (this.def.sides[this.at] ?? 0) : 2;
    // gate 0 is the north side, gate 1 the south
    const shut = [side === 2 || side === 1, side === 2 || side === -1];
    for (let i = 0; i < 2; i++) {
      this.gates[i]!.setEnabled(shut[i]!);
      this.gateBars[i]!.visible = shut[i]!;
    }
    for (let i = 0; i < this.blocks.length; i++) {
      this.blocks[i]!.setEnabled(this.at !== i);
      this.chains[i]!.visible = this.at !== i;
    }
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
    if (!this.riding && this.at < 0 && this.aboard()) this.riding = true;

    if (this.at < 0) {
      const target = d.stops[this.target]!;
      const from = d.stops[this.from]!;
      const dir = target > from ? 1 : -1;
      const sp = liftSpeed(Math.abs(target - this.y), Math.abs(this.y - from), d.speed);
      this.v = dir * sp;
      this.y += this.v * dt;
      if ((dir < 0 && this.y <= target) || (dir > 0 && this.y >= target)) {
        this.y = target;
        this.v = 0;
        this.at = this.target;
        this.syncSolids();
        g.sound.cue('coupler_clank', this.node.position);
        if (this.riding) {
          g.cam.shake(0.35);
          g.vfx.dust(_v.set(d.x, this.y, d.z), 2);
          if (this.carried) bus.emit('ride:ended', { kind: 'lift', id: d.id });
        }
        this.carried = false;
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
    this.rope.scale.y = Math.max(0.5, d.stops[d.stops.length - 1]! + d.head - (this.cy + H + 0.9));
    for (const a of this.anchors) a.y = this.cy;
    this.lamp.pos.y = this.cy + 2.0;
  }
}

export class Rides implements System {
  readonly lifts: Lift[] = [];

  constructor(g: Game) {
    this.lifts.push(new Lift(g, { id: 'long_drop', name: 'The Long Drop', x: LONG_DROP.x, z: LONG_DROP.z, stops: [LONG_DROP.bottom, LONG_DROP.top], sides: [1, -1], speed: 17, lockDown: 'lift_long_drop', head: 7.2, start: 1 }));
    // the Hanging Houses' powder hoist: off the lowest deck of the Walk, down to the Landing
    this.lifts.push(new Lift(g, { id: 'houses_hoist', name: 'The Powder Hoist', x: HOUSES.hoist.x, z: HOUSES.hoist.z, stops: [HOUSES.hoist.bottom, HOUSES.hoist.top], sides: [1, -1], speed: 15, head: HOUSES.hoist.head, start: 1 }));
    for (const s of SHAFTS) {
      this.lifts.push(
        new Lift(g, {
          id: s.id,
          name: s.name,
          x: s.x,
          z: s.z,
          stops: s.stops,
          sides: s.stops.map(() => 0),
          speed: s.speed,
          head: s.open ? 9.2 : 4.6,
          start: s.stops.length - 1,
          lock: s.id === 'consolidated_cage' ? 'lift_consolidated' : undefined,
        }),
      );
    }
  }

  lift(id: string): Lift | undefined {
    return this.lifts.find((l) => l.def.id === id);
  }

  pre(_dt: number): void {
    for (const l of this.lifts) l.pre();
  }

  update(dt: number): void {
    for (const l of this.lifts) l.update(dt);
  }
}
