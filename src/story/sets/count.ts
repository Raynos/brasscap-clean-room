// 13. The count. The train stands at the Halt, where it never stood, and it is
// morning. Everybody it brought home is in one row on the platform, in the order
// of the book. Ada reads; the lens goes along the row once, and whoever she reads
// out is there and says so. After Will Sorley the row goes on, with nobody in it:
// eleven places, a lamp at each, and Sato at the end of them with his hat off.
// Then Sam, and the coin; and the last line of the book is yours, and it waits.
// Then nothing at all; then up, until there is the town.
//
// Every picture keeps the roll's own clock (roll.ts), and row.ts has the places.
import * as THREE from 'three';
import { MeshBuilder } from '../../chars/build';
import { MOODS } from '../../chars/folk/face';
import { lookFor } from '../../chars/looks';
import { makeLit } from '../../render/lit';
import { trackFrame } from '../../world/rail';
import { lanternBody } from '../../world/props/town';
import type { Actor } from '../actors';
import { SAM_ABOARD } from '../drifters';
import { clothes } from '../passengers';
import { SmallBook, tag, twoBits } from '../props/count-things';
import { Hand } from '../props/hand';
import { group, type Place } from '../props/passenger';
import { HANDS } from '../hands-ahead';
import { Steam } from '../props/steam';
import { CALLS, COUNT, type Call } from '../roll';
import { scriptLine } from '../script';
import { feel, fingerOn } from './pose';
import { doffed, looks, manner, MANNERS, stands } from './manner';
import { lensAt, placeOf, ROW, SATO_AT } from './row';
import { SceneSet } from './set';

/** Metres short of the stop when the picture opens, and seconds until the wheel stands. */
const ROLLS = 2.7;
const STOPS = 2.1;
/** Where things are in the Halt's own frame: +z the way the train runs, the platform on the -x side. */
const DECK = 1.15;
const ADA = { x: -7.3, z: -0.6, yaw: Math.PI / 2 - 0.15 } as const;
const SAM = { x: -6.4, z: -3.6, yaw: Math.PI / 2 + 0.5 } as const;
const YOU = { x: -4.8, z: 2.7, yaw: -Math.PI / 2 - 0.5 } as const;
/** Bodies are made this many seconds apart, so that no frame has to make them all; and so many of the still ones at once. */
const EVERY = 0.13;
const LOT = 4;

const LIVING = CALLS.filter((c) => !c.who.dead && c.t < COUNT.sam);
const CREW = CALLS.filter((c) => c.who.dead);
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const ease = THREE.MathUtils.smoothstep;
type Light = { light: { intensity: number } };

interface Answers { a: Actor; c: Call; at: Place; hands: (k: number, t: number) => void }

export class CountSet extends SceneSet {
  private stop = 0;
  private readonly answers: Answers[] = [];
  private readonly still: THREE.Mesh[] = [];
  private readonly todo: (() => void)[] = [];
  private made = 0;
  private lens!: THREE.Group;
  private ada!: Actor;
  private sato!: Actor;
  private sam!: Actor;
  private book!: SmallBook;
  private page!: THREE.Group;
  private readonly flat = new THREE.Group();
  private finger!: Hand;
  private coin!: THREE.Mesh;
  private steam!: Steam;
  private puffAt = 0;
  private stands = false;
  private onAda: Light[] = [];

