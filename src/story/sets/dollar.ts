// 3. "It's only a dollar" (docs/v3/art/scenes/only-a-dollar.jpg), and what it
// costs. Jim's table on the porch of the Brass Bell; Amos, kind and going home,
// takes a hat off a post and goes down the steps; a shot, from the chair the
// lens is in; the hat, in the street; the next card.
//
// Nobody is seen hit. The place is the saloon's own porch: x runs along its
// wall, z out from the wall to the street, and y is over the boards. The street
// has a place of its own, where the hat came to rest.
import * as THREE from 'three';
import { take } from '../props/kept';
import { MOODS } from '../../chars/folk/face';
import type { Humanoid } from '../../chars/humanoid';
import { lookFor } from '../../chars/looks';
import { B } from '../../chars/skeleton';
import { buildWeapon } from '../../chars/weapons';
import { disposeTree } from '../../render/dispose';
import { poi } from '../../world/pois';
import type { Actor } from '../actors';
import { at, forge, painted } from '../props/plate';
import { Hat, HAT_LIES, under } from '../props/hat';
import { Steam } from '../props/steam';
import { glaze } from '../props/stuff';
import { card, coffeePot, dollar, faroTable } from '../props/table';
import { feel, handTo, lastWord, setPose } from './pose';
import { SceneSet } from './set';

/** The front wall of the saloon (world/places/brasscap.ts): it faces the street, west. */
const WALL = { x: 238.6, z: 75.2, yaw: -Math.PI / 2 } as const;
const TABLE = [2.35, 0, 1.2] as const;
const JIM = { x: 3.3, z: 1.05, yaw: -Math.PI / 2 } as const;
/** Where Amos stands to say it; by the post, and the way out to the street. */
const AMOS = { x: 0.78, z: 1.25, yaw: Math.PI / 2 } as const;
const GO: readonly [number, number][] = [[0.78, 1.25], [0.98, 1.86], [0.4, 2.9], [0.12, 5], [-0.4, 8]];
/** The hat, on a nail in the second post from the door. */
const POST = { x: 1.372, y: 1.6, z: 2.24 } as const;
/** A third at the table, their back to the street. */
const THIRD = { x: 1.56, z: 1.74, yaw: 2.13 } as const;
/** Where the hat came to rest, in the porch's own measure: past the shadow of the houses over the way, where the last sun comes in between them. */
const LAY = { x: 0.45, z: 5.5 } as const;
/** The seat of a chair, and what a body's feet are under it. */
const SEAT = 0.47;
const HIP = 0.8;
/** Along `GO`, metres. */
const PATH = GO.map((_, i) => GO.slice(1, i + 1).reduce((d, q, k) => d + Math.hypot(q[0] - GO[k]![0], q[1] - GO[k]![1]), 0));
/** The hand is on the hat, and the hat is on; seconds after the cut to the post. */
const TAKES = 1.05;
const PUTS = 1.75;
/** Amos, from where the hat is: only a hand comes into the picture, and the pot by it. */
const BODY = { yaw: -0.7, hand: [0.31, 0.02], pot: [0.36, 0.66] } as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _n = new THREE.Matrix4();
const ease = THREE.MathUtils.smoothstep;

