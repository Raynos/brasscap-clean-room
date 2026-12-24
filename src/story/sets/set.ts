// A set: everything a scene needs that is not data. The places its shots are
// laid in, the people and things that are only there for it, its light, and
// where the player is to be found afterwards.
//
// The rule it keeps: whatever a set changes, it changes through the helpers
// here, and `strike` puts it all back, however the scene ended and at whatever
// moment. A set of its own only says where the drifter stands when it is over
// (`leave`), and that is the same place whether the scene was watched or not.
import * as THREE from 'three';
import { disposeTree } from '../../render/dispose';
import type { Game } from '../../game/game';
import type { Vehicle } from '../../game/train';
import type { HumanLook } from '../../chars/humanoid';
import type { Folk } from '../../chars/folk/folk';
import { atmo } from '../../render/atmosphere';
import { lights, type PointLight } from '../../render/lit';
import type { Actor } from '../actors';
import type { P3, SceneDef } from '../scene-def';
import type { Story } from '../story';
import { room } from '../props/stuff';

/** The light and air of a scene, held from its first frame to its last. */
export interface Grade {
  exposure?: number;
  desat?: number;
  bloom?: number;
  vignette?: number;
  /** The dust in the air, 0..1, and the haze. */
  dust?: number;
  fog?: number;
  /** The eye does not open and shut with what is in the picture: one opening for the scene. */
  eye?: number;
  /** The drifter's hands and everybody's metal: the way the fire is and what it gives, and the sky. */
  warm?: { from: P3; color: P3; /** `from` is said in this place's own space. */ in?: THREE.Object3D };
  cool?: P3;
  sun?: P3;
  sky?: P3;
  ground?: P3;
}

interface Lamp {
  light: PointLight;
  at: THREE.Vector3;
  on: THREE.Object3D | null;
}

const _v = new THREE.Vector3();

/** A bound that is in every view, whoever writes in it. */
class Everywhere extends THREE.Sphere {
  constructor() {
    super();
    Object.defineProperty(this, 'radius', { get: () => 1e6, set: () => {} });
  }
}

export abstract class SceneSet {
  /** The scene's places, by the names its shots use. */
  readonly spaces = new Map<string, THREE.Object3D>();
  /** Seconds into the scene. */
  t = 0;
  private readonly undo: (() => void)[] = [];
  private readonly lamps: Lamp[] = [];
  private graded: Grade | null = null;
  private struck = false;
  /** All that it has put up: made ready to be drawn behind the black (story.ts `rolls`). */
  readonly up: THREE.Object3D[] = [];

  constructor(
    readonly g: Game,
    readonly st: Story,
    readonly def: SceneDef,
  ) {}

  /** When shot `i` begins. */
  cut(i: number): number {
    return this.def.shots[i]?.t ?? this.def.length;
  }

  /** Before the first frame: build it, put everybody on their mark. */
  abstract enter(): void;
  /** Then, still behind the black, whatever it has left to make, one piece in each frame: false when nothing is. */
  piece(): boolean {
    return false;
  }
  /** Every frame, `t` seconds in: hands, faces, things that move. */
  update(_t: number, _dt: number): void {}
  /** One of the scene's events. True: it is dealt with here. */
  act(_event: string): boolean {
    return false;
  }
  /** A mark of the set's own. */
  mark(_name: string, _out: THREE.Vector3): THREE.Vector3 | null {
    return null;
  }
  /** A free scene: the player has taken the lens back, and the drifter with it. */
  reins(): void {}
  /** It is over: the drifter where they are to be found, whatever was watched. */
  leave(): void {}

  // ------------------------------------------------------------ run by story.ts

  begin(): void {
    const you = this.g.player.anim;
    if (!this.def.free && you) {
      you.still = true;
      this.after(() => (you.still = false));
    }
    // (whoever it borrows goes back as they were, if it is broken off in the middle of that picture)
    this.after(() => this.all(false));
    this.enter();
    this.tick(0, 0);
  }

  tick(t: number, dt: number): void {
    this.t = t;
    this.update(t, dt);
    for (const l of this.lamps) {
      l.light.pos.copy(l.at);
      if (l.on) {
        l.on.updateWorldMatrix(true, false);
        l.on.localToWorld(l.light.pos);
      }
    }
    if (this.graded) this.light(this.graded);
  }

  strike(): void {
    if (this.struck) return;
    this.struck = true;
    try {
      this.leave();
    } finally {
      for (const f of this.undo.reverse()) f();
      for (const l of this.lamps) lights.remove(l.light);
    }
  }

