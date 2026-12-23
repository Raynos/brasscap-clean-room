// 8. The empty chain, and the cord (docs/v3/art/scenes/empty-chain.jpg). The
// coach first, in the same frame as on the first night: nobody on the benches.
// Then the cab door; the cuff that was Sam's, open; the drifter, who looks at
// it and then does not; and the cord. Four notes, the canyon gives them back,
// and nobody answers. No words in it.
import * as THREE from 'three';
import { MOODS } from '../../chars/folk/face';
import { castsDynamic } from '../../render/shadows';
import { drifterOf } from '../drifters';
import { Hand } from '../props/hand';
import { at, forge, painted, pipe, plate, rivets } from '../props/plate';
import { metal } from '../props/stuff';
import { Steam } from '../props/steam';
import { cuff, link } from '../props/things';
import { Cab } from './cab';
import { EMPTY } from './marks';
import { coachRoom, floorShade, type CoachRoom } from './nine';
import { feel, handTo, lastWord } from './pose';
import { SceneSet } from './set';

/** The door between the tender and the fire: its hinge, in the engine's own metres. It opens away from the lens. */
const DOOR = { x: -0.86, y: 2.62, z: -2.72, w: 0.78, h: 1.9 } as const;
/** What it is hung from, and how far down the cuff is. */
const HOOK = { x: -0.24, y: 3.42, z: -1.72 } as const;
const DROP = 0.62;
/** At the regulator, facing the fire. */
const YOU = { x: 0.02, y: 1.55, z: -2.16, yaw: 0.0 } as const;
/** At the window of the cab, and the cord drawn over to it: seen from outside. */
const WINDOW = { x: -0.95, y: 1.4, z: -1.68, yaw: -0.65 } as const;
const PULL = { x: -1.06, y: 3.04, z: -1.26 } as const;
/** Where the engine is on the line when the lens is outside with it (the first trestle), and how fast it goes. */
const CALLS = 122.5;
/** (Between the trestle's fire barrels and its last lamp: both would go by at a hand from the lens.) */
const PACE = 4.2;
/** When each of the four notes begins (story.ts blows them). */
const NOTES = [0, 1.15, 1.75, 2.35] as const;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const ease = THREE.MathUtils.smoothstep;

export class EmptySet extends SceneSet {
  private cab!: Cab;
  private coach!: CoachRoom;
  private shade!: THREE.Mesh;
  private door!: THREE.Group;
  private hand!: Hand;
  private iron!: THREE.Group;
  private steam!: Steam;
  private blown = 0;
  private inCoach: { light: { intensity: number } }[] = [];
  private onYou!: { light: { intensity: number } };
  private onIron!: { light: { intensity: number } };
  private readonly was = new THREE.Vector3();

  enter(): void {
    const g = this.g;
    const loco = g.train.loco;
    loco.node.updateWorldMatrix(true, false);
    loco.node.worldToLocal(this.was.copy(g.player.pos));
    // (from the roof of the cab, or off the train's side: at the throttle)
    if (Math.abs(this.was.x) > 1.1 || Math.abs(this.was.z + 1.9) > 1.3 || this.was.y > 2.6) this.was.set(YOU.x, YOU.y + 0.05, YOU.z);
    g.player.anim.stopAll();
    this.noCrew();
    // (wherever they took the engine: the call goes out over the river, with the walls ahead to give it back, and
    // the coach is dark. In the bore there would be neither. The train is carried on under the first picture)
    g.train.hold('story', PACE);
    g.train.speed = PACE;
    g.train.jump(CALLS - PACE * this.cut(4));
    this.after(() => g.train.hold('story', null));
    this.cab = new Cab(this);
    const node = this.cab.node;
    this.grade({ eye: 1, vignette: 1.05, warm: { in: node, from: [0.05, -0.12, 1], color: [2.6, 0.95, 0.24] } });

    // ---- the coach, as they left it: the cuffs still swing (the Train lane's; `empty` is how it always stands)
    const v = this.car(4, 'coach');
    this.coach = coachRoom(v.model)!;
    this.coach.setState('empty');
    this.shade = this.add(floorShade(this.coach), v.node);
    this.inCoach = this.coach.lamps.map((l) => this.lamp([l.position.x * 0.72, l.position.y - 0.42, l.position.z], 0xffa24a, 3.3, { on: v.node, intensity: 0, flicker: 0.07 }));

    // ---- the door, and a hand on it
    const me = drifterOf(g.state.getFlag('drifter')).look;
    this.door = cabDoor();
    this.door.position.set(DOOR.x, DOOR.y, DOOR.z);
    this.add(this.door, node);
    this.hand = new Hand({ skin: me.skin, sleeve: { col: me.coatCol ?? me.shirt, from: 0.1 } });
    this.hand.root.position.set(DOOR.w - 0.115, -0.03, -0.075);
    // palm to the door, fingers round the bar of the handle, the arm coming from below and behind the lens
    this.hand.root.quaternion.setFromRotationMatrix(GRIP);
    this.hand.wrist(0.12, -0.35);
    this.hand.pose('fist');
    this.door.add(this.hand.root);

    // ---- the cuff, on what is left of its chain, against the fire
    this.iron = hung();
    this.iron.position.set(HOOK.x, HOOK.y, HOOK.z);
    this.add(this.iron, node);
    this.onIron = this.lamp([-0.62, 2.95, -2.2], 0xffb070, 1.6, { on: node, intensity: 0 });
    this.onYou = this.lamp([-0.45, 2.75, -1.4], 0xff8a3c, 3, { on: node, intensity: 0, flicker: 0.1 });

    this.steam = new Steam();
    this.steam.look.lit.value.setRGB(1.2, 0.86, 0.7);
    this.steam.look.dark.value.setRGB(0.42, 0.3, 0.38);
    this.add(this.steam.mesh);
    this.after(lastWord(g.player, () => this.body()));
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    const cab = this.cab.node;
    if (name === 'cuff') return cab.localToWorld(out.set(HOOK.x, HOOK.y - DROP - 0.05, HOOK.z));
    if (name === 'latch') return cab.localToWorld(out.set(DOOR.x + DOOR.w - 0.1, DOOR.y, DOOR.z));
    if (name === 'hand') return cab.localToWorld(out.set(PULL.x, PULL.y, PULL.z));
    return null;
  }

