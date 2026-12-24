// What lies along the roads of the main quest (data/roadside.ts): horses that
// run by, a wreck to read, a dead man who is not, a stranger with something to
// sell. Each once in a save. Nothing here begins while the story, a fight, a
// talk or a ride has the stage, and nobody is ever set down in plain sight.
import * as THREE from 'three';
import { audio, type LoopHandle } from '../../audio';
import { bus } from '../../core/events';
import { someone, townSettled } from '../../chars/folk/town';
import type { Humanoid, HumanLook } from '../../chars/humanoid';
import { HumanAnim } from '../../chars/humanAnim';
import { LOOKS } from '../../chars/looks';
import { Steed, STEEDS } from '../../chars/steed';
import { scriptLine } from '../../story/script';
import { begins, has, ROADSIDE, roadFlag, stepNow, type P2, type RoadChoice, type RoadPlay, type RoadProp, type Roadside } from '../data/roadside';
import type { Game } from '../game';
import type { Mob } from '../mobs/mob';
import { birdModel, carcassModel, crateModel, handcartModel, hoodModel, kegModel, ledgerModel, pailsModel, sackModel, stonesModel } from './art';
import { Batch } from './batch';
import { extrasMaterial, groundAt, payReward, requestSave } from './common';
import { Happenings } from './happenings';

const MODEL: Record<RoadProp[0], () => THREE.BufferGeometry> = {
  handcart: handcartModel, crate: crateModel, sack: sackModel, keg: kegModel, carcass: carcassModel,
  hood: hoodModel, ledger: ledgerModel, pails: pailsModel, stones: stonesModel,
};

/** The strangers' clothes. */
export const PEOPLE: Record<string, HumanLook> = {
  map_seller: { ...LOOKS.townsman_b!, hat: 'gambler', hatCol: 0x5a4632, coat: 'duster', coatCol: 0x6a5842, pack: 'frame' },
  novice: { ...LOOKS.townswoman_b!, hat: 'hood', hatCol: 0x24201f, coat: 'dress', coatCol: 0x24201f, coatTrim: 0x3a1614, sash: 0x8a2f28 },
  novice_bare: { ...LOOKS.townswoman_b!, hat: 'none', coat: 'dress', coatCol: 0x24201f, coatTrim: 0x3a1614, sash: 0x8a2f28 },
};

/** Out of sight at this distance wherever the lens points: a speck. */
const SPECK = 62;
/** People and beasts are set down from this far on (they need the time to be unseen). */
const SET = 90;
/** The lying man gets up when somebody bends over him. */
const BEND = 3.4;
/** An ambush that has come to nothing goes home: nobody is left standing about out of reach. */
const OVER = { far: 42, secs: 70 };
const UP = 0.8;

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();

/** How far along a path, and which way it goes there. */
export function along(path: readonly P2[], s: number): { x: number; z: number; yaw: number; end: boolean } {
  let left = Math.max(0, s);
  for (let i = 1; ; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= L || i === path.length - 1) {
      const u = Math.min(1, left / L);
      return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), end: left > L };
    }
    left -= L;
  }
}

interface Person {
  human: Humanoid;
  anim: HumanAnim;
  /** Said all they had to: they go when nobody looks. */
  done: boolean;
}

interface Item {
  r: Roadside;
  at: THREE.Vector3;
  settled: boolean;
  props: { batch: Batch; i: number; x: number; z: number; y?: number }[];
  person?: Person;
  mobs: Mob[];
  /** Seconds since it began; under 0, not yet. */
  t: number;
  hailed: boolean;
}

interface Herd { bodies: { h: Steed; s: number; side: number; pace: number }[]; path: readonly P2[] }
interface Bird { t: number; at: THREE.Vector3; v: THREE.Vector3; up: number; down: number; beat: number }

export class Road {
  readonly items: Item[] = [];
  /** Set by the facade: something else is on. */
  busy: () => boolean = () => false;
  private readonly batches = new Map<string, Batch>();
  private readonly birds: Record<'pale' | 'dark', [Batch, Batch]>;
  private flock: Bird[] = [];
  private flockDark = false;
  private herd: Herd | null = null;
  private shaking: { left: number; loop: LoopHandle | null; dust: boolean; acc: number } | null = null;
  private under: { path: readonly P2[]; s: number; loop: LoopHandle | null; acc: number } | null = null;
  /** The ambush that is on. */
  private fight: { item: Item; t: number } | null = null;
  /** Amos stands and looks. */
  private stand: { left: number; x: number; z: number; down: boolean } | null = null;
  private step = '';
  private checkT = 0;

