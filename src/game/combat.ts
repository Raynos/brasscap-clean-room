// The drifter's hands: blade combos in third person, guns in first person
// with a proper view model, skills, dynamite, dying and getting back up.
import { RIVER_Y } from '../world/layout';
import { askew, BUFFER, closeSpeed, contactOf, FINISH, gunHold, HEAVY, heavyMult, HIT_AT, REPRIEVE } from './blows-logic';
import * as THREE from 'three';
import { often } from './frames';
import { disposeTree } from '../render/dispose';
import { castsDynamic } from '../render/shadows';
import { bus } from '../core/events';
import { Rng } from '../core/noise';
import { mixCol } from '../chars/build';
import { clipDuration, type Carry } from '../chars/humanAnim';
import { B } from '../chars/humanoid';
import { buildWeapon, stowOnBack, type WeaponModel } from '../chars/weapons';
import { fittings } from './extras/fittings';
import { input } from '../input';
import { atmo } from '../render/atmosphere';
import { hand } from '../render/lit';
import { lieYaw } from './camera-logic';
import { POIS } from '../world/pois';
import { strikeSurface } from './vfx-surface';
import { DYNAMITE_ITEM, SKILLS } from './data';
import type { SkillDef, WeaponClass, WeaponDef } from './defs';
import type { Game, System } from './game';
import type { HitInfo } from './mobs/mobs';
import type { Mob } from './mobs/mob';
import { COMBO_CHAIN, playerHit, reloadSeconds, TRIGGER_REPEAT } from './rules';
import { Trail } from './vfx';
import { AutoFire } from './auto-fire';
import { Climb, DRAW, DRUM_BEATS, drumPhase, planReload, reloadLength, roundsIn, type DrumTime, type Reload } from './hands-logic';
import { GunCycle } from './gun-cycle';
import { Viewmodel } from './viewmodel';
import { BodyDraw } from './body-draw';
import { CROWE_LEDGE, UNDERHALT_STRIP, wakesAtCrowe, wakesAtUnderhalt } from './rpg/logic';
import { wakePost } from './rpg/posts';
import { windowHeight } from '../ui/window-size';

const SKILL: Record<string, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
const DEG = Math.PI / 180;
const MELEE_CLIPS: Partial<Record<WeaponClass, string[]>> = {
  knife: ['slash_1', 'slash_2', 'stab_1'],
  hatchet: ['slash_1', 'slash_2', 'slash_3'],
  sabre: ['slash_1', 'slash_2', 'slash_3'],
  pick: ['heavy_1', 'heavy_2'],
  maul: ['heavy_1', 'slam'],
};
/** The clip a held blow comes down with, and a finisher. */
const HEAVY_CLIP: Partial<Record<WeaponClass, string>> = { knife: 'slash_3', hatchet: 'slash_3', sabre: 'slash_3', pick: 'heavy_1', maul: 'slam' };
const CARRY: Partial<Record<WeaponClass, Carry>> = { knife: 'blade', sabre: 'blade', hatchet: 'blade', pick: 'heavy', maul: 'heavy', revolvers: 'pistol', lever: 'rifle', coachgun: 'rifle', buffalo: 'rifle', crank: 'rifle' };
/** Degrees a gun that goes on by itself can climb: by then it is leaning on its own weight. */
const CLIMBS = 5;
/** The turn a new drum gets, in rounds: once round with the crank. */
const WIND = 4;

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _aimD = new THREE.Vector3();
const _aimO = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _hit: HitInfo = { mob: null as unknown as Mob, dist: 0, point: new THREE.Vector3(), head: false };
const _mobs: Mob[] = [];
const UP = new THREE.Vector3(0, 1, 0);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// ====================================================================== dead eye's marks

interface Mark {
  mob: Mob;
  /** Where on them, in their own frame. */
  at: THREE.Vector3;
  head: boolean;
}

/** One of Dead Eye's crosses. */
export function eyeCross(): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  // two bars, crossed
  const p: number[] = [];
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const q = (x: number, y: number) => p.push(x * c - y * s, x * s + y * c, 0);
    q(-1, -0.17), q(1, -0.17), q(1, 0.17), q(-1, -0.17), q(1, 0.17), q(-1, 0.17);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.12, 0.06), depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide }));
  m.renderOrder = 30;
  m.frustumCulled = false;
  return m;
}

/** Red crosses hung on the marked, the same size on the glass however far off. */
class EyeMarks {
  private mesh: THREE.Mesh[] = [];
  constructor(private scene: THREE.Scene) {}

  show(at: readonly THREE.Vector3[], cam: THREE.PerspectiveCamera): void {
    while (this.mesh.length < at.length) {
      const m = eyeCross();
      this.scene.add(m);
      this.mesh.push(m);
    }
    this.mesh.forEach((m, i) => {
      m.visible = i < at.length;
      if (!m.visible) return;
      m.position.copy(at[i]!);
      m.quaternion.copy(cam.quaternion);
      m.scale.setScalar(0.016 * cam.position.distanceTo(at[i]!));
    });
  }
}

// ====================================================================== combat

type Stance = 'melee' | 'gun';
/** What brings a put-by weapon back to the hand. */
const TAKE_OUT = ['attack', 'melee', 'ranged', 'holster', 'skill1', 'skill2'] as const;

/** A thing that is no foe, and answers a blow or a ball: a plate of brass on a car's roof. */
export interface Gong {
  pos: THREE.Vector3;
  radius: number;
  struck: () => void;
  /** How far behind its own face its middle lies (m), for one that is solid: a bullet stops at the face. */
  deep?: number;
}

export class Combat implements System {
  /** By whoever hung them, who takes them down again. */
  readonly gongs = new Map<object, Gong>();
  stance: Stance = 'melee';
  /** Hands empty: put by for a talk or a scene, out again at the first press that wants a weapon. */
  private empty = false;
  private gunSlot: 'ranged' | 'ranged2' = 'ranged';
  private rng = new Rng(4242);
  private rand = { next: () => this.rng.next() };
  // --- hands (third person body)
  private held: WeaponModel | null = null;
  private heldId = '';
  private trail: Trail;
  // --- melee
  private swinging = false;
  private swingI = 0;
  private swingT = 0;
  private swingDur = 0.4;
  private swingHit = 0.2;
  private didHit = false;
  private queued = false;
  private comboT = 0;
  private armedT = 0;
  /** Who the swing under way is meant for, how it stands off them, and what it is worth if not an ordinary one. */
  private mark: Mob | null = null;
  private standOff = 0.8;
  private skew = 0;
  private special: { mult: number; stagger: number; finish: boolean } | null = null;
  /** The button: seconds it has been down, seconds since it last went down, and a press kept from when the hands were busy. */
  private heldFor = 0;
  private sincePress = 9;
  private kept = 0;
  private keptSkill = { i: -1, t: 0 };
  /** A heavy blow drawn back: seconds so far. */
  private drawn = -1;
  /** An answer to a dodge or a parry: this long to use it. */
  private counterT = 0;
  // --- guns
  private vm: Viewmodel;
  private readonly cycle = new GunCycle();
  private clips: Record<string, number> = {};
  /** Every chamber full, and whatever was being loaded is home: a contest begins. */
  refill(): void {
    this.clips = {};
    this.loading = null;
  }
  private fireCd = 0;
  private bloom = 0;
  /** A reload under way: the plan of it, seconds into it, and rounds already home. */
  private loading: { plan: Reload; t: number; home: number; from: number; hang?: [number, number] } | null = null;
  private change: DrumTime = { hand: 0, lift: 0, twist: 0, held: false, crank: 1, wind: 0 };
  private climb = new Climb();
  private adsOn = false;
  private aimNext = false;
  private snapT = 0;
  private assist: Mob | null = null;
  // --- skills & tools
  private cds: Record<string, number> = {};
  private nextShot: { mult: number; pierce: number; crit: number; slug: boolean; walls: number; stagger?: number; push: number; reach: number } | null = null;
  private rapidT = 0;
  private steadyT = 0;
  /** (`row`: who it is shared out between, left to right, and how many it began with; with nobody there it is swept across.) */
  private burst: { n: number; t: number; interval: number; spread: number; mult: number; row?: { of: number; foes: Mob[]; arc: number; gun: WeaponDef } } | null = null;
  /** The works of the gun in hand, if it goes on by itself, whose they are, and whether the feet are slowed for it. */
  private works: AutoFire | null = null;
  private worksOf = '';
  /** Was it firing, and how fast was it turning, a frame ago? */
  private wound = false;
  private spun = 0;
  private slowed = false;
  /** Feet planted: seconds left. */
  private digT = 0;
  private multi: { n: number; t: number; interval: number; radius: number; mult: number; clip: string; pierceArmor?: number; on?: (m: Mob, damage: number) => void } | null = null;
  private dash: { t: number; dur: number; speed: number; mult: number; stagger: number; hit: boolean; on?: (m: Mob, damage: number) => void } | null = null;
  private throwCd = 0;
  /** Things that happen a moment from now, on the game's clock (they were setTimeout, and went off in a pause). */
  private soon: { t: number; run: () => void }[] = [];
  /** Dead Eye: real seconds left to mark, the marks made, and the shots being let go. */
  private eye: { left: number; marks: Mark[]; same: number; last: Mob | null; firing: boolean; next: number; mult: number; max: number } | null = null;
  private eyeMarks: EyeMarks;
  /** Hands and a gun as the lens sees them, for samples.ts. */
  readonly handSample: () => THREE.Object3D;
  /** Hatchets lying where they struck. */
  private stuck: { pos: THREE.Vector3; mob: Mob | null; at: THREE.Vector3; mesh: THREE.Object3D; t: number; reach: number }[] = [];
  /** A lit stick in the hand: seconds held, and how many sticks it has become. */
  private cook: { t: number; sticks: number; def: WeaponDef; range?: { sticks: number } } | null = null;
  // --- life
  private deadT = -1;
  /** The trigger is to be let go before it fires again. */
  private letGo = false;
  private outT = 0;
  private regen = 0;

  constructor(private game: Game) {
    const g = game;
    g.gfx.scene.add(g.gfx.camera);
    const look = g.player.human.look;
    // (gloves are dulled toward a grey-brown: saddle leather lit a hand from the eye came out orange,
    // where on the body his hands are near black)
    const arms = [look.coat && look.coat !== 'none' && look.coat !== 'vest' ? (look.coatCol ?? look.shirt) : look.shirt, look.gloves !== undefined ? mixCol(look.gloves, 0x332d2a, 0.65) : look.skin, g.player.human] as const;
    this.vm = new Viewmodel(g.gfx.camera, ...arms);
    g.cam.hands = this.vm.root;
    g.cam.brass = g.vfx?.spent ?? null;
    this.handSample = () => {
      const at = new THREE.Object3D();
      new Viewmodel(at, ...arms).set('revolvers');
      return at;
    };
    this.trail = new Trail(g.gfx.scene);
    this.eyeMarks = new EyeMarks(g.gfx.scene);
    // what the fight leaves on the ground (scuffs, holes, prints: vfx.ts) lies on whatever is solid under it
    g.vfx.ground = (x, y, z) => g.physics.groundY(x, y + 0.5, z, 4);
    bus.on('player:step', ({ speed }) => {
      const pl = g.player;
      // prints in the dirt, at more than a stroll: not on boards, not on a floor laid over the mesa, not in the river
      if (speed < 2 || pl.pos.y < RIVER_Y || Math.abs(g.terrain.heightAt(pl.pos.x, pl.pos.z) - pl.pos.y) > 0.25) return;
      g.vfx.print(pl.pos, pl.yaw, pl.anim.stepped === 1);
    });
    bus.on('player:died', () => this.onDeath());
    bus.on('mount:changed', ({ mounted }) => {
      // The first weapon input draws again via TAKE_OUT below.
      if (mounted && this.stance === 'melee' && !this.swinging && this.drawn < 0 && !this.dash && !this.multi) this.putAway();
    });
    bus.on('item:equipped', () => this.refreshHands(true));
    this.bodyDraw = new BodyDraw(g.player.human, g.player.anim);
    this.refreshHands(true);
  }