/** Bentwood: a round seat, four legs, a hoop for the back. */
function chair(): THREE.Mesh {
  const c = 0x3a2016;
  const p: THREE.BufferGeometry[] = [painted(new THREE.CylinderGeometry(0.205, 0.2, 0.035, 28), c, 0.5, at(0, SEAT - 0.018, 0))];
  const tube = (pts: [number, number, number][], r: number) => painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 18, r, 8), c, 0.5);
  for (const sx of [-1, 1]) {
    p.push(tube([[sx * 0.15, SEAT - 0.03, 0.15], [sx * 0.175, 0.22, 0.18], [sx * 0.19, 0, 0.2]], 0.015));
    p.push(tube([[sx * 0.15, SEAT - 0.03, -0.14], [sx * 0.17, 0.22, -0.18], [sx * 0.19, 0, -0.23]], 0.015));
  }
  p.push(painted(new THREE.TorusGeometry(0.165, 0.009, 7, 30), c, 0.5, at(0, 0.2, 0, Math.PI / 2)));
  p.push(tube([[-0.17, SEAT, -0.13], [-0.19, 0.72, -0.2], [-0.13, 0.94, -0.25], [0, 0.99, -0.26], [0.13, 0.94, -0.25], [0.19, 0.72, -0.2], [0.17, SEAT, -0.13]], 0.014));
  p.push(tube([[-0.09, SEAT, -0.16], [-0.1, 0.72, -0.2], [0, 0.85, -0.235], [0.1, 0.72, -0.2], [0.09, SEAT, -0.16]], 0.011));
  return forge(glaze(), p);
}

/** A body of V3 whose hat has a bone of its own (People pack them so one by one). The others keep it on. */
export const loose = (h: Humanoid): boolean => !!(h as { file?: { info?: { hat?: unknown } } }).file?.info?.hat;
/** Put that hat somewhere in the world, for this frame: `on`'s place, `at` and `turn` in it. The animator has it back on the head by the next. */
export function hatTo(h: Humanoid, on: THREE.Object3D, at: THREE.Vector3Tuple, turn: THREE.Vector3Tuple): void {
  const b = h.rig.bones[B.hat]!;
  const head = b.parent!;
  head.updateWorldMatrix(true, false);
  on.updateWorldMatrix(true, false);
  _m.compose(_v.set(...at), _q.setFromEuler(_e.set(...turn)), _w.set(1, 1, 1)).premultiply(on.matrixWorld).premultiply(_n.copy(head.matrixWorld).invert());
  _m.decompose(b.position, b.quaternion, _w);
}

/**
 * Its cord runs from the brim to the jaw, in one skin with both: off the head it was a line drawn across the
 * street. The few triangles that hold the two together are folded away until the returned function is called.
 */
export function untie(h: Humanoid): () => void {
  const undo: (() => void)[] = [];
  h.root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    const { index, attributes } = m.geometry ?? {};
    if (!m.isSkinnedMesh || !index || !attributes?.skinIndex || !attributes.skinWeight) return;
    const hat = m.skeleton.bones.indexOf(h.rig.bones[B.hat]!);
    const [si, sw] = [attributes.skinIndex, attributes.skinWeight];
    const on = (v: number): boolean => {
      let w = 0;
      for (let k = 0; k < 4; k++) if (si.getComponent(v, k) === hat) w += sw.getComponent(v, k);
      return w > 0.5;
    };
    const was: [number, number, number][] = [];
    if (hat >= 0) for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const n = +on(a) + +on(b) + +on(c);
      if (n === 1 || n === 2) was.push([i, b, c]);
    }
    if (!was.length) return;
    for (const [i] of was) index.setX(i + 1, index.getX(i)).setX(i + 2, index.getX(i));
    index.needsUpdate = true;
    undo.push(() => {
      for (const [i, b, c] of was) index.setX(i + 1, b).setX(i + 2, c);
      index.needsUpdate = true;
    });
  });
  return () => undo.forEach((f) => f());
}

/** Where the hat lies when the scene is over (story.ts leaves it there until Jim is seen to). */
export function hatLies(g: { terrain: { heightAt(x: number, z: number): number } }): { x: number; y: number; z: number; yaw: number } {
  const x = WALL.x - LAY.z;
  const z = WALL.z + LAY.x;
  return { x, y: g.terrain.heightAt(x, z) + HAT_LIES, z, yaw: WALL.yaw + 2.5 };
}