  constructor(private readonly g: Game) {
    const mat = extrasMaterial();
    const count = new Map<string, number>();
    for (const r of ROADSIDE) for (const p of r.props ?? []) count.set(p[0], (count.get(p[0]) ?? 0) + 1);
    for (const [m, n] of count) this.batches.set(m, new Batch(g.gfx.scene, MODEL[m as RoadProp[0]](), mat, n, 90));
    const birds = (dark: boolean): [Batch, Batch] => {
      const two = [true, false].map((up) => new Batch(g.gfx.scene, birdModel(up, dark), mat, 16, 90, false)) as [Batch, Batch];
      for (const b of two) {
        for (let i = 0; i < 16; i++) b.add(0, -50, 0);
        b.clear();
      }
      return two;
    };
    this.birds = { pale: birds(false), dark: birds(true) };
    for (const r of ROADSIDE) {
      const at = new THREE.Vector3(r.x, r.y ?? g.terrain.heightAt(r.x, r.z), r.z);
      const it: Item = { r, at, settled: false, props: [], mobs: [], t: -1, hailed: false };
      for (const [m, x, z, yaw] of r.props ?? []) {
        const batch = this.batches.get(m)!;
        const i = batch.add(x, r.y ?? g.terrain.heightAt(x, z), z, yaw);
        if (r.late) batch.show(i, false);
        it.props.push({ batch, i, x, z, y: r.y });
      }
      this.items.push(it);
      this.prompt(it);
    }
  }

  // ================================================================ when

  private done(r: Roadside): string | number | undefined {
    return this.g.state.getFlag(roadFlag(r.id));
  }
  private mark(r: Roadside, value: string | number = 1): void {
    this.g.state.setFlag(roadFlag(r.id), value);
    requestSave(this.g);
  }
  private open(r: Roadside): boolean {
    return !this.done(r) && begins(r, this.step);
  }

  /** Nobody and nothing else has the stage. */
  private calm(): boolean {
    const g = this.g;
    return !g.state.dead && !this.busy() && !Happenings.stage(g) && !g.mobs.inCombat && !g.rpg.panels.isOpen && !g.duels?.active && !g.extras.happenings.run;
  }

  /** Can nobody see it now? Behind the lens, behind something, or a speck. */
  private unseen(p: THREE.Vector3, h = 1.2): boolean {
    const cam = this.g.gfx.camera;
    if (p.distanceTo(cam.position) > SPECK) return true;
    _w.copy(p).setY(p.y + h);
    _v.copy(_w).project(cam);
    if (_v.z > 1 || Math.abs(_v.x) > 1.15 || Math.abs(_v.y) > 1.25) return true;
    return !this.g.physics.lineOfSight(cam.position, _w) && !this.g.physics.lineOfSight(cam.position, _v.copy(_w).setY(p.y + 0.3));
  }

  // ================================================================ what there is to do with it

  private prompt(it: Item): void {
    const g = this.g;
    const { r } = it;
    const p = r.play;
    if (p.t === 'read') {
      g.rpg.interact.add({
        id: `road:${r.id}`, pos: it.at, radius: 2.8, label: p.label, icon: 'interact', kind: 'pickup', priority: 0.05,
        enabled: () => this.open(r) && this.calm(),
        use: () => g.rpg.panels.openAside(p.title, [...p.lines], this.answers(it, p.choices)),
      });
    } else if (p.t === 'stranger') {
      g.rpg.interact.add({
        id: `road:${r.id}`, pos: it.at, radius: 2.9, label: `Talk to ${p.name.charAt(0).toLowerCase()}${p.name.slice(1)}`, kind: 'npc',
        enabled: () => !!it.person && !it.person.done && this.open(r) && this.calm(),
        use: () => {
          const said = (p.by && p.lines[String(g.state.getFlag(p.by) ?? '')]) || p.lines['']!;
          // (who kneels only looks round)
          const kneels = p.clip === 'dazed';
          g.rpg.aside(p.name, said.map((id) => ({ id, text: scriptLine(id).text })), this.answers(it, p.choices), kneels ? { pos: it.at, yaw: it.person!.human.root.rotation.y, low: true } : { pos: it.at });
        },
      });
    } else if (p.t === 'ambush' && p.open === 'dead') {
      g.rpg.interact.add({
        id: `road:${r.id}`, pos: it.at, radius: 2.6, label: 'Look the body over', icon: 'interact', kind: 'pickup',
        enabled: () => it.t < 0 && it.mobs.length > 0 && this.open(r) && this.calm(),
        use: () => this.spring(it, p),
      });
    }
  }