  // ---------------------------------------------------------------- loadout
  private melee(): WeaponDef | undefined {
    return this.game.state.weapon('melee');
  }
  /** They own a gun, and have it on them. */
  get armed(): boolean {
    return !!this.gun();
  }
  private gun(): WeaponDef | undefined {
    const s = this.game.state;
    return s.weapon(this.gunSlot) ?? s.weapon('ranged') ?? s.weapon('ranged2');
  }
  get current(): WeaponDef | undefined {
    if (this.empty) return undefined;
    return this.stance === 'gun' ? this.gun() : this.melee();
  }

  /** The body's own draw, and the blade put by while it lasts. */
  bodyDraw!: BodyDraw;
  private blade: WeaponModel | null = null;
  /** The left revolver of a pair, when the body is what is seen aiming (`?aim=third`). */
  private pair: WeaponModel | null = null;

  /** Lay a blade by: a long-hafted one in the off hand, a short one through the belt behind the holster. */
  private layBy(m: WeaponModel): void {
    const h = this.game.player.human;
    if (m.twoHanded) {
      h.sockets.handL.add(m.mesh);
      m.mesh.position.set(0, 0, 0);
      m.mesh.rotation.set(0, 0, 0);
    } else {
      h.rig.bones[B.hips]!.add(m.mesh);
      m.mesh.position.set(-0.17, 0.02, -0.1);
      m.mesh.rotation.set(1.85, 0, 0);
    }
  }

  private dropBlade(): void {
    if (!this.blade) return;
    disposeTree(this.blade.mesh, []);
    this.blade = null;
  }

  /** The body draws (or puts up) the gun while the view goes in (or comes out). */
  private drawBody(to: Stance, was: WeaponDef | undefined): void {
    const pl = this.game.player;
    const w = this.current;
    if (to === 'gun') {
      if (!this.held) return;
      if (was) {
        this.blade = buildWeapon(was.cls, undefined, 0, was);
        this.blade.mesh.layers.mask = pl.human.root.layers.mask;
        this.layBy(this.blade);
      }
      this.bodyDraw.draw(this.held);
      return;
    }
    if (!was) return;
    const gun = buildWeapon(was.cls, undefined, fittings(was), was);
    gun.mesh.layers.mask = pl.human.root.layers.mask;
    const slung = was.cls !== 'revolvers' ? pl.human.stowed : undefined;
    if (slung) slung.mesh.visible = false;
    if (this.held) this.layBy(this.held);
    pl.anim.weapon = null;
    pl.anim.carry = 'none';
    this.bodyDraw.away(gun, () => {
      disposeTree(gun.mesh, []);
      if (slung) slung.mesh.visible = true;
      if (!this.held) return;
      pl.human.sockets.handR.add(this.held.mesh);
      this.held.mesh.position.set(0, 0, 0);
      this.held.mesh.rotation.set(0, 0, 0);
      pl.anim.weapon = this.held;
      pl.anim.carry = w ? (CARRY[w.cls] ?? 'none') : 'none';
      this.trail.reset(pl.pos);
    });
  }

  /** Whatever was running is let go of, and the feet are free. */
  private stopWorks(): void {
    this.works?.stop();
    this.digT = 0;
    this.vm.swing = 0;
    this.wound = false;
    this.spun = 0;
    if (this.slowed) this.game.player.moveScale = 1;
    this.slowed = false;
  }

  /** Put the right model in the body's hand. */
  private refreshHands(force = false): void {
    const g = this.game;
    const w = this.current;
    const id = w ? w.id : '';
    if (!force && id === this.heldId) return;
    this.heldId = id;
    const pl = g.player;
    this.stopWorks();
    this.bodyDraw.finish();
    this.dropBlade();
    if (this.held) {
      disposeTree(this.held.mesh, []);
      this.held = null;
    }
    if (w) {
      this.held = buildWeapon(w.cls, undefined, fittings(w), w);
      castsDynamic(this.held.mesh);
      pl.human.sockets.handR.add(this.held.mesh);
      // The camera hides the live hierarchy. The original skin may already be detached.
      this.held.mesh.traverse((o) => o.layers.mask = pl.human.root.layers.mask);
    }
    if (this.pair) {
      disposeTree(this.pair.mesh, []);
      this.pair = null;
    }
    if (g.cam.third && w?.cls === 'revolvers') {
      this.pair = buildWeapon(w.cls, undefined, fittings(w), w);
      pl.human.sockets.handL.add(this.pair.mesh);
      this.pair.mesh.layers.mask = pl.human.root.layers.mask;
    }
    pl.anim.off = this.pair;
    pl.anim.weapon = this.held;
    pl.anim.carry = w ? (CARRY[w.cls] ?? 'none') : 'none';
    // what is not in hand is worn: revolvers in the holsters (empty if none are owned), a long gun slung on the back
    const guns = [g.state.weapon('ranged'), g.state.weapon('ranged2')];
    pl.anim.gunsOut = !guns.some((x) => x?.cls === 'revolvers') ? 2 : w?.cls === 'revolvers' ? 1 : 0;
    const slung = guns.find((x) => x && x !== w && x.cls !== 'revolvers');
    stowOnBack(pl.human, slung ? slung.cls : null, fittings(slung), slung);
    // (the gun that comes out next waits with its hands on it: made in the frame of the draw they cost it 28 ms)
    const next = this.stance === 'gun' ? w : guns[0];
    this.vm.set(next?.cls ?? null, fittings(next), next);
    if (this.stance !== 'gun') this.vm.set(null);
    this.cycle.equip(this.held);
    if (this.held) this.trail.reset(pl.pos);
  }

  /** Weapons away, for company. */
  putAway(): void {
    if (this.empty) return;
    if (this.stance === 'gun') return this.setStance('melee', true);
    this.endSwing();
    this.empty = true;
    this.refreshHands(true);
  }

  /** What a boss's own shot has put in his hands (boss-stage.ts): nothing, or a revolver in the right one, whatever he owns. */
  private lent: 'bare' | 'iron' | null = null;
  private loan: WeaponModel | null = null;
  /** Null gives his hands back to him. */
  lend(what: 'bare' | 'iron' | null): void {
    if (what === this.lent) return;
    const pl = this.game.player;
    if (this.loan) {
      disposeTree(this.loan.mesh, []);
      this.loan = null;
    }
    if (what && !this.lent) {
      if (this.stance === 'gun') this.setStance('melee');
      this.endSwing();
      this.endEye();
      this.burst = null;
    }
    this.lent = what;
    this.refreshHands(true);
    if (!what) return;
    if (this.held) this.held.mesh.visible = false;
    pl.anim.weapon = null;
    pl.anim.carry = 'none';
    if (what === 'bare') return;
    const own = this.gun();
    const w = own?.cls === 'revolvers' ? own : undefined;
    this.loan = buildWeapon('revolvers', undefined, fittings(w), w);
    castsDynamic(this.loan.mesh);
    this.loan.mesh.traverse((o) => (o.layers.mask = pl.human.root.layers.mask));
    pl.human.sockets.handR.add(this.loan.mesh);
    pl.anim.weapon = this.loan;
    pl.anim.carry = 'pistol';
    pl.anim.gunsOut = 1;
  }

  setStance(s: Stance, empty = false): void {
    if (s === 'gun' && !this.gun()) {
      bus.emit('toast', { text: 'No gun. Fitch the gunsmith sells them.', kind: 'warn' });
      s = 'melee';
    }
    if (s === this.stance) return;
    const was = this.current;
    this.empty = empty;
    this.stance = s;
    this.assist = null;
    this.endSwing();
    this.endEye();
    this.loading = null;
    this.climb.clear();
    this.vm.cancelReload();
    this.adsOn = this.aimNext = false;
    this.burst = null;
    bus.emit('sfx', { name: s === 'gun' ? 'draw' : 'holster' });
    this.refreshHands(true);
    this.drawBody(s, was);
  }

