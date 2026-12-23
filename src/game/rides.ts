// Things that carry the drifter that are not the train: the Long Drop and
// the mine cages. Each is a fixed Rapier body that we teleport (see train.ts
// for why), with the rider moved by exactly the same amount before they walk.
import * as THREE from 'three';
import { audio, type LoopHandle } from '../audio';
import { MeshBuilder, type Col } from '../chars/build';
import { bus } from '../core/events';
import { GROUP, RAPIER } from '../physics/physics';
import { lights, makeLit, type PointLight } from '../render/lit';
import { castsDynamic } from '../render/shadows';
import type { Game, System } from './game';
import { homePost } from './rpg/posts';
import { WINDING } from '../world/places/canyon';
import { blockClear, CAGE_H, CAGE_HW, LANTERN, LEVER, LIFTS, liftSolids, syncLiftSolids, type LiftDef, type LiftSolids } from './ride-solids';
import { shapeOf } from '../world/props/packs';

const QUERY_PLATFORM = (0xffff << 16) | GROUP.PLATFORM;
const _v = new THREE.Vector3();
const _down = new THREE.Vector3(0, -1, 0);
const _t3 = { x: 0, y: 0, z: 0 };

const PLANK: Col = 0x8a6a48;
const IRON: Col = 0x2f2c2a;
const RED: Col = 0xb53a2a;

let mat: THREE.ShaderMaterial | null = null;
export function rideMaterial(): THREE.ShaderMaterial {
  if (!mat) {
    mat = makeLit({ rim: 0.3 });
    mat.uniforms.uTint!.value.setScalar(0.8);
    mat.userData.kept = true; // every ride wears it: a scene's own boards must not take it away with them
  }
  return mat;
}

/**
 * What the lift wears: a ride's, with next to no light round its edges. That light is for looking towards the low
 * sun, and on a big flat face seen aslant it is not an edge: the drum's ends and the wheel stood cream over the town.
 */
let liftMat: THREE.ShaderMaterial | null = null;
function liftMaterial(): THREE.ShaderMaterial {
  if (!liftMat) {
    liftMat = makeLit({ rim: 0.03 });
    liftMat.uniforms.uTint!.value.setScalar(0.8);
    liftMat.userData.kept = true;
  }
  return liftMat;
}

export type { LiftDef };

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

const HW = CAGE_HW;
const H = CAGE_H;

/** A level of a piece as a shape, one for all the lifts. */
const shapes = new Map<string, THREE.BufferGeometry | null>();
function shape(piece: string, lod: number): THREE.BufferGeometry | null {
  const key = `${piece}.${lod}`;
  let s = shapes.get(key);
  if (s === undefined) shapes.set(key, (s = shapeOf(piece, lod)));
  return s;
}

/** A piece of the lift pack that moves: its level goes by how far off the lens is, and past `gone` it is not drawn. */
class Part extends THREE.Mesh {
  /** Is it there at all (a gate that is up, a landing's chain)? */
  shown = true;
  private readonly piece: string;
  private readonly reach: readonly [near: number, mid: number, gone: number];
  private lod = 2;

  constructor(piece: string, reach: readonly [number, number, number], plain: (m: MeshBuilder) => void) {
    // (the pack did not come: plain boxes)
    const old = (): THREE.BufferGeometry => {
      const m = new MeshBuilder();
      plain(m);
      return m.geometry();
    };
    super(shape(piece, 2) ?? old(), liftMaterial());
    this.name = piece;
    this.piece = piece;
    this.reach = reach;
  }

  see(d: number): void {
    const [near, mid, gone] = this.reach;
    this.visible = this.shown && d < gone;
    const lod = d < near ? 0 : d < mid ? 1 : 2;
    if (lod === this.lod) return;
    this.lod = lod;
    const s = shape(this.piece, lod);
    if (s) this.geometry = s;
  }
}

/**
 * A lever of the cage, turned about its pin. `over` is -1 leaning back, where it stands, to 1 thrown; it goes to
 * `goal` by itself. `grip` is the middle of the handle, +y along it: a hand put there stays on it as it goes over.
 */
export class LiftLever extends THREE.Group {
  readonly grip = new THREE.Object3D();
  readonly part: Part;
  goal = -1;
  private over = -1;