  private answers(it: Item, choices: readonly RoadChoice[]): { label: string; choose(): void }[] {
    const g = this.g;
    return choices
      .filter((c) => (!c.needs || has(g.state.save.flags, c.needs)) && (!c.cost || g.state.money >= c.cost))
      .map((c) => ({ label: c.label, choose: () => this.choose(it, c) }));
  }

  private choose(it: Item, c: RoadChoice): void {
    const g = this.g;
    if (c.cost && !g.state.addMoney(-c.cost)) return;
    if (c.say) g.story?.bark(c.say);
    if (c.stays) return;
    for (const f of c.sets ?? []) {
      g.state.setFlag(f, f.startsWith('box:') ? Math.round(g.state.save.playSeconds) : 1);
      if (f.startsWith('box:')) g.extras.containers.settle(f.slice(4));
    }
    this.mark(it.r, c.value);
    if (c.reward) payReward(g, c.reward, _v.copy(it.at).setY(it.at.y + 0.6));
    if (c.toast) bus.emit('toast', { text: c.toast, kind: 'info' });
    if (it.person) it.person.done = true;
    if (it.r.amos?.after) this.amosSays(it.r.amos.after);
    if (this.stand && !this.stand.down) this.stand.left = Math.min(this.stand.left, 2);
  }

  // ================================================================ Amos

  private amos() {
    const a = this.step === 'mq02.5' ? this.g.rpg.npcs.get('amos') : undefined;
    return a && a.dist < 20 ? a : undefined;
  }
  private amosSays(id: string): void {
    if (this.amos()) this.g.story?.bark(id);
  }
  /** He stops and looks at it. (Story's own walk takes him on from there when he is let go.) */
  private hold(x: number, z: number, secs: number, down = false): void {
    const a = this.amos();
    if (!a) return;
    const at = { x: a.pos.x, z: a.pos.z };
    this.stand = { left: secs, x, z, down };
    a.led = () => ({ ...at, yaw: Math.atan2(x - at.x, z - at.z), speed: 0 });
    if (down) a.anim?.play('dazed', { exclusive: false });
  }
  private letGo(): void {
    if (!this.stand) return;
    const a = this.g.rpg.npcs.get('amos');
    if (a) {
      if (this.stand.down) a.anim?.stop('dazed');
      a.led = null;
    }
    this.stand = null;
  }

  // ================================================================ beginning

  private begin(it: Item): void {
    const g = this.g;
    const { r } = it;
    const p = r.play;
    switch (p.t) {
      case 'herd': {
        if (!this.unseen(_v.set(p.path[0]![0], it.at.y, p.path[0]![1]).clone())) return;
        this.release(p);
        break;
      }
      case 'burst':
        this.burst(p);
        break;
      case 'under':
        this.under = { path: p.path, s: 0, acc: 0, loop: audio.loop('quake', { pos: it.at, vol: 0.7 }) };
        g.cam.shake(0.35);
        break;
      case 'rumble':
        this.shaking = { left: p.secs, dust: p.dust, acc: 0, loop: audio.loop('quake', { pos: g.player.pos, vol: 0.8 }) };
        g.sound.cue(p.cue, it.at, 0.8);
        g.cam.shake(0.5);
        break;
      case 'ambush':
        // (the rustlers by the lift are up and near: that fight is enough)
        if (p.open === 'dead' || g.mobs.campNear(r.x, r.z, 26)) return;
        if (!this.spring(it, p)) return;
        break;
      case 'view':
        if (g.state.getFlag(`vista:${p.vista}`) === undefined) return;
        break;
      default:
        return;
    }
    it.t = 0;
    this.mark(r);
    // (he speaks of the horses once they are there to be seen)
    if (r.amos?.say) p.t === 'herd' ? g.story?.later(2.2, () => this.amosSays(r.amos!.say!)) : this.amosSays(r.amos.say);
    if (r.amos?.wait) {
      const to = p.t === 'herd' ? p.path[Math.floor(p.path.length / 2)]! : p.t === 'view' ? ([104, 226] as const) : ([r.x, r.z] as const);
      this.hold(to[0], to[1], r.amos.wait);
    }
  }