  // ---------------------------------------------------------------- frame
  update(dt: number): void {
    // Ray and arc results are scratch space. Aim is recomputed by updateGun.
    _hit.mob = null as unknown as Mob;
    _mobs.length = 0;
    this.assist = null;
    const g = this.game;
    const pl = g.player;
    const st = g.state;
    const cam = g.cam;
    const hud = g.hud;

    pl.anim.loading.weight = 0;
    if (this.deadT >= 0) {
      this.deadT += dt / Math.max(0.2, g.slowmo);
      this.vm.update(dt, { on: false, ads: 0, speed: 0, lookX: 0, lookY: 0, sprint: false, air: false });
      if (this.deadT > 3.4) this.respawn();
      return;
    }
    for (const k in this.cds) if (this.cds[k]! > 0) this.cds[k] = this.cds[k]! - dt;
    this.fireCd -= dt;
    this.throwCd -= dt;
    this.counterT -= dt;
    this.rapidT -= dt;
    this.steadyT -= dt;
    this.digT -= dt;
    this.bloom = Math.max(0, this.bloom - dt * (4 + this.bloom * 2.5));
    for (let i = this.soon.length - 1; i >= 0; i--) {
      const q = this.soon[i]!;
      if ((q.t -= dt) > 0) continue;
      this.soon.splice(i, 1);
      q.run();
    }
    this.updateStuck(dt);

    if (this.lent) {
      cam.fpTarget = 0;
      cam.adsTarget = 0;
      pl.strafe = false;
      pl.anim.aim = 0;
      this.vm.update(dt, { on: false, ads: 0, speed: 0, lookX: 0, lookY: 0, sprint: false, air: false });
      this.trail.on = false;
      this.trail.update(dt, _a, _a);
      return;
    }

    const busy = pl.mode === 'roll' || pl.mode === 'dead' || pl.rising > 0;
    // in the saddle blades swing and skills work; at a train's throttle they do not
    const riding = pl.mode === 'ride' && !g.horse?.mounted;
    // a roll does not wait for a gun to be seated; and once it is out the blade laid by is out of the way
    if (busy) this.bodyDraw.finish();
    if (this.blade && !this.bodyDraw.busy) this.dropBlade();
    // ---- stance switches
    if (this.empty && TAKE_OUT.some((a) => input.pressed(a))) {
      this.empty = false;
      this.refreshHands(true);
    }
    if (input.pressed('holster')) this.setStance(this.stance === 'gun' ? 'melee' : 'gun', this.stance === 'gun' && !!g.horse?.mounted);
    if (input.pressed('melee')) this.setStance('melee');
    if (input.pressed('ranged')) {
      if (this.stance !== 'gun') this.setStance('gun');
      else if (st.weapon('ranged') && st.weapon('ranged2')) {
        this.gunSlot = this.gunSlot === 'ranged' ? 'ranged2' : 'ranged';
        this.loading = null;
        this.refreshHands(true);
        this.vm.draw();
        if (this.held) this.bodyDraw.draw(this.held);
      }
    }
    if (this.stance === 'gun' && !this.gun()) this.setStance('melee');

    const w = this.current;
    const gunOut = this.stance === 'gun' && !!w;
    cam.fpTarget = gunOut ? 1 : 0;
    pl.strafe = gunOut;

    if (gunOut && w) this.updateGun(dt, w, busy);
    else {
      cam.adsTarget = 0;
      this.adsOn = this.aimNext = false;
      input.setLookScale(1);
      if (w && !riding) this.updateMelee(dt, w, busy);
    }
    this.updateSkills(dt, w, busy || riding);
    this.updateTools(dt, busy);

    // (the body in first person, or with the lens close to him, is hidden or faded by the camera
    // itself, after it has placed the lens this frame: CameraRig.showHero)
    if (gunOut) {
      if (this.loading) {
        const {t,plan} = this.loading;
        pl.anim.loading.set(t,plan.open,plan.each,reloadLength(plan),plan.close);
        pl.anim.loading.drum = w.cls === 'crank' ? drumPhase(plan, t, this.change) : null;
      }
      pl.anim.aim = 1;
      pl.anim.aimPitch = cam.pitch;
      pl.anim.aimYaw = 0;
      if (this.pair) {
        // (it leaves its holster as the hand closes on it)
        const out = this.vm.drawn > DRAW.grip / 60 && pl.anim.loading.weight < .8;
        this.pair.mesh.visible = out;
        pl.anim.gunsOut = out ? 2 : 1;
      }
    } else if (!this.swinging) pl.anim.aim = 0;
    this.vm.update(dt, { on: gunOut && !busy, seen: !cam.third, ads: cam.ads, speed: pl.speed, lookX: input.lookX, lookY: input.lookY, sprint: false, air: !pl.grounded, tanY: Math.tan((g.gfx.camera.fov * DEG) / 2), aspect: g.gfx.camera.aspect, far: this.markFar(dt) });
    if (gunOut) {
      // (in a filmed shot the lens is not their eye: a pair still being loaded let its empty cases out before it)
      this.cycle.update(dt, this.vm, g.vfx, g.gfx.camera, cam.third || cam.filmed, cam.ads, this.pair, this.loading);
      // light the hands as the head is lit: in the sun unless something stands between the eye and it
      const cg = g.gfx.camera;
      const sunDir = atmo.uSunDir.value;
      const lit = g.physics.raycast(_a.copy(cg.position).addScaledVector(sunDir, 0.6), sunDir, 160) ? 0 : 1;
      hand.sun.value += (lit - hand.sun.value) * Math.min(1, dt * 8);
      hand.key.value.set(-0.45, 0.7, 0.55).applyQuaternion(cg.quaternion).normalize();
    }

    // ---- blade trail
    if (this.held && !this.held.ranged) {
      const mw = this.held.mesh.matrixWorld;
      const u = this.swingT / this.swingDur;
      this.trail.on = (this.swinging && u > 0.22 && u < 0.72) || !!this.multi || (!!this.dash && this.dash.t > 0.05);
      this.trail.update(dt, _a.copy(this.held.base).applyMatrix4(mw), _b.copy(this.held.tip).applyMatrix4(mw), g.gfx.camera.position, pl.pos);
    } else {
      this.trail.on = false;
      this.trail.update(dt, _a, _a);
    }

    // ---- breather out of combat
    if (g.mobs.inCombat > 0) this.outT = 0;
    else {
      this.outT += dt;
      if (this.outT > 5 && st.hp < st.maxHp) {
        this.regen += st.maxHp * 0.07 * dt;
        if (this.regen >= 1) {
          const n = Math.floor(this.regen);
          this.regen -= n;
          st.save.hp = Math.min(st.maxHp, st.hp + n);
        }
      }
    }

    // ---- HUD
    const skills = w?.skills ?? [];
    for (let i = 0; i < 2; i++) {
      const name = i === 0 ? 'skill1' : 'skill2';
      const id = skills[i];
      hud.skill(name, id);
      if (!id) continue;
      const def = SKILL[id];
      const left = Math.max(0, this.cds[id] ?? 0);
      hud.cooldown(name, def ? left / def.cooldown : 0, left);
    }
    hud.show('holster', !!st.weapon('ranged') || !!st.weapon('ranged2'));
    hud.setIcon('holster', this.stance === 'gun' ? 'melee' : 'ranged');
    hud.show('swap', !!st.weapon('ranged') && !!st.weapon('ranged2'));
    const tonic = st.bestTonic();
    hud.count('heal', tonic ? st.inv.count(tonic) : 0);
    const thrown = st.weapon('thrown');
    hud.show('dynamite', !!thrown);
    if (thrown) hud.count('dynamite', g.extras?.activities?.powder?.sticks ?? st.inv.count(DYNAMITE_ITEM));
    hud.show('lariat', !!st.weapon('tool'));
    hud.show('mount', !!g.horse?.owned);
    hud.cooldown('dodge', pl.stamina >= 1 ? 0 : 1 - (pl.stamina % 1), 0);
  }

  // ================================================================ melee
  private endSwing(): void {
    this.mark = null;
    const pl = this.game.player;
    if (this.drawn >= 0) {
      this.drawn = -1;
      pl.anim.stopAll();
      if (pl.mode === 'action') pl.mode = 'move';
      pl.moveScale = 1;
    }
    this.special = null;
    if (this.swinging || this.multi || this.dash) {
      this.swinging = false;
      pl.lunge = 0;
      this.multi = null;
      this.dash = null;
      if (pl.mode === 'action') pl.mode = 'move';
      pl.moveScale = 1;
    }
  }

  /** Pick who a swing is meant for and turn to face them. */
  private faceTarget(reach: number): Mob | null {
    const g = this.game;
    const pl = g.player;
    const mag = Math.hypot(input.moveX, input.moveY);
    let want = pl.yaw;
    if (mag > 0.3) {
      const fx = Math.sin(g.cam.yaw);
      const fz = Math.cos(g.cam.yaw);
      want = Math.atan2(fx * input.moveY - fz * input.moveX, fz * input.moveY + fx * input.moveX);
    }
    const m = g.mobs.nearest(pl.pos, reach + 4.5, want, 150) ?? g.mobs.nearest(pl.pos, reach + 1.5);
    if (m) pl.yaw = Math.atan2(m.wpos.x - pl.pos.x, m.wpos.z - pl.pos.z);
    else if (mag > 0.3) pl.yaw = want;
    return m;
  }

  private startSwing(w: WeaponDef): void {
    this.bodyDraw.finish();
    const g = this.game;
    const pl = g.player;
    const clips = MELEE_CLIPS[w.cls] ?? MELEE_CLIPS.knife!;
    const times = w.swingTimes ?? [0.4];
    const i = this.comboT > 0 ? this.swingI % times.length : 0;
    this.swingI = i;
    const clip = clips[i % clips.length]!;
    this.swingDur = times[i]!;
    this.swingT = 0;
    this.swingHit = (HIT_AT[clip] ?? 0.45) * this.swingDur;
    this.didHit = false;
    this.swinging = true;
    this.queued = false;
    this.armedT = 10;
    this.aimSwing(w, clip);
    pl.anim.play(clip, { speed: clipDuration(clip) / this.swingDur });
    bus.emit('sfx', { name: w.cls === 'maul' || w.cls === 'pick' ? 'swing_heavy' : 'swing' });
  }

  /** Turn to whoever a swing is for, and set off to be the blade's length from them when it lands (`stepIn`). */
  private aimSwing(w: WeaponDef, clip: string, at?: Mob): void {
    const pl = this.game.player;
    this.mark = at ?? this.faceTarget(w.reach ?? 2);
    this.standOff = contactOf(w.cls, clip);
    this.skew = askew(clip);
    if (pl.mode === 'ride') return;
    if (!this.mark) pl.lunge = 5;
    pl.mode = 'action';
    pl.moveScale = 0.12;
  }

  /** Steer the last of the way: the blow lands on them, not short of them and not through them. */
  private stepIn(): void {
    if (this.didHit) return;
    const pl = this.game.player;
    // (one who has come into reach since it was begun will do)
    const m = (this.mark ??= this.game.mobs.nearest(pl.pos, 3, pl.yaw, 120));
    if (!m || m.dead || m.burrowed || pl.mode === 'ride') return;
    const dx = m.wpos.x - pl.pos.x;
    const dz = m.wpos.z - pl.pos.z;
    const gap = Math.hypot(dx, dz) - m.radius;
    if (gap - this.standOff > 3) return;
    pl.yaw = Math.atan2(dx, dz) - this.skew;
    pl.lunge = closeSpeed(gap, this.standOff, this.swingHit - this.swingT, 14);
  }

  /** Everything in the arc takes the blow. Returns how many were struck. */
  private strike(w: WeaponDef, mult: number, o: { reach?: number; arc?: number; stagger?: number; radius?: number; pierceArmor?: number; on?: (m: Mob, damage: number) => void; finish?: Mob } = {}): number {
    const g = this.game;
    const pl = g.player;
    const st = g.state;
    const reach = o.reach ?? w.reach ?? 2;
    const list = o.radius ? g.mobs.inRadius(pl.center(_a), o.radius, _mobs) : g.mobs.inArc(pl.pos, pl.yaw, reach + 0.25, (o.arc ?? w.arc ?? 90) + 20, _mobs);
    for (const q of [...this.gongs.values()]) {
      const dx = q.pos.x - pl.pos.x;
      const dz = q.pos.z - pl.pos.z;
      const far = Math.hypot(dx, dz);
      if (far - q.radius > (o.radius ?? reach + 0.25) || Math.abs(q.pos.y - pl.pos.y - 1) > 1.4) continue;
      const off = Math.atan2(dx, dz) - pl.yaw;
      if (o.radius || far < 0.7 || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < (((o.arc ?? w.arc ?? 90) + 40) / 2) * DEG) q.struck();
    }
    let n = 0;
    let crit = false;
    let kill = false;
    // (the answer to a parry or a dodge made at the last instant)
    const answer = this.counterT > 0 && list.length > 0;
    if (answer) this.counterT = 0;
    for (const m of [...list]) {
      if (!m.targetable) continue;
      const end = o.finish === m;
      const worth = (end ? (m.def.boss ? FINISH.boss : FINISH.common) : mult) * (answer ? REPRIEVE.mult : 1);
      const r = playerHit({ weapon: w, level: st.level, targetLevel: m.level, power: st.power, critBonus: st.crit + (answer || end ? 1 : 0), swingMult: worth, rng: this.rand });
      _dir.set(m.wpos.x - pl.pos.x, 0, m.wpos.z - pl.pos.z).normalize();
      m.center(_b);
      this.touch(m, _b);
      if (g.mobs.damage(m, r.damage, { crit: r.crit, stagger: o.stagger ?? w.stagger, staggerMult: mult, dir: _dir.clone(), point: _b.clone(), kind: 'melee', pierceArmor: o.pierceArmor, finish: end, flat: end, blunt: w.cls === 'maul' })) kill = true;
      else o.on?.(m, r.damage);
      crit ||= r.crit;
      n++;
    }
    if (n) {
      const heavy = (o.stagger ?? w.stagger) * Math.min(1.6, mult);
      g.hitstop(0.04 + heavy * 0.07 + (crit ? 0.03 : 0) + (kill ? 0.04 : 0));
      g.cam.shake(0.14 + heavy * 0.32);
      g.cam.fovPunch = 1 + heavy * 2;
      bus.emit('sfx', { name: heavy > 0.5 ? 'hit_heavy' : 'hit_blade' });
    }
    return n;
  }