export class DollarSet extends SceneSet {
  private porch!: THREE.Group;
  private jim!: Actor;
  private amos!: Actor;
  private pot!: { root: THREE.Group; lid: THREE.Mesh };
  private readonly chairs: THREE.Mesh[] = [];
  private readonly shades: THREE.Mesh[] = [];
  private hat!: Hat;
  private gun!: THREE.Object3D;
  private smoke!: Steam;
  private world!: (k: number) => void;
  private next!: THREE.Mesh;
  private third!: Actor;
  private street!: THREE.Group;
  private sun!: ReturnType<SceneSet['lamp']>;
  private bang!: ReturnType<SceneSet['lamp']>;
  private low!: ReturnType<SceneSet['lamp']>;
  private readonly was = { at: new THREE.Vector3(), yaw: 0 };
  /** When the shot is heard; -1 before. */
  private shotAt = -1;
  private fallen = false;
  private puffs = 0;
  private dustAt = 0;

  enter(): void {
    const g = this.g;
    const pl = g.player;
    this.was.at.copy(pl.pos);
    this.was.yaw = pl.yaw;
    const s = poi('saloon')!;
    const y = g.physics.groundY(WALL.x - 1.3, g.terrain.heightAt(s.x, s.z) + 2.4, WALL.z + 2.3, 5);
    this.porch = this.space('porch', WALL.x, y, WALL.z, WALL.yaw);
    pl.mode = 'ride';
    // who the world has standing here just now is not in this picture
    this.away('amos', 'mags');

    const table = faroTable();
    table.position.set(...TABLE);
    this.add(table, this.porch);
    const coin = dollar();
    coin.position.set(TABLE[0] - 0.12, 0.764, TABLE[2] + 0.08);
    this.add(coin, this.porch);
    // the deal: a few face down before Jim, one face up
    for (let i = 0; i < 4; i++) {
      const c = this.add(card(1, i !== 2), this.porch);
      c.position.set(TABLE[0] + 0.2 - (i === 2 ? 0.14 : 0), 0.7635 + i * 0.0006, TABLE[2] - 0.12 + i * 0.045);
      c.rotation.y = Math.PI / 2 + (i - 1.5) * 0.13;
    }
    for (const [x, z, r] of [[JIM.x, JIM.z, JIM.yaw], [TABLE[0] - 0.05, TABLE[2] + 0.88, Math.PI], [THIRD.x, THIRD.z, THIRD.yaw]] as const) {
      const c = chair();
      c.position.set(x, 0, z);
      c.rotation.y = r;
      this.chairs.push(this.add(c, this.porch));
    }

    this.jim = this.bring('jim', lookFor('dandy_jim'), 77, this.porch);
    this.jim.at(JIM.x, SEAT - HIP, JIM.z, JIM.yaw);
    this.next = card(1);
    this.next.rotation.set(-Math.PI / 2 + 0.25, 0, 0.1, 'YXZ');
    this.jim.human.sockets.handR.add(this.next);
    this.next.position.set(0, -0.02, 0.05);
    lastWord(this.jim, () => this.deal());

    this.amos = this.bring('amos', { ...lookFor('amos'), hat: 'none' }, 14, this.porch);
    this.pot = coffeePot();
    this.add(this.pot.root, this.porch);
    lastWord(this.amos, () => this.kind());
    this.after(lastWord(pl, () => this.sit()));

    // somebody else who is losing, between a hat and a collar
    this.third = this.bring('third', { skin: 0xb5825c, hair: 0x2a1c12, shirt: 0x6a5a44, pants: 0x3a3028, boots: 0x231a14, hat: 'bowler', hatCol: 0x2a2320, coat: 'vest', coatCol: 0x33363e }, 61, this.porch);
    this.third.at(THIRD.x, SEAT - HIP, THIRD.z, THIRD.yaw);
    lastWord(this.third, () => this.lose());

    // what did it lies by the dollar afterwards
    const gun = buildWeapon('revolvers').mesh;
    gun.rotation.set(0, 2.2, Math.PI / 2);
    gun.position.set(TABLE[0] + 0.13, 0.785, TABLE[2] + 0.2);
    this.gun = this.add(gun, this.porch);
    this.smoke = take('steam', () => new Steam());
    this.smoke.look.lit.value.setRGB(0.95, 0.72, 0.56);
    this.smoke.look.dark.value.setRGB(0.44, 0.33, 0.29);
    this.smoke.look.torn.value = 0.75;
    this.add(this.smoke.mesh);

    // the street, where it came to rest
    this.porch.updateWorldMatrix(true, false);
    this.porch.localToWorld(_v.set(LAY.x, 0, LAY.z));
    const ground = g.terrain.heightAt(_v.x, _v.z);
    this.street = this.space('street', _v.x, Math.max(ground, g.physics.groundY(_v.x, ground + 0.5, _v.z, 1.5)), _v.z, WALL.yaw);
    this.hat = new Hat();
    this.add(this.hat.root, this.street);

    // the last of the sun down the street, and the porch lantern
    this.lamp([1.4, 2.2, 0.5], 0xffc58e, 4.6, { on: this.porch, intensity: 0.22, flicker: 0.05 });
    this.sun = this.lamp([1.6, 1.8, 3.2], 0xffb888, 4.2, { on: this.porch, intensity: 0.45 });
    // Jim's side of the table, for as long as it takes
    this.bang = this.lamp([JIM.x - 0.25, 0.92, JIM.z - 0.1], 0xffc070, 3.6, { on: this.porch, intensity: 0 });
    // and the sun, along the ground
    this.low = this.lamp([-0.9, 0.5, 1.5], 0xff9a50, 4, { on: this.street, intensity: 0 });
    this.world = this.worldLamps(this.porch.localToWorld(_v.set(0.8, 2.2, 1.4)), 5);
    this.grade({ exposure: 1, eye: 1, vignette: 1.05, warm: { in: this.porch, from: [-0.5, 0.35, 0.85], color: [2.2, 1.05, 0.42] } });
  }

