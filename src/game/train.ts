// The Brasscap & Sorrow: one train, round and round the loop.
// Every car is a kinematic platform the drifter can stand on, fight on and
// jump between; the locomotive can be driven once it is yours.
//
// Timing: Rapier applies a moved body to its colliders inside step(), and the
// character controller collides against where the last step left them. So each
// frame `pre` adopts the transform the colliders have now, carries a rider by
// the change since last frame, and draws the cars there; `update` then asks
// for the next transform. Rider, colliders and meshes always agree.
import * as THREE from 'three';
import { tier } from '../base/tier';
import { boxcarRise, trainClimb } from '../chars/trainClimb';
import { bus } from '../core/events';
import { input } from '../input';
import { GROUP, GROUPS_PLATFORM, QUERY_WORLD_ONLY, RAPIER } from '../physics/physics';
import { lights, type PointLight } from '../render/lit';
import { RollingView } from '../world/props/rolling-view';
import { stackPuff, stackSparks, steamJet } from '../world/props/rolling-exhaust';
import { trackPath } from '../world/layout';
import { poi } from '../world/pois';
import { buildBoxcar, buildCaboose, buildCoach, buildFlatcar, buildLoco, buildTender, pitchAt, type VehicleModel } from '../world/props/rolling';
import type { Path } from '../world/spline';
import type { Game, System } from './game';
import type { MobFrame } from './mobs/mob';
import { MOVE } from './player';
import { CUT } from './bess-logic';
import { HUNT, QUEEN } from './queen-logic';
import { Holds, aloft, edgeOf, heldAcross, overDeck } from './train-hold';
import { callAt, heardFrom } from './train-call';

/** Query filter: platforms only. */
const QUERY_PLATFORM = (0xffff << 16) | GROUP.PLATFORM;

export interface Vehicle {
  model: VehicleModel;
  node: THREE.Group;
  body: RAPIER.RigidBody;
  /** Model z of the leading and trailing coupler faces. */
  front: number;
  rear: number;
  /** Model z of the two points that sit on the rail. */
  za: number;
  zb: number;
  /** Distance of the model origin behind the head of the train. */
  off: number;
  /** Metres it has fallen behind that place, and how fast (Boiler Bess tears the train in two: bess-cut.ts). */
  lag: number;
  lagV: number;
  /** Off the rails, in the Queen's coils (queen-lift.ts): metres up and out to the left of its place, and turned and rolled, radians. */
  aloft: { up: number; out: number; turn: number; roll: number };
  /** Where the colliders are now, and where they were a frame ago. */
  pos: THREE.Vector3;
  yaw: number;
  ppos: THREE.Vector3;
  pyaw: number;
  /** Where they will be after the next step. */
  tpos: THREE.Vector3;
  /** Too far off to be solid (`tier.solidCars`). */
  away?: boolean;
  tyaw: number;
  /** For enemies that live on this car. */
  frame: MobFrame;
}

const CRUISE = 12.8;
const HALT_SPEED = 5.2;
const GAP = 0.3;

const _p: [number, number, number] = [0, 0, 0];
const _q: [number, number, number] = [0, 0, 0];
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _d = new THREE.Vector3();
const _down = new THREE.Vector3(0, -1, 0);
const _up = new THREE.Vector3(0, 1, 0);
const _quat = { x: 0, y: 0, z: 0, w: 1 };
const _t3 = { x: 0, y: 0, z: 0 };

/** How far off the train is, at most, when somebody wakes at Underhalt to get aboard again, metres. */
const BACK_FROM = 170;
/** The pace it has when the hunt is taken up again, m/s. */
const HUNT_PACE = 12.8;
/** The same for the Halt in the job against Bess: that far back the line is in its tunnel. */
const HALT_FROM = 200;
/** How far past the Halt the engine stands, so that the cars are at the platform. */
const HALT_PAST = 45;

/** One car of the train as it is built, and what is known of its ends. */
export interface Car { m: VehicleModel; front?: number; rear?: number; za?: number; zb?: number }

/** The cars, from the engine back. A first ride builds them early, while whoever rides is still on their way (setting.ts). */
export const buildCars = (): Car[] => [
  { m: buildLoco(), front: 6.8, rear: -3.45, za: 0.25, zb: 4.15 },
  { m: buildTender() },
  { m: buildBoxcar(0x7a2e22, 1) },
  { m: buildFlatcar(1) },
  { m: buildCoach(0x2f4a3a, 1) },
  { m: buildBoxcar(0x8a6a30, 2) },
  { m: buildFlatcar(2) },
  { m: buildCaboose() },
];

export class Train implements System {
  readonly vehicles: Vehicle[] = [];
  readonly path: Path;
  /** Arc length of the head (the pilot's tip). */
  s: number;
  speed = CRUISE;
  /** What the engineer is asking for. */
  throttle = CRUISE;
  /** The car under the drifter's boots, if any. */
  riding: Vehicle | null = null;
  /** True while the drifter has the throttle. */
  driving = false;
  /** Arc length of Brasscap Halt's platform. */
  readonly haltS: number;
  /** Head marks on the Underhalt strip (s 775): the signal, then Sam's step. */
  readonly underhaltA = 787.5;
  readonly underhaltB = 820.5;
  /** Whole length of the consist. */
  readonly length: number;

  private g: Game;
  private byCollider = new Map<number, Vehicle>();
  private wheel = 0;
  private chuffAt = 0;
  private lamp: PointLight;
  private lantern: PointLight;
  private lanternK = 0;
  /** Where a set piece wants the brakeman's lantern held (world), or null: over the middle of the car. */
  lanternAt: THREE.Vector3 | null = null;
  private fire: PointLight;
  private whistled = -1;
  private lap = 0;
  private whistleAt: number[] = [];
  private airborneFrom: Vehicle | null = null;
  private struck = 0;
  private settled = false;
  private steamT = 0;
  private aboard = false;
  private fixed = -1;
  private holds = new Holds();
  /** A stop still to make after losing the rider during the hunt, or the job against Bess. */
  private returning: 'underhalt' | 'halt' | null = null;
  private smokeT = 0;
  /** A scene draws the engine's smoke and steam itself, and has its own lamps: no brakeman's lantern either (story/sets). */
  quiet = false;
  private landY = 0;
  /** Where the rider last stood, in the car's own space. */
  private safe = new THREE.Vector3();
  private safeOn: Vehicle | null = null;
  private hopT = 0;
  private anchors: { x: number; y: number; z: number }[] = [];
  private cabPos = { x: 0, y: 0, z: 0 };
  private beam: THREE.ShaderMaterial;
  readonly rolling: RollingView;