  /** They come. False if there is nowhere to come from that nobody is looking at. */
  private spring(it: Item, p: Extract<RoadPlay, { t: 'ambush' }>): boolean {
    const g = this.g;
    const lying = it.mobs[0];
    const need = p.foes.length - (lying ? 1 : 0);
    const you = g.player.pos;
    const from = p.posts
      .map(([x, z]) => new THREE.Vector3(x, g.terrain.heightAt(x, z), z))
      .filter((q) => q.distanceTo(you) > 11 && q.distanceTo(you) < 34 && this.unseen(q))
      .sort((a, b) => a.distanceTo(you) - b.distanceTo(you));
    if (!lying && from.length < need) return false;
    if (lying) {
      lying.blind = false;
      lying.staggerT = UP;
      lying.setAggro(true);
      it.t = 0;
      this.mark(it.r);
    }
    for (let i = 0; i < Math.min(need, from.length); i++) {
      const q = from[i]!;
      const m = g.mobs.spawn(p.foes[p.foes.length - 1 - i]!, q.x, groundAt(g, q.x, q.z), q.z, Math.atan2(you.x - q.x, you.z - q.z), { rare: false, camp: `road:${it.r.id}` });
      if (!m) continue;
      m.transient = true;
      m.setAggro(true);
      it.mobs.push(m);
    }
    this.fight = { item: it, t: 0 };
    g.story?.bark(p.call);
    if (it.r.amos) this.hold(from[0]?.x ?? it.at.x, from[0]?.z ?? it.at.z, OVER.secs + 5, true);
    return true;
  }

  private release(p: Extract<RoadPlay, { t: 'herd' }>): void {
    if (!this.herd) return;
    const g = this.g;
    for (const b of this.herd.bodies) {
      b.h.root.visible = true;
      g.gfx.scene.add(b.h.root);
    }
    g.sound.cue('whinny', _v.set(p.path[0]![0], g.player.pos.y, p.path[0]![1]), 0.9);
  }

  private burst(p: Extract<RoadPlay, { t: 'burst' }>): void {
    this.flockDark = !!p.dark;
    const from = new THREE.Vector3(...p.from);
    const dir = new THREE.Vector3(...p.to).sub(from).normalize();
    this.flock = Array.from({ length: Math.min(16, p.n) }, (_, i) => {
      const a = i * 2.4;
      return {
        t: -i * 0.07, up: i, down: i, beat: 9 + (i % 4),
        at: from.clone().add(_v.set(Math.cos(a) * 0.5, (i % 3) * 0.12, Math.sin(a) * 0.5)),
        v: dir.clone().multiplyScalar(6.5 + (i % 5) * 0.7).add(_v.set(Math.cos(a) * 0.9, 0.9 + (i % 3) * 0.4, Math.sin(a) * 0.9)),
      };
    });
    for (let k = 0; k < 4; k++) this.g.story?.later(k * 0.12, () => this.g.sound.cue('cloth', from, 0.9));
  }

  // ================================================================ every frame

  update(dt: number): void {
    const g = this.g;
    const you = g.player.pos;
    this.checkT -= dt;
    if (this.checkT <= 0) {
      this.checkT = 0.2;
      this.look();
    }
    for (const b of this.batches.values()) b.update(dt, you.x, you.y, you.z);
    for (const it of this.items) if (it.person) this.live(it, dt);
    if (this.herd) this.run(dt);
    if (this.flock.length) this.fly(dt);
    if (this.under) this.pass(dt);
    if (this.shaking) this.shake(dt);
    if (this.fight) this.watch(dt);
    if (this.stand && ((this.stand.left -= dt) <= 0 || !this.amos())) this.letGo();
  }

