// Activities: walk up to a start post, press interact, 3-2-1, go. A live
// clock or score sits on the HUD card; the run ends in a result card with
// the medal and the personal best (PlayerState.setBest), and emits
// `activity:finished {activityId, score, best}`. The first finished run of
// each pays its small reward once. Rows that need a ride system wait until
// `game[needs]` exists (checked every couple of seconds).
import * as THREE from 'three';
import { MeshBuilder } from '../../chars/build';
import { bus } from '../../core/events';
import { castsDynamic } from '../../render/shadows';
import { fence } from '../../world/props/town';
import { ACTIVITIES, activityPaidFlag, type ActivityDef } from '../data/activities';
import { besieged } from '../siege-logic';
import type { Game } from '../game';
import type { Burst } from '../vfx';
import { bottleModel, gateModel, kegModel, postModel, startPostModel, tinModel, type TinKind } from './art';
import { Batch, beamGeometry, beamMaterial } from './batch';
import { extrasMaterial, groundAt, onExplosion, onPlayerShot, payReward, requestSave, type ShotRay } from './common';
import type { ExtrasHud } from './hud';
import { June, START } from './june';
import { boothWall, Onlookers, standFor } from './stands';
import { beats, CourseRun, dynamitePoints, earnsPay, formatScore, formatTime, GALLERY_POINTS, galleryPick, mathRandom, medalFor, rayHitSphere, whereabouts, type P3 } from './logic';

const TINS: TinKind[] = ['duck', 'outlaw', 'deacon'];
const TIN_Y: Record<TinKind, number> = { duck: 1.2, outlaw: 1.22, deacon: 1.22 };
const STICKS = 5;

type Phase = 'wait' | 'count' | 'run';

interface Target {
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Gallery: which tin is up (or null), how far up (0..1), how long it stays. */
  tin: TinKind | null;
  up: number;
  stay: number;
  hit: boolean;
}

interface Run {
  def: ActivityDef;
  phase: Phase;
  /** Countdown seconds left / seconds waited. */
  c: number;
  /** Seconds since go. */
  t: number;
  score: number;
  shown: string;
  course: CourseRun | null;
  targets: Target[];
  next: number;
  blasts: number;
  powder?: { sticks: number };
  off: number;
}

interface Post {
  def: ActivityDef;
  pos: THREE.Vector3;
  i: number;
  placed: boolean;
}

const _v = new THREE.Vector3();
const _d = new THREE.Vector3();
const _m = new THREE.Vector3();
const GLASS: Burst = { n: 10, speed: [1.5, 3.5], life: [0.35, 0.6], size: [0.03, 0.07], color: [0.5, 1.4, 0.5], gravity: 9, up: 1 };
const _c: P3 = { x: 0, y: 0, z: 0 };

const RACE = 'act_horse_race';
/** Who won, and by how much. */
const raceLine = (r: { won: boolean; by: number; secs: number }): string => {
  if (r.won) return r.by < 3 ? 'You beat June by a nose' : `You beat June by ${Math.round(r.by)} m`;
  return r.secs > 0 ? `June won by ${r.secs.toFixed(1)} s` : 'June won by a nose';
};
/** Gates shown at a time: no more than once round, so that none stands in another. */
const AHEAD = 4;

/** A bottle hit from no further than this from the line starts the contest (m). */
const CALLS = 16;

export class Activities {
  run: Run | null = null;

  /** The range supplies its own powder. It never enters bags, shops or saves. */
  get powder(): { sticks: number } | undefined {
    return this.run?.powder;
  }
  /** Set by the facade: the happening that is running, and where. */
  busy: () => { name: string; x: number; z: number } | null = () => null;

  private readonly posts: Post[] = [];
  private readonly postBatch: Batch;
  private readonly tins = new Map<TinKind, Batch>();
  private readonly bottles: Batch;
  private readonly trackPosts: Batch;
  private readonly kegs: Batch;
  private readonly gates: Batch;
  private readonly beams: Batch;
  private readonly beamMat: THREE.ShaderMaterial;
  private readonly statics: THREE.Mesh[] = [];
  private readonly onlookers: Onlookers;
  /** Standing props per activity: the fence's bottles, the trackside bottles, the kegs. */
  /** Who rides against the drifter round the Lazy K. */
  readonly june: June;
  private readonly props = new Map<string, { batch: Batch; i: number; t: Target }[]>();
  private readonly off: (() => void)[] = [];
  private needT = 0;
  private cullT = 0;
  private time = 0;