  constructor(g: Game) {
    this.g = g;
    this.path = trackPath();
    // woken somewhere else after dying aboard: the roof no longer holds them (it would pull them back to its edge)
    bus.on('player:respawned', () => {
      if (this.driving) this.setDriving(false);
      this.riding = null;
      this.airborneFrom = null;
      this.safeOn = null;
      this.aboard = false;
      g.player.platformVel.set(0, 0, 0);
    });
    const consist = g.cars ?? buildCars();
    let behind = 0;
    for (const c of consist) {
      const L = c.m.length;
      const front = c.front ?? L / 2;
      const rear = c.rear ?? -L / 2;
      const node = new THREE.Group();
      node.add(c.m.mesh);
      g.gfx.scene.add(node);
      // Fixed bodies that we teleport, not kinematic ones: Rapier's character
      // controller drags riders along kinematic ground by its own estimate,
      // which fights the exact carry done in `pre`.
      const body = g.physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      for (const b of c.m.boxes) {
        const col = g.physics.world.createCollider(
          RAPIER.ColliderDesc.cuboid(b.h[0], b.h[1], b.h[2]).setTranslation(b.c[0], b.c[1], b.c[2]).setCollisionGroups(GROUPS_PLATFORM).setFriction(1),
          body,
        );
        this.byCollider.set(col.handle, null as unknown as Vehicle);
      }
      for (const r of c.m.roofs ?? []) {
        const at: number[] = [];
        for (const [x, y] of [...r.half, [r.half[r.half.length - 1]![0], r.y0] as const]) for (const s of [-1, 1]) at.push(s * x, y, (r.z ?? 0) - r.hz, s * x, y, (r.z ?? 0) + r.hz);
        g.physics.world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(at))!.setCollisionGroups(GROUPS_PLATFORM).setFriction(1), body);
      }
      const top = c.m.decks[0]!;
      const v: Vehicle = {
        model: c.m,
        node,
        body,
        front,
        rear,
        za: c.za ?? rear + 2,
        zb: c.zb ?? front - 2,
        off: behind + front,
        lag: 0,
        lagV: 0,
        aloft: { up: 0, out: 0, turn: 0, roll: 0 },
        pos: new THREE.Vector3(),
        yaw: 0,
        ppos: new THREE.Vector3(),
        pyaw: 0,
        tpos: new THREE.Vector3(),
        tyaw: 0,
        frame: { node, y: top.y, minX: top.minX, maxX: top.maxX, minZ: top.minZ, maxZ: top.maxZ, falls: top.falls },
      };
      for (let i = 0; i < body.numColliders(); i++) this.byCollider.set(body.collider(i).handle, v);
      this.vehicles.push(v);
      behind += front - rear + GAP;
    }
    this.length = behind;
    this.rolling = new RollingView(g, this.vehicles);

    // the Halt, and the places the engineer pulls the cord
    const halt = poi('brasscap_halt');
    this.haltS = this.nearestS(halt?.x ?? 264, halt?.z ?? 206);
    this.whistleAt.push(this.haltS - 120);
    for (const pt of g.world.rail.portals) this.whistleAt.push(pt.s + (pt.out > 0 ? -60 : -70));
    for (const sp of g.world.rail.spans) if (sp.kind === 'trestle') this.whistleAt.push(sp.s0 - 50);
    for (let i = 0; i < this.whistleAt.length; i++) this.whistleAt[i] = this.wrap(this.whistleAt[i]!);

    // start well away from wherever a new game begins: out on the south side
    this.s = this.wrap(this.haltS + this.path.length * 0.55);
    // testing: ?train=<metres past the Halt>&trainv=<fixed speed>
    const q = new URLSearchParams(location.search);
    if (q.get('train')) this.s = this.wrap(this.haltS + Number(q.get('train')));
    if (q.has('trainv')) this.fixed = Number(q.get('trainv'));
    // A save puts the rider on open ground, even in the middle of the hunt.
    const start = this.underhaltStep();
    if (start) this.waitAtUnderhalt(start === 'signal' ? this.underhaltA : this.underhaltB);
    else if (this.wantsRider()) {
      this.returning = 'halt';
      this.jump(this.haltStop - HALT_FROM);
    } else this.jump(this.s);
    const station = ({ questId }: { questId: string }) => {
      if (questId !== 'mq12' && questId !== 'mq13') return;
      const step = this.underhaltStep();
      if (step === 'signal') this.waitAtUnderhalt(this.underhaltA);
      else if (step === 'board') this.waitAtUnderhalt(this.underhaltB);
      else if (questId === 'mq13' && !step) this.leaveUnderhalt();
      else if (questId === 'mq12' && this.wantsRider() && !this.riding && !this.holds.has('halt')) this.returning = 'halt';
    };
    bus.on('quest:accepted', station);
    bus.on('quest:objective', station);
    bus.on('train:boarded', () => {
      if (this.underhaltStep() !== 'signal') this.leaveUnderhalt();
      this.leaveHalt();
    });
    // TrainFight counts a landing on the dirt, never a leap between cars.
    const returnForRider = () => {
      if (this.underhaltStep() === 'hunt' && !this.holds.has('underhalt')) this.returning = 'underhalt';
      if (this.wantsRider() && !this.holds.has('halt')) this.returning = 'halt';
    };
    bus.on('train:left', () => {
      const known = this.returning;
      returnForRider();
      // (whoever died has been told already)
      if (!known && this.returning === 'halt') bus.emit('toast', { text: 'The train comes round and waits at the Halt. Get aboard there.', kind: 'info' });
    });
    bus.on('player:died', returnForRider);
    bus.on('player:respawned', () => {
      returnForRider();
      // (he wakes on that platform, and nobody there sees a lap of the canyon: she is in the tunnel already)
      const [at, from] = this.backAt();
      if (this.returning && !this.scripted && this.wrap(at - this.s) > from) this.jump(at - from);
    });
    // the headlamp's beam: a cone of lit dust ahead of the pilot
    const cone = new THREE.ConeGeometry(3.4, 30, 18, 1, true);
    cone.translate(0, -15, 0);
    cone.rotateX(-Math.PI / 2);
    this.beam = new THREE.ShaderMaterial({
      uniforms: { uK: { value: 0.1 } },
      vertexShader: `varying float vT; varying vec3 vN; varying vec3 vV;
        void main(){ vT = position.z / 30.0; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `precision highp float; uniform float uK; varying float vT; varying vec3 vN; varying vec3 vV;
        void main(){ float edge = smoothstep(0.0, 0.7, abs(dot(normalize(vN), normalize(vV)))); float a = pow(1.0 - vT, 2.0) * smoothstep(0.0, 0.1, vT) * edge * uK; gl_FragColor = vec4(vec3(1.0, 0.78, 0.45) * a, 0.0); }`,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(cone, this.beam);
    const lampAt = this.vehicles[0]!.model.lamp!;
    beam.position.set(lampAt[0], lampAt[1], lampAt[2]);
    beam.rotation.x = 0.06;
    beam.frustumCulled = false;
    beam.renderOrder = 3;
    this.vehicles[0]!.node.add(beam);
    this.lamp = lights.add(new THREE.Vector3(), 0xffc470, 26, { priority: 2 });
    this.fire = lights.add(new THREE.Vector3(0, -9999, 0), 0xff882f, 1.65, { flicker: 0.32, ttl: 60, life: 60, intensity: 0.37 });
    // (a pale flame: at a deep orange, ivory teeth and a cream coat were both the colour of the mark on the roof)
    this.lantern = lights.add(new THREE.Vector3(0, -9999, 0), 0xe0b68a, 24, { priority: 2, flicker: 0.12, moves: true });

    // hop aboard from the trackside, the platform, or a horse
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i]!;
      const pos = { x: 0, y: 0, z: 0 };
      g.rpg.interact.add({
        id: `train:${i}`,
        pos,
        radius: Math.max(4.5, (v.front - v.rear) / 2 + 1.5),
        label: 'Jump aboard',
        icon: 'jump',
        kind: 'train',
        priority: 0.2,
        enabled: () => {
          const pl = g.player;
          const it = g.rpg.interact.get(`train:${i}`)!;
          const saddle = pl.mode === 'ride' && !!g.horse?.mounted;
          if ((pl.mode !== 'move' && !saddle) || !pl.grounded || this.driving) return false;
          this.toLocal(v, pl.pos, _v);
          it.icon = this.riding ? 'climb' : 'jump';
          it.priority = 0.2;
          if (this.riding) {
            // already aboard: the ladders at the car ends go up to the roofs
            const top = v.model.decks[0]!;
            it.label = 'Climb up';
            // not from inside the cab: the roof is overhead there
            if (v.model.kind === 'loco' && _v.z > -3.3 && _v.y < 3) return false;
            return top.y > _v.y + 1.3 && Math.abs(_v.x) < 1.7 && _v.z > v.rear - 2.4 && _v.z < v.front + 2.4;
          }
          it.label = v.model.kind === 'loco' ? 'Swing up into the cab' : 'Jump aboard';
          // (one that waits at the Halt for its rider comes before a word with Sato, who stands beside it)
          it.priority = this.holds.has('halt') ? 3 : 0.2;
          if (v.model.kind === 'coach' && this.holds.has('underhalt') && this.underhaltStep() === 'board') it.label = "Take Sam's hand";
          return Math.abs(_v.x) < 5.2 && _v.y > -1.5 && _v.y < 6;
        },
        use: () => {
          // from the saddle: leave her galloping on and make the leap
          if (g.horse?.mounted) g.horse.leapFrom();
          return this.riding ? this.climb(v) : this.hopAboard(v);
        },
      });
      this.anchors.push(pos);
    }
    // the throttle, once she is yours
    const cabPos = { x: 0, y: 0, z: 0 };
    const loco = this.vehicles[0]!;
    g.rpg.interact.add({
      id: 'train:throttle',
      pos: cabPos,
      radius: 1.6,
      label: 'Take the throttle',
      icon: 'interact',
      kind: 'train',
      priority: 1,
      enabled: () => this.riding === loco && !this.driving && this.owned,
      use: () => this.setDriving(true),
    });
    this.cabPos = cabPos;
  }

  /**
   * Yours once Boiler Bess is down (script `train:bess_down`, from TrainFight:
   * the quest's last step is taking this throttle), and for good after the
   * Running the Gauntlet job (or with the cheat).
   */
  /** Someone else has the regulator (a set piece): run at this speed, or null to give it back. Only `who` can give back what `who` holds. */
  hold(who: string, speed: number | null): void {
    this.holds.set(who, speed);
  }

  /** A set piece has the train: its own crew stays off, and nobody is told they boarded. */
  scripted = false;

  /** Put the head of the train at `s` along the line at once, whoever is aboard with it (behind a cut). */
  jump(s: number): void {
    const pl = this.g.player;
    const on = this.riding;
    if (on) this.toLocal(on, pl.pos, _d);
    this.s = this.wrap(s);
    for (const v of this.vehicles) {
      this.place(v, this.s);
      v.pos.copy(v.tpos);
      v.ppos.copy(v.tpos);
      v.yaw = v.pyaw = v.tyaw;
      _t3.x = v.pos.x;
      _t3.y = v.pos.y;
      _t3.z = v.pos.z;
      v.away = false;
      v.body.setTranslation(_t3, true);
      v.body.setRotation(this.quat(v.yaw), true);
      v.node.position.copy(v.pos);
      v.node.rotation.y = v.yaw;
      v.node.rotation.z = v.aloft.roll;
    }
    if (on) {
      this.toWorld(on, _d, _w);
      pl.carry(_w.x, _w.y, _w.z, 0);
      this.g.physics.streamTerrain(pl.pos, true);
    }
  }

  /** Set somebody down on a car as the train stood when they left it (a page begun again, here.ts): no leap, no scene. */
  seat(v: Vehicle, local: THREE.Vector3, s: number, speed: number): void {
    const pl = this.g.player;
    this.riding = null;
    this.jump(s);
    // (the first frame would else put the cars where they are a step later, and leave him behind by it)
    this.settled = true;
    this.speed = speed;
    this.toWorld(v, local, _w);
    this.g.physics.streamTerrain(_w, true);
    pl.placeUnchecked(_w.x, _w.y + 0.03, _w.z);
    pl.platformVel.set(0, 0, 0);
    pl.ghost = false;
    pl.mode = 'move';
    pl.grounded = true;
    this.riding = v;
    this.toLocal(v, pl.pos, this.safe);
    this.safeOn = v;
  }

  get owned(): boolean {
    const st = this.g.state;
    return !!st.getFlag('train_owned') || !!st.getFlag('script:train:player_owned') || !!st.getFlag('script:train:bess_down') || new URLSearchParams(location.search).has('train');
  }

  get loco(): Vehicle {
    return this.vehicles[0]!;
  }

  private wrap(s: number): number {
    const L = this.path.length;
    s %= L;
    return s < 0 ? s + L : s;
  }

  private underhaltStep(): 'signal' | 'board' | 'hunt' | null {
    const q = this.g.rpg.quests;
    if (!q) return null;
    const i = q.objectiveIndex('mq13');
    if (i < 0) {
      // mq12 also reaches Underhalt on the outward trip. Only the final
      // return from the mine, including the hand-in to Sam, clears the line.
      if (q.stateOf('mq12') === 'ready') return 'signal';
      const j = q.objectiveIndex('mq12');
      if (j < 0) return null;
      const steps = q.def('mq12')!.objectives;
      const reach = steps[j];
      return j === steps.length - 1 && reach?.type === 'reach' && reach.poi === 'underhalt' ? 'signal' : null;
    }
    const o = q.def('mq13')?.objectives[i];
    if (o?.type === 'collect' && o.item === 'switch_key') return 'signal';
    if (o?.type === 'interact' && o.id === 'deep_line_points') return 'signal';
    if (o?.type === 'event' && o.event === 'train:boarded' && o.where === 'underhalt') return 'board';
    if (o?.type === 'event' && o.event === 'script' && o.key === 'queen:driven_off') return 'hunt';
    return o?.type === 'kill' && o.enemy === QUEEN ? 'hunt' : null;
  }

  /** The refugees are visible in the freight doors from the throw through the hunt. */
  get passengerDoorsOpen(): boolean {
    if (this.g.state.save.quests.mq13?.state !== 'active') return false;
    const step = this.underhaltStep();
    return step === 'board' || step === 'hunt';
  }

  /**
   * Quest 8 from the leap aboard to the whistle, and quest 12 from Sato's word till she is at Underhalt: whoever is off
   * the train has to get on it, and it comes to the Halt and waits. (In quest 12 it went by at a walk once a lap, and
   * a bot stood there for a quarter of an hour.)
   */
  private wantsRider(): boolean {
    const q = this.g.rpg.quests;
    const j = q?.objectiveIndex('mq12') ?? -1;
    if (j >= 0) {
      const steps = q.def('mq12')!.objectives;
      const board = steps.findIndex((o) => o.type === 'event' && o.event === 'train:boarded');
      return j === board || j === board + 1;
    }
    const i = q?.objectiveIndex('mq08') ?? -1;
    return i > 0 && i > q.def('mq08')!.objectives.findIndex((o) => o.type === 'event' && o.event === 'train:boarded');
  }

  private get haltStop(): number {
    return this.wrap(this.haltS + HALT_PAST);
  }

  /** Whoever died in the Queen's hunt wakes aboard, at `s` along the line, and it does not go back for them. */
  goOn(s: number): void {
    this.returning = null;
    this.hold('underhalt', null);
    this.jump(s);
    this.speed = HUNT_PACE;
  }

  /** So many of the coach's four lamps are out. */
  lampsOut(n: number): void {
    this.rolling.out = n;
  }

  /** Where the train stops for a lost rider, and how far short of it is out of sight. */
  private backAt(): [number, number] {
    return this.returning === 'halt' ? [this.haltStop, HALT_FROM] : [this.underhaltB, BACK_FROM];
  }

  /** Somebody stands at the Halt and the train is far off where they are not looking: they need not wait for a lap. */
  private hurryBack(): void {
    if (this.returning !== 'halt' || this.scripted || this.riding || this.g.state.dead) return;
    if (this.wrap(this.haltStop - this.s) <= HALT_FROM) return;
    const p = this.g.player.pos;
    this.path.at(this.haltS, _p);
    if (Math.hypot(_p[0] - p.x, _p[2] - p.z) > 60) return;
    const cam = this.g.gfx.camera;
    cam.getWorldDirection(_d);
    for (const v of this.vehicles) {
      if (v.pos.distanceTo(p) < 120) return;
      if (this.g.world.rail.kindAt(this.wrap(this.s - v.off)) !== 'tunnel' && _v.copy(v.pos).sub(cam.position).normalize().dot(_d) > 0.4) return;
    }
    this.jump(this.haltStop - HALT_FROM);
  }

  private waitAtUnderhalt(at: number): void {
    this.hold('underhalt', 0);
    // The boarding insert drives the train between these marks itself.
    if (this.scripted) return;
    this.speed = 0;
    this.jump(at);
    if (at !== this.underhaltB) return;
    // The lever can be worked from the ballast. If the rider is inside
    // the new train's width, step clear beside the stand on the yard side.
    const pl = this.g.player;
    const box = this.vehicles[2]!;
    this.toLocal(box, pl.pos, _v);
    if (!this.riding && Math.abs(_v.x) < 1.9 && Math.abs(_v.y) < 1 && Math.abs(_v.z) < box.front + 1) {
      this.toWorld(box, _v.set(2.2, _v.y, -2.3), _w);
      pl.carry(_w.x, _w.y, _w.z, 0);
    }
  }

  private leaveUnderhalt(): void {
    this.hold('underhalt', null);
    if (this.returning === 'underhalt') this.returning = null;
  }

  private leaveHalt(): void {
    this.hold('halt', null);
    if (this.returning === 'halt') this.returning = null;
  }

  private nearestS(x: number, z: number): number {
    let best = 0;
    let bd = Infinity;
    for (let s = 0; s < this.path.length; s += 1) {
      this.path.at(s, _p);
      const d = (_p[0] - x) ** 2 + (_p[2] - z) ** 2;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  private quat(yaw: number): { x: number; y: number; z: number; w: number } {
    _quat.x = 0;
    _quat.y = Math.sin(yaw / 2);
    _quat.z = 0;
    _quat.w = Math.cos(yaw / 2);
    return _quat;
  }

  /** Work out where a vehicle sits with the head of the train at `head`. */
  private place(v: Vehicle, head: number): void {
    const origin = head - v.off - v.lag;
    this.path.at(this.wrap(origin + v.za), _p);
    this.path.at(this.wrap(origin + v.zb), _q);
    const dx = _q[0] - _p[0];
    const dz = _q[2] - _p[2];
    const l = Math.hypot(dx, dz) || 1;
    v.tyaw = Math.atan2(dx, dz);
    v.tpos.set(_p[0] - (dx / l) * v.za, (_p[1] + _q[1]) / 2, _p[2] - (dz / l) * v.za);
    const a = v.aloft;
    if (a.up === 0 && a.out === 0) return;
    v.tpos.x += (dz / l) * a.out;
    v.tpos.z -= (dx / l) * a.out;
    v.tpos.y += a.up;
    v.tyaw += a.turn;
  }

  toLocal(v: Vehicle, w: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const dx = w.x - v.pos.x;
    const dz = w.z - v.pos.z;
    const c = Math.cos(v.yaw);
    const s = Math.sin(v.yaw);
    return out.set(dx * c - dz * s, w.y - v.pos.y, dx * s + dz * c);
  }

  toWorld(v: Vehicle, l: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const c = Math.cos(v.yaw);
    const s = Math.sin(v.yaw);
    return out.set(v.pos.x + l.x * c + l.z * s, v.pos.y + l.y, v.pos.z - l.x * s + l.z * c);
  }

  /** Velocity of the vehicle (m/s, world). */
  velocity(v: Vehicle, out: THREE.Vector3): THREE.Vector3 {
    const k = this.speed - v.lagV;
    return out.set(Math.sin(v.yaw) * k, 0, Math.cos(v.yaw) * k);
  }

  /** Car `i` is `lag` metres behind its place, and was where it is now `dt` seconds ago. */
  setLag(i: number, lag: number, dt: number): void {
    const v = this.vehicles[i]!;
    v.lagV = dt > 0 ? (lag - v.lag) / dt : 0;
    v.lag = lag;
  }

  /** Where car `i` would be if it had never been let go of. */
  place0(i: number, out: THREE.Vector3): THREE.Vector3 {
    this.path.at(this.wrap(this.s - this.vehicles[i]!.off), _p);
    return out.set(_p[0], _p[1], _p[2]);
  }

  /**
   * Is this a slip over the side of a moving car, not a way off it? Walking,
   * swinging and rolling stay aboard (a roll is how a blow is dodged up here, and
   * a roof is narrower than a roll is long); a jump does not, nor a train standing
   * where there is ground beside it.
   */
  private railed(v: Vehicle): 'side' | 'end' | null {
    const pl = this.g.player;
    // (boots may still be on the lip with the body already over the side: grounded says nothing here)
    if (this.driving || pl.ghost || pl.vel.y > 0.5 || this.safeOn !== v) return null;
    // a standing train is stepped off freely, unless it stands on a trestle with nothing to step onto
    if (this.speed < 3 && this.g.terrain.heightAt(pl.pos.x, pl.pos.z) > v.pos.y - 5) return null;
    if (pl.mode !== 'move' && pl.mode !== 'action' && pl.mode !== 'roll') return null;
    this.toLocal(v, pl.pos, _v);
    if (_v.y < this.safe.y - 0.6) return null;
    // a lower deck of the same car under them is a step down, and theirs to take: squarely
    // over it, that is (off a roof's corner the body goes past the platform's side and under the wheels)
    for (const d of v.model.decks) {
      if (d.y < this.safe.y - 0.6 && _v.z > d.minZ - 0.15 && _v.z < d.maxZ + 0.15 && _v.x > d.minX + 0.4 && _v.x < d.maxX - 0.4) return null;
    }
    // past the end of the deck they stood on, it is the end that holds, at the corner too
    const deck = this.deckOf(v);
    if (deck && (_v.z > deck.maxZ || _v.z < deck.minZ)) return 'end';
    if (Math.abs(_v.x) > 0.9 && Math.abs(_v.x) >= Math.abs(this.safe.x)) return 'side';
    // off an end without the stride for the gap (knocked back, or the last car): the end holds too
    return 'end';
  }

  /** Boots on a moving car go as far as the edge one sees, and no further; pushed against, it is felt. (A jump still leaves.) */
  private holdToEdge(v: Vehicle, dt: number): void {
    const pl = this.g.player;
    this.edgeT -= dt;
    if (this.speed < 3 || this.driving || pl.ghost) return;
    const l = this.safe;
    const deck = this.deckOf(v);
    const x = deck && l.z > deck.minZ && l.z < deck.maxZ && Math.abs(l.y - deck.y - pitchAt(deck, l.x)) < 0.25 ? edgeOf(l.x, deck) : l.x;
    if (x === l.x) return;
    // (one that comes down from a jump outside the line is brought in, not put in)
    l.x += THREE.MathUtils.clamp(x - l.x, -9 * dt, 9 * dt);
    l.y = Math.max(l.y, deck!.y + pitchAt(deck!, l.x));
    this.toWorld(v, l, _w);
    pl.carry(_w.x, _w.y, _w.z, 0);
    if (this.edgeT > 0) return;
    this.edgeT = 0.7;
    this.g.cam.shake(0.12);
    this.g.vfx.dust(this.toWorld(v, _v.set(l.x + Math.sign(l.x) * 0.25, l.y, l.z), _w), 0.5);
  }
  private edgeT = 0;

  /** The deck of a car the rider last stood on. */
  private deckOf(v: Vehicle) {
    const l = this.safe;
    return v.model.decks.find((d) => Math.abs(d.y - l.y) < 0.5 && l.z > d.minZ - 0.4 && l.z < d.maxZ + 0.4);
  }

  /**
   * Running off the end of a car toward the next one, at speed: the drifter
   * takes the gap in stride and lands on the next car's roof or deck. (The gap
   * is a fall under the wheels otherwise, and nobody means that.)
   */
  private hopAcross(v: Vehicle, how: 'deck' | 'end' | 'air' = 'deck'): boolean {
    const pl = this.g.player;
    if (this.speed < 3 || this.driving || pl.mode !== 'move' || (!pl.grounded && how === 'deck')) return false;
    const l = this.safe;
    const deck = this.deckOf(v);
    if (!deck) return false;
    // their own speed along the car, toward its head (+) or its tail (-)
    const along = pl.vel.x * Math.sin(v.yaw) + pl.vel.z * Math.cos(v.yaw);
    const reach = how === 'end' ? 1.6 : 0.5;
    let dir = l.z > deck.maxZ - reach && along > 1.6 ? 1 : l.z < deck.minZ + reach && along < -1.6 ? -1 : 0;
    if (how === 'air') {
      // jumped: over the end now, and going that way
      this.toLocal(v, pl.pos, _v);
      const across = pl.vel.x * Math.cos(v.yaw) - pl.vel.z * Math.sin(v.yaw);
      if (Math.abs(across) > Math.abs(along) || _v.x < deck.minX - 0.3 || _v.x > deck.maxX + 0.3) return false;
      dir = _v.z > deck.maxZ && along > 0.5 ? 1 : _v.z < deck.minZ && along < -0.5 ? -1 : 0;
    }
    if (!dir) return false;
    // only the deck that runs out at the car's own end leads anywhere
    if (dir > 0 ? v.front - deck.maxZ > 2.2 : deck.minZ - v.rear > 2.2) return false;
    const next = this.vehicles[this.vehicles.indexOf(v) - dir];
    if (!next || !next.model.decks.length) return false;
    // (torn apart: a stride takes so much of a gap and no more)
    if (Math.abs(next.lag - v.lag) > CUT.leap || Math.abs(next.aloft.up - v.aloft.up) > 1) return false;
    // roof to roof where there is one at about this height, else whatever the near end offers
    const ds = next.model.decks;
    let to = ds[0]!;
    let best = Infinity;
    for (const d of ds) {
      const edge = dir > 0 ? d.minZ - next.rear : next.front - d.maxZ;
      const score = edge * 2 + Math.abs(d.y - deck.y);
      if (score < best) {
        best = score;
        to = d;
      }
    }
    if (how === 'air') {
      // a jump that gets there by itself is left alone
      const x = _v.x;
      this.toLocal(next, pl.pos, _v);
      const high = _v.y - to.y;
      const t = high < 0 ? 0 : (pl.vel.y + Math.sqrt(Math.max(0, pl.vel.y ** 2 + 2 * MOVE.gravity * high))) / MOVE.gravity;
      const z = _v.z + along * t;
      if (high > 0 && x > to.minX && x < to.maxX && (dir > 0 ? z > to.minZ + 0.6 : z < to.maxZ - 0.6)) return false;
    }
    const tx = THREE.MathUtils.clamp(l.x, to.minX + 0.5, to.maxX - 0.5);
    const tz = this.clearZ(next, to, tx, dir > 0 ? to.minZ + 1.0 : to.maxZ - 1.0);
    this.hopT = 0.7;
    this.leapTo(next, _w.set(tx, to.y + 0.05, tz));
    return true;
  }

  /** Is there floor of the car he rides right under his boots, a step down? Then he comes down on it, and is not held up over it. */
  private stepDown(v: Vehicle): boolean {
    this.toLocal(v, this.g.player.pos, _v);
    // (boots a hand over the lip of a deck still come down on it)
    const d = v.model.decks.find((k) => k.y < _v.y + 0.3 && k.y > _v.y - 0.8 && _v.x > k.minX - 0.12 && _v.x < k.maxX + 0.12 && _v.z > k.minZ - 0.12 && _v.z < k.maxZ + 0.12);
    if (d) _v.set(THREE.MathUtils.clamp(_v.x, d.minX + 0.03, d.maxX - 0.03), _v.y, THREE.MathUtils.clamp(_v.z, d.minZ + 0.03, d.maxZ - 0.03));
    _v.y += 0.3;
    const h = this.g.physics.raycast(this.toWorld(v, _v, _w), _down, 1.1, QUERY_PLATFORM);
    // (not down the flank of the boiler)
    return !!h && h.normal.y > 0.8 && this.byCollider.get(h.collider.handle) === v;
  }

  /** The vehicle whose deck is under a point, if any. */
  under(pos: THREE.Vector3, reach = 0.7): Vehicle | null {
    _v.set(pos.x, pos.y + 0.5, pos.z);
    const h = this.g.physics.raycast(_v, _down, reach + 0.5, QUERY_PLATFORM);
    return h ? (this.byCollider.get(h.collider.handle) ?? null) : null;
  }

  // ------------------------------------------------------------------ boarding

  /** A committed leap from the trackside onto a car. */
  hopAboard(v: Vehicle): void {
    const pl = this.g.player;
    this.toLocal(v, pl.pos, _v);
    // land on the nearest deck spot abeam of us
    const b = v.model.board;
    let deck = v.model.decks[v.model.decks.length - 1]!;
    for (const dk of v.model.decks) if (dk.y < deck.y) deck = dk;
    let tz = b[2];
    let ty = b[1];
    let tx = 0;
    if (v.model.kind === 'flatcar' || v.model.kind === 'tender') {
      ty = deck.y + 0.05;
      tx = Math.sign(_v.x) * 0.55;
      tz = this.clearZ(v, deck, tx, _v.z);
    } else if (v.model.kind === 'boxcar' || (v.model.kind !== 'loco' && this.underhaltStep() === 'hunt')) {
      // nothing to stand on but the roof (and she is fought from the roofs: from the coach's end there is its wall to see, and a passenger's hat)
      const top = v.model.decks[0]!;
      tz = THREE.MathUtils.clamp(_v.z, top.minZ + 0.8, top.maxZ - 0.8);
      ty = top.y + 0.05;
    } else if (v.model.kind !== 'loco') {
      // the nearer end platform
      let best = Infinity;
      for (const dk of v.model.decks) {
        if (dk.y > 2) continue;
        const cz = (dk.minZ + dk.maxZ) / 2;
        if (Math.abs(cz - _v.z) < best) {
          best = Math.abs(cz - _v.z);
          tz = cz;
          ty = dk.y + 0.05;
        }
      }
    }
    this.leapTo(v, _w.set(tx, ty, tz));
  }

  /** The spot along a deck nearest `z` where no freight stands in the way of a pair of boots. */
  private clearZ(v: Vehicle, deck: { y: number; minZ: number; maxZ: number }, x: number, z: number): number {
    const lo = deck.minZ + 0.6;
    const hi = deck.maxZ - 0.6;
    const z0 = THREE.MathUtils.clamp(z, lo, hi);
    for (let k = 0; k < 40; k++) {
      const cz = z0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.3;
      if (cz < lo || cz > hi) continue;
      let free = true;
      for (const b of v.model.boxes) {
        if (b.c[1] + b.h[1] < deck.y + 0.3) continue;
        if (Math.abs(x - b.c[0]) < b.h[0] + 0.42 && Math.abs(cz - b.c[2]) < b.h[2] + 0.42) free = false;
      }
      if (free) return cz;
    }
    return z0;
  }

  /** From a deck or a platform up the end ladder to the roof. */
  climb(v: Vehicle): void {
    const pl = this.g.player;
    const top = v.model.decks[0]!;
    this.toLocal(v, pl.pos, _v);
    _w.set(0, top.y + 0.05, THREE.MathUtils.clamp(_v.z, top.minZ + 0.7, top.maxZ - 0.7));
    this.leapTo(v, _w);
  }

  /** Throw the drifter along an arc that lands on a point of a moving car. */
  private leapTo(v: Vehicle, local: THREE.Vector3): void {
    const pl = this.g.player;
    this.toWorld(v, local, _d);
    const dy = _d.y - pl.pos.y;
    const dist = Math.hypot(_d.x - pl.pos.x, _d.z - pl.pos.z);
    // time in the air: enough to clear the height, longer for a long reach
    const T = THREE.MathUtils.clamp(0.42 + Math.max(0, dy) * 0.11 + dist * 0.03, 0.45, 0.95);
    const vy = dy / T + 0.5 * MOVE.gravity * T;
    const climb = dy > 1.3 && (this.riding || this.airborneFrom);
    if (climb) pl.anim.trainClimb = trainClimb(v.node, v.model.kind, local.z, T);
    const path = climb && v.model.kind === 'boxcar' ? boxcarRise(v.node, pl.pos, local, T) : undefined;
    this.velocity(v, _w);
    pl.platformVel.copy(_w);
    pl.launch((_d.x - pl.pos.x) / T, vy, (_d.z - pl.pos.z) / T, T + 0.25, path);
    this.riding = null;
    this.airborneFrom = v;
    // the car's side must not stop the leap; it turns solid again just above the deck
    pl.ghost = true;
    this.landY = _d.y;
    this.g.cam.fovPunch += 0.05;
    this.g.sound.cue('swing_heavy', pl.pos);
  }

  setDriving(on: boolean): void {
    if (on === this.driving) return;
    this.driving = on;
    const pl = this.g.player;
    pl.mode = on ? 'ride' : 'move';
    // look over the cab roof and down the line
    const cam = this.g.cam;
    if (on) {
      cam.director.ask('train', { rank: 'ride', arm: 10.5, lift: 2.9 });
      cam.director.cutTo(this.loco.yaw, -0.2);
    } else cam.director.drop('train');
    if (on) {
      bus.emit('toast', { text: 'Stick forward to open her up, back to ease off. Dodge to let go.', kind: 'info' });
      this.pull();
    } else this.throttle = CRUISE;
  }

  /** Another whistle on her than the one she was built with (extras/wants.ts): true if it has sounded. */
  tune: ((at: THREE.Vector3) => boolean) | null = null;

  /** The cord at one of her places on the line, as it is heard where the drifter is (train-call.ts). */
  private calls(i: number, ear: THREE.Vector3): void {
    const { g } = this;
    this.toWorld(this.loco, _v.set(...this.loco.model.whistle!), _w);
    const d = _w.distanceTo(ear);
    const home = g.state.save.quests.mq13?.state === 'done';
    const call = callAt(i, this.whistleAt.length, this.lap, d, home);
    // (hers to pull, whoever hears it; and far off she is not heard under rock, nor into a scene)
    if (d < 250 && call !== 'four') this.pull();
    else if (call && !g.story?.director.scene && g.terrain.heightAt(ear.x, ear.z) - ear.y < 10) {
      const at = heardFrom(new THREE.Vector3(), _w, ear);
      if (call === 'four' && g.story) g.story.signal(at);
      else g.sound.cue('whistle', at);
    }
    if (i === 0) g.sound.cue('train_bell', _w);
  }

  /** Pull the whistle cord. */
  pull(): void {
    this.toWorld(this.loco, _v.set(...this.loco.model.whistle!), _w);
    if (!this.tune?.(_w)) this.g.sound.cue('whistle', _w);
    this.g.vfx.burst(_w, { shape: 'steam', n: 14, speed: [2, 6], dir: _up, cone: 0.3, life: [0.6, 1.4], size: [0.22, 0.44], grow: 4, color: [1, 0.97, 0.94], alpha: 0.33, drag: 1.5, gravity: -1.2 });
  }

  // ------------------------------------------------------------------ frame

  /** Before the drifter moves: adopt the transform the colliders now have and carry the rider. */
  pre(_dt: number): void {
    const pl = this.g.player;
    const was = this.riding;
    for (const v of this.vehicles) {
      v.ppos.copy(v.pos);
      v.pyaw = v.yaw;
      v.pos.copy(v.tpos);
      v.yaw = v.tyaw;
      v.node.position.copy(v.pos);
      v.node.rotation.y = v.yaw;
      v.node.rotation.z = v.aloft.roll;
    }
    if (was && pl.mode !== 'dead') {
      const dyaw = Math.atan2(Math.sin(was.yaw - was.pyaw), Math.cos(was.yaw - was.pyaw));
      const rx = pl.pos.x - was.ppos.x;
      const rz = pl.pos.z - was.ppos.z;
      const c = Math.cos(dyaw);
      const s = Math.sin(dyaw);
      pl.carry(was.pos.x + rx * c + rz * s, pl.pos.y + (was.pos.y - was.ppos.y), was.pos.z - rx * s + rz * c, dyaw);
      this.g.cam.director.carry(dyaw);
    } else if (this.airborneFrom && pl.mode === 'move' && this.g.trainFight?.bess) {
      // Follow the bend over Bess's barrels. On the opening run the
      // departing car's turn can sweep a jump off the next car's edge.
      const v = this.airborneFrom;
      const dyaw = Math.atan2(Math.sin(v.yaw - v.pyaw), Math.cos(v.yaw - v.pyaw));
      const o = aloft(pl.pos.x - v.ppos.x, pl.pos.z - v.ppos.z, dyaw);
      pl.carry(pl.pos.x + o.x, pl.pos.y, pl.pos.z + o.z, dyaw);
      this.g.cam.director.carry(dyaw);
    }
  }

  update(dt: number): void {
    const g = this.g;
    const pl = g.player;

    // ---- a boarding leap comes down: the cars are solid again
    if (pl.ghost && (pl.mode !== 'leap' || (pl.vel.y < 0 && pl.pos.y < this.landY + 0.75))) pl.ghost = false;

    // ---- who is aboard
    let on = pl.grounded ? this.under(pl.pos) : null;
    let how: 'side' | 'end' | null = null;
    if (on) {
      // boots squarely on a deck: the line to be held to
      this.toLocal(on, pl.pos, this.safe);
      this.safeOn = on;
      this.hopT -= dt;
      // (a hop leaves the car: nothing is underfoot until it lands)
      if (this.hopT <= 0 && this.hopAcross(on)) on = null;
      else this.holdToEdge(on, dt);
    } else if (this.riding && (how = this.railed(this.riding))) {
      // walked, rolled or was knocked over the side at speed: the roof keeps its rider (a jump still leaves).
      // Held to the edge, not stopped: they still go along it.
      on = this.riding;
      // (at an end with a stride on, the gap is taken after all)
      if (how === 'end' && this.hopT <= 0 && this.hopAcross(on, 'end')) on = null;
      // (and a step down on the same car is a step down: off a crate he was held up in the air, half a metre over the deck)
      else if (this.stepDown(on)) how = null;
    }
    if (on && how) {
      this.toLocal(on, pl.pos, _v);
      // (along an end as far as the deck goes and no further: past its corner he walked on over nothing)
      // (nor along a side further than the car is under them: off the engine's he walked on in the air, past her lamp)
      this.toWorld(on, how === 'side' ? _v.set(this.safe.x, this.safe.y, _v.z) : _v.set(heldAcross(_v.x, this.safe.x, this.deckOf(on)), this.safe.y, this.safe.z), _w);
      if (how === 'side') {
        const along = _v.z;
        if (this.under(_w) === on) this.safe.z = along;
        else this.toWorld(on, this.safe, _w);
      }
      pl.carry(_w.x, _w.y, _w.z, 0);
      pl.vel.y = 0;
      pl.impulse.set(0, 0, 0);
      pl.grounded = true;
    }
    // (on the ground beside her, or on a platform as high as a deck, he is nobody's rider, however close he stands)
    if (!on && pl.grounded && !this.g.physics.raycast(_v.set(pl.pos.x, pl.pos.y + 0.5, pl.pos.z), _down, 0.8, QUERY_WORLD_ONLY)) {
      // boots on a coupling, a ledge or a gap the ray fell through: go by where they stand
      for (const v of this.vehicles) {
        this.toLocal(v, pl.pos, _v);
        if (_v.y > 0.9 && _v.y < 5 && Math.abs(_v.x) < 1.75 && _v.z > v.rear - 0.35 && _v.z < v.front + 0.35) {
          on = v;
          // (hung on the lip of a deck by his side, boots over nothing: in with him)
          const d = this.speed < 3 ? undefined : v.model.decks.find((d) => Math.abs(d.y - _v.y) < 0.4 && _v.z > d.minZ && _v.z < d.maxZ && (_v.x > d.maxX || _v.x < d.minX));
          if (d) {
            this.toWorld(v, _v.setX(THREE.MathUtils.clamp(_v.x, d.minX, d.maxX) * 0.2 + _v.x * 0.8), _w);
            pl.carry(_w.x, _w.y, _w.z, 0);
          }
          break;
        }
      }
    }
    if (on) {
      if (this.riding !== on) {
        // any borrowed speed ends here; the deck carries us now
        pl.platformVel.set(0, 0, 0);
        if (!this.aboard) {
          this.aboard = true;
          if (!this.scripted) bus.emit('script', { key: 'train:boarded' });
        }
        this.riding = on;
      }
      this.airborneFrom = null;
    } else if (this.riding) {
      // stepped or jumped off: keep the train's speed until something else is underfoot
      if (!pl.grounded) {
        this.airborneFrom = this.riding;
        this.velocity(this.riding, pl.platformVel);
      }
      this.riding = null;
      if (this.driving) this.setDriving(false);
    } else if (this.airborneFrom) {
      if (pl.grounded) {
        // hit the dirt at speed: skid it off
        pl.impulse.add(pl.platformVel);
        pl.platformVel.set(0, 0, 0);
        this.airborneFrom = null;
        this.aboard = false;
        g.cam.shake(0.3);
        g.vfx.dust(pl.pos, 3);
      } else {
        this.velocity(this.airborneFrom, pl.platformVel);
        // (with Bess on the train a jump is over a barrel, and not a way off)
        const bess = g.trainFight?.bess;
        if (bess && !bess.dead && this.safeOn === this.airborneFrom && pl.mode === 'move') {
          this.toLocal(this.airborneFrom, pl.pos, _v);
          const deck = this.airborneFrom.model.decks.find((d) => Math.abs(d.y - this.safe.y) < 0.5 && _v.z > d.minZ && _v.z < d.maxZ);
          const x = deck && _v.y > this.safe.y - 0.4 ? overDeck(_v.x, deck) : _v.x;
          if (x !== _v.x) {
            this.toWorld(this.airborneFrom, _v.setX(x), _w);
            pl.carry(_w.x, pl.pos.y, _w.z, 0);
          }
        }
        // a jump off the end of a car that would come down short is given the stride it lacks
        if (this.safeOn === this.airborneFrom) this.hopAcross(this.airborneFrom, 'air');
      }
    }

    if ((this.returning === 'halt' || this.holds.has('halt')) && !this.wantsRider()) this.leaveHalt();
    this.hurryBack();

    // ---- the engineer
    let want = this.throttle;
    if (this.driving) {
      // she will not stop, but she will listen
      this.throttle = THREE.MathUtils.clamp(this.throttle + input.moveY * 9 * dt, 4, 27);
      want = this.throttle;
      if (input.pressed('attack') || input.pressed('skill1')) this.pull();
      if (input.pressed('dodge') || input.pressed('jump')) this.setDriving(false);
      // hold the drifter at the throttle, facing down the line
      const loco = this.loco;
      this.toWorld(loco, _v.set(0.55, loco.model.cab![1], loco.model.cab![2] + 0.35), _w);
      pl.carry(_w.x, pl.pos.y, _w.z, 0);
      pl.yaw = loco.yaw;
      pl.vel.set(0, pl.vel.y, 0);
    } else {
      // ease through the Halt so a body can step aboard from the platform
      const toHalt = this.wrap(this.haltS + 30 - this.s);
      const L = this.path.length;
      const near = Math.min(toHalt, L - toHalt + this.length * 0.5);
      const ahead = toHalt < 140 || L - toHalt < this.length + 20;
      // (one that comes back for its rider does not dawdle: it stops)
      if (ahead && this.returning !== 'halt') want = THREE.MathUtils.lerp(HALT_SPEED, CRUISE, THREE.MathUtils.smoothstep(near, 30, 140));
    }
    if (this.fixed >= 0 && !this.driving && !this.holds.has('underhalt') && !this.returning) this.speed = want = this.fixed;
    want = this.holds.speed ?? want;
    // Give Sato his chance to haul the rider back. If the hunt lets go
    // first, finish the lap and brake to the very same pair of doors.
    const stop = this.returning && !this.scripted && !this.holds.has('queen') ? this.wrap(this.backAt()[0] - this.s) : Infinity;
    if (stop < Infinity) want = Math.min(want, Math.sqrt(2 * HUNT.brake * 0.8 * stop));
    const acc = want > this.speed ? 1.6 : HUNT.brake;
    this.speed += THREE.MathUtils.clamp(want - this.speed, -acc * dt, acc * dt);
    const ds = Math.min(stop, this.speed * dt);
    const s0 = this.s;
    if (ds === stop) {
      this.s = this.backAt()[0];
      this.speed = 0;
      this.hold(this.returning ?? 'underhalt', 0);
      this.returning = null;
    } else this.s = this.wrap(this.s + ds);

    // ---- ask physics to move every car
    for (const v of this.vehicles) {
      this.place(v, this.s);
      // (a car far down the line: nothing can touch it. What is solid of it waits deep under the line, not where it was last near him)
      const away = v !== this.riding && !this.scripted && Math.hypot(v.tpos.x - pl.pos.x, v.tpos.z - pl.pos.z) > tier.solidCars;
      if (away && v.away) continue;
      v.away = away;
      _t3.x = v.tpos.x;
      _t3.y = v.tpos.y - (away ? 1000 : 0);
      _t3.z = v.tpos.z;
      v.body.setTranslation(_t3, false);
      v.body.setRotation(this.quat(v.tyaw), false);
    }
    // (the lens sweeps after this, from where he is now: physics.ts `lead`)
    const his = this.riding ?? this.airborneFrom;
    if (his && this.settled) g.physics.lead.subVectors(his.tpos, his.pos);
    else g.physics.lead.set(0, 0, 0);
    if (!this.settled) {
      // first frame: nothing to interpolate from
      this.settled = true;
      for (const v of this.vehicles) {
        v.pos.copy(v.tpos);
        v.yaw = v.tyaw;
      }
    }

    // ---- running gear
    const loco = this.loco;
    const dr = loco.model.drivers[0]!.r;
    this.wheel += ds / dr;
    const crank = loco.model.crank;
    for (const d of loco.model.drivers) d.mesh.rotation.x = this.wheel;
    const cy = Math.cos(this.wheel) * crank;
    const cz = Math.sin(this.wheel) * crank;
    loco.model.rods[0]!.position.set(0.93, dr + cy, 0.25 + cz);
    loco.model.rods[1]!.position.set(-0.93, dr - cz, 0.25 + cy);
    this.rolling.update(dt);

    // ---- smoke: four beats to a turn of the drivers, and a plume that hangs
    this.toWorld(loco, _v.set(...loco.model.stack!), _w);
    this.chuffAt -= ds;
    const hard = THREE.MathUtils.clamp((want - this.speed) / 3 + 0.5, 0.3, 1.2);
    const view = this.quiet ? Infinity : g.gfx.camera.position.distanceTo(_w);
    this.smokeT -= dt;
    if (ds > 0 && this.chuffAt <= 0 && view < 420) {
      this.chuffAt += (Math.PI * 2 * dr) / 4;
      const dark = g.world.rail.kindAt(this.s) === 'tunnel';
      // at speed the beats run together: cap the puffs so the plume stays a string of them
      if (this.smokeT <= 0) {
        this.smokeT = 0.085;
        stackPuff(g, _w, hard, dark);
      }
      // sparks in the dark of the tunnels
      if (dark) stackSparks(g.vfx, _w, loco.yaw);
    }
    // cylinder cocks: white steam low at the sides
    this.steamT -= dt;
    if (ds > 0 && this.steamT <= 0 && view < 120) {
      this.steamT = 0.11;
      const side = Math.sin(this.wheel) > 0 ? 1 : -1;
      this.toWorld(loco, _v.set(side * 1.45, 0.57, 4.3), _w);
      _d.set(Math.cos(loco.yaw) * side, 0.15, -Math.sin(loco.yaw) * side);
      steamJet(g.vfx, _w, _d);
    }

    // ---- lights
    const inBore = g.world.rail.kindAt(this.s + 8) === 'tunnel' ? 1 : 0;
    const bk = this.beam.uniforms.uK!;
    // seen from behind, down its own axis, the cone is only a glowing ring: fade it out
    this.toWorld(loco, _v.set(...loco.model.lamp!), _w);
    _d.subVectors(_w, g.gfx.camera.position).setY(0).normalize();
    const along = _d.x * Math.sin(loco.yaw) + _d.z * Math.cos(loco.yaw);
    const seen = 1 - 0.92 * THREE.MathUtils.smoothstep(along, 0.2, 0.85);
    bk.value += ((inBore ? 0.22 : 0.1) * seen - bk.value) * Math.min(1, dt * 4);
    this.toWorld(loco, _v.set(0, loco.model.lamp![1] - 0.6, loco.model.lamp![2] + 6.5), this.lamp.pos);
    this.fire.ttl = this.fire.life;
    // With the fire door open behind Bess, take the glow reflected off
    // the cab's upper corner. The off-centre light grazes her cap and
    // hair from behind. Use the grate's own slot, even on the phone.
    const tender = this.vehicles[1]!;
    const stoking = !this.quiet && g.trainFight?.bess?.frame?.node === tender.node && pl.pos.distanceToSquared(tender.pos) < 18 ** 2;
    this.fire.radius = stoking ? 7.1 : 1.65;
    this.fire.intensity = stoking ? 3.65 : 0.37;
    this.fire.flicker = stoking ? 0.11 : 0.32;
    this.fire.priority = stoking ? 1 : 0;
    if (stoking) this.toWorld(tender, _v.set(1.63, 5.06, 3.32), this.fire.pos);
    else this.toWorld(loco, _v.set(0, 2, -1.27), this.fire.pos);
    // the brakeman's lantern: under the rock, the car being ridden carries its own light, so a bore is walls
    // going by and not a black screen
    const car = this.riding;
    const under = !!car && g.terrain.heightAt(car.pos.x, car.pos.z) - car.pos.y > 10;
    this.lanternK += ((under ? 1 : 0) - this.lanternK) * Math.min(1, dt * 2.5);
    // (half a second under an overhang, 2 m from a face in close-up, and the whole picture was white)
    if (this.quiet) this.lanternK = 0;
    if (car && this.lanternK > 0.02) {
      // Keep the lamp below the 6.85 m crossbar, but well off the walk.
      // At 0.8 m above the coach it burnt a white patch into the timber.
      // (held for a set piece it is a small flame that lights who stands by it: at its full reach it dyed the walls,
      // the roof and a silver beast all one orange, and the warning on the roof was lost in it)
      this.lantern.radius = this.lanternAt ? 9 : 21;
      this.lantern.haloScale = this.lanternAt ? 1 : 0;
      this.lantern.color.setHex(this.lanternAt ? 0xffb060 : 0xe0b68a);
      if (this.lanternAt) this.lantern.pos.copy(this.lanternAt);
      else this.toWorld(car, _v.set(0, 5.93, 3.4), this.lantern.pos);
      this.lantern.intensity = this.lanternK * (this.lanternAt ? 1 : 1.32);
    } else this.lantern.pos.set(0, -9999, 0);

    // ---- sound (the wheels and the engine are src/audio/train.ts's: the bridge tells it where she is)
    this.toWorld(loco, _v.set(0, 2, 2), _w);
    for (let i = 0; i < this.whistleAt.length; i++) {
      const at = this.whistleAt[i]!;
      const d = this.wrap(at - s0);
      if (d <= ds + 0.001 && this.whistled !== i) {
        this.whistled = i;
        if (i === 0) this.lap++;
        this.calls(i, pl.pos);
      }
    }

    // ---- prompts ride with the cars: each anchor sits on the centreline abeam of the drifter
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i]!;
      const a = this.anchors[i]!;
      this.toLocal(v, pl.pos, _v);
      _v.x = 0;
      _v.z = THREE.MathUtils.clamp(_v.z, v.rear, v.front);
      this.toWorld(v, _v, _w);
      a.x = _w.x;
      a.z = _w.z;
      a.y = pl.pos.y;
    }
    this.toWorld(loco, _v.set(...loco.model.cab!), _w);
    this.cabPos.x = _w.x;
    this.cabPos.y = _w.y;
    this.cabPos.z = _w.z;

    // ---- anyone standing in her way
    this.struck = Math.max(0, this.struck - dt);
    if (!this.riding && !this.airborneFrom && pl.mode !== 'dead') {
      for (const v of this.vehicles) {
        this.toLocal(v, pl.pos, _v);
        // only someone down on the ballast: anyone higher is aboard or in the air over her
        if (_v.y < -1 || _v.y > 0.9 || Math.abs(_v.x) > 1.75) continue;
        if (_v.z < v.rear - 0.4 || _v.z > v.front + 0.5) continue;
        const side = _v.x >= 0 ? 1 : -1;
        const cs = Math.cos(v.yaw);
        const sn = Math.sin(v.yaw);
        if (v === loco && _v.z > v.front - 2.2) {
          if (this.struck <= 0 && pl.iframes <= 0) {
            this.struck = 1.2;
            g.state.damage(Math.round(g.state.maxHp * 0.25), 'train');
            // thrown clear to the side, never carried along on the pilot
            const fwd = this.speed * 0.7 + 2;
            pl.launch(sn * fwd + cs * side * 8, 6.5, cs * fwd - sn * side * 8, 0.7);
            pl.iframes = 1.2;
            g.cam.shake(1);
            g.hitstop(0.09);
            g.sound.cue('hit_heavy', pl.pos);
          }
        } else {
          // brushed by the side of a car: shouldered clear
          const push = (1.9 - Math.abs(_v.x)) * 26;
          pl.impulse.x += cs * side * push * dt * 6;
          pl.impulse.z += -sn * side * push * dt * 6;
        }
        break;
      }
    }
  }
}