  enter(): void {
    const g = this.g;
    const tr = g.train;
    this.stop = tr.haltS + tr.vehicles[4]!.off;
    tr.quiet = tr.scripted = true;
    this.after(() => (tr.quiet = tr.scripted = false));
    tr.jump(this.stop - ROLLS);
    this.line('halt', tr.haltS);
    this.line('engine', this.stop - tr.loco.off);
    this.lens = this.line('lens', tr.haltS);
    this.space('world', 0, 0, 0, 0);
    const halt = this.spaces.get('halt')!;
    halt.updateWorldMatrix(true, false);
    this.hideDrifter();
    // (nobody else is on the platform)
    this.away(...g.rpg.npcs.list.map((n) => n.def.id));
    this.noWalkers();

    // ---- the row: whoever answers is a body of their own, in front; the rest stand behind them by fours
    const rest: Call[] = [];
    LIVING.forEach((c, i) => {
      if (!c.answer) return void rest.push(c);
      const at = this.spot(placeOf(i), ROW.front);
      this.todo.push(() => {
        const who = scriptLine(c.answer!.id).who;
        const a = this.bring(who, who === 'wen' ? lookFor('wen') : clothes(c.who), c.who.lamp, halt, undefined, c.who.name);
        a.at(at.at.x, at.at.y, at.at.z, at.yaw);
        this.answers.push({ a, c, at, hands: stands(a, MANNERS[c.who.name], c.who.lamp) });
      });
    });
    for (let k = 0; k < rest.length; k += LOT) {
      const lot = rest.slice(k, k + LOT);
      this.todo.push(() => {
        const places = lot.map((c, j): Place => {
          const p = this.spot(placeOf(CALLS.indexOf(c)), ROW.back[(k + j) % 2]!);
          // (called, and no word of theirs is heard: two of them hold up a hand)
          return { ...p, fine: true, ...(c.by ? { wave: j % 2 ? 'L' as const : 'R' as const, turn: 0 } : {}) };
        });
        this.still.push(this.add(group(lot.map((c) => c.who), places), halt));
      });
    }
    // ---- and it goes on
    const lamps = new MeshBuilder();
    CREW.forEach((_c, i) => {
      const { at } = this.spot(placeOf(LIVING.length + i), ROW.front);
      lanternBody(lamps, at.x, at.y + 0.24, at.z, false, 0, 1.25);
      const t = this.add(tag(i), halt);
      t.scale.setScalar(2.4);
      t.position.set(at.x - 0.17, at.y + 0.2, at.z);
      t.rotation.z = Math.PI / 2;
    });
    this.add(new THREE.Mesh(lamps.geometry(), makeLit({ rim: 0.2 })), halt).name = 'Eleven lamps';
    const end = this.spot(SATO_AT, ROW.front - 0.1);
    this.sato = this.bring('sato', lookFor('sato'), 31, halt).at(end.at.x, end.at.y, end.at.z, end.yaw + 0.55);

    // ---- Ada, with Amos's book
    this.ada = this.bring('larkin', lookFor('larkin'), 5, halt).at(ADA.x, DECK, ADA.z, ADA.yaw);
    this.book = new SmallBook(this.st.name);
    this.after(() => this.book.dispose());
    // (the last line of it is seen by itself: the book where she has it, a hand made to be looked at, and nobody's
    // shoulder. `page` has the book's own axes; `flat`, in it, is the page lying down, y up off it)
    this.page = this.add(new THREE.Group(), halt);
    this.page.position.set(ADA.x + 0.37, 2.4, ADA.z + 0.05);
    this.page.rotation.set(0.5, ADA.yaw, 0, 'YXZ');
    this.spaces.set('page', this.page);
    this.flat.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(-1, 0, 0, 0, 0, 0, -1, 0, 0, -1, 0, 0, 0, 0, 0, 1));
    this.page.add(this.flat);
    this.finger = new Hand(HANDS.count());
    this.add(this.finger.root, this.flat);
    this.onAda = [this.lamp([ADA.x + 1.7, 3.0, ADA.z - 1.2], 0xffb070, 4, { on: halt, intensity: 0 }), this.lamp([ADA.x - 0.9, 3.2, ADA.z + 1], 0xff8a5a, 3.4, { on: halt, intensity: 0 })];

    // ---- Sam
    this.sam = this.bring('sam', SAM_ABOARD, 212, halt).at(SAM.x, DECK, SAM.z, SAM.yaw);
    this.coin = twoBits();
    this.after(() => this.coin.removeFromParent());

