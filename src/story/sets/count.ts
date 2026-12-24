// 13. The count (docs/v3/art/scenes/the-count.jpg). The train stands at the
// Halt, where it never stood. The nine get up as their names are read, the rest
// come down door by door, Ada reads from Amos's book; eleven names have no
// answer but a tag laid on the rail; then Sam, and the coin; and the last line
// of the book is yours, and it waits. Then up, until there is the town.
//
// Every picture keeps the roll's own clock (roll.ts): whoever is up on the
// screen by name is who is moving in it.
import * as THREE from 'three';
import { take } from '../props/kept';
import { MOODS } from '../../chars/folk/face';
import { lookFor } from '../../chars/looks';
import type { HumanLook } from '../../chars/humanoid';
import { trackFrame } from '../../world/rail';
import type { Actor } from '../actors';
import { SAM_ABOARD } from '../drifters';
import { forge, painted } from '../props/plate';
import { SmallBook, tag, twoBits } from '../props/count-things';
import { Hand } from '../props/hand';
import { HANDS } from '../hands-ahead';
import { Steam } from '../props/steam';
import { glaze, metal } from '../props/stuff';
import { CALLS } from '../roll';
import { coachRoom, floorShade, Nine, NINE } from './nine';
import { feel, fingerOn } from './pose';
import { SceneSet } from './set';

/** Metres short of the stop when the picture opens, and seconds until the wheel stands. */
const ROLLS = 2.7;
const STOPS = 2.1;
/** Where things are in the Halt's own frame: +z the way the train runs, the platform on the -x side. */
const DECK = 1.15;
const ADA = { x: -4.3, z: 1.4, yaw: Math.PI / 2 - 0.15 } as const;
const SAM = { x: -3.1, z: -3.6, yaw: Math.PI / 2 + 0.5 } as const;
const YOU = { x: -2.5, z: 2.7, yaw: -Math.PI / 2 - 0.5 } as const;
/** Along the line from the Halt: the freight's door they come down from, and the rail beyond the engine. */
const DOOR = 22.8;
const RAIL = 48;
/** Down a block of steps, one after another. */
const DOWN: readonly { look: HumanLook; at: number; clip: string }[] = [
  { look: { skin: 0x8a5a3c, hair: 0x1c1512, moustache: true, bulk: 1.05, shirt: 0xcfc2a4, pants: 0x4a3f36, boots: 0x30201a, hat: 'sombrero', hatCol: 0x9a7a44 }, at: 0, clip: 'step_careful' },
  { look: lookFor('wen'), at: 1.7, clip: 'step_helped' },
  { look: { skin: 0x5a3a28, hair: 0x1a1412, beard: true, bulk: 1.2, height: 1.04, shirt: 0x6a4a38, pants: 0x33302e, boots: 0x231a14, hat: 'none', coat: 'vest', coatCol: 0x3a2c24 }, at: 3.5, clip: 'step_look' },
];
/** Behind Ada, once they are off: who of the nine stands where (x, z, yaw), and what they do with a hat. */
const CROWD: readonly (readonly [x: number, z: number, yaw: number])[] = [
  [-6.1, 0.2, 1.5], [-5.6, -1.0, 1.35], [-7.0, 1.2, 1.6], [-6.4, 2.5, 1.75], [-5.4, 3.4, 1.8], [-6.9, -0.6, 1.4], [-5.9, -2.2, 1.25], [-7.4, 2.9, 1.7], [-7.6, 0.3, 1.5],
];

const CREW = CALLS.filter((c) => c.who.dead);
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const ease = THREE.MathUtils.smoothstep;
type Light = { light: { intensity: number } };

export class CountSet extends SceneSet {
  private stop = 0;
  private nine!: Nine;
  private shade!: THREE.Mesh;
  private inCoach: Light[] = [];
  private readonly down: { a: Actor; at: number; clip: string }[] = [];
  private ada!: Actor;
  private sato!: Actor;
  private sam!: Actor;
  private book!: SmallBook;
  private page!: THREE.Group;
  private readonly flat = new THREE.Group();
  private finger!: Hand;
  private readonly tags: THREE.Mesh[] = [];
  private steel!: THREE.Mesh;
  private coin!: THREE.Mesh;
  private steam!: Steam;
  private puffAt = 0;
  private stands = false;
  private onAda: Light[] = [];