  constructor(name: string, piece: string, side: number, col: Col) {
    super();
    this.name = name;
    this.part = new Part(piece, [7, 22, 70], (m) => {
      m.rod([0, 0, 0], [0, 0.115, 0], 0.018, 0.018, 5, IRON, 0.4);
      m.rod([0, 0.115, 0], [0, 0.265, 0], 0.016, 0.018, 7, col, 0.4);
    });
    this.add(this.part);
    this.grip.name = 'grip_r'; // (what a hand holds is named so in every model: Motion's anim.grip)
    this.grip.position.y = LEVER.grip;
    this.add(this.grip);
    this.position.set(side * LEVER.x, LEVER.y, LEVER.z);
    this.rotation.x = LEVER.swing;
  }

  /** Over in half a second, slow at both ends. */
  update(dt: number): void {
    if (this.over === this.goal) return;
    const step = dt * 4;
    this.over = this.goal > this.over ? Math.min(this.goal, this.over + step) : Math.max(this.goal, this.over - step);
    this.rotation.x = -LEVER.swing * Math.sin((this.over * Math.PI) / 2);
  }
}

/** The cage's lantern on its hook: it swings when she starts and stops, trembles as she runs, and hangs still after. */
class LiftLantern extends THREE.Group {
  readonly part: Part;
  private readonly w = new THREE.Vector2();
  private t = 0;

  constructor() {
    super();
    this.name = 'lift-lantern';
    this.part = new Part('lantern', [6, 20, 160], (m) => {
      m.box(0, 0, 0, 0.12, 0.2, 0.12, [4.2, 2.3, 0.7], 0);
      m.box(0, 0.13, 0, 0.18, 0.05, 0.18, IRON, 0.3);
      m.box(0, -0.13, 0, 0.16, 0.04, 0.16, IRON, 0.3);
    });
    this.part.position.y = -LANTERN.drop;
    this.part.rotation.y = Math.PI / 4; // its thin way to the upright
    this.add(this.part);
    this.position.set(LANTERN.x, LANTERN.y, LANTERN.z);
  }

  /** A jolt, rad/s. */
  kick(by: number): void {
    this.w.x += by;
    this.w.y -= by * 0.6;
  }

  update(dt: number, run: number): void {
    const r = this.rotation;
    const h = Math.min(dt, 1 / 30);
    this.t += h;
    // a third of a metre of pendulum, rubbing on its hook; never so far that it meets the upright or a hat
    this.w.x += (-28 * r.x - 0.9 * this.w.x + run * 1.1 * Math.sin(this.t * 7.3)) * h;
    this.w.y += (-28 * r.z - 0.9 * this.w.y + run * 0.8 * Math.sin(this.t * 5.9 + 1)) * h;
    r.x = THREE.MathUtils.clamp(r.x + this.w.x * h, -0.075, 0.075);
    r.z = THREE.MathUtils.clamp(r.z + this.w.y * h, -0.075, 0.075);
  }