  /** The point of a body the blade is on: from the nearest of the blade's edge to the nearest of them. */
  private touch(m: Mob, out: THREE.Vector3): THREE.Vector3 {
    const pl = this.game.player;
    const y1 = m.wpos.y + m.height * 0.92;
    if (this.held && !this.held.ranged) {
      const mw = this.held.mesh.matrixWorld;
      _c.copy(this.held.base).applyMatrix4(mw);
      _d.copy(this.held.tip).applyMatrix4(mw).sub(_c);
      // along the edge to where it passes nearest their middle
      const l2 = _d.x * _d.x + _d.z * _d.z;
      const t = l2 > 1e-6 ? THREE.MathUtils.clamp(((m.wpos.x - _c.x) * _d.x + (m.wpos.z - _c.z) * _d.z) / l2, 0, 1) : 1;
      out.copy(_c).addScaledVector(_d, t);
    } else out.copy(pl.pos).setY(pl.pos.y + 1.2);
    const y = THREE.MathUtils.clamp(out.y, Math.min(y1, m.wpos.y + 0.1), y1);
    const dx = out.x - m.wpos.x;
    const dz = out.z - m.wpos.z;
    const d = Math.hypot(dx, dz);
    const k = d > 1e-3 ? Math.min(d, m.radius) / d : 0;
    return out.set(m.wpos.x + dx * k, y, m.wpos.z + dz * k);
  }

  /** A dodge or a parry made at the last instant: the next blow lands sure and heavier. */
  answer(seconds: number): void {
    this.counterT = Math.max(this.counterT, seconds);
  }

  /** The press that meets a blow: thrown aside, and the one who threw it left open. */
  private parry(f: Mob): void {
    const g = this.game;
    const pl = g.player;
    this.endSwing();
    pl.yaw = Math.atan2(f.wpos.x - pl.pos.x, f.wpos.z - pl.pos.z);
    pl.anim.play('parry');
    pl.iframes = Math.max(pl.iframes, 0.3);
    f.stun(1);
    if (f.strainBy(f.def.boss ? 0.3 : 0.6)) g.mobs.opened(f);
    this.answer(REPRIEVE.counter);
    _dir.set(f.wpos.x - pl.pos.x, 0, f.wpos.z - pl.pos.z).normalize();
    pl.center(_a).addScaledVector(_dir, 0.7).setY(pl.pos.y + 1.35);
    g.vfx.clang(_a, _b.copy(_dir).multiplyScalar(-1));
    g.vfx.glint(_a, 1.1, 0.22, [8, 8, 8]);
    g.hud.number(_a, 'PARRY', 'crit');
    g.hitstop(0.1);
    g.cam.shake(0.3);
    bus.emit('sfx', { name: 'hit_blade' });
  }

  /** A guard that stands open: one blow, all of it. */
  private finisher(w: WeaponDef, m: Mob): void {
    const g = this.game;
    this.beginHeavy(w, 0, m);
    this.special = { mult: 1, stagger: 1, finish: true };
    g.slow(0.45, 0.25);
    g.cam.fovPunch = -3;
  }

  /** The held blow let go: it lands HEAVY.strike seconds from now, worth what it was held for. */
  private beginHeavy(w: WeaponDef, held: number, at?: Mob): void {
    this.bodyDraw.finish();
    const pl = this.game.player;
    const clip = HEAVY_CLIP[w.cls] ?? 'slash_3';
    const wasDrawn = this.drawn >= 0;
    this.drawn = -1;
    this.swingHit = wasDrawn ? HEAVY.strike : 0.24;
    this.swingDur = this.swingHit + 0.4;
    this.swingT = 0;
    this.didHit = this.queued = false;
    this.swinging = true;
    this.armedT = 10;
    this.special = { mult: heavyMult(held), stagger: Math.min(1, (w.stagger ?? 0.3) * 1.8 + 0.15), finish: false };
    this.aimSwing(w, clip, at);
    if (wasDrawn) pl.anim.strike(clip, HEAVY.strike);
    else pl.anim.play(clip, { land: { at: this.swingHit, hit: HIT_AT[clip]! } });
    bus.emit('sfx', { name: 'swing_heavy' });
  }

  /** Whoever stands open near enough to finish. */
  private openFoe(w: WeaponDef): Mob | null {
    const p = this.game.player.pos;
    let best: Mob | null = null;
    let near = (w.reach ?? 2) + 2;
    for (const m of this.game.mobs.list) {
      if (m.openT <= 0.15 || !m.targetable) continue;
      const d = Math.hypot(m.wpos.x - p.x, m.wpos.z - p.z) - m.radius;
      if (d < near && Math.abs(m.wpos.y - p.y) < 2.5) {
        near = d;
        best = m;
      }
    }
    return best;
  }

  private updateMelee(dt: number, w: WeaponDef, busy: boolean): void {
    const g = this.game;
    const pl = g.player;
    this.comboT -= dt;
    this.armedT -= dt;
    let press = input.pressed('attack');
    // a press alone meets a blow; a thumb drumming on the button does not
    const clean = press && this.sincePress > 0.5;
    this.sincePress = press ? 0 : this.sincePress + dt;
    this.heldFor = input.down('attack') ? this.heldFor + dt : 0;
    this.kept -= dt;
    if (busy || this.multi || this.dash) {
      // kept through a roll, and done as it ends
      if (press) this.kept = BUFFER;
      if (busy && (this.swinging || this.drawn >= 0)) this.endSwing();
      return;
    }
    if (clean && pl.mode !== 'ride') {
      const f = g.mobs.turnable(pl.pos);
      if (f) {
        this.parry(f);
        return;
      }
    }
    const free = pl.mode === 'move' || pl.mode === 'ride';
    if (this.kept > 0 && free) press = true;
    if (press) this.kept = 0;

    // ---- drawn back, and held
    if (this.drawn >= 0) {
      const was = this.drawn;
      this.drawn += dt;
      const m = g.mobs.nearest(pl.pos, (w.reach ?? 2) + 4.5, pl.yaw, 200);
      if (m) pl.yaw = Math.atan2(m.wpos.x - pl.pos.x, m.wpos.z - pl.pos.z);
      if (was < HEAVY.full && this.drawn >= HEAVY.full && this.held) {
        g.vfx.glint(_a.copy(this.held.tip).applyMatrix4(this.held.mesh.matrixWorld), 0.6, 0.2, [8, 6, 2.4]);
        bus.emit('sfx', { name: 'hammer_cock' });
      }
      if (!input.down('attack') || this.drawn > HEAVY.most) this.beginHeavy(w, this.drawn);
      return;
    }

    if (this.swinging) {
      this.swingT += dt;
      if (press) this.queued = true;
      if (!this.didHit && this.swingT >= this.swingHit) {
        this.didHit = true;
        const sp = this.special;
        const mult = sp ? sp.mult : ((w.swingMults ?? [1])[this.swingI] ?? 1);
        const n = this.strike(w, mult, sp ? { stagger: sp.stagger, finish: sp.finish && this.mark ? this.mark : undefined } : {});
        this.mark = null;
        pl.lunge = 0;
        if (sp?.finish && n) {
          g.slow(0.3, 0.22);
          g.cam.fovPunch = 5;
        }
        if (!n && (w.cls === 'maul' || w.cls === 'pick')) {
          // a miss with a heavy weapon still bites the ground
          g.vfx.dust(_a.copy(pl.pos).addScaledVector(pl.forward, 1.6), 1.5);
          g.cam.shake(0.12);
        }
      } else this.stepIn();
      // the next swing may start a little before this one is fully done
      const chainAt = this.swingDur * COMBO_CHAIN;
      const over = this.swingT >= this.swingDur;
      if (this.swingT >= chainAt && this.didHit && this.queued) {
        this.comboT = 1;
        if (!this.special) this.swingI++;
        this.special = null;
        const open = this.openFoe(w);
        if (open) this.finisher(w, open);
        else this.startSwing(w);
      } else if (this.swingT >= chainAt && this.didHit && this.heldFor >= HEAVY.from) {
        // the button never came up: draw the next one back and hold it
        this.swinging = false;
        this.special = null;
        this.drawn = 0;
        const clip = HEAVY_CLIP[w.cls] ?? 'slash_3';
        // (`land` is far off, so it waits there: anim.strike lets it go)
        pl.anim.play(clip, { land: { at: 60, hit: HIT_AT[clip]!, draw: 0.25 / 60 } });
        if (pl.mode !== 'ride') {
          pl.mode = 'action';
          pl.moveScale = 0.4;
        }
      } else if (over) {
        this.swinging = false;
        this.special = null;
        if (pl.mode === 'action') pl.mode = 'move';
        pl.moveScale = 1;
        this.comboT = 0.45;
        this.swingI++;
      }
    } else if (press && free) {
      const open = this.openFoe(w);
      if (open && pl.mode !== 'ride') this.finisher(w, open);
      else this.startSwing(w);
    }
  }

  // ================================================================ guns
  private far = 30;
  private farT = 0;
  /** How far off what the eye rests on is: the barrels point there. */
  private markFar(dt: number): number {
    this.farT -= dt;
    if (this.farT <= 0 && this.stance === 'gun') {
      this.farT = 0.1;
      const cg = this.game.gfx.camera;
      const m = this.assist;
      const h = m ? null : this.game.physics.shot(this.aimFrom(), cg.getWorldDirection(_d), 60);
      this.far = Math.max(4, m ? m.wpos.distanceTo(cg.position) : h ? h.dist : 60);
    }
    return this.far;
  }

  /** Where a shot sets out along the lens's own line: the eye, or with the lens over his shoulder (`?aim=third`) level with him, so nothing behind him stops it. */
  private aimFrom(): THREE.Vector3 {
    const cg = this.game.gfx.camera;
    if (!this.game.cam.third) return cg.position;
    const p = this.game.player.pos;
    cg.getWorldDirection(_aimD);
    const d = (p.x - cg.position.x) * _aimD.x + (p.y + 1.4 - cg.position.y) * _aimD.y + (p.z - cg.position.z) * _aimD.z;
    return _aimO.copy(cg.position).addScaledVector(_aimD, Math.max(0, d));
  }