  constructor(
    private readonly g: Game,
    private readonly hud: ExtrasHud,
  ) {
    const scene = g.gfx.scene;
    const mat = extrasMaterial();
    this.postBatch = new Batch(scene, startPostModel(), mat, ACTIVITIES.length, 120);
    for (const k of TINS) this.tins.set(k, new Batch(scene, tinModel(k), mat, 8, 90));
    const bottleN = ACTIVITIES.reduce((n, a) => n + (a.kind === 'bottles' || a.kind === 'train_bottles' ? a.targets!.length : 0), 0);
    this.bottles = new Batch(scene, bottleModel(), mat, bottleN, 70, false);
    const trackN = ACTIVITIES.reduce((n, a) => n + (a.kind === 'train_bottles' ? a.targets!.length : 0), 0);
    this.trackPosts = new Batch(scene, postModel(1.2), mat, Math.max(1, trackN), 110);
    this.kegs = new Batch(scene, kegModel(), mat, 8, 90);
    this.gates = new Batch(scene, gateModel(), mat, 12, 160);
    this.beamMat = beamMaterial(0xffd27a);
    this.beams = new Batch(scene, beamGeometry(), this.beamMat, 2, 220, false);
    for (let i = 0; i < 12; i++) this.gates.add(0, 0, 0);
    for (let i = 0; i < 2; i++) this.beams.add(0, 0, 0, 0, 3);
    this.gates.clear();
    this.beams.clear();

    for (const def of ACTIVITIES) {
      const { x, z } = def.post ?? def.start;
      const y = def.start.y ?? g.terrain.heightAt(x, z);
      const pos = new THREE.Vector3(x, y, z);
      const i = this.postBatch.add(pos.x, y, pos.z, def.start.yaw + Math.PI);
      this.postBatch.show(i, false);
      this.posts.push({ def, pos, i, placed: false });
      this.buildProps(def);
    }
    this.onlookers = new Onlookers(g, ACTIVITIES);
    this.place();
    this.june = new June(g, ACTIVITIES.find((a) => a.id === RACE)!);
    // (a time from when the race was once round is not one that twice round can be held against)
    if ((g.state.best(RACE) ?? 99) < 40) delete g.state.save.bests[RACE];

    this.off.push(
      onPlayerShot(g, (r) => this.shot(r)),
      onExplosion((p) => this.blast(p)),
    );
  }

  // ================================================================ world

  private has(def: ActivityDef): boolean {
    return !def.needs || !!(this.g as unknown as Record<string, unknown>)[def.needs];
  }

  /** Start posts (and their prompts) for every activity whose system exists. */
  private place(): void {
    for (const p of this.posts) {
      if (p.placed || !this.has(p.def)) continue;
      p.placed = true;
      if (!p.def.onHalt) p.pos.y = groundAt(this.g, p.pos.x, p.pos.z, p.def.start.y);
      this.postBatch.setY(p.i, p.pos.y);
      this.postBatch.show(p.i, true);
      this.g.rpg.interact.add({
        id: `extras:act:${p.def.id}`,
        pos: p.pos,
        radius: 2.4,
        label: this.label(p.def),
        icon: 'interact',
        kind: 'activity',
        priority: 0.2,
        enabled: () => !this.run && this.open(p.def),
        use: () => this.start(p.def.id),
      });
    }
  }

  private label(def: ActivityDef): string {
    const best = this.g.state.best(def.id);
    return best === undefined ? def.name : `${def.name}  ·  best ${formatScore(def, best)}`;
  }

  private relabel(def: ActivityDef): void {
    const it = this.g.rpg.interact.get(`extras:act:${def.id}`);
    if (it) it.label = this.label(def);
  }