  enter(): void {
    const g = this.g;
    const tr = g.train;
    const coach = tr.vehicles[4]!;
    this.stop = tr.haltS + coach.off;
    tr.quiet = tr.scripted = true;
    this.after(() => (tr.quiet = tr.scripted = false));
    tr.jump(this.stop - ROLLS);
    this.line('halt', tr.haltS);
    this.line('engine', this.stop - tr.loco.off);
    const door = this.line('door', tr.haltS + DOOR);
    const rail = this.line('rail', tr.haltS + RAIL);
    this.space('world', 0, 0, 0, 0);
    const halt = this.spaces.get('halt')!;
    this.hideDrifter();
    this.away('larkin', 'sam', 'sato', 'wen');

    // ---- in the coach: nobody chained to anybody
    this.car(4, 'coach');
    const room = coachRoom(coach.model)!;
    this.nine = new Nine(this, room, coach.node, 'free');
    this.shade = this.add(floorShade(room), coach.node);
    this.inCoach = room.lamps.map((l) => this.lamp([l.position.x * 0.72, l.position.y - 0.42, l.position.z], 0xffa24a, 3.3, { on: coach.node, intensity: 0, flicker: 0.07 }));

    // ---- down the steps of the freight, and Sam with a hand for whoever wants one
    this.add(steps(), door);
    DOWN.forEach((d, i) => this.down.push({ a: this.bring(`down${i}`, d.look, 80 + i, door), at: d.at, clip: d.clip }));

    // ---- Ada, with Amos's book
    this.ada = this.bring('larkin', lookFor('larkin'), 5, halt).at(ADA.x, DECK, ADA.z, ADA.yaw);
    this.book = new SmallBook(this.st.name);
    this.after(() => this.book.dispose());
    // (the last line of it is seen by itself: the book where she has it, a hand made to be looked at, and nobody's
    // shoulder. `page` has the book's own axes; `flat`, in it, is the page lying down, y up off it)
    this.page = this.add(new THREE.Group(), halt);
    this.page.position.set(-3.93, 2.4, 1.45);
    this.page.rotation.set(0.5, ADA.yaw, 0, 'YXZ');
    this.spaces.set('page', this.page);
    this.flat.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(-1, 0, 0, 0, 0, 0, -1, 0, 0, -1, 0, 0, 0, 0, 0, 1));
    this.page.add(this.flat);
    this.finger = new Hand(HANDS.count());
    this.add(this.finger.root, this.flat);
    this.onAda =[this.lamp([-2.6, 3.0, 0.2], 0xffb070, 4, { on: halt, intensity: 0 }), this.lamp([-5.2, 3.2, 2.4], 0xff8a5a, 3.4, { on: halt, intensity: 0 })];

    // ---- Sato, at the rail beyond the engine, on one knee: it runs along his own x
    this.sato = this.bring('sato', lookFor('sato'), 31, rail).at(-(0.72 + 0.582), -0.198, 0, Math.PI / 2);
    this.steel = this.add(darkRail(tr.haltS + RAIL), rail);
    for (let i = 0; i < 11; i++) this.tags.push(tag(i));
    this.after(() => this.tags.forEach((m) => m.removeFromParent()));

    // ---- Sam
    this.sam = this.bring('sam', SAM_ABOARD, 212, halt).at(SAM.x, DECK, SAM.z, SAM.yaw);
    this.coin = twoBits();
    this.after(() => this.coin.removeFromParent());