  private updateGun(dt: number, w: WeaponDef, busy: boolean): void {
    const g = this.game;
    const cam = g.cam;
    const hud = g.hud;
    const st = g.state;
    const touch = input.device === 'touch';
    const mag = w.mag ?? 6;
    if (this.clips[w.id] === undefined) this.clips[w.id] = mag;
    let clip = this.clips[w.id]!;

    // ---- aim down sights: a click or a tap toggles it (the camera rule); a pad's trigger is held
    if (input.device !== 'pad') {
      if (input.pressed('aim')) {
        // (asked for with the guns open: they come up as soon as they are shut. It was ignored, and nothing said so)
        if (this.loading) this.aimNext = !this.aimNext;
        else {
          this.adsOn = !this.adsOn;
          if (this.adsOn) this.snapT = 0.2;
        }
      } else if (this.aimNext && !this.loading && !busy) {
        this.aimNext = false;
        this.adsOn = true;
        this.snapT = 0.2;
      }
    } else {
      const on = input.down('aim');
      if (on && !this.adsOn) this.snapT = 0.16;
      this.adsOn = on;
    }
    if (busy || this.loading) this.adsOn = false;
    cam.adsTarget = this.adsOn ? 1 : 0;
    const zoom = (w.zoom ?? 0.8) * (this.steadyT > 0 ? SKILL.buffalo_steady!.params.zoomMult! : 1);
    cam.adsZoom = zoom;
    this.updateEye(w);

    // ---- aim assist: slow the thumb on a target, lean toward it, pull on scope-in
    const fwd = _dir.copy(cam.forward);
    const eye = this.aimFrom();
    let best: Mob | null = null;
    let bestAng = (touch ? 9 : 4) * DEG;
    for (const m of g.mobs.list) {
      if (!m.targetable) continue;
      m.center(_a);
      _b.subVectors(_a, eye);
      const d = _b.length();
      if (d > (w.falloff?.[1] ?? 60) || d < 0.5) continue;
      const ang = Math.acos(THREE.MathUtils.clamp(_b.dot(fwd) / d, -1, 1));
      // a body is wider up close
      const slack = Math.atan2(m.radius, d);
      if (ang - slack < bestAng) {
        bestAng = ang - slack;
        best = m;
      }
    }
    if (best && !g.physics.clearShot(eye, best.center(_a))) best = null;
    this.assist = best;
    const onTarget = !!best && bestAng < (touch ? 2.6 : 1.2) * DEG;
    input.setLookScale((1 - cam.ads * (1 - zoom) * 0.85) * (touch && onTarget ? 0.55 : 1));
    if (best && (touch || this.snapT > 0)) {
      best.center(_a);
      if (best.def.rig === 'humanoid') _a.y = best.wpos.y + best.height * 0.72;
      const ty = Math.atan2(_a.x - eye.x, _a.z - eye.z);
      const tp = Math.atan2(_a.y - eye.y, Math.hypot(_a.x - eye.x, _a.z - eye.z));
      const dyaw = wrap(ty - cam.yaw);
      const dpit = tp - cam.pitch;
      let pull = 0;
      if (this.snapT > 0) pull = 16;
      else if (touch) {
        // only while something is moving: you, them, or the thumb is still
        const moving = Math.hypot(input.moveX, input.moveY) > 0.25 || Math.hypot(best.vel.x, best.vel.z) > 1;
        const still = Math.abs(input.lookX) + Math.abs(input.lookY) < 0.002;
        pull = moving ? 3.2 : still ? 0 : 1.2;
      }
      if (pull > 0) {
        const k = Math.min(1, dt * pull);
        cam.director.assist(dyaw * k, dpit * k * 0.8, input.lookX, input.lookY);
      }
    }
    this.snapT -= dt;

    // ---- reload: round by round. What is home is home: fire, roll or put it up and keep it
    if (this.loading) {
      const l = this.loading;
      const was = l.t;
      l.t += dt;
      const n = roundsIn(l.plan, l.t);
      if (w.cls === 'crank') {
        // the old drum comes off and the new one is given its turn, each with its sound
        const at = (t: number) => was < t && l.t >= t;
        const shut = l.plan.open + l.plan.each;
        if (at(l.plan.open + l.plan.each * DRUM_BEATS.loose)) bus.emit('sfx', { name: 'drum_off' });
        if (at(shut)) bus.emit('sfx', { name: 'drum_wind' });
        // (the crank swings down to hang as the gun is opened, clear of the hand that is about to pass it)
        if (this.works && l.hang && was < l.plan.open) this.works.turn = l.hang[0] + (l.hang[1] - l.hang[0]) * (1 - (1 - Math.min(1, l.t / l.plan.open)) ** 2);
        if (this.works && l.t > shut) this.works.turn += (Math.min(l.t, shut + l.plan.close) - Math.max(was, shut)) / l.plan.close * WIND;
      }
      if (n > l.home) {
        l.home = n;
        clip = this.clips[w.id] = Math.min(mag, l.from + n);
        bus.emit('sfx', { name: 'load_round' });
      }
      const done = l.t >= reloadLength(l.plan);
      if (done || busy || (clip > 0 && input.pressed('attack'))) {
        this.loading = null;
        if (done) bus.emit('sfx', { name: 'reload_done' });
        else this.vm.cancelReload();
      }
    } else if (!busy && this.vm.ready && !this.burst && clip < mag && (input.pressed('reload') || (clip <= 0 && (input.down('attack') || this.fireCd < -0.6)))) {
      const plan = planReload(w.cls, mag - clip, mag, reloadSeconds(w, st.reloadSpeed), w.loads);
      this.loading = { plan, t: 0, home: 0, from: clip };
      if (w.cls === 'crank' && this.works) {
        const { turn, spin } = this.works;
        this.loading.hang = [turn, Math.ceil((turn + spin * 2) / WIND - 1e-6) * WIND];
        this.works.spin = 0;
      }
      this.vm.reload(plan);
      bus.emit('sfx', { name: 'reload_open' });
    }

    // ---- the kick: it takes the aim up, a hand pulling down takes it back, and what is left comes home when the gun is quiet
    {
      const sens = 1 - cam.ads * 0.42;
      this.climb.pull(-input.lookX * sens, input.lookY * sens);
    }
    const [backUp, backSide] = this.climb.settle(dt);
    cam.pitch += backUp;
    cam.yaw += backSide;

    // ---- spread
    const pl = g.player;
    const ads = cam.ads;
    if (w.auto && (!this.works || this.worksOf !== w.id)) {
      this.works = new AutoFire(w.auto);
      this.worksOf = w.id;
    } else if (!w.auto) this.works = null;
    const works = this.works;
    if (busy) this.digT = 0;
    const dig = this.digT > 0 ? SKILL.crank_dig_in!.params : null;
    let spread = THREE.MathUtils.lerp(w.spread ?? 2, w.spreadAimed ?? 0.5, ads) + this.bloom;
    if (this.steadyT > 0) spread = SKILL.buffalo_steady!.params.sway!;
    else {
      spread += Math.min(1, pl.speed / 5.4) * 1.5 * (1 - ads * 0.5);
      if (!pl.grounded) spread += 3;
      if (works) spread += w.auto!.opens * works.heat * (1 - 0.4 * ads);
      if (dig) spread *= dig.spreadMult!;
    }
    const cg = g.gfx.camera;
    hud.setSpread((Math.tan(spread * DEG) / Math.tan((cg.fov * DEG) / 2)) * (windowHeight() / 2));

    // ---- trigger
    const auto = w.cls === 'revolvers';
    // (a click before the hammer is back is that shot, a moment later: it was thrown away, and one click in three did nothing)
    if (input.pressed('attack') && (!this.vm.ready || this.fireCd > 0)) this.kept = BUFFER;
    this.kept -= dt;
    const kept = this.kept > 0 && this.vm.ready && this.fireCd <= 0;
    if (kept) this.kept = 0;
    const want = this.eye ? false : kept || auto ? kept || input.down('attack') : input.pressed('attack') || (input.down('attack') && this.fireCd < -TRIGGER_REPEAT);
    const interval = 60 / ((w.rpm ?? 120) * (this.rapidT > 0 ? SKILL.lever_rapid!.params.rpmMult! : 1));
    // (nobody fires in a shot with bars; and the press that ended it is not the first ball after it)
    if (cam.filmed) this.letGo = true;
    else if (!input.down('attack')) this.letGo = false;
    if (this.burst) {
      if (!cam.filmed) this.burst.t -= dt;
      works?.drive(dt, 1 / this.burst.interval);
      while (this.burst && this.burst.t <= 0) {
        this.clips[w.id] = clip = Math.max(0, clip - 1);
        const row = this.burst.row;
        this.shoot(row?.gun ?? w, spread * this.burst.spread, this.burst.mult, false, 0, row && this.downTheRow(row, this.burst.n));
        this.burst.t += this.burst.interval;
        if (--this.burst.n <= 0) this.burst = null;
      }
    } else if (works) {
      const may = !busy && !this.letGo && !this.loading && !this.eye && this.vm.ready;
      if (input.pressed('attack')) this.kept = BUFFER;
      if (may && this.kept > 0 && clip > 0) {
        this.kept = 0;
        works.pull();
      }
      const rpm = (w.rpm ?? 500) * (dig?.rpmMult ?? 1);
      for (let n = works.step(dt, { held: input.down('attack'), rounds: may ? clip : 0, mag, rpm }); n > 0; n--) {
        this.clips[w.id] = --clip;
        const nth = w.nth && (mag - clip) % w.nth.n === 0 ? w.nth : null;
        if (nth) this.nextShot = { mult: nth.mult, pierce: nth.pierce, crit: 0, slug: false, walls: 0, push: 0, reach: 1 };
        this.shoot(w, spread, 1, true);
        if (nth) bus.emit('sfx', { name: 'gavel' });
        this.fireCd = 60 / rpm;
      }
      if (clip <= 0 && !this.loading && input.pressed('attack')) bus.emit('sfx', { name: 'dry_fire' });
    } else if (want && !busy && !this.letGo && !this.loading && this.vm.ready && this.fireCd <= 0 && clip > 0) {
      this.fireCd = interval;
      this.clips[w.id] = --clip;
      this.shoot(w, spread, 1, true);
    } else if (want && clip <= 0 && !this.loading && input.pressed('attack')) bus.emit('sfx', { name: 'dry_fire' });
    if (works) {
      // the crank gun is heard to wind up and to run down, by as much as it has to
      if (w.cls === 'crank' && works.on !== this.wound) {
        const still = works.on ? 1 - this.spun : this.spun;
        if (still > 0.25) bus.emit('sfx', { name: works.on ? 'crank_up' : 'crank_down', vol: 0.4 + 0.6 * still });
        this.wound = works.on;
      }
      this.spun = works.spin;
      this.vm.turn(works.turn);
      this.held?.action?.turn(works.turn);
      // the weight of it going round is walked slower with; planted feet hardly at all
      const pace = dig?.pace ?? 1 - (1 - (w.auto!.pace ?? 1)) * works.spin;
      if (pace < 1 || this.slowed) pl.moveScale = pace;
      this.slowed = pace < 1;
    }
    this.vm.swing = THREE.MathUtils.damp(this.vm.swing, this.burst?.row ? this.swingTo : 0, 14, dt);

    hud.setAmmo(clip, mag, clip <= Math.max(1, Math.floor(mag * 0.25)));
  }