  /** Five times a second: what is near, and may it begin? */
  private look(): void {
    const g = this.g;
    const you = g.player.pos;
    this.step = stepNow(g.rpg.quests);
    const calm = this.calm();
    // (what comes with words waits till the last ones are out: a line of the story's is never broken into)
    const hush = calm && !g.story?.['barks']?.length;
    for (const it of this.items) {
      const { r } = it;
      const dy = Math.abs(it.at.y - you.y);
      const d = Math.hypot(it.at.x - you.x, it.at.z - you.z);
      if (d > SET + 30) {
        if (it.person) this.leave(it);
        continue;
      }
      if (!it.settled && d < 60 && dy < 20) {
        it.settled = true;
        it.at.y = groundAt(g, r.x, r.z, r.y);
        for (const p of it.props) p.batch.setY(p.i, groundAt(g, p.x, p.z, p.y));
      }
      if (r.late) {
        const there = begins(r, this.step);
        for (const p of it.props) if (p.batch.isLive(p.i) !== there && this.unseen(it.at, 0.2)) p.batch.show(p.i, there);
      }
      const open = this.open(r);
      const p = r.play;
      if (p.t === 'stranger') {
        // (nobody is made for a drifter who is down a mine under them)
        if (open && !it.person && townSettled() && d < SET && dy < 40 && this.unseen(it.at)) this.bring(it, p);
        else if (it.person && (it.person.done || !open) && d > 14 && this.unseen(it.at)) this.leave(it);
        if (open && hush && it.person && !it.hailed && p.hail && d < r.r && dy < 4) {
          it.hailed = true;
          g.story?.bark(p.hail);
        }
        continue;
      }
      if (p.t === 'feed') this.feed(it, p, d, dy, open);
      if (p.t === 'ambush' && p.open === 'dead' && it.t < 0) this.lie(it, p, d, dy, open);
      if (!open || it.t >= 0) continue;
      if (p.t === 'herd' && !this.herd && d < 30) this.gather(p);
      if (d > r.r || dy > 4) continue;
      // (Amos has a word for the wreck as he comes up to it; what is done about it is the drifter's)
      if (p.t === 'read' && r.amos && !it.hailed && hush && this.amos()) {
        it.hailed = true;
        this.amosSays(r.amos.say!);
        this.hold(r.x, r.z, r.amos.wait);
      }
      if (p.t === 'loot') this.mark(r);
      else if (p.t === 'view' ? !g.state.dead : p.t === 'ambush' || r.amos ? hush : calm) this.begin(it);
    }
  }

  // ---------------------------------------------------------------- people

  private bring(it: Item, p: Extract<RoadPlay, { t: 'stranger' }>): void {
    const human = someone(PEOPLE[p.look]!, 60 + this.items.indexOf(it));
    const anim = new HumanAnim(human);
    if (p.clip === 'dazed') anim.play('dazed');
    it.at.y = groundAt(this.g, it.r.x, it.r.z, it.r.y);
    human.root.position.copy(it.at);
    human.root.rotation.y = p.yaw;
    this.g.gfx.scene.add(human.root);
    it.person = { human, anim, done: false };
  }
  private leave(it: Item): void {
    it.person!.human.root.removeFromParent();
    it.person = undefined;
    it.hailed = false;
  }
  private live(it: Item, dt: number): void {
    const { human, anim, done } = it.person!;
    const p = it.r.play as Extract<RoadPlay, { t: 'stranger' }>;
    const you = this.g.player.pos;
    const d = Math.hypot(you.x - it.at.x, you.z - it.at.z);
    human.root.visible = d < 70 && Math.abs(you.y - it.at.y) < 25;
    if (!human.root.visible) return;
    const to = d < 12 ? Math.atan2(you.x - it.at.x, you.z - it.at.z) : p.yaw;
    const turn = Math.atan2(Math.sin(to - human.root.rotation.y), Math.cos(to - human.root.rotation.y));
    // (who kneels stays kneeling, and only looks round)
    const kneels = p.clip === 'dazed' && !done;
    if (!kneels) human.root.rotation.y += turn * Math.min(1, dt * 3);
    if (done && p.clip === 'dazed') anim.stop('dazed');
    anim.lookYaw = d < 12 ? THREE.MathUtils.clamp(turn, -1, 1) : 0;
    // (the clip has the chin on the chest, and from above there was no face at all: they look up at whoever comes)
    anim.lookPitch = kneels ? (d < 12 ? 1.25 : 0.7) : 0;
    anim.update(dt, you);
  }