    this.steam = take('steam', () => new Steam());
    this.steam.look.lit.value.setRGB(1.1, 0.82, 0.74);
    this.steam.look.dark.value.setRGB(0.45, 0.33, 0.42);
    this.steam.look.torn.value = 0.6;
    this.add(this.steam.mesh);
    this.grade({ eye: 1 });
  }

  /** A place on the line, `s` along it. */
  private line(name: string, s: number): THREE.Group {
    const f = trackFrame(s);
    return this.space(name, f.x, f.y, f.z, f.yaw);
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    const at = (space: string, x: number, y: number, z: number) => this.spaces.get(space)!.localToWorld(out.set(x, y, z));
    if (name === 'larkin') return at('halt', ADA.x, DECK, ADA.z);
    if (name === 'sam') return at('halt', SAM.x, DECK, SAM.z);
    if (name === 'sato') return at('rail', -1.3, -0.198, 0);
    if (name === 'tags') return at('rail', -0.72, 0, 0);
    if (name === 'book') return this.book.root.getWorldPosition(out);
    if (name === 'coin') return this.coin.getWorldPosition(out);
    return null;
  }

  override update(t: number, dt: number): void {
    const [, aboard, doors, read, faces, again, dead, hats, row, sam, , more, you, up] = Array.from({ length: 14 }, (_, i) => this.cut(i)) as [number, number, number, number, number, number, number, number, number, number, number, number, number, number];
    const g = this.g;
    const tr = g.train;

    // ---- the wheel comes round once more, and stands
    if (t < STOPS) {
      const k = t / STOPS;
      tr.hold('story', (2 * ROLLS * (1 - k)) / STOPS);
      tr.speed = (2 * ROLLS * (1 - k)) / STOPS;
    } else if (!this.stands) {
      this.stands = true;
      tr.hold('story', 0);
      tr.speed = 0;
      tr.jump(this.stop);
      g.sound.cue('brake_screech', tr.loco.node.position, 0.4);
    }
    this.breathe(t, dt);

    // ---- the nine: up as they are called
    const inside = t >= aboard && t < doors;
    if (t < doors) this.nine.rise = (i) => t - CALLS.find((c) => c.who.name === NINE[i]!.name)!.t - 0.15;
    if (t < doors) this.nine.update(t, t - aboard);
    this.shade.visible = inside;
    this.inCoach.forEach((l) => (l.light.intensity = inside ? 1.05 : 0));
    if (t >= doors) this.gather(t, hats, sam);

    // ---- down the steps
    for (const { a, at, clip } of this.down) {
      const s = t - doors - at;
      a.root.visible = t >= doors - 0.2 && t < read && s > -0.4;
      if (!a.root.visible) continue;
      if (s < 3.5) {
        a.at(0, 0, 0, 0);
        this.on(a, clip, Math.max(0, s) / 3.5);
      } else {
        // and away toward the platform
        if (a.anim.acting) a.anim.stop(clip);
        a.anim.speed = 1.1;
        a.at(-1.1 * (s - 3.5) * 0.25, 0, 0.768 + 1.1 * (s - 3.5), 0.05);
      }
      a.root.position.applyAxisAngle(UP, FACES).add(STEP);
      a.root.rotation.y += FACES;
    }

    // ---- Ada
    const reads = (t >= read && t < faces) || (t >= again && t < dead);
    const near = t >= more - 0.1 && t < you;
    const waits = t >= you;
    this.ada.root.visible = reads || waits;
    if (reads) {
      // (a name she says is on her own clock; between them her eyes go down the page)
      const c = CALLS.find((c) => t >= c.t && t < c.t + c.secs);
      this.on(this.ada, 'ada_read', c?.by === 'larkin' ? (t - c.t) / 1.7 : 0.02);
    } else if (waits || near) this.on(this.ada, 'ada_wait', (t - more) / 5.6);
    const hand = near ? this.page : this.ada.anim.acting?.marks.book;
    if (hand && this.book.root.parent !== hand) hand.add(this.book.root);
    this.book.root.visible = reads || waits || near;
    this.finger.root.visible = near;
    // (down to the last line, and it stays there)
    if (near) fingerOn(this.finger, _v.set(0.074, 0.005 + 0.03 * (1 - ease(t, more + 0.3, more + 1.1)), 0.086 - 0.05 * (1 - ease(t, more + 0.2, more + 1.1))), this.flat);
    this.onAda.forEach((l, i) => (l.light.intensity = reads || waits || near ? (i ? 0.8 : 1.1) : 0));

    // ---- eleven names, eleven tags
    const lays = t >= dead - 0.1 && t < sam;
    this.sato.root.visible = lays;
    this.steel.visible = lays;
    this.grade({ exposure: lays && !(t >= hats && t < row) ? 0.8 : 1 });
    if (lays) {
      // (a tag to a name, however long the name: his clip has two seconds for each)
      const i = Math.max(0, CREW.findLastIndex((c) => t >= c.t));
      this.on(this.sato, 'sato_tags', (i + Math.min(1, Math.max(0, t - CREW[i]!.t) / CREW[i]!.secs)) / 11);
      const m = this.sato.anim.acting?.marks;
      if (m) this.tags.forEach((o, i) => m[`tag_${i + 1}`] && o.parent !== m[`tag_${i + 1}`] && m[`tag_${i + 1}`]!.add(o));
    }

    // ---- Sam, and what came down
    this.sam.root.visible = t >= sam && t < more;
    if (this.sam.root.visible) {
      this.on(this.sam, 'sam_coin', (t - sam) / 3.4);
      const m = this.sam.anim.acting?.marks.coin;
      if (m && this.coin.parent !== m) m.add(this.coin);
    }

    // ---- you
    const pl = g.player;
    const mine = t >= you && t < up;
    pl.human.root.visible = mine;
    this.stand(this.spaces.get('halt')!, [YOU.x, DECK, YOU.z], YOU.yaw);
    if (mine) feel(pl.human, { ...MOODS.plain, press: 0.15 }, [0, -0.1 + 0.2 * ease(t, you + 0.6, you + 1.4)]);
  }

  private on(a: Actor, clip: string, u: number): void {
    if (a.anim.acting?.name !== clip) {
      if (a.anim.acting) a.anim.stop(a.anim.acting.name);
      a.anim.play(clip);
    }
    a.anim.scrub(clip, Math.min(0.999, Math.max(0, u)));
  }

  /** The nine again, on the boards behind Ada; and for the eleven, on the ground by the rail with their hats off. */
  private readonly hatClips = ['hat_off', 'hat_off_slow', 'hat_off_heart', 'hat_off_side'];
  private gather(t: number, hats: number, sam: number): void {
    const halt = this.spaces.get('halt')!;
    const rail = this.spaces.get('rail')!;
    const dead = this.cut(6);
    const by = t >= dead && t < sam;
    this.nine.each((a, i) => {
      const to = by ? rail : halt;
      if (a.root.parent !== to) to.add(a.root);
      a.anim.seat = null;
      a.anim.speed = 0;
      a.root.visible = !by || i < 6;
      if (by) {
        a.at(-3.2 - 0.75 * (i % 3) - 0.2 * (i % 2), -0.2, -1.5 + 0.85 * i * 0.7, Math.PI / 2 + 0.12 * ((i % 3) - 1));
        this.on(a, this.hatClips[i % 4]!, (t - hats + 0.2) / 4);
      } else {
        if (a.anim.acting) a.anim.stop(a.anim.acting.name);
        const [x, z, yaw] = CROWD[i]!;
        a.at(x, DECK, z, yaw);
        a.anim.lookYaw = 0.12 * Math.sin(t * 0.4 + i * 2);
      }
    });
  }

  /** She lets it go as she stops, and then a little, standing. */
  private breathe(t: number, dt: number): void {
    this.puffAt -= dt;
    if (this.puffAt <= 0) {
      this.puffAt = t < 4.5 ? 0.07 : 0.4;
      const e = this.spaces.get('engine')!;
      // (from the far side while the lens is down by the wheel: on this one it is a white wall)
      const s = t < this.cut(1) || Math.random() < 0.5 ? 1 : -1;
      e.localToWorld(_v.set(s * 1.5, 0.5, 3.4 - Math.random() * 1.2));
      _w.set(s * (1.6 + Math.random()), 0.25, -0.8 - Math.random()).transformDirection(e.matrixWorld).multiplyScalar(t < 4.5 ? 1.7 : 0.5);
      this.steam.puff({ at: _v, vel: _w, size: 0.4, grow: 5, life: 2.8, alpha: t < 4.5 ? 0.42 : 0.2, rise: 0.22, drag: 1.2, swell: 0.14 });
    }
    this.steam.update(dt, this.g.gfx.camera.position);
  }

  override leave(): void {
    const tr = this.g.train;
    tr.hold('story', 0);
    tr.speed = 0;
    tr.jump(this.stop);
  }
}