  place(space: string, p: P3, out: THREE.Vector3): THREE.Vector3 | null {
    const o = this.spaces.get(space);
    if (!o) return null;
    o.updateWorldMatrix(true, false);
    return o.localToWorld(out.set(p[0], p[1], p[2]));
  }

  // ------------------------------------------------------------ building it

  /** Something to do when it is over. */
  after(f: () => void): void {
    this.undo.push(f);
  }

  private hid: { o: THREE.Object3D; visible: boolean; culled: boolean; ball?: THREE.Sphere | null }[] = [];

  /**
   * For one picture behind the black: all that it has put up is drawn, in every one of its places and wherever the lens looks (a thing's first
   * picture is its dearest, and it is not to fall on a cut). Off: each as it was.
   */
  all(on: boolean): void {
    // (the last first: what hangs on a place of the scene is come to twice, by itself and under it)
    for (const { o, visible, culled, ball } of this.hid.reverse()) {
      o.visible = visible;
      o.frustumCulled = culled;
      if (ball !== undefined) (o as THREE.SkinnedMesh).boundingSphere = ball;
    }
    this.hid = [];
    if (!on) return;
    for (const root of this.up)
      root.traverse((o) => {
        // (a light more or less would be another program for all it falls on)
        if ((o as THREE.Light).isLight) return;
        const body = o as THREE.SkinnedMesh;
        // (still people hung straight on a place: not culled, they were taken for a body and all that is small there for
        // what it wears (render/movers.ts), and the lanterns of the dead had no flames wherever those four were not seen)
        const still = body.isSkinnedMesh && o.frustumCulled;
        this.hid.push({ o, visible: o.visible, culled: o.frustumCulled, ...(still ? { ball: body.boundingSphere } : {}) });
        o.visible = true;
        if (still) body.boundingSphere = new Everywhere();
        else o.frustumCulled = false;
      });
  }

  /** A place of the scene's own, standing in the world. */
  space(name: string, x: number, y: number, z: number, yaw: number): THREE.Group {
    const o = new THREE.Group();
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    this.add(o);
    this.spaces.set(name, o);
    return o;
  }

  /** A thing that is only there for the scene. */
  add<T extends THREE.Object3D>(o: T, to: THREE.Object3D = this.g.gfx.scene): T {
    to.add(o);
    this.up.push(o);
    this.after(() => disposeTree(o));
    return o;
  }

  lamp(at: P3, color: THREE.ColorRepresentation, radius: number, o: { on?: THREE.Object3D; intensity?: number; flicker?: number } = {}): Lamp {
    // (`moves`: a phone bakes a lamp that stays, as it is when it is lit, and these come up and go down with the pictures)
    const l: Lamp = { light: lights.add(new THREE.Vector3(0, -9999, 0), color, radius, { priority: 12, intensity: o.intensity ?? 1, flicker: o.flicker ?? 0, moves: true }), at: new THREE.Vector3(...at), on: o.on ?? null };
    this.lamps.push(l);
    return l;
  }

  /** The world's own lamps within `r` of a place, to be turned down while a face is under one: back when it is over. */
  worldLamps(at: THREE.Vector3, r: number): (k: number) => void {
    const near = lights.lights.filter((l) => l.ttl === Infinity && !this.lamps.some((m) => m.light === l) && l.pos.distanceTo(at) < r).map((l) => ({ l, was: l.intensity }));
    let at1 = 1;
    const set = (k: number) => {
      if (k === at1) return;
      at1 = k;
      near.forEach(({ l, was }) => (l.intensity = was * k));
      lights.turned++;
    };
    this.after(() => set(1));
    return set;
  }

  /** Somebody who is only here for this. */
  bring(key: string, look: HumanLook, seed: number, to: THREE.Object3D = this.g.gfx.scene, speaker?: Folk, name?: string): Actor {
    const a = this.st.cast.bring(key, look, seed, to, speaker, name);
    // (they do what the scene says and nothing else)
    a.anim.still = true;
    this.up.push(a.root);
    this.after(() => {
      if (this.st.cast.get(key) === a) this.st.cast.off(key);
    });
    return a;
  }