  override act(e: string): boolean {
    if (e !== 'amos_shot') return false;
    this.shotAt = this.t;
    // the piano stops, and everybody in there
    this.st.stopped = true;
    this.after(() => (this.st.stopped = false));
    this.g.sound.cue('shot_revolver', this.porch.localToWorld(_v.set(JIM.x, 1.2, JIM.z)));
    return true;
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    if (name === 'amos') return this.amos.root.getWorldPosition(out);
    if (name === 'jim') return this.jim.root.getWorldPosition(out);
    if (name === 'card') return this.next.getWorldPosition(out);
    if (name === 'hat') return this.hat.root.getWorldPosition(out);
    if (name === 'face') return this.g.player.human.sockets.head.getWorldPosition(out);
    return null;
  }

  override update(t: number, dt: number): void {
    const pl = this.g.player;
    const [, , him, post, faces, street, last] = [0, 1, 2, 3, 4, 5, 6].map((i) => this.cut(i)) as [number, number, number, number, number, number, number];
    const since = this.shotAt < 0 ? -1 : t - this.shotAt;
    const out = t >= street && t < last;

    // ---- the drifter: at the table, looking after Amos; then behind them; then at Jim
    this.stand(this.porch, [TABLE[0] - 0.05, SEAT - HIP, TABLE[2] + 0.88], Math.PI);
    pl.human.root.visible = t < him || (t >= faces && t < street);
    if (since >= 0) feel(pl.human, { ...MOODS.startled! }, [0.25, 0.05]);
    else feel(pl.human, t < this.cut(1) ? MOODS.plain! : MOODS.hard!, t < this.cut(1) ? [0.1, -0.35] : t < him ? [-0.45, 0] : [0.3, -0.05]);

    // (the saloon's own lantern hangs a hand from their face when they say it)
    this.world(t >= him && t < post ? 0.3 : 1);
    // (nor may the scene's own burn out Amos's face, a metre from it)
    this.sun.light.intensity = t >= him && t < post ? 0.2 : 0.45;

    // ---- Amos: at the end of the table; the hat; the steps; and then not
    const go = t - post;
    if (go < 0) this.amos.at(AMOS.x, 0, AMOS.z, AMOS.yaw);
    else if (!this.fallen) this.leaves(go);
    this.amos.root.visible = !this.hides(t) && t < last && !(this.fallen && !out);
    feel(this.amos.human, MOODS.warm!, [go > 0 ? -0.1 : 0, -0.05]);
    if (since >= 0.9 && !this.fallen) this.fall();
    if (out) this.lies(t - street, dt);
    for (const m of this.shades) m.visible = out;
    this.hat.root.visible = out;
    this.pot.root.visible = out || (t < faces && !this.fallen);

    // ---- the others
    this.jim.root.visible = t < him || t >= last;
    this.third.root.visible = t < him || (t >= faces && t < street);
    // (nobody's empty chair stands in front of a man going home)
    for (const c of this.chairs) c.visible = t < him || t >= faces;
    feel(this.jim.human, { ...MOODS.wry, ...(t >= last ? { blinkL: 0.25, blinkR: 0.25 } : {}) }, [t >= last ? 0.25 : 0, t >= last ? -0.05 : -0.15]);
    this.next.visible = t >= last;
    this.gun.visible = t >= last;

    // ---- the shot: from the chair the lens is beside. What it lights is them.
    const lit = since >= 0 ? Math.max(0, 1 - since / 0.12) : 0;
    this.bang.light.intensity = t < street ? lit * 4 : 0;
    this.low.light.intensity = out ? 0.9 : 0;
    if (since >= 0 && t < street && this.puffs < 1 + since * 26 && since < 0.7) {
      this.puffs++;
      this.porch.localToWorld(_v.set(JIM.x - 0.42 + Math.random() * 0.08, 0.9, JIM.z - 0.02 + Math.random() * 0.1));
      this.smoke.puff({ at: _v, vel: _w.set(-0.5 - Math.random() * 0.3, 0.18 + Math.random() * 0.2, -0.45 - Math.random() * 0.3), size: 0.07, grow: 5, life: 2.2, alpha: 0.5, rise: 0.16, drag: 1.5, swell: 0.2 });
    }
    if (t >= last && this.puffs < 60 && Math.random() < dt * 12) {
      this.gun.getWorldPosition(_v);
      this.smoke.puff({ at: _v, vel: _w.set(0, 0.12, 0), size: 0.012, grow: 8, life: 1.6, alpha: 0.35, rise: 0.08, drag: 0.7, swell: 0.1 });
    }
    if (since >= 0) this.empty();
    this.smoke.update(dt, this.g.gfx.camera.position);
  }

