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
import { bus } from '../../core/events';
import { MeshBuilder } from '../../chars/build';
import { take } from '../props/kept';
import { MOODS } from '../../chars/folk/face';
import { lookFor } from '../../chars/looks';
import { B } from '../../chars/skeleton';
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
import { callAt, CALLS, COUNT, FOUR, type Call } from '../roll';
import { scriptLine } from '../script';
import { feel, fingerOn, lastWord, setPose } from './pose';
import { doffed, faceOf, looks, manner, MANNERS, stands, waits } from './manner';
import { lensAt, placeOf, ROW, SATO_AT } from './row';
import { SceneSet } from './set';

const _head = new THREE.Vector3();
/** The brow and the eyes at the last word, for each of the three. */
const BROWS = [
  { down: -1.1, frown: -0.6, up: 0.95, out: -0.65, wide: 0.1, squint: 0.3, smile: 0 },
  { down: 0, frown: -0.2, up: 0.12, out: 0, wide: 1.25, squint: 0.1, smile: 0 },
  { down: 0.12, frown: -0.8, up: 0.05, out: -0.45, wide: 1.8, squint: 0, smile: 0.2 },
] as const;
/** Metres short of the stop when the picture opens, and seconds until the wheel stands. */
const ROLLS = 2.7;
const STOPS = 2.1;
/** Where things are in the Halt's own frame: +z the way the train runs, the platform on the -x side. */
const DECK = 1.15;
const ADA = { x: -7.3, z: -0.6, yaw: Math.PI / 2 - 0.15 } as const;
const SAM = { x: -6.4, z: -2.3, yaw: Math.PI / 2 + 0.5 } as const;
const YOU = { x: -4.8, z: 2.7, yaw: -Math.PI / 2 - 0.5 } as const;
/** Bodies are made one after another behind the black (`piece`), or where there is none this many seconds apart; and so many of the still ones at once. */
const EVERY = 0.13;
const LOT = 4;

const LIVING = CALLS.filter((c) => !c.who.dead && c.t < COUNT.sam);
const CREW = CALLS.filter((c) => c.who.dead);
/** The faces of those who are not heard: eyes open. */
const OPEN = { wide: 0.12 };
const GLAD = { wide: 0.15, smileL: 0.45, smileR: 0.4, browUp: 0.2 };
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _m = new THREE.Matrix4();
const ease = THREE.MathUtils.smoothstep;
type Light = { light: { intensity: number } };

interface Answers { a: Actor; c: Call; at: Place; hands: ReturnType<typeof stands> }

/** Four of those who are not heard: one still mesh from far off, and themselves while the lens goes by. */
interface Lot { who: Call[]; places: Place[]; mesh: THREE.Mesh; z: number; live: (Actor | null)[]; on: boolean }
/** Metres along the row from the lens: they are made before it comes, and let go when it has gone by; it sees two and a half. */
const AHEAD = 5.6;
const BEHIND = 3.6;