  override update(t: number, dt: number): void {
    const [, latch, iron, you, out] = [0, 1, 2, 3, 4].map((i) => this.cut(i)) as [number, number, number, number, number];
    const pl = this.g.player;
    if (t < out) this.stand(this.cab.node, [YOU.x, YOU.y, YOU.z], YOU.yaw);
    else this.stand(this.cab.node, [WINDOW.x, WINDOW.y, WINDOW.z], WINDOW.yaw);
    // (the cord hangs between the lens and both the cuff and the face: not in those two)
    this.cab.cord.visible = t < iron || t >= out;
    if (t >= out) this.cab.cord.position.set(PULL.x, 3.62, PULL.z);
    pl.anim.speed = 0;
    pl.human.root.visible = t >= you;

    const aboard = t < latch;
    this.shade.visible = aboard;
    for (const l of this.inCoach) l.light.intensity = aboard ? 1 : 0;

    // it gives a hand's width, sticks, and then goes
    const o = t - latch;
    this.door.visible = t >= latch && t < iron;
    this.door.rotation.y = -(0.1 * ease(o, 0.35, 0.75) + 1.05 * ease(o, 1.0, 2.6));
    this.hand.root.visible = o < 2.4;

    // the train's own sway, dying away in it as the door stops
    const s = t - iron;
    this.iron.visible = t >= latch && t < you + 0.01;
    const swing = 0.13 * Math.exp(-Math.max(0, s) * 0.28);
    this.iron.rotation.set(Math.sin(t * 3.1) * swing * 0.35, 0.35 * Math.sin(t * 0.9), Math.sin(t * 3.55) * swing);
    this.onIron.light.intensity = t >= iron && t < you ? 0.5 : 0;

    // the eyes find it, and then the brim comes down over them
    this.onYou.light.intensity = t >= you && t < out ? 0.3 : t >= out ? 0.9 : 0;
    // (a pale coat a hand from the fire: stopped down for it)
    this.grade({ exposure: t >= you && t < out ? 0.72 : 1 });
    const down = ease(t, you + 0.75, you + 1.9);
    if (t < out) {
      feel(pl.human, { ...MOODS.sad!, press: 0.35, blinkL: 0.3 * down, blinkR: 0.3 * down }, [-0.12 * (1 - down), -0.2 - 0.25 * down]);
      pl.anim.lookPitch = -0.12 - 0.5 * down;
      pl.anim.lookYaw = 0.06;
    } else {
      const up = ease(t, out + 0.2, out + 0.8);
      feel(pl.human, MOODS.hard!, [0.1, 0.1]);
      pl.anim.lookPitch = -0.45 + 0.62 * up;
      pl.anim.lookYaw = -0.2 * up;
    }

    // ---- the cord: down for each note, and the steam of it over the roof
    const c = t - out - EMPTY.call;
    let pull = 0;
    NOTES.forEach((n, i) => {
      const long = i === 0 || i === 3 ? 0.95 : 0.36;
      pull = Math.max(pull, ease(c, n - 0.1, n) * (1 - ease(c, n + long, n + long + 0.14)));
      if (c >= n && this.blown === i) this.blown++;
      if (c >= n && c < n + long) this.breathe();
    });
    this.cab.cord.position.y = 3.62 - 0.1 * pull;
    this.pulled = pull;
    this.steam.update(dt, this.g.gfx.camera.position);
    this.cab.update(dt);
  }
  private pulled = 0;

  private breathe(): void {
    const loco = this.g.train.loco;
    this.g.train.toWorld(loco, _v.set(0.18, 4.15, 0.5), _w);
    this.g.train.velocity(loco, _v).multiplyScalar(0.55);
    _v.y = 4.4;
    this.steam.puff({ at: _w, vel: _v, size: 0.34, grow: 6, life: 2.4, alpha: 0.5, rise: 0.3, drag: 1.6, swell: 0.1 });
  }