  /** Amos is not drawn: behind the lens, or past where it looks. Nobody is seen hit. */
  private hides(t: number): boolean {
    return (t >= this.cut(1) && t < this.cut(2)) || (t >= this.cut(4) && t < this.cut(5));
  }

  /** At a shot there is nobody in a street. */
  private empty(): void {
    const { town, npcs } = this.g.rpg;
    for (const r of [...town.folk.map((f) => f.human?.root), ...town.drifters.map((d) => d.root), ...npcs.list.map((n) => n.human?.root)]) if (r && r.visible) {
      r.visible = false;
      this.after(() => (r.visible = true));
    }
  }

  /** From the table to the post, and down the steps: along `GO`, by the clock. */
  private leaves(go: number): void {
    // to the post in 0.9 s; there until the hat is on; then at a walk
    const walked = go < 0.9 ? ease(go, 0, 0.9) * PATH[1]! : PATH[1]! + Math.max(0, go - 1.75) * 1.25 * ease(go, 1.7, 2.3);
    let k = 1;
    while (k < GO.length - 1 && walked > PATH[k]!) k++;
    const f = Math.min(1.4, (walked - PATH[k - 1]!) / (PATH[k]! - PATH[k - 1]!));
    const x = GO[k - 1]![0] + (GO[k]![0] - GO[k - 1]![0]) * f;
    const z = GO[k - 1]![1] + (GO[k]![1] - GO[k - 1]![1]) * f;
    // round to the post, then out
    const yaw = THREE.MathUtils.lerp(THREE.MathUtils.lerp(AMOS.yaw, 0.62, ease(go, 0, 0.7)), 0, ease(go, 1.5, 2.2));
    this.amos.at(x, -0.34 * ease(z, 2.7, 3.5), z, yaw);
    this.amos.anim.speed = go < 0.9 ? 0.7 : 1.25 * ease(go, 1.7, 2.1);
  }