  /** Where the gun is turned to while it goes down a row, radians to the left of the lens. */
  private swingTo = 0;
  /** The way the next round of it goes, with `left` still to go: at whoever's share this is, or on across if there is nobody. */
  private downTheRow(row: { of: number; foes: Mob[]; arc: number }, left: number): THREE.Vector3 {
    const u = (row.of - left + 0.5) / row.of;
    const eye = this.aimFrom();
    const dir = this.game.gfx.camera.getWorldDirection(new THREE.Vector3());
    const yaw = Math.atan2(dir.x, dir.z);
    const up = row.foes.filter((m) => m.targetable);
    if (up.length) {
      up[Math.min(up.length - 1, Math.floor(u * up.length))]!.center(dir).sub(eye).normalize();
      this.swingTo = THREE.MathUtils.clamp(wrap(Math.atan2(dir.x, dir.z) - yaw), -0.34, 0.34);
    } else {
      this.swingTo = (0.5 - u) * row.arc * 0.5 * DEG;
      dir.applyAxisAngle(UP, this.swingTo);
    }
    return dir;
  }

  /** One pull of the trigger: every pellet, every effect. */
  private shoot(w: WeaponDef, spread: number, mult: number, kick: boolean, push = 0, at?: THREE.Vector3): void {
    const g = this.game;
    const cam = g.cam;
    const cg = g.gfx.camera;
    const st = g.state;
    const touch = input.device === 'touch';
    const eye = this.aimFrom();
    cg.getWorldDirection(_dir);
    if (at) _dir.copy(at);
    const base = _dir.clone();
    const special = this.nextShot;
    this.nextShot = null;
    const pellets = special?.slug ? 1 : (w.pellets ?? 1);
    const maxDist = (w.falloff?.[1] ?? 80) * (special?.reach ?? 1);
    const shoved = new Set<Mob>();
    if (this.steadyT > 0) mult *= SKILL.buffalo_steady!.mult;
    // (a stream of small ones pushes; each by itself hardly kicks)
    this.vm.fire(w.cls === 'crank' ? 0.26 : Math.min(2.2, 0.6 + (w.recoil ?? 2) * 0.16), cam.ads > 0.5 && !this.pair);
    // (the side is already the next one's)
    const left = !!this.pair && this.vm.side === 0;
    g.player.anim.offFired = left;
    const inHand = left ? this.pair : this.held;
    this.cycle.fire(inHand, w.cls === 'revolvers' && this.vm.side === 0);
    const muzzle = cam.third && inHand ? new THREE.Vector3().copy(inHand.tip).applyMatrix4(inHand.mesh.matrixWorld) : this.vm.muzzle(cg, new THREE.Vector3());
    g.vfx.muzzle(muzzle, base, w.cls === 'coachgun' || w.cls === 'buffalo' ? 1.6 : w.cls === 'crank' ? 0.7 : 1, false, w.cls);
    const right = new THREE.Vector3().crossVectors(base, cg.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, base);
    let hits = 0;
    let kills = 0;
    let head = false;
    for (let i = 0; i < pellets; i++) {
      const ang = this.rng.next() * Math.PI * 2;
      const off = Math.sqrt(this.rng.next()) * Math.tan(spread * DEG);
      const dir = new THREE.Vector3().copy(base).addScaledVector(right, Math.cos(ang) * off).addScaledVector(up, Math.sin(ang) * off).normalize();
      // a thumb is not a mouse: bend a near miss onto the target
      if (touch && pellets === 1 && this.assist && !g.mobs.raycast(eye, dir, maxDist, _hit)) {
        const m = this.assist;
        m.center(_a);
        _b.subVectors(_a, eye);
        const d = _b.length();
        const a2 = Math.acos(THREE.MathUtils.clamp(_b.dot(dir) / d, -1, 1)) - Math.atan2(m.radius, d);
        if (a2 < (cam.ads > 0.5 ? 1.1 : 1.8) * DEG) dir.copy(_b).divideScalar(d);
      }
      const wall = g.physics.shot(eye, dir, maxDist);
      let wallDist = wall ? wall.dist : maxDist;
      let wallN = wall ? wall.normal.clone() : null;
      let surface = wall ? strikeSurface(g.physics, wall) : 'rock' as const;
      if (wall && special?.walls) {
        // a double charge goes on through one wall, if there is air again behind it within `walls` metres
        const in_ = wallDist;
        _c.copy(eye).addScaledVector(dir, in_ + special.walls + 0.05);
        const back = g.physics.raycast(_c, _d.copy(dir).multiplyScalar(-1), special.walls, undefined, undefined, false);
        if (back && back.dist > 0.01) {
          const on = g.physics.shot(_c, dir, Math.max(0.1, maxDist - in_));
          wallDist = on ? in_ + special.walls + 0.05 + on.dist : maxDist;
          g.vfx.impact(_a.copy(eye).addScaledVector(dir, in_), wallN!, surface, dir);
          if (on) {
            surface = strikeSurface(g.physics, on);
            wallN!.copy(on.normal);
          } else wallN = null;
        }
      }
      let pierce = (special?.pierce ?? 0) + (w.pierce ?? 0);
      let from = 0;
      let end = wallDist;
      const struck = new Set<Mob>();
      for (;;) {
        _c.copy(eye).addScaledVector(dir, from);
        const h = g.mobs.raycast(_c, dir, wallDist - from, _hit);
        if (!h) break;
        // still inside the last man: on out through his back (stopping here is why nothing ever went through)
        if (struck.has(h.mob)) {
          from += Math.max(0, h.dist) + 0.3;
          continue;
        }
        struck.add(h.mob);
        const dist = from + h.dist;
        const r = playerHit({
          weapon: w,
          level: st.level,
          targetLevel: h.mob.level,
          power: st.power,
          critBonus: st.crit + (special?.crit ?? 0),
          headshot: h.head,
          distance: dist / (special?.reach ?? 1),
          extraMult: mult * (special?.mult ?? 1) * (special?.slug ? (w.pellets ?? 1) * 0.6 : 1),
          rng: this.rand,
        });
        if (r.damage > 0) {
          hits++;
          head ||= h.head;
          if (g.mobs.damage(h.mob, r.damage, { crit: r.crit, stagger: special?.stagger ?? w.stagger, staggerMult: special ? 1.6 : 1, dir: dir.clone(), point: h.point.clone(), kind: 'bullet', head: h.head, flat: special?.slug, stream: !!w.auto, push: shoved.has(h.mob) ? 0 : (special?.push ?? push) })) kills++;
          shoved.add(h.mob);
        }
        if (pierce-- <= 0) {
          end = dist;
          break;
        }
        from = dist + 0.6;
      }
      for (const q of [...this.gongs.values()]) {
        _a.subVectors(q.pos, eye);
        const on = _a.dot(dir);
        if (on > 0 && on < end + (q.deep ?? 0.3) && _a.lengthSq() - on * on < q.radius * q.radius) q.struck();
      }
      _c.copy(eye).addScaledVector(dir, end);
      if (i < 5) g.vfx.tracer(muzzle, _c, special ? 0.05 : 0.028, special ? [8, 6, 3] : [6, 4.2, 2], true);
      if (end === wallDist && wallN) g.vfx.impact(_c, wallN, surface, dir);
    }
    if (hits) g.hud.hitMarker(kills > 0);
    const hold = gunHold({ cls: w.cls, hits, head, kill: kills > 0, stream: !!w.auto && w.cls !== 'coachgun' });
    if (hold) g.hitstop(hold);
    // (the clockwork pair goes off too fast for a pistol's long tail: its own is cut, and ticks)
    bus.emit('sfx', { name: `shot_${w.auto && w.cls === 'revolvers' ? 'watch' : w.cls}` });
    if (hits) bus.emit('sfx', { name: head ? 'hit_head' : 'hit_bullet' });
    if (kills) bus.emit('sfx', { name: 'kill_shot' });
    if (kick) {
      const rc = (w.recoil ?? 2) * DEG * (1 - cam.ads * 0.35) * (this.rapidT > 0 ? SKILL.lever_rapid!.params.recoilMult! : 1);
      cam.kick(rc * 0.3, (this.rng.next() - 0.5) * rc * 0.2);
      // the rest of it stays in the hands (hands-logic.ts): the same climb every string, there to be held down
      const run = w.auto ? Math.max(0.1, 1 - this.climb.up / (CLIMBS * DEG)) * (this.digT > 0 ? SKILL.crank_dig_in!.params.recoilMult! : 1) : 1;
      const [up, side] = this.climb.shot(w.recoil ?? 2, cam.ads, (this.rapidT > 0 ? SKILL.lever_rapid!.params.recoilMult! : 1) * (touch ? 0.6 : 1) * run);
      cam.pitch += up;
      cam.yaw += side;
      cam.fovPunch = Math.min(4, 0.6 + (w.recoil ?? 2) * 0.35);
      cam.shake(Math.min(0.35, (w.recoil ?? 2) * 0.035));
      // (a gun that runs has its own way of opening: auto-fire.ts)
      if (!w.auto) this.bloom = Math.min(6, this.bloom + (w.recoil ?? 2) * 0.32);
    }
    g.player.anim.fire(w.cls === 'crank' ? 0.3 : 1);
  }

  // ================================================================ skills
  private updateSkills(dt: number, w: WeaponDef | undefined, busy: boolean): void {
    const g = this.game;
    const pl = g.player;
    // ---- running specials
    if (this.dash) {
      const d = this.dash;
      d.t += dt;
      pl.lunge = d.t < d.dur ? d.speed : 0;
      pl.iframes = Math.max(pl.iframes, 0.1);
      if (w && !d.hit && (d.t >= d.dur || g.mobs.nearest(pl.pos, (w.reach ?? 2) * 0.8, pl.yaw, 120))) {
        d.hit = true;
        this.strike(w, d.mult, { stagger: d.stagger, arc: 140, on: d.on });
      }
      if (d.t >= d.dur + 0.12) {
        pl.lunge = 0;
        this.endSwing();
      }
      if (Math.random() < often(0.6, dt)) g.vfx.dust(pl.pos, 0.8);
    }
    if (this.multi && w) {
      const m = this.multi;
      m.t -= dt;
      if (m.t <= 0) {
        m.t += m.interval;
        this.strike(w, m.mult, { radius: m.radius || undefined, pierceArmor: m.pierceArmor, on: m.on });
        if (--m.n <= 0) this.endSwing();
      }
    }
    const ks = this.keptSkill;
    ks.t -= dt;
    for (let i = 0; i < 2; i++) if (input.pressed(i === 0 ? 'skill1' : 'skill2')) Object.assign(ks, { i, t: BUFFER });
    if (!w || busy) return;
    for (let i = 0; i < 2; i++) {
      // (a press while the hands were busy is kept a moment, and done as they come free)
      if (ks.i !== i || ks.t <= 0) continue;
      const id = w.skills[i];
      const def = id ? SKILL[id] : undefined;
      if (!def || !id) continue;
      if ((this.cds[id] ?? 0) > 0) continue;
      if (this.swinging || this.drawn >= 0 || this.dash || this.multi) continue;
      ks.t = 0;
      if (id === 'crank_reap' && !(this.clips[w.id]! > 0)) {
        bus.emit('sfx', { name: 'dry_fire' });
        continue;
      }
      if (!g.state.spendStamina(def.cost)) {
        bus.emit('toast', { text: 'Winded', kind: 'warn' });
        continue;
      }
      this.cds[id] = def.cooldown;
      this.cast(def, w);
    }
  }