  /** Where its flame is, in the cage's space. */
  flame(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, -LANTERN.drop, 0).applyEuler(this.rotation).add(this.position);
  }
}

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
  /** Stopped where it hangs (the cage, halfway down in the dark). */
  stuck = false;
  private body: RAPIER.RigidBody;
  private solids: LiftSolids;
  private cage: Part;
  /** The Long Drop's wheel and drum: they turn as the rope runs. */
  private turns: { part: Part; r: number }[] = [];
  private lantern: LiftLantern;
  private chains: Part[] = [];
  private floor: RAPIER.Collider;
  private rope: THREE.Mesh;
  private gateBars: Part[] = [];
  /** Up is the red one, on the west rail; down is black, on the east. The game throws them. */
  readonly levers: { up: LiftLever; down: LiftLever };
  /** Where the colliders are now (`y` is where they were asked to be). */
  private cy: number;
  private loop: LoopHandle | null = null;
  private g: Game;
  private carried = false;
  private anchors: { x: number; y: number; z: number }[] = [];
  /** The cage carries its own lantern down the dark. */
  readonly lamp: PointLight;

  constructor(g: Game, def: LiftDef) {
    this.g = g;
    this.def = def;
    this.at = this.target = this.from = def.start;
    this.y = this.cy = def.stops[def.start]!;

    // ---- the cage, and what drops across its open ends while she moves (pack: lift, sheet c15)
    this.cage = new Part('lift_cage', [16, 48, 900], (m) => {
      m.box(0, -0.11, 0, 2 * HW + 0.1, 0.22, 2 * HW + 0.1, PLANK, 0);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) m.box(sx * (HW - 0.06), H / 2, sz * (HW - 0.06), 0.12, H, 0.12, IRON, 0.35);
        m.box(sx * (HW - 0.06), 1.05, 0, 0.06, 0.08, 2 * HW, IRON, 0.35);
      }
      m.taper(0, H, 0, 2 * HW + 0.3, 0.6, 2 * HW + 0.3, 0.25, 0.25, 0x7f8388, 0.4);
    });
    this.node.add(this.cage);
    for (const sz of [-1, 1]) {
      const bar = new Part('lift_gate', [9, 28, 120], (m) => m.box(0, 1.0, 0, 2 * HW - 0.2, 0.06, 0.05, RED, 0.2));
      bar.position.z = sz * (HW - 0.06);
      this.node.add(bar);
      this.gateBars.push(bar);
    }
    // the rope, stretched from the bridle to the sheave
    const rb = new MeshBuilder();
    rb.cyl(0, 0, 1, 0, 0.021, 0.021, 6, 0x6e5a3e, 0);
    this.rope = new THREE.Mesh(rb.geometry(), liftMaterial());
    this.rope.position.y = H + 0.9;
    this.rope.frustumCulled = false;
    this.node.add(this.rope);
    this.levers = { up: new LiftLever('lever-up', 'lift_lever', -1, 0xa62a20), down: new LiftLever('lever-down', 'lift_lever_down', 1, 0x7a4e2e) };
    this.lantern = new LiftLantern();
    this.node.add(this.levers.up, this.levers.down, this.lantern);
    if (def.id === 'long_drop') {
      const { wheel, drum } = WINDING;
      const add = (piece: string, o: { y: number; z: number; r: number }, reach: readonly [number, number, number], plain: (m: MeshBuilder) => void): void => {
        const part = new Part(piece, reach, plain);
        part.position.set(def.x, def.stops[1]! + o.y, def.z + o.z);
        castsDynamic(part);
        g.gfx.scene.add(part);
        this.turns.push({ part, r: o.r });
      };
      const disc = (w: number, r: number) => (m: MeshBuilder): void => {
        m.push().rotate(0, 0, Math.PI / 2);
        m.cyl(0, -w, w, 0, r, r, 12, IRON, 0.4);
        m.pop();
      };
      add('lift_sheave', wheel, [14, 50, 420], disc(0.09, 0.95));
      add('lift_drum', drum, [14, 50, 260], disc(1, 0.75));
    }
    castsDynamic(this.node);
    this.node.position.set(def.x, this.y, def.z);
    g.gfx.scene.add(this.node);
    this.lamp = lights.add(this.lantern.flame(new THREE.Vector3()).add(this.node.position), 0xffa550, 11, { flicker: 0.12, priority: 0.4, intensity: 0.65 });

    // ---- solid (ride-solids.ts: the open-ground check and the tests build the same)
    this.solids = liftSolids(g.physics.world, def, this.y);
    this.body = this.solids.body;
    this.floor = this.solids.floor;
    // at each landing: a block in the shaft while the cage is away, and a chain you can see
    for (const sy of def.stops) {
      const chain = new Part('lift_fence', [10, 32, 260], (c) => {
        for (const s of [-1, 1]) {
          c.box(0, 0.95, s * (HW + 0.22), 2 * HW + 0.5, 0.05, 0.05, RED, 0.2);
          c.box(s * (HW + 0.22), 0.95, 0, 0.05, 0.05, 2 * HW + 0.5, RED, 0.2);
          for (const t of [-1, 1]) c.box(s * (HW + 0.22), 0.5, t * (HW + 0.22), 0.07, 1.0, 0.07, IRON, 0.3);
        }
      });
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
        // (from anywhere on the cage floor: `aboard` says who is on it)
        radius: 2.7,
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
    // (up before Sato had said a word: it takes them back down to the bank)
    if (homePost(this.g.state.save) === 'brasscap_halt') return false;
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

  /** Have it standing at a stop already, unseen (the story: Sato rang for it before the drifter woke). */
  park(stop: number): void {
    if (this.at < 0 || this.at === stop || this.riding) return;
    this.at = this.target = this.from = stop;
    this.y = this.cy = this.def.stops[stop]!;
    this.node.position.y = this.y;
    this.syncSolids();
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
    this.lantern.kick(0.3);
    this.g.sound.cue(this.carried ? 'coupler_clank' : 'train_bell', this.node.position);
    if (this.carried) {
      this.levers[stop > this.from ? 'up' : 'down'].goal = 1;
      this.g.cam.shake(0.25);
      bus.emit('ride:started', { kind: 'lift', id: this.def.id });
    }
    this.syncSolids();
  }

  private syncSolids(): void {
    const shut = syncLiftSolids(this.solids, this.def, this.at, this.y);
    for (let i = 0; i < 2; i++) this.gateBars[i]!.shown = shut[i]!;
    for (let i = 0; i < this.chains.length; i++) this.chains[i]!.shown = this.at !== i;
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
    this.levers.up.update(dt);
    this.levers.down.update(dt);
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
      this.v = this.stuck ? 0 : dir * sp;
      const was = this.y;
      this.y += this.v * dt;
      if (d.stops.some((s) => blockClear(was, s) !== blockClear(this.y, s))) this.syncSolids();
      if ((dir < 0 && this.y <= target) || (dir > 0 && this.y >= target)) {
        this.y = target;
        this.v = 0;
        this.at = this.target;
        this.lantern.kick(-0.36);
        this.syncSolids();
        g.sound.cue('coupler_clank', this.node.position);
        if (this.riding) {
          g.cam.shake(0.35);
          g.vfx.dust(_v.set(d.x, this.y, d.z), 2);
          if (this.carried) bus.emit('ride:ended', { kind: 'lift', id: d.id });
        }
        this.carried = false;
        this.levers.up.goal = this.levers.down.goal = -1;
      }
      if (!this.loop) this.loop = audio.loop('lift_winch', { pos: this.node.position });
      this.loop.setPos(this.node.position);
      this.loop.setPitch(0.6 + (Math.abs(this.v) / d.speed) * 0.7);
      this.loop.setVol(0.4 + (Math.abs(this.v) / d.speed) * 0.6);
      // the wind of the drop
      if (this.riding && Math.abs(this.v) > 8) g.cam.fovPunch = Math.max(g.cam.fovPunch, 0.03);
      // (and the lens stays under the bonnet: from over it a tall screen is all roof)
      if (this.riding && !g.story?.director.filming) {
        const over = g.gfx.camera.position.y - (this.cy + CAGE_H - 0.25);
        if (over > 0 && g.cam.pitch < 0.35) g.cam.pitch += Math.min(over, 1) * 2.2 * dt;
      }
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
    this.lantern.update(dt, Math.abs(this.v) / d.speed);
    this.lantern.flame(this.lamp.pos).add(this.node.position);
    this.see();
  }

  /** Everything at the level its distance from the lens asks for. */
  private see(): void {
    const c = this.g.gfx.camera.position;
    const packs = (this.g.world as Game['world'] | undefined)?.dresser.packs;
    if (!packs) return; // (a lift tried without a world round it keeps the level it was made with)
    const k = packs.reach;
    const flat = Math.hypot(c.x - this.def.x, c.z - this.def.z);
    const far = Math.hypot(flat, c.y - this.cy - 1.2) / k;
    for (const p of [this.cage, this.levers.up.part, this.levers.down.part, this.lantern.part, ...this.gateBars]) p.see(far);
    for (const { part, r } of this.turns) {
      part.rotation.x = -(this.cy - this.def.stops[0]!) / r;
      part.see(c.distanceTo(part.position) / k);
    }
    for (let i = 0; i < this.chains.length; i++) this.chains[i]!.see(Math.hypot(flat, c.y - this.def.stops[i]! - 0.6) / k);
  }
}

export class Rides implements System {
  readonly lifts: Lift[] = [];

  constructor(g: Game) {
    for (const def of LIFTS) this.lifts.push(new Lift(g, def));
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