  /** Off the picture: down, before anybody looks. */
  private fall(): void {
    this.fallen = true;
    // Amos was going up the street, to the office. What reaches the picture is one hand.
    this.street.add(this.amos.root);
    this.amos.anim.speed = 0;
    this.amos.at(BODY.hand[0] + 2, 0, BODY.hand[1], BODY.yaw);
    this.amos.anim.play('death_fwd');
    const p = this.pot.root;
    this.street.add(p);
    p.position.set(BODY.pot[0], 0.07, BODY.pot[1]);
    p.rotation.set(0, 2.5, -Math.PI / 2 - 0.1);
    // the lid came off it
    const lid = this.pot.lid;
    this.street.add(lid);
    lid.position.set(0.12, 0.012, 0.42);
    lid.rotation.set(0.1, 0, 0.06);
    this.after(() => disposeTree(lid));
    for (const [x, z, w, d, k] of [[0, 0, 0.21, 0.23, 0.75], [BODY.hand[0] + 0.02, BODY.hand[1], 0.15, 0.08, 0.6], [BODY.pot[0], BODY.pot[1], 0.15, 0.13, 0.65]] as const) {
      const m = this.add(under(w, d, k), this.street);
      m.position.set(x, 0.004, z);
      m.visible = false;
      this.shades.push(m);
    }
  }

  /** The hat, on its brim in the dust. The wind has its edge, and lets go. */
  private lies(k: number, dt: number): void {
    const h = this.hat.root;
    const gust = 0.12 + 0.88 * Math.max(0, Math.sin(k * 1.7 - 0.2)) ** 2 * (0.8 + 0.2 * Math.sin(k * 5.3));
    this.hat.blow(k, -0.93, gust);
    h.position.set(0, HAT_LIES + 0.006 * gust, 0);
    h.rotation.set(0.06 - 0.05 * gust, 2.5 + 0.03 * gust, 0.03 + 0.06 * gust, 'YXZ');
    // and dust, going by along the ground
    this.dustAt -= dt * (0.4 + gust);
    if (this.dustAt < 0) {
      this.dustAt = 0.07;
      this.street.localToWorld(_v.set(0.9 + Math.random() * 0.4, 0.02, Math.random() * 3.2 - 0.5));
      const n = 0.7 + Math.random() * 0.5;
      this.smoke.puff({ at: _v, vel: _w.set(0, 0.03, -n), size: 0.07, grow: 4, life: 1.8, alpha: 0.13, rise: 0.02, drag: 0.15, swell: 0.12 });
    }
  }

  /** The drifter at the table: hands off it, starting to stand. */
  private sit(): void {
    const t = this.t;
    const h = this.g.player.human;
    const up = ease(t, this.cut(1) + 0.2, this.cut(1) + 1.1);
    const s = this.shotAt < 0 ? -1 : t - this.shotAt;
    // the start; round to the street; and back, to who is behind the lens
    const jump = s >= 0 ? ease(s, 0, 0.07) * (1 - 0.7 * ease(s, 0.1, 0.5)) : 0;
    const round = s >= 0 ? ease(s, 0.18, 0.62) * (1 - ease(s, 1.35, 1.95)) : 0;
    const back = s >= 0 ? ease(s, 1.35, 1.95) : 0;
    const after = t >= this.cut(4) && s < 0 ? 1 : 0;
    setPose(h, {
      hips: [0, 0, 0], spine: [0.1 + 0.12 * up - 0.12 * jump, 0.2 * round, 0], chest: [0.06 - 0.1 * jump, 0.24 * round, 0], neck: [-0.06 * jump, 0.24 * round, 0],
      head: [0.12 - 0.2 * up - 0.06 * jump, -0.2 * up * (1 - round) * (1 - after) + 0.5 * round - 0.42 * back, 0],
      thighL: [-1.5, 0, 0.12], shinL: [1.5, 0, 0], thighR: [-1.5, 0, -0.12], shinR: [1.5, 0, 0], footL: [0, 0, 0], footR: [0, 0, 0],
      tailL: [0.9, 0, 0.3], tailR: [0.9, 0, -0.3],
    });
    this.porch.updateWorldMatrix(true, false);
    handTo(h, 'L', this.porch.localToWorld(_v.set(TABLE[0] - 0.26, 0.79 + 0.03 * jump, TABLE[2] + 0.42)), _w.set(0.8, -0.6, 0));
    handTo(h, 'R', this.porch.localToWorld(_v.set(TABLE[0] + 0.12, 0.79 + 0.02 * jump, TABLE[2] + 0.43)), _w.set(-0.8, -0.6, 0));
  }