  private buildProps(def: ActivityDef): void {
    const g = this.g;
    const list: { batch: Batch; i: number; t: Target }[] = [];
    const stand = standFor(def, (x, z) => g.terrain.heightAt(x, z));
    if (stand) this.addStatic(stand);
    if (def.kind === 'gallery') {
      // (nobody walks through the painted wall)
      const w = boothWall(def);
      const y = g.terrain.heightAt(w.x, w.z);
      g.physics.addBox(new THREE.Vector3(w.x, y + 1.6, w.z), new THREE.Vector3(w.half, 2.4, 0.12), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), w.yaw));
    }
    const target = (x: number, y: number, z: number, yaw: number): Target => ({ x, y, z, yaw, tin: null, up: 0, stay: 0, hit: false });
    if (def.kind === 'bottles') {
      // the fence they stand on, posts following the ground
      const ts = def.targets!;
      const x0 = Math.min(...ts.map((t) => t.x)) - 1.2;
      const x1 = Math.max(...ts.map((t) => t.x)) + 1.2;
      const z = ts[0]!.z;
      const m = new MeshBuilder();
      fence(m, x0, z, x1, z, (x, zz) => g.terrain.heightAt(x, zz), 0);
      this.addStatic(m.geometry());
      // the top rail runs straight from post to post (fence() in world/props/town.ts): stand each bottle on it, not on the ground under it
      const posts = Math.max(1, Math.round((x1 - x0) / 2.4));
      const railY = (x: number): number => {
        const u = ((x - x0) / (x1 - x0)) * posts;
        const i = Math.min(posts - 1, Math.max(0, Math.floor(u)));
        const a = g.terrain.heightAt(x0 + ((x1 - x0) * i) / posts, z);
        const b = g.terrain.heightAt(x0 + ((x1 - x0) * (i + 1)) / posts, z);
        return a + (b - a) * (u - i) + 1.0;
      };
      for (const t of ts) {
        const y = railY(t.x);
        list.push({ batch: this.bottles, i: this.bottles.add(t.x, y, t.z, mathRandom.next() * 6), t: target(t.x, y, t.z, 0) });
      }
    } else if (def.kind === 'train_bottles') {
      for (const t of def.targets!) {
        const gy = t.y ?? g.terrain.heightAt(t.x, t.z);
        this.trackPosts.add(t.x, gy, t.z);
        const y = gy + 1.2;
        list.push({ batch: this.bottles, i: this.bottles.add(t.x, y, t.z), t: target(t.x, y, t.z, 0) });
      }
    } else if (def.kind === 'dynamite') {
      for (const t of def.targets!) {
        const y = t.y ?? g.terrain.heightAt(t.x, t.z);
        list.push({ batch: this.kegs, i: this.kegs.add(t.x, y, t.z, mathRandom.next() * 6), t: target(t.x, y, t.z, 0) });
      }
    } else if (def.kind === 'gallery') {
      for (const t of def.targets!) {
        const yaw = Math.atan2(def.start.x - t.x, def.start.z - t.z);
        // the bullseye sits at h; the stick runs down into the ground
        const y = g.terrain.heightAt(t.x, t.z) + t.h - TIN_Y.outlaw;
        const tg = target(t.x, y, t.z, yaw);
        for (const k of TINS) {
          const b = this.tins.get(k)!;
          const i = b.add(t.x, y, t.z, yaw);
          b.set(i, t.x, y, t.z, yaw, k === 'duck' ? 0 : -Math.PI / 2);
          b.show(i, k === 'duck');
          list.push({ batch: b, i, t: tg });
        }
      }
    }
    if (list.length) this.props.set(def.id, list);
  }

  private addStatic(geo: THREE.BufferGeometry): void {
    const mesh = new THREE.Mesh(geo, extrasMaterial());
    geo.computeBoundingSphere();
    castsDynamic(mesh);
    mesh.matrixAutoUpdate = false;
    this.g.gfx.scene.add(mesh);
    this.statics.push(mesh);
  }

  /** Stand every prop of an activity back up. */
  private resetProps(def: ActivityDef, gallery: 'idle' | 'down'): void {
    for (const p of this.props.get(def.id) ?? []) {
      p.t.hit = false;
      p.t.tin = null;
      p.t.up = 0;
      if (def.kind === 'gallery') {
        const k = TINS[p.batch === this.tins.get('duck') ? 0 : p.batch === this.tins.get('outlaw') ? 1 : 2]!;
        const show = gallery === 'idle' && k === 'duck';
        p.batch.set(p.i, p.t.x, p.t.y, p.t.z, p.t.yaw, show ? 0 : -Math.PI / 2);
        p.batch.show(p.i, show);
      } else p.batch.show(p.i, true);
    }
  }

  // ================================================================ runs

  private open(def: ActivityDef): boolean {
    const q = this.g.state.save.quests;
    // (nor does anybody shoot bottles while the rustlers are in the yard)
    if (def.id === 'act_bottles') return !(q.mq02?.state === 'active' && q.mq02.objective === 4);
    return def.id !== 'act_horse_race' || !besieged(q.mq03);
  }

  /** Start a run (the prompt's use, or the console). */
  start(id: string): boolean {
    const def = ACTIVITIES.find((a) => a.id === id);
    const g = this.g;
    if (!def || this.run || !this.open(def)) return false;
    const say = (text: string) => {
      bus.emit('toast', { text, kind: 'warn' });
      return false;
    };
    if (!this.has(def)) return say(`${def.name} is not open yet`);
    const on = this.busy();
    if (on) return say(`Not now: ${on.name}, ${whereabouts(on.x - g.player.pos.x, on.z - g.player.pos.z, g.player.yaw)}`);
    if (g.state.dead) return false;
    if (def.weapon === 'ranged' && !g.state.weapon('ranged')) return say('You will want a gun for this');
    if (def.weapon === 'thrown' && !g.state.weapon('thrown')) return say('Equip dynamite first');
    const horse = def.needs === 'horse' ? (g as unknown as { horse?: { mounted: boolean } }).horse : undefined;
    if (def.needs === 'horse' && !horse?.mounted) return say('Mount up first');
    // Sato wheels the handcar out to the mark, and the drifter gets on
    if (def.needs === 'handcar' && !g.handcar.riding && !g.handcar.take(true)) return false;

    const run: Run = { def, phase: 'count', c: 3.6, t: 0, score: 0, shown: '', course: null, targets: [], next: 1.2, blasts: 0, off: 0 };
    this.run = run;
    this.hud.hideResult();
    run.targets = [...new Set((this.props.get(def.id) ?? []).map((p) => p.t))];
    this.resetProps(def, 'down');
    // face what is to be shot (the drifter was left facing whoever they had been talking to, the bottles behind them)
    if ((def.kind === 'bottles' || def.kind === 'gallery' || def.kind === 'dynamite') && run.targets.length) {
      const p = g.player;
      // to the line, with full guns (from beside the post its lantern hung in the picture, and the first gun was half empty)
      if (def.kind === 'bottles') {
        const { x, z } = def.start;
        p.teleport(x, groundAt(g, x, z, p.pos.y) + 0.03, z);
        g.combat.refill();
      }
      const mid = run.targets.reduce((a, t) => ((a.x += t.x / run.targets.length), (a.z += t.z / run.targets.length), a), { x: 0, z: 0 });
      p.yaw = Math.atan2(mid.x - p.pos.x, mid.z - p.pos.z);
      g.cam.director.cutTo(p.yaw, 0.02);
    }
    if (def.kind === 'course') {
      run.course = new CourseRun(
        def.checkpoints!.map((c) => ({ x: c.x, y: c.y ?? groundAt(g, c.x, c.z, c.y), z: c.z })),
        def.needs === 'horse' ? 6.5 : 4.5,
      );
      this.showGates(run);
      // the first gate straight ahead (it was behind them for eight seconds, and the card said "Gate 1 of 5")
      const to = run.course.gates[0]!;
      if (!def.needs || def.needs === 'horse') {
        const yaw = Math.atan2(to.x - g.player.pos.x, to.z - g.player.pos.z);
        if (!def.needs) g.player.yaw = yaw;
        g.cam.director.cutTo(yaw, 0.05);
      }
    }
    if (def.kind === 'train_roof' || def.kind === 'train_bottles') {
      run.phase = 'wait';
      run.c = 0;
    }
    if (def.kind === 'dynamite') run.powder = { sticks: 0 };
    if (def.id === RACE && this.june.begin(g.state.best(RACE) !== undefined)) run.c = START;
    this.hud.showCard(def.name, this.objective(run), '');
    return true;
  }

  /** Call the run off (debug, or walking away). */
  stop(why = 'Called off'): void {
    if (this.run) this.fail(why);
  }

  private objective(run: Run): string {
    const d = run.def;
    switch (d.kind) {
      case 'gallery':
        return 'Shoot the tins as they pop up';
      case 'bottles':
        return `Break the bottles ${run.targets.filter((t) => t.hit).length}/${run.targets.length}`;
      case 'course':
        if (this.mount(run)) return d.mount!.say;
        return `Gate ${Math.min(run.course!.next + 1, run.course!.gates.length)}/${run.course!.gates.length}${this.rival(run) || `  ·  ${this.away(run)} m`}`;
      case 'dynamite':
        return `Sticks ${Math.max(0, STICKS - run.blasts)}  ·  ${run.score} pts`;
      case 'train_roof':
        return run.phase === 'wait' ? this.due('Board the caboose as she slows') : 'Run the roofs to the engine';
      case 'train_bottles':
        return run.phase === 'wait' ? this.due('Board the train as she slows') : `Bottles ${run.score}`;
    }
  }

  /** How the race stands with June, for the card. */
  private rival(run: Run): string {
    const lead = run.def.id === RACE && run.phase === 'run' ? this.june.lead : null;
    if (lead === null) return '';
    if (this.june.isHome) return '  ·  June is home';
    const m = Math.round(Math.abs(lead));
    return m < 2 ? '  ·  June beside you' : `  ·  June ${m} m ${lead > 0 ? 'ahead' : 'behind'}`;
  }

  /** Where that is which is to be got on first, or null when it has been, or there is no such thing. */
  private mount(run: Run): THREE.Vector3 | null {
    const m = run.def.mount;
    if (!m || this.g.player.mode === 'ride') return null;
    const at = this.g.rpg.interact.get(m.id)?.pos;
    return at ? _m.set(at.x, at.y, at.z) : null;
  }

  /** Metres to the next gate, by fives further off. */
  private away(run: Run): number {
    const n = run.course!.gates[run.course!.next];
    const p = this.g.player.pos;
    const d = n ? Math.hypot(n.x - p.x, n.z - p.z) : 0;
    return d > 20 ? Math.round(d / 5) * 5 : Math.round(d);
  }

  /** How long until the train is in, while she is not (it said "as she slows" to an empty line for two minutes). */
  private due(then: string): string {
    const t = this.g.train;
    const long = t.path.length;
    const left = (((t.haltS - t.s) % long) + long) % long;
    // (at the platform, or going out of it)
    if (left < 70 || left > long - 90) return then;
    return `She is in in ${formatTime(Math.ceil((left / 11.5) / 5) * 5).replace(/\.\d+$/, '')}`;
  }

  private showGates(run: Run): void {
    const c = run.course!;
    for (let i = 0; i < c.gates.length && i < 12; i++) {
      const a = c.gates[i]!;
      const b = c.gates[i + 1] ?? c.gates[i - 1] ?? a;
      const yaw = Math.atan2(b.x - a.x, b.z - a.z) * (c.gates[i + 1] ? 1 : -1) + Math.PI / 2;
      this.gates.set(i, a.x, a.y, a.z, yaw);
      this.gates.show(i, i >= c.next && i < c.next + AHEAD);
    }
    const n = c.gates[c.next];
    if (n) {
      this.beams.set(0, n.x, n.y, n.z, 0, 0, 3);
      this.beams.show(0, true);
    } else this.beams.show(0, false);
  }

  private clearRun(): void {
    const run = this.run;
    if (!run) return;
    this.run = null;
    this.hud.hideCard();
    this.gates.clear();
    this.beams.clear();
    this.resetProps(run.def, 'idle');
  }

  private fail(why: string): void {
    const run = this.run;
    if (!run) return;
    this.clearRun();
    this.june.off();
    const best = this.g.state.best(run.def.id);
    this.hud.showResult({ title: run.def.name, score: '—', medal: '', best: best === undefined ? 'No best yet' : `Best ${formatScore(run.def, best)}`, isNew: false, sub: why });
    this.g.sound.cue('dry_fire');
  }

  private finish(score: number): void {
    const run = this.run;
    if (!run) return;
    const g = this.g;
    const def = run.def;
    const race = def.id === RACE ? this.june.finish() : null;
    this.clearRun();
    const old = g.state.best(def.id);
    if (!earnsPay(def, score)) {
      // a round with nothing hit: no pay, no best, and no quest counts it
      this.hud.showResult({ title: def.name, score: formatScore(def, score), medal: '', best: old === undefined ? 'No best yet' : `Best ${formatScore(def, old)}`, isNew: false, sub: 'Nothing hit, nothing paid' });
      g.sound.cue('dry_fire');
      return;
    }
    const isNew = g.state.setBest(def.id, score, def.higherIsBetter) && beats(def, score, old);
    const medal = medalFor(def, score);
    let sub = '';
    if (!g.state.getFlag(activityPaidFlag(def.id))) {
      sub = payReward(g, def.reward, g.player.pos);
      g.state.setFlag(activityPaidFlag(def.id), 1);
    }
    const now = g.state.best(def.id);
    this.hud.showResult({
      title: def.name,
      score: formatScore(def, score),
      medal,
      best: isNew ? (old === undefined ? 'First run on the books' : `New best! (was ${formatScore(def, old)})`) : `Best ${now === undefined ? '—' : formatScore(def, now)}`,
      isNew,
      sub: [race && raceLine(race), sub && `First run: ${sub}`].filter(Boolean).join('  ·  '),
    });
    g.sound.cue(medal === 'gold' ? 'loot_rare' : 'quest_progress');
    this.relabel(def);
    bus.emit('activity:finished', { activityId: def.id, score, best: isNew });
    requestSave(g);
  }

  // ---------------------------------------------------------------- inputs

  private shot(r: ShotRay): void {
    const run = this.run;
    if (!run) return this.called(r);
    if (run.phase !== 'run') return;
    const k = run.def.kind;
    if (k !== 'gallery' && k !== 'bottles' && k !== 'train_bottles') return;
    const radius = k === 'gallery' ? 0.36 : k === 'bottles' ? 0.31 : 0.42;
    let best: Target | null = null;
    let bt = r.far;
    for (const t of run.targets) {
      if (t.hit || (k === 'gallery' && (!t.tin || t.up < 0.6))) continue;
      _c.x = t.x;
      _c.y = k === 'gallery' ? t.y + TIN_Y[t.tin!] : t.y + 0.22;
      _c.z = t.z;
      const d = rayHitSphere(r.o, r.d, _c, radius);
      if (d >= 0 && d < bt) {
        bt = d;
        best = t;
      }
    }
    if (!best) return;
    const g = this.g;
    _v.set(best.x, k === 'gallery' ? best.y + TIN_Y[best.tin!] : best.y + 0.22, best.z);
    if (k === 'gallery') {
      const pts = GALLERY_POINTS[best.tin!];
      run.score += pts;
      best.hit = true;
      best.stay = 0;
      g.hud.number(_v, `+${pts}`, pts >= 50 ? 'crit' : '');
      g.sound.cue('target_ding', _v);
      g.vfx.sparks(_v, _d.subVectors(g.player.pos, _v).setY(0).normalize(), 6);
    } else {
      best.hit = true;
      if (k === 'train_bottles') run.score++;
      for (const p of this.props.get(run.def.id)!) if (p.t === best) p.batch.show(p.i, false);
      g.sound.cue('glass_break', _v);
      g.vfx.burst(_v, GLASS);
      if (run.targets.every((t) => t.hit)) {
        if (k === 'bottles') this.finish(run.t);
        else this.finish(run.score);
      }
    }
  }

  /** Nobody has started it, and there goes a bottle: it breaks, and that is the start of it. (Six shots at them did nothing, and nobody said why.) */
  private called(r: ShotRay): void {
    const g = this.g;
    for (const def of ACTIVITIES) {
      if (def.kind !== 'bottles' || !this.open(def) || g.mobs.inCombat || this.busy()) continue;
      if (Math.hypot(g.player.pos.x - def.start.x, g.player.pos.z - def.start.z) > CALLS) continue;
      for (const { t } of this.props.get(def.id) ?? []) {
        _c.x = t.x;
        _c.y = t.y + 0.22;
        _c.z = t.z;
        const d = rayHitSphere(r.o, r.d, _c, 0.31);
        if (d < 0 || d >= r.far) continue;
        _v.set(t.x, t.y + 0.22, t.z);
        g.sound.cue('glass_break', _v);
        g.vfx.burst(_v, GLASS);
        this.start(def.id);
        return;
      }
    }
  }

  private blast(p: P3): void {
    const run = this.run;
    if (!run || run.phase !== 'run' || run.def.kind !== 'dynamite') return;
    if (Math.hypot(p.x - run.def.start.x, p.z - run.def.start.z) > 40) return;
    run.blasts++;
    let best: Target | null = null;
    let bd = Infinity;
    for (const t of run.targets) {
      if (t.hit) continue;
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    const pts = best ? dynamitePoints(bd) : 0;
    const g = this.g;
    if (best && pts > 0) {
      best.hit = true;
      run.score += pts;
      for (const q of this.props.get(run.def.id)!) if (q.t === best) q.batch.show(q.i, false);
      _v.set(best.x, best.y + 1.4, best.z);
      g.hud.number(_v, `+${pts}`, pts >= 100 ? 'crit' : '');
      g.vfx.explosion(_v.setY(best.y + 0.4), 2.5);
    } else {
      _v.set(p.x, p.y + 1, p.z);
      g.hud.number(_v, 'miss', 'miss');
    }
    if (run.blasts >= STICKS || run.targets.every((t) => t.hit)) this.finish(run.score);
  }

  // ---------------------------------------------------------------- tick

  private tick(run: Run, dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    const def = run.def;
    const train = g.train;

    if (run.phase === 'wait') {
      run.c += dt;
      const on = train.riding;
      const want = def.kind === 'train_roof' ? train.vehicles[train.vehicles.length - 1] : on;
      if (on && on === want) {
        run.phase = 'run';
        this.hud.countdown('Go!');
        g.sound.cue('duel_bell');
      } else if (run.c > 300) return this.fail('The train never came');
      else if (!on && p.distanceTo(_v.set(def.start.x, def.start.y ?? p.y, def.start.z)) > 70) return this.fail('You walked off');
      this.hud.setLine(this.objective(run));
      return;
    }

    if (run.phase === 'count') {
      const before = Math.ceil(run.c);
      run.c -= dt;
      const now = Math.ceil(run.c);
      if (now !== before && now >= 1 && now <= 3) {
        this.hud.countdown(String(now));
        g.sound.cue('target_ding', undefined, 0.5);
      }
      if (run.c <= 0) {
        run.phase = 'run';
        if (run.powder) run.powder.sticks = STICKS;
        this.hud.countdown('Go!');
        g.sound.cue('duel_bell');
        if (def.id === RACE) {
          this.june.go();
          g.horse.letGo();
        }
      }
      if (this.strayed(run)) return this.fail('You left the line');
      return;
    }

    run.t += dt;
    if (g.state.dead) return this.fail('You went down');
    this.point(run);
    if (this.strayed(run)) return this.fail('You left the line');
    switch (def.kind) {
      case 'gallery': {
        // tins pop, linger, drop; quicker as the clock runs
        run.next -= dt;
        if (run.next <= 0) {
          run.next = Math.max(0.45, 1.3 - run.t * 0.02) * (0.7 + mathRandom.next() * 0.6);
          const down = run.targets.filter((t) => !t.tin);
          const t = down[Math.floor(mathRandom.next() * down.length)];
          if (t) {
            t.tin = galleryPick(mathRandom.next());
            t.hit = false;
            t.up = 0;
            t.stay = Math.max(1.1, 2.4 - run.t * 0.03) * (t.tin === 'deacon' ? 0.6 : 1);
          }
        }
        for (const t of run.targets) {
          if (!t.tin) continue;
          const was = t.up;
          if (t.hit || t.stay <= 0) t.up = Math.max(0, t.up - dt * 6);
          else {
            t.up = Math.min(1, t.up + dt * 7);
            t.stay -= dt;
          }
          if (t.up !== was) this.poseTin(run, t);
          if (t.up === 0 && (t.hit || t.stay <= 0)) {
            this.poseTin(run, t, true);
            t.tin = null;
          }
        }
        if (run.t >= def.limit) return this.finish(run.score);
        break;
      }
      case 'bottles':
        if (run.t >= def.limit) return this.fail('Out of time');
        break;
      case 'dynamite':
        if (run.t >= def.limit) return this.finish(run.score);
        break;
      case 'course': {
        const c = run.course!;
        if (def.needs === 'horse' && !(g as unknown as { horse?: { mounted: boolean } }).horse?.mounted) return this.fail('You left the saddle');
        if (def.needs === 'handcar' && !g.handcar.riding) return this.fail('You left the handcar');
        if (c.step(p.x, p.y, p.z)) {
          g.sound.cue(c.done ? 'duel_bell' : 'target_ding', p);
          if (c.done) return this.finish(run.t);
          this.showGates(run);
        }
        if (def.id === RACE) this.june.follow(c.next);
        if (run.t >= def.limit) return this.fail('Out of time');
        break;
      }
      case 'train_roof': {
        if (train.riding === train.loco) return this.finish(run.t);
        if (!train.riding) run.off += dt;
        else run.off = 0;
        if (run.off > 2.5) return this.fail('You came off the train');
        if (g.world.rail.kindAt(train.s) === 'tunnel') return this.fail('Into the tunnel');
        if (run.t >= def.limit) return this.fail('Out of time');
        break;
      }
      case 'train_bottles': {
        if (!train.riding) run.off += dt;
        else run.off = 0;
        if (run.off > 3 || run.t >= def.limit) return this.finish(run.score);
        break;
      }
    }
    // live HUD: tenths for clocks, whole points for scores; DOM only on change
    const shown = def.score === 'time' ? formatTime(run.t) : `${run.score}  ·  ${Math.max(0, Math.ceil(def.limit - run.t))}s`;
    if (shown !== run.shown) {
      run.shown = shown;
      this.hud.setValue(shown);
      this.hud.setLine(this.objective(run));
      this.hud.setUrgent(def.limit - run.t < 6);
    }
  }

  private poseTin(run: Run, t: Target, hide = false): void {
    const list = this.props.get(run.def.id)!;
    for (const p of list) {
      if (p.t !== t) continue;
      const mine = p.batch === this.tins.get(t.tin!);
      p.batch.set(p.i, t.x, t.y, t.z, t.yaw, -(1 - t.up) * (Math.PI / 2));
      p.batch.show(p.i, mine && !hide);
    }
  }

  /** The light stands on what comes next: the tub or the wire to be taken, the bottle ahead of the train. */
  private point(run: Run): void {
    const g = this.g;
    if (run.def.mount) {
      const at = this.mount(run) ?? run.course!.gates[run.course!.next];
      if (at) this.beams.set(0, at.x, at.y, at.z, 0, 0, 3);
    } else if (run.def.kind === 'train_bottles') {
      const v = g.train.riding;
      const p = g.player.pos;
      let best: Target | null = null;
      let near = 90;
      for (const t of run.targets) {
        const [dx, dz] = [t.x - p.x, t.z - p.z];
        const d = Math.hypot(dx, dz);
        if (t.hit || d >= near || !v || dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw) < 2) continue;
        near = d;
        best = t;
      }
      if (best) this.beams.set(0, best.x, best.y, best.z, 0, 0, 2);
      this.beams.show(0, !!best);
    }
  }

  /** A stationary run called off when the shooter walks away from the line. */
  private strayed(run: Run): boolean {
    const s = run.def.stay;
    if (!s) return false;
    const p = this.g.player.pos;
    return Math.hypot(p.x - run.def.start.x, p.z - run.def.start.z) > s + 2;
  }

  update(dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    this.time += dt;
    if (this.run) this.tick(this.run, dt);
    this.june.update(dt);
    this.onlookers.update(dt, this.run?.def.id ?? null);
    this.postBatch.update(dt, p.x, p.y, p.z);
    for (const b of this.tins.values()) b.update(dt, p.x, p.y, p.z);
    this.bottles.update(dt, p.x, p.y, p.z);
    this.trackPosts.update(dt, p.x, p.y, p.z);
    this.kegs.update(dt, p.x, p.y, p.z);
    this.gates.update(dt, p.x, p.y, p.z);
    this.beams.update(dt, p.x, p.y, p.z);
    if (this.run) this.beamMat.uniforms.uT!.value = this.time;
    if ((this.cullT -= dt) <= 0) {
      this.cullT = 0.5;
      for (const m of this.statics) {
        const c = m.geometry.boundingSphere!.center;
        m.visible = Math.hypot(c.x - p.x, c.z - p.z) < 120;
      }
    }
    if ((this.needT -= dt) <= 0) {
      this.needT = 2;
      this.place();
    }
  }

  dispose(): void {
    for (const f of this.off) f();
  }
}