  // ---------------------------------------------------------------- beasts

  /** They are at it before anybody comes, and off when somebody does. */
  private feed(it: Item, p: Extract<RoadPlay, { t: 'feed' }>, d: number, dy: number, open: boolean): void {
    const g = this.g;
    if (!it.mobs.length) {
      if (!open || it.t >= 0 || d < 24 || dy > 20 || !this.unseen(it.at, 0.6)) return;
      for (let i = 0; i < p.n; i++) {
        const a = 0.6 + (i * Math.PI * 2) / p.n;
        const [x, z] = [it.at.x + Math.cos(a) * 1.5, it.at.z + Math.sin(a) * 1.7];
        const m = g.mobs.spawn(p.def, x, groundAt(g, x, z), z, Math.atan2(it.at.x - x, it.at.z - z), { rare: false, camp: `road:${it.r.id}` });
        if (!m) continue;
        m.blind = m.transient = true;
        it.mobs.push(m);
      }
      return;
    }
    if (it.t >= 0) return;
    if (d < it.r.r - 3 || it.mobs.some((m) => m.hp < m.maxHp || m.dead)) {
      it.t = 0;
      if (open) this.mark(it.r);
      g.vfx.dust(it.at, 1);
      for (const m of it.mobs) g.mobs.dismiss(m, true);
    }
  }

  /** Two or three metres apart, at a canter, dust under them, and gone. */
  private gather(p: Extract<RoadPlay, { t: 'herd' }>): void {
    const coats = [{}, { col: 0x4a2f20, back: 0x3a2418, belly: 0x5a3a28 }, { col: 0x9a8a74, back: 0x84745f, belly: 0xb0a28c, mane: 0xd6cab0 }, { col: 0x6a3a22, back: 0x582e1a, belly: 0x7a4a30, blaze: true }, { col: 0x2c2422, back: 0x201a18, belly: 0x382e2a }];
    this.herd = { path: p.path, bodies: [] };
    // (one body a turn: five in a frame would be felt)
    for (let i = 0; i < p.n; i++) {
      this.g.story?.later(i * 0.1, () => {
        const h = new Steed({ ...STEEDS.horse_wild!, ...coats[i % coats.length] }, 30 + i);
        h.root.visible = false;
        this.herd?.bodies.push({ h, s: -i * 3.4, side: ((i * 7) % 5) - 2, pace: 9.6 + (i % 3) * 0.35 });
      });
    }
  }
  private run(dt: number): void {
    const g = this.g;
    const { bodies, path } = this.herd!;
    if (!bodies.length || !bodies[0]!.h.root.parent) return;
    let left = 0;
    for (const b of bodies) {
      const root = b.h.root;
      if (!root.parent) continue;
      b.s += b.pace * dt;
      const at = along(path, b.s);
      const x = at.x + Math.cos(at.yaw) * b.side;
      const z = at.z - Math.sin(at.yaw) * b.side;
      const turn = Math.atan2(Math.sin(at.yaw - root.rotation.y), Math.cos(at.yaw - root.rotation.y));
      if (b.s < b.pace * dt * 2) root.rotation.y = at.yaw;
      else root.rotation.y += THREE.MathUtils.clamp(turn, -2.6 * dt, 2.6 * dt);
      root.position.set(x, g.terrain.heightAt(x, z), z);
      root.visible = b.s > 0;
      b.h.speed = b.pace;
      b.h.update(dt);
      if (root.visible && b.h.struck) {
        g.vfx.dust(root.position, 0.4);
        if (b === bodies[0] || b === bodies[2]) g.sound.cue('hoof', root.position, 0.6);
      }
      if (at.end && (this.unseen(root.position) || b.s > 400)) root.removeFromParent();
      else left++;
    }
    if (!left) this.herd = null;
  }