const UP = new THREE.Vector3(0, 1, 0);
/** Out of the freight's door on the platform side, and where the foot of the steps is. */
const FACES = -Math.PI / 2;
const STEP = new THREE.Vector3(-1.95, -0.2, 0);

/**
 * The rail he lays them on, in dark steel a hair over the real one, in the frame of the line at `s`: the line's own is
 * polished white for a train to run on, and brass on it is lost.
 */
function darkRail(s: number): THREE.Mesh {
  const p: THREE.BufferGeometry[] = [];
  const f = trackFrame(s);
  const home = new THREE.Matrix4().makeRotationY(f.yaw).setPosition(f.x, f.y, f.z).invert();
  const m = new THREE.Matrix4();
  for (let d = -16; d < 2.4; d += 0.4) {
    const a = trackFrame(s + d);
    m.makeRotationY(a.yaw).setPosition(a.x, a.y, a.z).premultiply(home);
    // (the polished top is 4 mm over the line's zero, and 9 cm wide: world/rail.ts)
    p.push(painted(new THREE.BoxGeometry(0.094, 0.05, 0.404).translate(-0.72, 0.0046 - 0.025, 0).applyMatrix4(m), 0x4a3f3c, 0.45));
  }
  return forge(metal(), p);
}

/** A block of four steps, set down at the freight's door; whoever comes down it is on its second tread when the picture opens. */
function steps(): THREE.Mesh {
  const p: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const h = 0.21 * (4 - i);
    p.push(painted(new THREE.BoxGeometry(0.3, 0.035, 0.86).translate(-1.52 - i * 0.3 + 0.3, h - 0.2 - 0.0175, 0), i % 2 ? 0x8a6a48 : 0x7c5d3f, 0.05));
    for (const s of [-1, 1]) p.push(painted(new THREE.BoxGeometry(0.28, h - 0.035, 0.05).translate(-1.52 - i * 0.3 + 0.3, (h - 0.035) / 2 - 0.2, s * 0.38), 0x5e4530, 0.05));
  }
  return forge(glaze(), p);
}