  /** The third at the table: two cards held close; then nobody is looking at cards. */
  private lose(): void {
    const h = this.third.human;
    const s = this.shotAt < 0 ? -1 : this.t - this.shotAt;
    const jump = s >= 0 ? ease(s, 0, 0.06) * (1 - 0.5 * ease(s, 0.12, 0.5)) : 0;
    const up = s >= 0 ? ease(s, 0.12, 0.5) : 0;
    setPose(h, {
      hips: [0, 0, 0], spine: [0.2 - 0.1 * up, -0.4 * up, 0], chest: [0.16 + 0.16 * jump, -0.35 * up, 0], neck: [0.1, -0.25 * up, 0], head: [0.34 - 0.36 * up, -0.55 * up, 0],
      thighL: [-1.5, 0, 0.12], shinL: [1.5, 0, 0], thighR: [-1.5, 0, -0.12], shinR: [1.5, 0, 0], footL: [0, 0, 0], footR: [0, 0, 0],
    });
    const r = this.third.root;
    r.updateWorldMatrix(true, false);
    handTo(h, 'R', r.localToWorld(_v.set(-0.09, 1.2 - 0.05 * up, 0.38)), _w.set(-0.8, -0.6, 0));
    handTo(h, 'L', r.localToWorld(_v.set(0.09, 1.18 - 0.05 * up, 0.38)), _w.set(0.8, -0.6, 0));
  }