  /** The light of the scene, held; everything back as it was when it is over. */
  grade(o: Grade): void {
    if (!this.graded) {
      const fx = this.g.gfx.fx;
      const was = { exposure: fx.exposure, desat: fx.desat, bloom: fx.bloom, vignette: fx.vignette, dust: atmo.uDust.value, fog: atmo.uFogDensity.value };
      const col = [atmo.uSunCol, atmo.uSkyCol, atmo.uGroundCol].map((u) => u.value.clone());
      const rm = [room.warm, room.cool].map((u) => u.value.clone());
      this.after(() => {
        fx.exposure = was.exposure;
        fx.desat = was.desat;
        fx.bloom = was.bloom;
        fx.vignette = was.vignette;
        atmo.uDust.value = was.dust;
        atmo.uFogDensity.value = was.fog;
        [atmo.uSunCol, atmo.uSkyCol, atmo.uGroundCol].forEach((u, i) => u.value.copy(col[i]!));
        [room.warm, room.cool].forEach((u, i) => u.value.copy(rm[i]!));
        this.g.gfx.heldEye = null;
      });
    }
    this.graded = { ...this.graded, ...o };
    this.light(this.graded);
  }

  private light(o: Grade): void {
    const fx = this.g.gfx.fx;
    if (o.exposure !== undefined) fx.exposure = o.exposure;
    if (o.desat !== undefined) fx.desat = o.desat;
    if (o.bloom !== undefined) fx.bloom = o.bloom;
    if (o.vignette !== undefined) fx.vignette = o.vignette;
    if (o.dust !== undefined) atmo.uDust.value = o.dust;
    if (o.fog !== undefined) atmo.uFogDensity.value = o.fog;
    if (o.eye !== undefined) this.g.gfx.heldEye = o.eye;
    if (o.sun) atmo.uSunCol.value.setRGB(...(o.sun as [number, number, number]));
    if (o.sky) atmo.uSkyCol.value.setRGB(...(o.sky as [number, number, number]));
    if (o.ground) atmo.uGroundCol.value.setRGB(...(o.ground as [number, number, number]));
    if (o.warm) {
      room.warmDir.value.set(...(o.warm.from as [number, number, number])).normalize();
      if (o.warm.in) room.warmDir.value.transformDirection(o.warm.in.matrixWorld);
      room.warm.value.setRGB(...(o.warm.color as [number, number, number]));
    }
    if (o.cool) room.cool.value.setRGB(...(o.cool as [number, number, number]));
  }

  /** Whoever the world has walking about under these names is not in the picture (the scene brings its own): back when it is over. */
  away(...who: string[]): void {
    for (const id of who) {
      const root = this.st.npcAt(id)?.human?.root;
      if (!root) continue;
      const was = root.scale.clone();
      root.scale.setScalar(0.0001);
      this.after(() => root.scale.copy(was));
    }
  }

  /** Nobody of the town's own walks through this picture: back on their way when it is over. */
  noWalkers(): void {
    const all = this.g.rpg.town.folk.map((f) => f.human?.root).filter((r) => !!r);
    for (const root of all) {
      const was = root!.scale.clone();
      root!.scale.setScalar(0.0001);
      this.after(() => root!.scale.copy(was));
    }
  }

  /** The crew who ride this train, alive or lying on it, are not in the picture: back, as they were, when it is over. */
  noCrew(): void {
    for (const m of this.g.mobs.list) {
      const root = m.frame && this.g.train.vehicles.some((v) => v.node === m.frame!.node) ? m.body.root : null;
      if (!root) continue;
      const was = root.scale.clone();
      root.scale.setScalar(0.0001);
      // (and held: one that is only hidden goes on swinging, and the ring of its blow is seen)
      m.setAggro(false);
      const own = m as { update?: (dt: number) => void };
      own.update = () => {};
      this.after(() => {
        root.scale.copy(was);
        delete own.update;
      });
    }
  }

  /** The drifter is elsewhere in this picture: not drawn until it is over. */
  hideDrifter(hide = true): void {
    const root = this.g.player.human.root;
    if (hide && !this.hidden) this.after(() => (root.visible = true));
    this.hidden ||= hide;
    root.visible = !hide;
  }
  private hidden = false;

  /** Stand the drifter in one of the set's places, by the body alone (the feet of the capsule go too). */
  stand(on: THREE.Object3D, at: P3, yaw: number): void {
    const pl = this.g.player;
    on.updateWorldMatrix(true, false);
    on.localToWorld(_v.set(...at));
    pl.placeUnchecked(_v.x, _v.y, _v.z);
    pl.platformVel.set(0, 0, 0);
    const e = new THREE.Euler().setFromRotationMatrix(on.matrixWorld, 'YXZ');
    pl.yaw = e.y + yaw;
    pl.human.root.rotation.set(0, pl.yaw, 0);
  }

  /** A car of the train as a place. */
  car(i: number, name: string): Vehicle {
    const v = this.g.train.vehicles[i]!;
    this.spaces.set(name, v.node);
    return v;
  }
}