  private fly(dt: number): void {
    const two = this.birds[this.flockDark ? 'dark' : 'pale'];
    const you = this.g.player.pos;
    let left = 0;
    for (const b of this.flock) {
      b.t += dt;
      const gone = b.t > 6;
      if (!gone) left++;
      const up = Math.sin(b.t * b.beat * Math.PI) > 0;
      if (b.t > 0 && !gone) {
        b.v.y += Math.sin(b.t * 5 + b.up) * dt * 2;
        b.at.addScaledVector(b.v, dt);
        const yaw = Math.atan2(b.v.x, b.v.z);
        two[0].set(b.up, b.at.x, b.at.y, b.at.z, yaw, -0.15, 1.35);
        two[1].set(b.down, b.at.x, b.at.y, b.at.z, yaw, -0.15, 1.35);
      }
      two[0].show(b.up, b.t > 0 && !gone && up);
      two[1].show(b.down, b.t > 0 && !gone && !up);
    }
    if (!left) this.flock = [];
    for (const m of two) m.update(dt, you.x, you.y, you.z);
  }

  /** The boards jump, the dust runs down the street, and it is gone under the far end. */
  private pass(dt: number): void {
    const g = this.g;
    const u = this.under!;
    u.s += 9 * dt;
    const at = along(u.path, u.s);
    _v.set(at.x, groundAt(g, at.x, at.z, g.player.pos.y), at.z);
    u.loop?.setPos(_v);
    if ((u.acc -= dt) <= 0) {
      u.acc = 0.07;
      g.vfx.dust(_v, 1.9);
      const near = 1 - Math.min(1, _v.distanceTo(g.player.pos) / 30);
      if (near > 0) g.cam.shake(0.16 * near);
    }
    if (!at.end) return;
    g.vfx.dust(_v, 3.5);
    u.loop?.stop(1.5);
    this.under = null;
  }

  private shake(dt: number): void {
    const g = this.g;
    const s = this.shaking!;
    s.left -= dt;
    if ((s.acc -= dt) <= 0) {
      s.acc = 0.3;
      g.cam.shake(0.22);
      const a = s.left * 7.3;
      if (s.dust) g.vfx.dust(_v.set(g.player.pos.x + Math.cos(a) * 2.5, g.player.pos.y + 2.4, g.player.pos.z + Math.sin(a) * 2.5), 1.4);
    }
    if (s.left > 0) return;
    s.loop?.stop(1.5);
    this.shaking = null;
  }

  // ---------------------------------------------------------------- the ambush

  /** The dead man is on the ground long before anybody can see him lie down. */
  private lie(it: Item, p: Extract<RoadPlay, { t: 'ambush' }>, d: number, dy: number, open: boolean): void {
    const g = this.g;
    const m = it.mobs[0];
    if (!m) {
      if (!open || d < 30 || dy > 20 || !this.unseen(it.at, 0.4)) return;
      const him = g.mobs.spawn(p.foes[0]!, it.at.x, groundAt(g, it.r.x, it.r.z), it.at.z, 0.7, { rare: false, camp: `road:${it.r.id}` });
      if (!him) return;
      him.blind = him.transient = him.down = true;
      him.staggerT = 1e6;
      him.body.fall?.(0);
      it.mobs.push(him);
      return;
    }
    if (m.dead) return void ((it.t = 0), this.mark(it.r));
    if (!open) {
      if (this.unseen(it.at, 0.4)) {
        g.mobs.despawn(m);
        it.mobs = [];
      }
      return;
    }
    if (m.hp < m.maxHp || (d < BEND && dy < 3 && this.calm())) this.spring(it, p);
  }

  private watch(dt: number): void {
    const g = this.g;
    const f = this.fight!;
    f.t += dt;
    const up = f.item.mobs.filter((m) => !m.dead && !m.gone && !m.leaving);
    for (const m of up) if (f.t > OVER.secs || m.wpos.distanceTo(g.player.pos) > OVER.far || (f.t > 4 && !m.aggro)) g.mobs.dismiss(m);
    if (up.length) return;
    this.fight = null;
    this.letGo();
    if (f.item.r.amos?.after && !g.state.dead) this.amosSays(f.item.r.amos.after);
  }
}