  /** The right hand up on the cord, outside. */
  private body(): void {
    if (this.t < this.cut(4)) return;
    const h = this.g.player.human;
    this.cab.node.localToWorld(_v.set(PULL.x + 0.02, PULL.y + 0.02 - 0.1 * this.pulled, PULL.z - 0.02));
    handTo(h, 'R', _v, _w.set(-0.8, -0.5, 0.2));
  }

  override act(e: string): boolean {
    if (e !== 'echo') return false;
    // off the walls ahead, a good while after, and the last there is
    const g = this.g;
    g.train.toWorld(g.train.loco, _v.set(0, 60, 240), _w);
    const from = _w.clone();
    // (skipped, the call goes out in the same moment: the answer still comes after it)
    const late = this.t < EMPTY.out + EMPTY.echo - 0.2 ? EMPTY.echo - EMPTY.call : 0;
    (['whistle_long', 'whistle_short', 'whistle_short', 'whistle_long'] as const).forEach((n, i) => this.st.later(late + NOTES[i]!,() => g.sound.cue(n, from, 0.28)));
    return true;
  }

  override leave(): void {
    const g = this.g;
    const pl = g.player;
    pl.anim.lookYaw = pl.anim.lookPitch = 0;
    feel(pl.human, {}, [0, 0]);
    pl.human.root.visible = true;
    // (as far along the line as it is for whoever watched)
    g.train.jump(CALLS + PACE * (EMPTY.end - EMPTY.out));
    this.stand(g.train.loco.node, [this.was.x, this.was.y, this.was.z], 0);
    g.train.riding = g.train.loco;
    g.cam.yaw = pl.yaw;
  }
}

/** Local axes of a right hand laid on an upright bar from behind it: the fingers across to the left, the arm down and back. */
const GRIP = new THREE.Matrix4().makeBasis(new THREE.Vector3(0.1, 0.42, -0.9).normalize(), new THREE.Vector3(0.36, -0.85, -0.36).normalize(), new THREE.Vector3().crossVectors(new THREE.Vector3(0.1, 0.42, -0.9).normalize(), new THREE.Vector3(0.36, -0.85, -0.36).normalize()).normalize());

/** Riveted plate, a worn brass handle a hand from its edge. Hinged at x 0, its face to -z. */
function cabDoor(): THREE.Group {
  const g = new THREE.Group();
  const IRON = 0x221d1d;
  const { w, h } = DOOR;
  const p: THREE.BufferGeometry[] = [painted(plate(w, h, 0.028), IRON, 0.25, at(w / 2, 0, 0)), painted(plate(0.075, h, 0.05), 0x2c2624, 0.35, at(w - 0.038, 0, -0.008))];
  p.push(...rivets([w - 0.175, -h / 2 + 0.07, -0.004], [w - 0.175, h / 2 - 0.07, -0.004], 13, 0.0135, 0x3d3532, 0.5));
  p.push(...rivets([0.06, -h / 2 + 0.07, -0.004], [0.06, h / 2 - 0.07, -0.004], 13, 0.0135, 0x3d3532, 0.5));
  p.push(painted(new THREE.BoxGeometry(0.004, h, 0.006), 0x120e0e, 0.1, at(w * 0.52, 0, -0.005)));
  const x = w - 0.115;
  // the handle: two feet and the bar between them
  p.push(pipe([[x, 0.115, 0], [x, 0.112, -0.045], [x, 0.085, -0.072], [x, 0, -0.077], [x, -0.085, -0.072], [x, -0.112, -0.045], [x, -0.115, 0]], 0.0125, 0xb58a3e, 0.85));
  for (const y of [0.115, -0.115]) p.push(painted(new THREE.CylinderGeometry(0.03, 0.034, 0.012, 20), 0xa87c36, 0.8, at(x, y, -0.006, Math.PI / 2)));
  const m = forge(metal(), p);
  g.add(m);
  castsDynamic(g);
  return g;
}

/** Sam's cuff, sprung open, at the end of a hand's length of chain. The hook is the origin. */
function hung(): THREE.Group {
  const g = new THREE.Group();
  const first = link();
  const step = 0.0226;
  const n = Math.round((DROP - 0.03) / step);
  const many = new THREE.InstancedMesh(first.geometry, first.material, n);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) many.setMatrixAt(i, m.compose(_v.set(0, -(i + 0.5) * step, 0), q.setFromAxisAngle(UP, i % 2 ? Math.PI / 2 : 0), one));
  many.frustumCulled = false;
  g.add(many);
  // its ring faces the lens; it hangs by its staple, the loose half fallen away from the hinge
  const c = cuff(1.75);
  const turn = new THREE.Group();
  turn.add(c);
  c.rotation.x = Math.PI / 2;
  c.position.x = -0.0495;
  turn.rotation.z = Math.PI / 2 - 0.5;
  // (its staple is through the last link)
  turn.position.set(0.008, -DROP + 0.028, 0);
  g.add(turn);
  castsDynamic(g);
  return g;
}
const UP = new THREE.Vector3(0, 1, 0);