  private cast(s: SkillDef, w: WeaponDef): void {
    const g = this.game;
    const pl = g.player;
    const p = s.params;
    const saddle = pl.mode === 'ride' && !!g.horse?.mounted;
    const act = (clip: string, speed = 1) => {
      if (!saddle) {
        pl.mode = 'action';
        pl.moveScale = 0.1;
      }
      pl.anim.play(clip, { speed });
      this.armedT = 10;
    };
    bus.emit('sfx', { name: 'skill' });
    switch (s.id) {
      case 'knife_lunge':
      case 'sabre_charge': {
        this.faceTarget(p.distance ?? 6);
        // from the saddle the horse does the charging, and it lands like a train
        const dur = (saddle ? 0.9 : 0.22) + (p.distance ?? 6) * 0.012;
        if (saddle) g.horse.charge(dur + 0.3);
        const cut = p.bleedFrac ? (m: Mob, dmg: number) => m.cut(dmg * p.bleedFrac!, p.bleedSeconds!) : undefined;
        this.dash = { t: 0, dur, speed: (p.distance ?? 6) / dur, mult: s.mult * (saddle ? (p.mountedMult ?? 1.5) : 1), stagger: p.stagger ?? 0.5, hit: false, on: cut };
        act(s.id === 'knife_lunge' ? 'stab_1' : 'slash_3', 0.8);
        break;
      }
      case 'sabre_whirl':
      case 'hatchet_flurry': {
        this.faceTarget(w.reach ?? 2);
        this.multi = { n: p.hits ?? 2, t: 0.12, interval: p.interval ?? 0.2, radius: p.radius ?? 0, mult: s.mult, clip: 'whirl' };
        act(s.id === 'sabre_whirl' ? 'whirl' : 'slash_1', s.id === 'sabre_whirl' ? 1 : 2);
        if (s.id === 'hatchet_flurry') pl.anim.play('slash_2', { speed: 2, exclusive: false });
        break;
      }
      case 'pick_sunder':
      case 'maul_spike': {
        this.faceTarget(w.reach ?? 2);
        act('heavy_2', 1.2);
        // (`p` is read when it lands: the plate splits, or the man inside it stops)
        const on = (m: Mob) => {
          if (p.armorBreak) m.sunder(p.armorBreak, p.poiseBreak ?? 0, p.seconds ?? 8);
          if (p.stun) m.stun(p.stun);
        };
        this.multi = { n: 1, t: 0.3, interval: 1, radius: 0, mult: s.mult, clip: 'heavy_2', pierceArmor: p.armorPierce, on };
        break;
      }
      case 'pick_cave_in':
      case 'maul_quake': {
        act('slam', 1.15);
        const radius = p.radius ?? 4;
        this.later(0.43, () => {
          if (g.state.dead) return;
          const at = _a.copy(pl.pos).addScaledVector(pl.forward, s.id === 'maul_quake' ? 0.8 : 1.8).clone();
          g.vfx.ring(at, 0.4, radius * 1.1, 0.4, [5, 3.4, 1.6]);
          g.vfx.dust(at, 4);
          g.vfx.burst(at, { n: 20, speed: [3, 9], dir: new THREE.Vector3(0, 1, 0), cone: 1.1, life: [0.4, 0.9], size: [0.1, 0.3], color: [0.6, 0.36, 0.22], gravity: 18 });
          g.cam.shake(0.6);
          const hit: Mob[] = [];
          for (const m of g.mobs.inRadius(at, radius, hit)) {
            // full at the middle, `falloffEdge` of it at the rim
            const u = Math.min(1, Math.max(0, Math.hypot(m.wpos.x - at.x, m.wpos.z - at.z) - m.radius) / radius);
            const r = playerHit({ weapon: w, level: g.state.level, targetLevel: m.level, power: g.state.power, critBonus: g.state.crit, swingMult: s.mult * (1 - (1 - (p.falloffEdge ?? 1)) * u), rng: this.rand });
            const flat = s.id === 'maul_quake';
            g.mobs.damage(m, r.damage, { crit: r.crit, stagger: p.stagger ?? 0.5, flat, push: flat ? 3 : 0, dir: new THREE.Vector3(m.wpos.x - at.x, 0.4, m.wpos.z - at.z).normalize(), kind: 'blast' });
            if (p.stun) m.stun(p.stun);
          }
          g.hitstop(0.09);
          this.endSwing();
        });
        break;
      }
      case 'knife_throw':
      case 'hatchet_throw': {
        const m = this.faceTarget(p.range ?? 22);
        pl.anim.play('throw', { speed: 1.6 });
        const from = pl.center(new THREE.Vector3()).setY(pl.pos.y + 1.4);
        const dir = m ? m.center(new THREE.Vector3()).sub(from).normalize() : new THREE.Vector3(Math.sin(pl.yaw), 0, Math.cos(pl.yaw));
        const range = p.range ?? 22;
        const wall = g.physics.shot(from, dir, range);
        const h = g.mobs.raycast(from, dir, wall ? wall.dist : range, _hit);
        const end = from.clone().addScaledVector(dir, h ? h.dist : wall ? wall.dist : range);
        g.vfx.tracer(from, end, 0.06, [5, 5, 5.5]);
        if (h) {
          const r = playerHit({ weapon: w, level: g.state.level, targetLevel: h.mob.level, power: g.state.power, critBonus: g.state.crit, headshot: h.head, swingMult: s.mult * (h.head ? (p.headshotMult ?? 1) : 1), rng: this.rand });
          const mob = h.mob;
          g.mobs.damage(mob, r.damage, { crit: r.crit, stagger: p.stagger ?? 0.4, dir, point: h.point.clone(), kind: 'bullet', head: h.head });
          if (p.bleedFrac) mob.cut(r.damage * p.bleedFrac, p.bleedSeconds!);
          g.hitstop(0.05);
        }
        if (p.pickup) this.stick(end, h ? h.mob : null, p.pickup);
        break;
      }
      case 'rev_fan':
        // every round that is in them, up to both cylinders' worth
        this.burst = { n: Math.min(p.shots ?? 12, this.clips[w.id] ?? w.mag ?? 12), t: 0, interval: p.interval ?? 0.08, spread: p.spreadMult ?? 2, mult: s.mult };
        break;
      case 'rev_deadeye':
        this.eye = { left: p.seconds ?? 4, marks: [], same: 0, last: null, firing: false, next: 0, mult: s.mult, max: Math.min(p.marks ?? 6, this.clips[w.id] ?? w.mag ?? 6) };
        g.slow(p.timeScale ?? 0.3, p.seconds ?? 4);
        break;
      case 'lever_rapid':
        this.rapidT = p.seconds ?? 4;
        break;
      case 'lever_crack':
      case 'buffalo_big_fifty':
        this.nextShot = { mult: s.mult, pierce: p.pierce ?? 1, crit: p.critBonus ?? 0.3, slug: false, walls: p.walls ? (p.wallDepth ?? 1) : 0, stagger: p.stagger, push: 0, reach: 1 };
        bus.emit('toast', { text: `${s.name}: next shot`, kind: 'info' });
        break;
      case 'coach_slug':
        this.nextShot = { mult: s.mult, pierce: p.pierce ?? 1, crit: 0.2, slug: true, walls: 0, push: p.knockback ?? 0, reach: p.falloffMult ?? 1 };
        bus.emit('toast', { text: 'Slug loaded', kind: 'info' });
        break;
      case 'coach_both': {
        const clip = this.clips[w.id] ?? 0;
        const n = Math.max(1, Math.min(2, clip));
        this.clips[w.id] = Math.max(0, clip - n);
        for (let i = 0; i < n; i++) this.shoot(w, (w.spread ?? 8) * 1.2, 1, i === 0, p.knockback);
        pl.impulse.addScaledVector(pl.forward, -(p.selfPush ?? 3));
        g.cam.shake(0.4);
        break;
      }
      case 'buffalo_steady':
        this.steadyT = p.seconds ?? 4;
        break;
      case 'crank_dig_in':
        this.digT = p.seconds ?? 5;
        g.vfx.dust(pl.pos, 1.6);
        break;
      case 'crank_reap': {
        // everybody ahead who can be seen, in the order the barrels come to them
        const eye = this.aimFrom();
        const yaw = g.cam.yaw;
        const off = (m: Mob) => wrap(Math.atan2(m.wpos.x - eye.x, m.wpos.z - eye.z) - yaw);
        const foes = g.mobs.list.filter((m) => m.targetable && m.center(_a).distanceTo(eye) - m.radius < (p.range ?? 16) && Math.abs(off(m)) < ((p.arc ?? 80) / 2) * DEG && g.physics.clearShot(eye, _a));
        foes.sort((a, b) => off(b) - off(a));
        const n = Math.min(p.shots ?? 24, this.clips[w.id] ?? w.mag ?? 48);
        // (a drum half changed is slapped back on: it had rounds in it, or this would not have been asked for)
        if (this.loading) this.vm.cancelReload();
        this.loading = null;
        this.burst = { n, t: 0, interval: p.interval ?? 0.07, spread: 0.5, mult: s.mult, row: { of: n, foes, arc: p.arc ?? 80, gun: { ...w, stagger: p.stagger ?? w.stagger } } };
        break;
      }
      default:
        break;
    }
  }

  // ================================================================ tonic, dynamite
  private noStickT = 0;
  private noTonicT = 0;
  private updateTools(dt: number, busy: boolean): void {
    const g = this.game;
    const st = g.state;
    const pl = g.player;
    if (input.pressed('heal')) {
      const id = st.bestTonic();
      if (!id) {
        // (said once, not on every frantic tap)
        if (g.time > this.noTonicT) bus.emit('toast', { text: 'No tonic. Doc Halloran sells it.', kind: 'warn' });
        this.noTonicT = g.time + 4;
      } else {
        const r = st.useItem(id);
        if (r.ok) {
          g.vfx.glitter(pl.center(_a), 14, [1.5, 6, 2]);
          bus.emit('sfx', { name: 'drink' });
          bus.emit('item:used', { itemId: id });
        } else if (r.reason === 'full') bus.emit('toast', { text: 'Already hale', kind: 'info' });
      }
    }
    const thrown = st.weapon('thrown');
    const range = g.extras?.activities?.powder;
    if (!this.cook) {
      if (!thrown && input.pressed('dynamite') && !busy && g.time > this.noStickT) {
        bus.emit('toast', { text: 'No dynamite to throw', kind: 'warn' });
        this.noStickT = g.time + 4;
      }
      if (thrown && input.pressed('dynamite') && !busy && this.throwCd <= 0) {
        if (!(range?.sticks ?? st.inv.count(DYNAMITE_ITEM))) {
          bus.emit('toast', { text: 'Out of dynamite', kind: 'warn' });
          return;
        }
        // lit in the hand: let go at once and it is an ordinary throw, hold it and the fuse burns (Cook the Fuse)
        this.cook = { t: 0, sticks: 1, def: thrown, range };
        bus.emit('sfx', { name: 'fuse' });
      }
      return;
    }
    const c = this.cook;
    if (busy) {
      this.lob(c);
      return;
    }
    c.t += dt;
    const bundle = SKILL.dyn_bundle!;
    const had = this.cds.dyn_bundle ?? 0;
    if (c.sticks === 1 && c.t >= bundle.params.holdSeconds! && had <= 0 && (range?.sticks ?? st.inv.count(DYNAMITE_ITEM)) >= bundle.params.sticks! && st.spendStamina(bundle.cost)) {
      c.sticks = bundle.params.sticks!;
      this.cds.dyn_bundle = bundle.cooldown;
      bus.emit('toast', { text: 'Three wired together', kind: 'info' });
    }
    if (c.t > SKILL.dyn_cook!.params.holdFrom! && Math.random() < often(0.6, dt)) {
      g.player.human.sockets.handR.getWorldPosition(_a);
      g.vfx.burst(_a, { n: 1, speed: [0.5, 2.5], life: [0.12, 0.3], size: [0.03, 0.06], color: [9, 5, 1.6], add: true, gravity: 6 });
    }
    if (!input.down('dynamite') || this.fuseOf(c.def) - c.t <= SKILL.dyn_cook!.params.minFuse!) this.lob(c);
  }