export class CountSet extends SceneSet {
  private stop = 0;
  private readonly answers: Answers[] = [];
  private readonly lots: Lot[] = [];
  private bornAt = 0;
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
    // (nobody sits at the windows behind their own row)
    this.st.boarding.ashore = true;
    this.st.boarding.update(0);
    this.after(() => (this.st.boarding.ashore = false));
    this.line('halt', tr.haltS);
    this.line('engine', this.stop - tr.loco.off);
    this.lens = this.line('lens', tr.haltS);
    this.space('world', 0, 0, 0, 0);
    const halt = this.spaces.get('halt')!;
    halt.updateWorldMatrix(true, false);
    this.hideDrifter();
    g.extras?.activities.showPosts(false);
    this.after(() => g.extras?.activities.showPosts(true));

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
        this.lots.push({
          who: lot, places, mesh: this.add(group(lot.map((c) => c.who), places), halt), live: [], on: false,
          z: lot.reduce((sum, c) => sum + placeOf(CALLS.indexOf(c)), 0) / lot.length,
        });
      });
    }
    // ---- and it goes on
    const lamps = new MeshBuilder();
    CREW.forEach((_c, i) => {
      const { at } = this.spot(placeOf(LIVING.length + i), ROW.front);
      lanternBody(lamps, at.x, at.y + 0.24, at.z, false, 0, 1.25);
      this.wicks.push(new THREE.Vector3(at.x, at.y + 0.115, at.z));
      const t = this.add(tag(i), halt);
      t.scale.setScalar(2.4);
      t.position.set(at.x - 0.17, at.y + 0.2, at.z);
      t.rotation.z = Math.PI / 2;
    });
    this.add(new THREE.Mesh(lamps.geometry(), makeLit({ rim: 0.2 })), halt).name = 'Eleven lamps';
    // (a small flame in each, seen through all four panes: a tongue on the glass)
    const tongue = new MeshBuilder();
    for (let i = 0; i < 4; i++) {
      tongue.push().rotate(0, (i * Math.PI) / 2, 0);
      tongue.poly([[-0.017, 0.022, 0.092], [0, 0, 0.09], [0.017, 0.022, 0.092], [0, 0.085, 0.098]], [3.4, 1.7, 0.5], 0, 0, true);
      tongue.pop();
    }
    this.flames = this.add(new THREE.InstancedMesh(tongue.geometry(), makeLit({}), CREW.length), halt);
    this.flames.frustumCulled = false;
    this.flicker(0);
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

    this.steam = take('steam', () => new Steam());
    this.steam.look.lit.value.setRGB(1.1, 0.82, 0.74);
    this.steam.look.dark.value.setRGB(0.45, 0.33, 0.42);
    this.steam.look.torn.value = 0.6;
    this.add(this.steam.mesh);
    // Morning. The canyon has no sun in it yet, but the sky over it is white: it comes down on their faces, from over the
    // lens's shoulder, and goes along the row with it. The Halt's own lamps are nearly out.
    this.worldLamps(halt.position, 30)(0.1);
    this.lamp([ROW.lens - 1.6, DECK + 4.4, 2.6], 0xfff0d6, 13, { on: this.lens, intensity: 2.3 });
    this.lamp([ROW.lens - 0.6, DECK + 3.4, -3.4], 0xcfe2ff, 11, { on: this.lens, intensity: 0.8 });
    this.after(lastWord(g.player, () => this.waits()));
    // (the sun on the one face at the end, under the brim)
    this.dawn = this.lamp([YOU.x - 1.25, 2.72, YOU.z - 0.95], 0xffe2b8, 3.4, { on: halt, intensity: 0 });
    this.grade({ eye: 1, exposure: 1.2, dust: 0, bloom: 0.12, desat: 0.05, sun: [6.6, 5.9, 4.7], sky: [1.3, 1.55, 1.8], ground: [0.8, 0.78, 0.74] });
  }

  /**
   * Nobody else is on the platform, and nothing that stands about on it: the town's own people, who come and go at the
   * Halt, a horse, the rail with the lantern on it. Small, not hidden (whoever draws them says when they are seen), looked
   * for all through the scene, and as they were when it is over.
   */
  private sweep(): void {
    const { scene } = this.g.gfx;
    const halt = this.spaces.get('halt')!;
    for (const o of scene.children) {
      if (o === halt || o === this.lens || o === this.g.player.human.root || this.gone.has(o)) continue;
      _v.copy(o.position);
      halt.worldToLocal(_v);
      if (_v.x < -9 || _v.x > -1.9 || Math.abs(_v.z) > 17 || Math.abs(_v.y - DECK) > 2.2) continue;
      const was = o.scale.clone();
      this.gone.add(o);
      this.after(() => o.scale.copy(was));
    }
    // (some are given their own size again as they walk)
    for (const o of this.gone) o.scale.setScalar(0.0001);
  }
  private readonly gone = new Set<THREE.Object3D>();
  private built = false;
  /** Seconds until some of them are on their way from door to door. */
  private goers = 0;
  private dawn!: ReturnType<CountSet['lamp']>;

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

  /** Forty-eight people: made as the lens went by, they were the only frames of the scene that were felt. */
  override piece(): boolean {
    const next = this.todo.shift();
    next?.();
    return !!next;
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
    this.sweep();
    while (this.todo.length && t >= this.made * EVERY) {
      this.made++;
      this.piece();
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
    const { call } = callAt(t);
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
      if (m?.hat && w.a.root.visible) this.on(w.a, m.hat, doffed(said));
      w.hands(manner(m, said), t, doffed(said));
      // their eyes are on whatever is theirs; then they lift them to whoever is looking, to say it; then to the next who is called
      const to = Math.atan2(z - placeOf(CALLS.indexOf(w.c)), 2.4) * ease(said, -0.7, -0.15) * (1 - ease(said, 1.6, 2.6));
      const next = call && !call.who.dead && said > 1.6 ? 0.5 * ease(said, 1.8, 2.8) * Math.atan2(placeOf(CALLS.indexOf(call)) - placeOf(CALLS.indexOf(w.c)), 1.2) : 0;
      const yaw2 = (m?.look?.[0] ?? 0) * own + to + next;
      const pitch = (m?.look?.[1] ?? -0.08) * own;
      w.a.anim.lookYaw = yaw2;
      w.a.anim.lookPitch = pitch;
      feel(w.a.human, faceOf(w.c.who.name, said), [yaw2 * 0.25 + 0.06 * Math.sin(t * 0.5 + w.c.t), pitch * 0.4]);
    }
    this.people(t, z);
    if (t > dead - 12 && t < sam + 1) this.flicker(t);
    // (by the clock and not by an event: whoever skips from before it does not hear it over the town)
    if (!this.four && t >= COUNT.four + FOUR.wait && t < sam - 5) {
      this.four = true;
      bus.emit('music:hit', { id: 'ending_four_g' });
    }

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
    this.dawn.light.intensity = mine ? 1.1 : 0;
    // (under the black: the last look is at the town as they will find it. It goes back by itself, out of sight, until Ada has paid)
    if (!this.built && t >= length + COUNT.face + 0.4) {
      this.built = true;
      g.townStage?.cut(4, ['street']);
      // (and the people in it, though the drifter is still down here)
      const { town } = g.rpg;
      if (town) {
        town.watched = true;
        this.after(() => (town.watched = false));
        this.goers = 0.6;
      }
    }
    if (this.goers > 0 && (this.goers -= dt) <= 0) g.rpg.town.peopled(7);
    this.stand(this.spaces.get('halt')!, [YOU.x, DECK, YOU.z], YOU.yaw);
    // (not the face of the fights: the brow lets go, a breath, the word, and after it what comes up into the eyes by itself)
    if (mine) {
      const after = ease(t, length + 0.7, length + 2.1);
      const up = ease(t, you + 0.5, you + 1.5);
      const b = this.brow;
      feel(pl.human, { browDownL: b.down, browDownR: b.down, frown: b.frown, browUp: b.up + 0.15 * after, browOutL: b.out, browOutR: b.out, wide: b.wide * up, press: 0.12 * (1 - ease(t, length, length + 0.2)), smileL: b.smile + 0.42 * after, smileR: b.smile + 0.36 * after, squint: b.squint * after }, [0, -0.16 + 0.2 * up]);
    }
  }

  /**
   * Whoever holds the last word back stands in a picture two hands wide: the body breathes and the weight goes from foot to
   * foot, but the face stays where the lens is, and looks nowhere else until it is said. Then a little aside, to the town.
   */
  private waits(): void {
    const t = this.t;
    const h = this.g.player.human;
    if (!h.root.visible || t < COUNT.you - 0.2) return;
    const aside = ease(t, COUNT.length + 0.9, COUNT.length + 2.2);
    setPose(h, { neck: [0, -0.1 * aside, 0], head: [0.02 + 0.015 * Math.sin(t * 0.43), 0.03 * Math.sin(t * 0.31) - 0.22 * aside, 0.02] }, 0.9);
    const hips = h.rig.bones[B.hips]!;
    h.root.updateWorldMatrix(true, true);
    hips.position.x -= 0.85 * h.root.worldToLocal(h.sockets.head.getWorldPosition(_head)).x;
  }

  /**
   * The rest of them: living bodies of their own from before the lens comes until it has gone by. They shift about as
   * people do who stand and wait, look at whoever is called, and now and then at whoever is next to them.
   */
  private people(t: number, z: number): void {
    const halt = this.spaces.get('halt')!;
    const walking = t >= COUNT.first - 1.4 && t < COUNT.sam;
    const { call } = callAt(t);
    const at = call && !call.who.dead ? placeOf(CALLS.indexOf(call)) : null;
    for (const [k, lot] of this.lots.entries()) {
      const d = z - lot.z;
      const want = walking && d < AHEAD && d > -BEHIND;
      if (!want && lot.live.length) {
        for (const j of lot.live.keys()) this.st.cast.off(`row${k}.${j}`);
        lot.live = [];
        lot.on = false;
        lot.mesh.visible = true;
      }
      if (!want) continue;
      if (lot.live.length < lot.who.length) {
        // (one body in a frame, and not in every frame)
        if (t < this.bornAt) continue;
        this.bornAt = t + 0.07;
        const j = lot.live.length;
        const c = lot.who[j]!;
        const p = lot.places[j]!;
        const a = this.bring(`row${k}.${j}`, clothes(c.who), c.who.lamp, halt, undefined, c.who.name).at(p.at.x, p.at.y, p.at.z, p.yaw);
        a.anim.still = false;
        a.root.visible = false;
        lot.live.push(a);
        continue;
      }
      if (!lot.on) {
        lot.on = true;
        lot.mesh.visible = false;
        for (const a of lot.live) a!.root.visible = true;
      }
      lot.live.forEach((a, j) => {
        const c = lot.who[j]!;
        const n = c.who.lamp;
        waits(a!, n);
        const mine = placeOf(CALLS.indexOf(c));
        const s = t - c.t;
        // (to their left is + along the platform; those behind see less of a turn)
        const heed = at === null ? 0 : ease(2.6 - Math.abs(at - mine), 0, 0.8) * (n % 4 ? 1 : 0.3);
        const to = Math.atan2((at ?? mine) - mine, 0.75);
        const beat = (t * 0.9 + n * 2.3) % 9;
        const glance = ease(beat, 0.2, 0.7) * (1 - ease(beat, 1.9, 2.6)) * (1 - heed) * (n % 2 ? 0.75 : -0.75);
        const named = s > -0.2 && s < c.secs + 0.5;
        a!.anim.lookYaw = named ? 0 : to * 0.62 * heed + glance;
        a!.anim.lookPitch = at === null && t > COUNT.dead ? -0.3 : named ? 0.08 : -0.06 - 0.22 * (n % 3 === 0 ? 1 - heed : 0);
        feel(a!.human, named ? { browUp: 0.3 } : n % 5 === 0 ? MOODS.sad! : heed > 0.5 && n % 3 === 1 ? GLAD : OPEN, [a!.anim.lookYaw * 0.3, 0]);
      });
    }
  }

  private four = false;
  /** Whose face it is: what lets the long coat's brow go makes the other two tired of it all. */
  private readonly brow = { ...BROWS[Number(this.g.state.getFlag('drifter')) || 0] ?? BROWS[0]! };

  /** The eleven flames: each by itself, never still, and it stands up a little when its name is said. */
  private flicker(t: number): void {
    this.wicks.forEach((at, i) => {
      const said = t - CREW[i]!.t;
      const up = 0.3 * ease(said, 0.3, 1) * (1 - ease(said, 2.2, 4.2));
      const h = 0.92 + 0.1 * Math.sin(t * 7.3 + i * 2.1) * Math.sin(t * 2.9 + i) + 0.05 * Math.sin(t * 17 + i * 5) + up;
      this.flames.setMatrixAt(i, _m.makeScale(1 + 0.05 * Math.sin(t * 5.1 + i * 3), h, 1).setPosition(at));
    });
    this.flames.instanceMatrix.needsUpdate = true;
  }
  private readonly wicks: THREE.Vector3[] = [];
  private flames!: THREE.InstancedMesh;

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