    this.steam = new Steam();
    this.steam.look.lit.value.setRGB(1.1, 0.82, 0.74);
    this.steam.look.dark.value.setRGB(0.45, 0.33, 0.42);
    this.steam.look.torn.value = 0.6;
    this.add(this.steam.mesh);
    // morning: a whiter sun, a bluer sky, and the platform's own lamps nearly out
    this.worldLamps(halt.position, 30)(0.12);
    this.grade({ eye: 1, exposure: 0.94, dust: 0, bloom: 0.25, sun: [4.5, 3.5, 2.3], sky: [0.44, 0.52, 0.82], ground: [0.56, 0.42, 0.36] });
  }

  /** A place on the line, `s` along it. */
  private line(name: string, s: number): THREE.Group {
    const f = trackFrame(s);
    return this.space(name, f.x, f.y, f.z, f.yaw);
  }

  /** On the platform's boards, `z` along the line (it curves) and `x` off it, with the train behind: in the Halt's frame. */
  private spot(z: number, x: number): Place {
    const f = trackFrame(this.g.train.haltS + z);
    const halt = this.spaces.get('halt')!;
    const at = halt.worldToLocal(new THREE.Vector3(f.x + x * Math.cos(f.yaw), f.y, f.z - x * Math.sin(f.yaw)));
    return { at: at.setY(DECK), yaw: f.yaw - halt.rotation.y - Math.PI / 2, seat: 0 };
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    const at = (space: string, x: number, y: number, z: number) => this.spaces.get(space)!.localToWorld(out.set(x, y, z));
    if (name === 'larkin') return at('halt', ADA.x, DECK, ADA.z);
    if (name === 'sam') return at('halt', SAM.x, DECK, SAM.z);
    if (name === 'row') return at('lens', ROW.front, DECK, 0);
    if (name === 'book') return this.book.root.getWorldPosition(out);
    if (name === 'coin') return this.coin.getWorldPosition(out);
    return null;
  }

  override update(t: number, dt: number): void {
    const { first, eyes, back, dead, sam, more, you, length } = COUNT;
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
    while (this.todo.length && t >= this.made * EVERY) {
      this.made++;
      this.todo.shift()!();
    }

    // ---- along the row
    const z = lensAt(t);
    const open = ease(t, dead - 0.6, dead + 2.2);
    const f = trackFrame(tr.haltS + z);
    this.lens.position.set(f.x, f.y, f.z);
    this.lens.rotation.set(0, f.yaw, 0, 'YXZ');
    // (nobody to look at: the lens goes back a step and down, to the place and its lamp)
    this.lens.translateX(-0.75 * open);
    this.lens.translateY(-0.55 * open);
    this.lens.rotateY(0.34 * open);
    this.lens.updateWorldMatrix(true, false);
    const alone = t >= sam && t < more;
    for (const w of this.answers) {
      const s = t - w.c.t;
      const said = s - w.c.answer!.at;
      // (a step out of the row as they say it)
      const out = 0.26 * ease(said, -0.2, 0.55);
      const { at, yaw } = w.at;
      w.a.at(at.x + Math.sin(yaw) * out, at.y, at.z + Math.cos(yaw) * out, yaw);
      w.a.anim.speed = said > -0.2 && said < 0.45 ? 0.6 : 0;
      w.a.root.visible = Math.abs(placeOf(CALLS.indexOf(w.c)) - z) < 7 || t < first || t >= you;
      const m = MANNERS[w.c.who.name];
      const own = looks(said);
      const mouth = Math.max(0, 1 - Math.abs(said - 0.32) / 0.3);
      const mood = own > 0.5 ? m?.mood ?? MOODS.plain! : said < 0.7 ? { browUp: 0.35, jaw: 0.22 * mouth } : MOODS.warm!;
      if (m?.hat && w.a.root.visible) this.on(w.a, m.hat, doffed(m.hat, said));
      w.hands(manner(m, said), t);
      // (their eyes are on whatever is theirs, then on the book, and a moment on whoever is looking)
      const yaw2 = (m?.look?.[0] ?? 0) * own;
      const pitch = (m?.look?.[1] ?? -0.08) * own;
      w.a.anim.lookYaw = yaw2;
      w.a.anim.lookPitch = pitch;
      feel(w.a.human, mood, [yaw2 * 0.4 + 0.1 * Math.sin(t * 0.5 + w.c.t), pitch * 0.4]);
    }
    // (the rest of them breathe, and shift their weight: each four a little, by a lean of the whole mesh from the boards up)
    this.still.forEach((m, i) => {
      const x = 0.007 * Math.sin(t * 0.55 + i * 1.9);
      const z = 0.006 * Math.sin(t * 0.41 + i * 2.7);
      const y = 0.0016 * Math.sin(t * 1.45 + i);
      m.matrixAutoUpdate = false;
      m.matrix.set(1, x, 0, -x * DECK, 0, 1 + y, 0, -y * DECK, 0, z, 1, -z * DECK, 0, 0, 0, 1);
      m.matrixWorldNeedsUpdate = true;
    });

    // ---- Sato, at the end of his eleven
    this.sato.root.visible = t >= dead - 6 && t < sam;
    if (this.sato.root.visible) this.on(this.sato, 'hat_off_heart', Math.max(0, t - dead + 3) / 4);

    // ---- Ada
    const reads = (t >= 1 && t < first + 0.8) || (t >= eyes && t < back);
    const near = t >= more - 0.1 && t < you;
    const waits = t >= length + COUNT.face;
    this.ada.root.visible = reads || waits;
    if (reads) {
      const c = CALLS.find((c) => t >= c.t && t < c.t + c.secs);
      this.on(this.ada, 'ada_read', c?.by === 'larkin' ? (t - c.t) / 1.7 : 0.02);
    } else if (waits || near) this.on(this.ada, 'ada_wait', (t - more) / 5.6);
    const hand = near ? this.page : this.ada.anim.acting?.marks.book;
    if (hand && this.book.root.parent !== hand) hand.add(this.book.root);
    this.book.root.visible = reads || waits || near;
    this.finger.root.visible = near;
    // (down to the last line, and it stays there)
    if (near) fingerOn(this.finger, _v.set(0.074, 0.005 + 0.03 * (1 - ease(t, more + 0.3, more + 1.1)), 0.086 - 0.05 * (1 - ease(t, more + 0.2, more + 1.1))), this.flat);
    this.onAda.forEach((l, i) => (l.light.intensity = near ? (i ? 0.8 : 1.1) : reads ? 0.4 : 0));

    // ---- Sam, and what came down
    this.sam.root.visible = alone;
    if (alone) {
      this.on(this.sam, 'sam_coin', (t - sam - 0.7) / 3.4);
      const m = this.sam.anim.acting?.marks.coin;
      if (m && this.coin.parent !== m) m.add(this.coin);
    }

    // ---- you
    const pl = g.player;
    const mine = t >= you && t < length + COUNT.face + COUNT.nothing;
    pl.human.root.visible = mine;
    this.stand(this.spaces.get('halt')!, [YOU.x, DECK, YOU.z], YOU.yaw);
    if (mine) feel(pl.human, { ...MOODS.plain, press: 0.15 * (1 - ease(t, length, length + 0.2)), ...(t > length + 1 ? MOODS.warm : {}) }, [0, -0.1 + 0.2 * ease(t, you + 0.6, you + 1.4)]);
  }

  private on(a: Actor, clip: string, u: number): void {
    if (a.anim.acting?.name !== clip) {
      if (a.anim.acting) a.anim.stop(a.anim.acting.name);
      a.anim.play(clip);
    }
    a.anim.scrub(clip, Math.min(0.999, Math.max(0, u)));
  }

  /** She lets it go as she stops, and then a little, standing. */
  private breathe(t: number, dt: number): void {
    this.puffAt -= dt;
    if (this.puffAt <= 0) {
      this.puffAt = t < 4.5 ? 0.07 : 0.4;
      const e = this.spaces.get('engine')!;
      // (from the far side while the lens is down by the wheel: on this one it is a white wall)
      const s = t < 2.4 || Math.random() < 0.5 ? 1 : -1;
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