  private fuseOf(w: WeaponDef): number {
    return Math.min(w.fuse ?? 2.4, 1.7);
  }

  /** Let the stick go, with whatever fuse it has left. */
  private lob(c: NonNullable<Combat['cook']>): void {
    const g = this.game;
    const st = g.state;
    const pl = g.player;
    const thrown = c.def;
    this.cook = null;
    if (c.range) {
      // A stick lit on the range cannot be carried out on a stopped run.
      if (c.range !== g.extras?.activities?.powder || c.range.sticks < c.sticks) return;
      c.range.sticks -= c.sticks;
    } else if (!st.takeItem(DYNAMITE_ITEM, c.sticks)) return;
    this.throwCd = 1.1;
    const cooked = c.t > SKILL.dyn_cook!.params.holdFrom!;
    const cg = g.gfx.camera;
    cg.getWorldDirection(_dir);
    // where the eye is looking, twenty-odd paces out at most
    const wall = g.physics.shot(cg.position, _dir, 26);
    const to = new THREE.Vector3().copy(cg.position).addScaledVector(_dir, wall ? wall.dist : 20);
    if (!wall) {
      const gy = g.physics.groundY(to.x, to.y + 4, to.z, 40);
      if (gy > -Infinity) to.y = gy;
    }
    const from = pl.center(new THREE.Vector3()).setY(pl.pos.y + 1.5);
    if (g.cam.fp < 0.5) {
      pl.yaw = Math.atan2(_dir.x, _dir.z);
      pl.anim.play('throw', { speed: 1.5 });
    }
    const r = playerHit({ weapon: thrown, level: st.level, targetLevel: st.level, power: st.power, extraMult: c.sticks * (cooked ? SKILL.dyn_cook!.mult : 1), rng: this.rand });
    const fuse = Math.max(SKILL.dyn_cook!.params.minFuse!, this.fuseOf(thrown) - (cooked ? c.t : 0));
    g.mobs.bomb(null, from, to, fuse, thrown.radius ?? 5, 0, r.damage);
    g.mobs.warn(to.x, to.y, to.z, thrown.radius ?? 5, fuse);
  }

  /** Do something `seconds` from now, on the game's clock. */
  private later(seconds: number, run: () => void): void {
    this.soon.push({ t: seconds, run });
  }

  // ================================================================ dead eye
  /** While the world crawls: a mark on whoever the eye passes over; then the hammers fall, a shot to a mark. */
  private updateEye(w: WeaponDef): void {
    const e = this.eye;
    if (!e) return;
    const g = this.game;
    const cam = g.cam;
    const cg = g.gfx.camera;
    const real = g.realDt;
    const p = SKILL.rev_deadeye!.params;
    // a mark on the dead is no mark
    e.marks = e.marks.filter((k) => !k.mob.dead && !k.mob.burrowed);
    const at = (k: Mark, out: THREE.Vector3) => out.copy(k.at).applyAxisAngle(UP, k.mob.yaw).add(k.mob.wpos);
    if (!e.firing) {
      e.left -= real;
      e.same -= real;
      cg.getWorldDirection(_dir);
      const eye = cg.position;
      const wall = g.physics.shot(eye, _dir, w.falloff?.[1] ?? 60);
      const h = g.mobs.raycast(eye, _dir, wall ? wall.dist : (w.falloff?.[1] ?? 60), _hit);
      // the same man again only after a moment on him
      if (h && e.marks.length < e.max && (h.mob !== e.last || e.same <= 0)) {
        e.last = h.mob;
        e.same = 0.4;
        e.marks.push({ mob: h.mob, at: h.point.clone().sub(h.mob.wpos).applyAxisAngle(UP, -h.mob.yaw), head: h.head });
        bus.emit('sfx', { name: 'hammer_cock' });
      }
      if (!h) e.last = null;
      if (e.left <= 0 || e.marks.length >= e.max || (input.pressed('attack') && e.left < p.seconds! - 0.15)) {
        if (!e.marks.length) return this.endEye();
        e.firing = true;
        e.next = 0;
        // the hammers fall in the slow, so it is seen
        g.slow(p.timeScale!, 0.12 * e.marks.length + 0.1);
      }
    } else {
      e.next -= real;
      if (e.next <= 0) {
        const k = e.marks.shift();
        if (!k) return this.endEye();
        e.next = 0.12;
        at(k, _a).sub(cg.position);
        cam.yaw = Math.atan2(_a.x, _a.z);
        cam.pitch = Math.atan2(_a.y, Math.hypot(_a.x, _a.z));
        this.clips[w.id] = Math.max(0, (this.clips[w.id] ?? 0) - 1);
        this.shoot(w, 0, e.mult, false, 0, _a.normalize().clone());
        if (!e.marks.length) return this.endEye();
      }
    }
    this.eyeMarks.show(e.marks.map((k) => at(k, new THREE.Vector3())), cg);
  }

  private endEye(): void {
    if (!this.eye) return;
    this.eye = null;
    this.eyeMarks.show([], this.game.gfx.camera);
  }

  // ================================================================ hatchets left standing
  private stick(at: THREE.Vector3, mob: Mob | null, reach: number): void {
    const g = this.game;
    const w = buildWeapon('hatchet');
    g.gfx.scene.add(w.mesh);
    w.mesh.position.copy(at);
    w.mesh.rotation.set(0.5, Math.random() * 6, 2.2);
    this.stuck.push({ pos: at.clone(), mob, at: mob ? at.clone().sub(mob.wpos) : new THREE.Vector3(), mesh: w.mesh, t: 14, reach });
    if (this.stuck.length > 3) this.dropStuck(0);
  }

  private dropStuck(i: number): void {
    const s = this.stuck[i]!;
    disposeTree(s.mesh, []);
    this.stuck.splice(i, 1);
  }

  /** It goes where the man it struck goes, falls to the dirt when he does, and is picked up in passing. */
  private updateStuck(dt: number): void {
    const g = this.game;
    for (let i = this.stuck.length - 1; i >= 0; i--) {
      const s = this.stuck[i]!;
      s.t -= dt;
      if (s.mob && !s.mob.dead && !s.mob.gone) s.pos.copy(s.mob.wpos).add(s.at);
      else {
        s.mob = null;
        const gy = g.physics.groundY(s.pos.x, s.pos.y + 0.2, s.pos.z, 20);
        if (gy > -Infinity) s.pos.y = Math.max(gy + 0.12, s.pos.y - dt * 7);
      }
      s.mesh.position.copy(s.pos);
      const p = g.player.pos;
      if (s.t < 13.5 && Math.hypot(p.x - s.pos.x, p.z - s.pos.z) < s.reach && Math.abs(p.y - s.pos.y) < 2.2) {
        this.cds.hatchet_throw = 0;
        bus.emit('sfx', { name: 'draw' });
        this.dropStuck(i);
      } else if (s.t <= 0) this.dropStuck(i);
    }
  }

  // ================================================================ dying
  /** Died riding the train. */
  private diedAboard = false;

  private onDeath(): void {
    const g = this.game;
    const pl = g.player;
    this.deadT = 0;
    // (the train will have gone on by the time they wake: they wake where it comes back to)
    this.diedAboard = !!g.train?.riding;
    this.endSwing();
    this.endEye();
    this.cook = null;
    this.soon.length = 0;
    this.burst = null;
    pl.mode = 'dead';
    // on a slope he goes down along it, not on his back into the hill (camera-logic.ts `lieYaw`)
    const T = g.terrain;
    const { x, z } = pl.pos;
    pl.yaw = lieYaw(pl.yaw, (T.heightAt(x + 1, z) - T.heightAt(x - 1, z)) / 2, (T.heightAt(x, z + 1) - T.heightAt(x, z - 1)) / 2);
    pl.anim.stopAll();
    pl.anim.play('death_back');
    g.cam.fpTarget = 0;
    g.cam.adsTarget = 0;
    this.stance = 'melee';
    this.empty = false;
    this.refreshHands(true);
    g.slow(0.25, 1.6);
    g.cam.shake(0.7);
    g.hud.showBanner('Gone to Boot Hill', 'The mesa keeps what it takes');
    bus.emit('sfx', { name: 'death' });
  }

  private respawn(): void {
    const g = this.game;
    const pl = g.player;
    this.deadT = -1;
    // wake at the nearest hitching post you have found; off the train, at the Halt it eases through
    // (the nearest found post: rpg/posts.ts, which the unstuck facility wakes at too)
    // (but in the Queen's hunt it goes back to the platform at Underhalt, and waits)
    // (and from Crowe's hall it is the ledge over it, not back through all his men)
    const strip = wakesAtUnderhalt(g.rpg.quests) ? UNDERHALT_STRIP : wakesAtCrowe(g.rpg.quests, pl.pos) ? CROWE_LEDGE : null;
    const halt = !strip && this.diedAboard ? POIS.find((p) => p.id === 'brasscap_halt') : undefined;
    if (halt) bus.emit('toast', { text: 'The train comes back round through the Halt.', kind: 'info' });
    this.diedAboard = false;
    const best = halt ?? wakePost(pl.pos, g.state.save);
    g.state.revive(1);
    g.mobs.calm();
    pl.mode = 'move';
    pl.anim.stopAll();
    // (beside the post and facing the place, as a ride there arrives: the bare
    // point is where its people stand, and the camera woke inside one of them)
    const spot = strip ? null : g.rpg.props.travelSpot(best.id);
    if (strip) {
      const s = strip;
      pl.teleport(s.x, s.y + 0.1, s.z, s.yaw);
      g.cam.director.cutTo(s.yaw);
      if (s === UNDERHALT_STRIP && !g.queen?.back) bus.emit('toast', { text: 'Sato brings the train back to the platform. Get aboard.', kind: 'info' });
    } else if (spot) {
      pl.teleport(spot.x, spot.y + 0.5, spot.z, spot.yaw);
      g.cam.director.cutTo(spot.yaw);
      // (once the place is solid round them, find the camera some room)
      this.later(0.16, () => {
        if (!g.state.dead) g.cam.arrive(pl, spot.yaw, spot.post);
      });
    } else pl.teleport(best.x, (best.y ?? g.terrain.heightAt(best.x, best.z)) + 0.5, best.z, 0);
    pl.iframes = 2;
    bus.emit('player:respawned', { pos: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z } });
    // (nobody does the quiet run twice: from the Queen it is back on the roof, a little before where she had them)
    g.queen?.comeBack();
  }
}