  /** The pot in the left hand. The right one out, palm up: let it go. Then up to the nail, and to the head. */
  private kind(): void {
    const h = this.amos.human;
    const t = this.t;
    const go = t - this.cut(3);
    // it hangs by the brim on a nail; then it is in a hand; then on (and the one in the street is `this.hat`)
    const own = loose(h);
    // (the pot the body has of its own, in the hand that wants to be free: this one is in the other)
    h.sockets.handR.userData.gripCurl = 0.45;
    if (this.fallen) {
      // face down and away; the near arm out along the ground
      setPose(h, { handL: [-0.1, 0, 0.1] });
      if (own) hatTo(h, this.street, [0, -4, 0], [0, 0, 0]);
      // the body is where it is; it is the hand that has a mark
      h.sockets.handL.getWorldPosition(_v);
      this.street.worldToLocal(_v);
      const r = this.amos.root;
      r.position.x += BODY.hand[0] - _v.x;
      r.position.z += BODY.hand[1] - _v.z;
      r.position.y += Math.max(-0.2, Math.min(0.2, 0.035 - _v.y));
      r.updateWorldMatrix(true, true);
      return;
    }
    const nod = Math.sin(t * 2.2) * 0.015;
    const him = this.cut(2);
    const out = go < 0 ? ease(t, him - 0.1, him + 0.5) * (1 - 0.75 * ease(t, him + 1.7, him + 2.4)) : 0;
    const r = this.amos.root;
    if (go < 2) setPose(h, { spine: [0.05, 0, 0.02], chest: [0.05 + nod, 0, 0], neck: [0, 0, 0], head: [0.05 + nod, go < 0 ? 0.05 : 0.45 * ease(go, 0.2, 0.7) * (1 - ease(go, 1.4, 2)), 0.05] }, go < 0 ? 1 : 1 - ease(go, 1.6, 2));
    setPose(h, { armL: [0.08, 0, 0.2], foreL: [-0.2, 0, 0] });
    r.updateWorldMatrix(true, false);
    if (go < 0) handTo(h, 'R', r.localToWorld(_v.set(-0.26 - 0.04 * out, 0.95 + 0.2 * out, 0.16 + 0.32 * out)), _w.set(-0.7, -0.7, 0), Math.min(1, out * 1.4));
    else {
      // (a hat that is only on the head is only touched)
      const to = ease(go, 0.35, TAKES - 0.05) * (1 - ease(go, TAKES + 0.05, PUTS - 0.1));
      const on = ease(go, TAKES + 0.05, PUTS - 0.1) * (1 - ease(go, PUTS + 0.1, PUTS + 0.6));
      const b = h.rig.bones[B.head]!;
      b.updateWorldMatrix(true, false);
      if (on > 0) handTo(h, 'R', b.localToWorld(_v.set(-0.13, 0.13, 0.15)), _w.set(-0.9, -0.3, 0), on);
      if (to > 0 && own) handTo(h, 'R', this.porch.localToWorld(_v.set(POST.x - 0.06, POST.y - 0.03, POST.z - 0.1)), _w.set(-0.7, -0.7, 0), to);
    }
    if (own && go < TAKES) hatTo(h, this.porch, [POST.x, POST.y, POST.z], [-1.3, 0, 0.12]);
    else if (own && go < PUTS) hatTo(h, h.sockets.handR, [0, -0.05, 0.13], [0.3, 0, 0]);
    // the pot hangs from the other: upright, whatever the wrist does
    const p = this.pot.root;
    h.sockets.handL.getWorldPosition(_v);
    this.porch.worldToLocal(_v);
    p.position.set(_v.x, _v.y - 0.17, _v.z);
    p.rotation.set(Math.sin(t * 2.6) * 0.05, r.rotation.y, 0);
  }

  /** Jim: back in his chair, one arm along it; the card comes up as he looks at who is next. */
  private deal(): void {
    const h = this.jim.human;
    const t = this.t;
    const last = this.cut(6);
    const up = ease(t, last + 0.1, last + 0.9);
    setPose(h, {
      hips: [0, 0, 0], spine: [-0.16, 0, 0], chest: [-0.06, 0, 0.04], neck: [0.02 - 0.1 * up, 0, 0], head: [0.12 - 0.26 * up, 0.18 * up, 0.05],
      thighL: [-1.45, 0, 0.2], shinL: [1.35, 0, 0], thighR: [-1.55, 0, -0.1], shinR: [1.5, 0, 0], footL: [0, 0, 0], footR: [0, 0, 0],
      armL: [-0.5, 0, 0.5], foreL: [-0.9, 0, -0.3], tailL: [0.9, 0, 0.3], tailR: [0.9, 0, -0.3],
    });
    this.porch.updateWorldMatrix(true, false);
    if (t >= last) handTo(h, 'R', this.porch.localToWorld(_v.set(JIM.x - 0.4, 0.86 + 0.24 * up, JIM.z + 0.16)), _w.set(-0.7, -0.7, 0));
    else handTo(h, 'R', this.porch.localToWorld(_v.set(JIM.x - 0.52 + 0.03 * Math.sin(t * 2), 0.8, JIM.z + 0.1)), _w.set(-0.7, -0.7, 0));
  }

  override leave(): void {
    const pl = this.g.player;
    pl.mode = 'move';
    pl.placeUnchecked(this.was.at.x, this.was.at.y, this.was.at.z);
    pl.yaw = this.was.yaw;
    pl.human.root.rotation.set(0, pl.yaw, 0);
    pl.human.root.visible = true;
    feel(pl.human, {}, [0, 0]);
    this.next.userData.done?.();
  }
}
