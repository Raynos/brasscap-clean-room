// Happenings: timed world events. A scheduler starts one now and then in the
// player's region (at a site 30-110 m off, never on top of them), and quests
// ask for theirs: a quest whose current objective is `happening:ended` with a
// happening's id, or a `script happening:<id>` key, queues it until the
// player is somewhere it can run. Each announces itself (banner + cue), puts
// a card with its objective and clock on the HUD, pays out on success, emits
// `happening:started` / `happening:ended {id, success}` and cools down.
import * as THREE from 'three';
import { herdGone, herdStep, overRim, WALKS, type HerdEnd } from './herd-logic';
import { audio, type LoopHandle } from '../../audio';
import { bus } from '../../core/events';
import { atmo } from '../../render/atmosphere';
import { getEnemy, raresOf } from '../data/enemies';
import { HAPPENING_SITES, HAPPENINGS, STAMPEDE_ROUTES, TRACKSIDE, getHappening, type HappeningDef } from '../data/happenings';
import type { ExtraSite } from '../data/extras-sites';
import { QUESTS } from '../data/quests';
import { SPAWN_REGIONS } from '../data/spawns';
import type { Game } from '../game';
import type { Mob } from '../mobs/mob';
import { readyLines } from '../../story/voices';
import { RaidWatch, raidAfter, raidEnd, raidStreet } from '../mobs/haven-logic';
import { sackModel, seamModel, steerModel, wreckModel } from './art';
import { Batch, beamGeometry, beamMaterial } from './batch';
import { extrasMaterial, groundAt, onPlayerShot, payReward, requestSave, type ShotRay } from './common';
import type { ExtrasHud } from './hud';
import { alongRoute, clampLevel, eligibleHappenings, formatClock, mathRandom, pickSite, rayHitSphere, SAME_LEVEL, routeLength, weightedPick, PassedBy } from './logic';

/** Flag set when a quest-asked happening has been seen through once. */
export const happeningDoneFlag = (id: string) => `hap_done:${id}`;

const FIRST_AUTO = 150;
const GAP_MIN = 140;
const GAP_MAX = 260;
const LEAVE = 200;
const HERD = 8;

/** Quest objectives that wait on a happening: [quest id, objective index, happening id]. */
const WANTED: [string, number, string][] = [];
for (const q of QUESTS) {
  q.objectives.forEach((o, i) => {
    if (o.type === 'event' && o.event === 'happening:ended' && o.key && getHappening(o.key)) WANTED.push([q.id, i, o.key]);
  });
}

/** The enemies a region's camps are made of (no bosses or named ones). */
const REGION_POOL = new Map<string, string[]>();
for (const r of SPAWN_REGIONS) {
  const ids = new Set<string>();
  for (const s of r.spawns) {
    const e = getEnemy(s.def);
    if (e && !e.boss && !e.elite && !e.rareOf) ids.add(e.id);
  }
  REGION_POOL.set(r.id, [...ids]);
}
const PEOPLE = /rustler|tin_|robber|bandit|outlaw/;

interface Run {
  helped?: boolean;
  watch?: RaidWatch;
  def: HappeningDef;
  forced: boolean;
  left: number;
  site: THREE.Vector3;
  mobs: Mob[];
  /** Kills, shots, sacks, swings: whatever the kind counts. */
  n: number;
  need: number;
  wave: number;
  phase: number;
  t: number;
  leader: Mob | null;
  route: ExtraSite[] | null;
  d: number;
  pause: number;
  sacks: { x: number; y: number; z: number; i: number; got: boolean }[];
  /** Has the drifter passed it by? */
  passed?: PassedBy;
}

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _along = { x: 0, z: 0, dx: 0, dz: 1 };
const _herd = { turn: 0, gait: 0 };
const _lead = { x: 0, y: 0, z: 0 };

/** Seconds between the shout and the first of a wave. */
const RAID_WARN = 4;

export class Happenings {
  /** The one running, if any. */
  run: Run | null = null;
  /** Game seconds since load (cooldowns count in these). */
  time = 0;
  /** Happening ids quests or scripts have asked for. */
  readonly wanted = new Set<string>();
  /** Set by the facade: true while an activity is running. */
  busy: () => boolean = () => false;
  /** Set by the facade: somebody is talking to the drifter. */
  talking: () => boolean = () => false;
  /** Set by the facade: the drifter is being carried (the train, a lift, a cart). */
  carried: () => boolean = () => false;

  private readonly readyAt = new Map<string, number>();
  private readonly forceAt = new Map<string, number>();
  private nextAuto = FIRST_AUTO;
  private checkT = 2;
  private readonly manual = new Set<string>();
  private storm = 0;
  private quake: LoopHandle | null = null;
  private hoofT = 0;
  private readonly herd: Batch;
  private readonly lead: Batch;
  private readonly sack: Batch;
  private readonly wreck: Batch;
  private readonly seam: Batch;
  private readonly beams: Batch;
  private readonly beamMat: THREE.ShaderMaterial;
  private readonly off: (() => void)[] = [];

  constructor(
    private readonly g: Game,
    private readonly hud: ExtrasHud,
  ) {
    const scene = g.gfx.scene;
    const mat = extrasMaterial();
    this.herd = new Batch(scene, steerModel(false), mat, HERD - 1, 220);
    this.lead = new Batch(scene, steerModel(true), mat, 1, 220);
    this.sack = new Batch(scene, sackModel(), mat, 8, 160);
    this.wreck = new Batch(scene, wreckModel(), mat, 1, 200);
    this.seam = new Batch(scene, seamModel(), mat, 1, 200);
    this.beamMat = beamMaterial(0xffc060);
    this.beams = new Batch(scene, beamGeometry(), this.beamMat, 10, 260, false);
    for (let i = 0; i < HERD - 1; i++) this.herd.add(0, 0, 0);
    this.lead.add(0, 0, 0);
    this.wreck.add(0, 0, 0);
    this.seam.add(0, 0, 0);
    for (let i = 0; i < 8; i++) this.sack.add(0, 0, 0);
    for (let i = 0; i < 10; i++) this.beams.add(0, 0, 0, 0, 2.5);
    for (const b of [this.herd, this.lead, this.wreck, this.seam, this.sack, this.beams]) b.clear();

    this.off.push(
      bus.on('script', ({ key }) => {
        if (!key.startsWith('happening:')) return;
        const id = key.slice('happening:'.length);
        if (getHappening(id)) this.wanted.add(id);
      }),
      onPlayerShot(g, (r) => this.shot(r)),
      bus.on('sfx', (e) => {
        if (!e.pos && (e.name === 'swing' || e.name === 'swing_heavy')) this.swing();
      }),
    );
  }

  // A passing rider can spare a tonic once. Leave the fight, the credit and
  // the payout entirely to the drifter who took the job.
  private help(run: Run): void {
    const g = this.g, st = g.state;
    if (run.helped || st.dead || st.hp >= st.maxHp * .6) return;
    const town = g.rpg.town;
    const friend = town.drifters.find(d => d.def.ride && d.shown && d.dist < 15 && Math.abs(d.pos.y - g.player.pos.y) < 3);
    if (!friend) return;
    const line = g.extras.talk.say(['Here. Half a bottle left.', 'Have mine. I’ve got another.', 'Drink up. I’ll hold the cork.'], Math.random);
    if (!line || !st.heal(st.maxHp * .2)) return;
    run.helped = true;
    town.sayFor(friend, line);
  }

  /** Queue a happening (quests, scripts, the console): starts when the player is somewhere it can. */
  ask(id: string): void {
    this.manual.add(id);
    this.wanted.add(id);
  }

  /** Start one now near the player (console / debug); false if there is nowhere to put it. */
  start(id: string, forced = true): boolean {
    const def = getHappening(id);
    if (!def || this.run) return false;
    return this.begin(def, forced);
  }

  /** Call the running one off (debug). */
  stop(success = false): void {
    if (this.run) this.end(success, success ? '' : 'Called off');
  }

  /** What is on, and where it is now: whoever leads it, else the nearest of them, else where it was staged. */
  where(): { name: string; x: number; z: number } | null {
    const run = this.run;
    if (!run) return null;
    const p = this.g.player.pos;
    const far = (m: Mob) => m.wpos.distanceToSquared(p);
    const live = run.mobs.filter((m) => !m.dead && !m.gone).sort((a, b) => far(a) - far(b));
    const at = (run.leader && !run.leader.dead ? run.leader : live[0])?.wpos ?? run.sacks.find((s) => !s.got) ?? run.site;
    return { name: run.def.name, x: at.x, z: at.z };
  }

  // ================================================================ scheduling

  /** A race, a scene, the Queen or any boss who is awake: they have the stage to themselves. */
  static stage(g: Pick<Game, 'story' | 'queen' | 'mobs'>): boolean {
    return !!g.story?.director.scene || !!g.queen?.mob || g.mobs.list.some((m) => m.def.boss && m.aggro && !m.dead);
  }

  private refreshWanted(): void {
    const g = this.g;
    for (const [qid, i, hid] of WANTED) {
      if (g.rpg.quests.objectiveIndex(qid) === i) this.wanted.add(hid);
      else if (!this.manual.has(hid)) {
        this.wanted.delete(hid);
        this.forceAt.delete(hid);
      }
    }
    const sign = 'hap_wyrm_sign';
    if (g.state.getFlag(`script:happening:${sign}`) && !g.state.getFlag(happeningDoneFlag(sign))) this.wanted.add(sign);
  }

  private schedule(): void {
    const g = this.g;
    if (this.run || g.state.dead || this.busy() || this.talking()) return;
    const region = g.rpg.region;
    if (!region) return;
    // quest 1 has the stage to itself, and a minute's quiet after it
    if (g.rpg.quests.stateOf('mq01') !== 'done') {
      this.nextAuto = Math.max(this.nextAuto, this.time + 60);
      return;
    }
    // and nothing at all calls the drifter away from the end of the story: what was asked for comes after it
    if (g.rpg.quests.finale()) {
      this.nextAuto = Math.max(this.nextAuto, this.time + 60);
      for (const id of this.wanted) this.forceAt.set(id, this.time + 60);
      return;
    }
    // a quest's ask goes first, whatever the global gap
    for (const id of this.wanted) {
      const def = getHappening(id)!;
      if (!def.regions.includes(region) || (this.forceAt.get(id) ?? 0) > this.time) continue;
      if (this.begin(def, true)) return;
      this.forceAt.set(id, this.time + 20);
    }
    // nor does chance walk in on the story
    if (this.carried() || g.rpg.quests.mainHolds(g.player.pos)) {
      this.nextAuto = Math.max(this.nextAuto, this.time + 20);
      return;
    }
    if (this.time < this.nextAuto - 15) return;
    const list = eligibleHappenings(HAPPENINGS, { region, level: g.state.level, now: this.time, readyAt: this.readyAt });
    // (the shout that begins a raid is the first anybody knows of it: it is at hand before the raid is)
    const shout = list.find((d) => d.waves)?.waves![0]!.call;
    if (shout) readyLines([shout], 0);
    if (this.time < this.nextAuto || mathRandom.next() > 0.35) return;
    const def = weightedPick(list, mathRandom);
    if (def && !this.begin(def, false)) this.readyAt.set(def.id, this.time + 60);
  }

  // ================================================================ start / end

  private begin(def: HappeningDef, forced: boolean): boolean {
    const g = this.g;
    const p = g.player.pos;
    const h = (x: number, z: number) => g.terrain.heightAt(x, z);
    let site: ExtraSite | null = null;
    let route: ExtraSite[] | null = null;
    const sacks: Run['sacks'] = [];
    if (def.sites === 'stampede') {
      const ok = STAMPEDE_ROUTES.filter((r) => {
        const d = Math.hypot(r[0]!.x - p.x, r[0]!.z - p.z);
        return d > 25 && d < 160 && Math.abs((r[0]!.y ?? h(r[0]!.x, r[0]!.z)) - p.y) < SAME_LEVEL;
      });
      route = ok[Math.floor(mathRandom.next() * ok.length)] ?? null;
      site = route?.[0] ?? null;
    } else if (def.sites === 'track') {
      const near = TRACKSIDE.filter(([, x, z, y]) => {
        const d = Math.hypot(x - p.x, z - p.z);
        return d > 25 && d < 120 && Math.abs(y - p.y) < SAME_LEVEL;
      });
      for (const [, x, z, y] of near) {
        if (sacks.length >= def.count) break;
        if (sacks.every((s) => Math.hypot(s.x - x, s.z - z) > 8)) sacks.push({ x, y, z, i: sacks.length, got: false });
      }
      if (sacks.length >= Math.min(3, def.count)) site = { x: sacks[0]!.x, z: sacks[0]!.z, y: sacks[0]!.y };
    } else {
      const key = def.sites === 'region' ? g.rpg.region : def.sites;
      const list = HAPPENING_SITES[key] ?? [];
      const camp = this.beside();
      site = pickSite(list, p, def.kind === 'raid' ? 20 : 30, 110, mathRandom, h, SAME_LEVEL, camp) ?? pickSite(list, p, 22, 170, mathRandom, h, SAME_LEVEL, camp);
    }
    if (!site) return false;

    const y = groundAt(g, site.x, site.z, site.y);
    const run: Run = {
      def,
      forced,
      left: def.duration,
      site: new THREE.Vector3(site.x, y, site.z),
      mobs: [],
      n: 0,
      need: def.count,
      wave: 0,
      phase: 0,
      t: 0,
      leader: null,
      route,
      d: 0,
      pause: 0,
      sacks,
    };
    this.run = run;
    // (the camps round about stay out of it: mobs.ts `hush`)
    g.mobs.hush = { x: run.site.x, z: run.site.z, r: 60 };
    this.setup(run);
    bus.emit('banner', { title: def.name, sub: def.sub });
    g.sound.cue(def.cue, run.site);
    this.hud.showCard(def.name, this.line(run), formatClock(run.left));
    bus.emit('happening:started', { id: def.id });
    return true;
  }

  /** Is a spot beside a living camp? Nothing is staged there: its hands would make it two fights. */
  private beside(): (x: number, z: number) => boolean {
    return (x, z) => this.g.mobs.campNear(x, z);
  }

  private end(success: boolean, why = '', quiet = false): void {
    const run = this.run;
    if (!run) return;
    if (run.watch) this.g.mobs.pointed = null;
    const g = this.g;
    const def = run.def;
    g.mobs.hush = null;
    this.run = null;
    this.hud.hideCard();
    // (a herd is not put away with the rest: it turns off, or goes over)
    if (run.def.kind === 'stampede' && run.phase === 1 && (success || run.d >= routeLength(run.route!) - 0.5)) {
      this.gone = { d: run.d, long: routeLength(run.route!), speed: run.t, won: success, t: 0 };
      this.goneBy = run.route!;
    } else for (const b of [this.herd, this.lead]) b.clear();
    for (const b of [this.wreck, this.seam, this.sack, this.beams]) b.clear();
    this.quake?.stop(1);
    this.quake = null;
    // A failed one's pack breaks off and goes, and is put away out of sight
    // (else it settles where it stood, on a lesson or a road). After a win,
    // whoever is still fighting may finish it, then goes the same way.
    for (const m of run.mobs) {
      if (m.dead || m.gone) continue;
      m.transient = true;
      if (!success || !m.aggro || m.wpos.distanceTo(g.player.pos) > 45) g.mobs.dismiss(m);
    }
    this.readyAt.set(def.id, this.time + def.cooldown);
    this.nextAuto = this.time + GAP_MIN + mathRandom.next() * (GAP_MAX - GAP_MIN);
    if (success) {
      this.wanted.delete(def.id);
      this.manual.delete(def.id);
      g.state.setFlag(happeningDoneFlag(def.id), 1);
      const paid = payReward(g, def.reward, g.player.pos, { region: g.rpg.region });
      bus.emit('banner', { title: def.name, sub: paid ? `Done. ${paid}` : 'Done' });
      g.sound.cue('quest_progress');
    } else {
      if (this.wanted.has(def.id)) this.forceAt.set(def.id, this.time + 20);
      if (!quiet) bus.emit('toast', { text: `${def.name}: ${why || 'it got away from you'}`, kind: 'warn' });
    }
    bus.emit('happening:ended', { id: def.id, success });
    requestSave(g);
  }

  // ================================================================ kinds

  private level(run: Run): number {
    return clampLevel(run.def.level, this.g.state.level);
  }

  private spawn(run: Run, id: string, cx: number, cy: number, cz: number, r: number, aggro: boolean, levelUp = 0): Mob | null {
    const g = this.g;
    const a = mathRandom.next() * Math.PI * 2;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    const y = groundAt(g, x, z, cy + 2);
    const yaw = Math.atan2(g.player.pos.x - x, g.player.pos.z - z);
    const m = g.mobs.spawn(id, x, y, z, yaw, { level: this.level(run) + levelUp, rare: false, camp: `hap:${run.def.id}` });
    if (!m) return null;
    if (aggro) m.setAggro(true);
    g.vfx.dust(_v.set(x, y, z), 1.2);
    run.mobs.push(m);
    return m;
  }

  private pool(region: string, people = false): string[] {
    const all = REGION_POOL.get(region) ?? REGION_POOL.get('stage_road')!;
    const ppl = all.filter((id) => PEOPLE.test(id));
    return people && ppl.length ? ppl : all;
  }

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(mathRandom.next() * list.length)]!;
  }

  private beam(i: number, x: number, y: number, z: number): void {
    this.beams.set(i, x, y, z, 0, 0, 2.5);
    this.beams.show(i, true);
  }

  private setup(run: Run): void {
    const g = this.g;
    const s = run.site;
    const region = g.rpg.region;
    switch (run.def.kind) {
      case 'raid': {
        run.need = run.def.waves!.reduce((n, w) => n + w.foes.length, 0);
        this.call(run);
        break;
      }
      case 'storm':
        break;
      case 'stampede': {
        const route = run.route!;
        this.gone = null;
        run.need = run.def.count;
        // the run takes what the clock leaves after the herd gathers
        run.t = routeLength(route) / Math.max(10, run.def.duration - 10);
        for (const id of run.def.enemies) this.spawn(run, id, s.x, s.y, s.z, 8, true);
        this.herdAt(run, 0);
        break;
      }
      case 'wyrm': {
        run.leader = this.spawn(run, run.def.enemies[0]!, s.x, s.y, s.z, 2, true);
        for (const id of run.def.enemies.slice(1)) this.spawn(run, id, s.x, s.y, s.z, 9, true);
        this.quake = audio.loop('quake', { pos: s, vol: 0.8 });
        g.cam.shake(0.7);
        g.vfx.dust(s, 4);
        break;
      }
      case 'mail':
        run.need = run.sacks.length;
        for (const k of run.sacks) {
          k.y = groundAt(g, k.x, k.z, k.y);
          this.sack.set(k.i, k.x, k.y, k.z, mathRandom.next() * 6, 0.25);
          this.sack.show(k.i, true);
          this.beam(k.i, k.x, k.y, k.z);
        }
        break;
      case 'rescue': {
        this.wreck.set(0, s.x, s.y, s.z, mathRandom.next() * 6);
        this.wreck.show(0, true);
        this.beam(0, s.x, s.y, s.z);
        const pool = this.pool(region);
        for (let i = 0; i < run.def.count; i++) this.spawn(run, this.pick(pool), s.x, s.y, s.z, 5 + i * 1.5, false);
        run.need = run.mobs.length;
        break;
      }
      case 'strike':
        this.seam.set(0, s.x, s.y - 0.1, s.z, mathRandom.next() * 6);
        this.seam.show(0, true);
        this.beam(0, s.x, s.y, s.z);
        break;
      case 'wanted': {
        const pool = this.pool(region);
        const withRare = pool.filter((id) => raresOf(id).length > 0);
        const base = this.pick(withRare.length ? withRare : pool);
        const rares = raresOf(base);
        const leaderId = rares.length ? this.pick(rares).id : base;
        run.leader = this.spawn(run, leaderId, s.x, s.y, s.z, 1, false, rares.length ? 0 : 2);
        for (let i = 0; i < 2; i++) this.spawn(run, base, s.x, s.y, s.z, 4, false);
        break;
      }
    }
  }

  /** The next wave is on its way: the bell, a shout that says from which end, and RAID_WARN seconds to turn round. */
  private call(run: Run): void {
    const w = run.def.waves![run.wave]!;
    run.phase = 1;
    run.pause = RAID_WARN;
    bus.emit('script', { key: 'shout', value: w.call });
    this.g.sound.cue('bell_toll', run.site);
  }

  private wave(run: Run): void {
    const g = this.g;
    const w = run.def.waves![run.wave]!;
    const p = g.player.pos;
    run.phase = 0;
    const sites = w.from.map((end) => pickSite(HAPPENING_SITES.raid!.filter((s) => raidEnd(s) === end), p, 18, 130, mathRandom, (x, z) => g.terrain.heightAt(x, z), SAME_LEVEL, this.beside()));
    w.foes.forEach((id, i) => {
      // (an end with a camp beside it, or the drifter on top of it, is no way in: they all come by the other)
      const site = sites[i % sites.length] ?? sites.find((s) => s) ?? null;
      if (site) run.site.set(site.x, groundAt(g, site.x, site.z, site.y), site.z);
      const lead = !!w.led && i === 0;
      const m = this.spawn(run, id, run.site.x, run.site.y, run.site.z, 2.5 + mathRandom.next() * 2, true, lead ? 1 : 0);
      if (!m) return;
      raidStreet(m);
      if (lead) {
        run.leader = m;
        // (held back with the rest, the Sergeant was the last man standing, and took forty seconds on his own)
        m.leads = true;
      }
    });
    g.sound.cue('shout', run.site);
  }

  private line(run: Run): string {
    switch (run.def.kind) {
      case 'raid':
        return `Wave ${run.wave + 1}/${run.def.waves!.length}  ·  ${run.n}/${run.need}`;
      case 'storm':
        return 'Ride it out';
      case 'stampede':
        return `Shoot by the lead steer ${run.n}/${run.need}`;
      case 'wyrm':
        return 'Drive off the silverback';
      case 'mail':
        return `Mail sacks ${run.n}/${run.need}`;
      case 'rescue':
        return run.phase === 0 ? `Drive them off ${run.n}/${run.need}` : 'Get to the stage';
      case 'strike':
        return `Work the seam ${run.n}/${run.need}`;
      case 'wanted':
        return run.leader ? `Bring down ${run.leader.def.name}` : 'Bring him down';
    }
  }

  // ---------------------------------------------------------------- inputs

  private shot(r: ShotRay): void {
    const run = this.run;
    if (!run || run.def.kind !== 'stampede' || run.pause > 0 || run.phase !== 1) return;
    const p = this.g.player.pos;
    _lead.x = run.site.x;
    _lead.y = run.site.y + 1.2;
    _lead.z = run.site.z;
    if (Math.hypot(_lead.x - p.x, _lead.z - p.z) > 55) return;
    const t = rayHitSphere(r.o, r.d, _lead, 4);
    if (t < 0 || t > r.far + 4) return;
    run.n++;
    // the herd shies off the noise and loses ground
    run.d = Math.max(0, run.d - routeLength(run.route!) * 0.22);
    run.pause = 1.6;
    this.g.sound.cue('shout', run.site);
    this.g.vfx.dust(run.site, 3);
    if (run.n >= run.need) this.end(true);
  }

  private swing(): void {
    const run = this.run;
    if (!run || run.def.kind !== 'strike' || run.pause > 0) return;
    const g = this.g;
    if (g.player.pos.distanceTo(run.site) > 3.4) return;
    run.n++;
    run.pause = 0.45;
    _v.copy(run.site).setY(run.site.y + 0.6);
    _w.subVectors(g.player.pos, run.site).setY(0.5).normalize();
    g.vfx.sparks(_v, _w, 14);
    g.sound.cue('pick_clink', run.site);
    if (g.state.giveItem('silver_nugget', 1) === 0) g.hud.number(_v, '+1 Silver', 'xp');
    if (run.n === 1) {
      // the noise carries: claim jumpers come running
      const pool = this.pool(g.rpg.region, true);
      for (let i = 0; i < 2; i++) this.spawn(run, this.pick(pool), run.site.x, run.site.y, run.site.z, 22, true);
    }
    if (run.n >= run.need) this.end(true);
  }

  // ---------------------------------------------------------------- tick

  /** A herd whose stampede is over, and the way it was going (herd-logic.ts). */
  private gone: HerdEnd | null = null;
  private goneBy: readonly ExtraSite[] = [];

  /** The herd `d` metres along: each in his place behind the lead, turned about by `turn`, bobbing by `gait`. */
  private herdPose(route: readonly ExtraSite[], d: number, tt: number, gait: number, turn: number, over: HerdEnd | null): void {
    const a = alongRoute(route, d, _along);
    const g = this.g;
    const past = over ? d - over.long : 0;
    const edge = past > 0 ? g.terrain.heightAt(a.x, a.z) : 0;
    const yaw = Math.atan2(a.dx, a.dz);
    for (let i = -1; i < HERD - 1; i++) {
      const lat = i < 0 ? 0 : ((i % 3) - 1) * 2.4 + Math.sin(i * 7.1) * 0.6;
      const back = i < 0 ? 0 : 2.6 + Math.floor(i / 3) * 2.6 + Math.cos(i * 3.3) * 0.5;
      const on = Math.max(0, past) - back;
      const x = a.x + a.dz * lat + a.dx * on;
      const z = a.z - a.dx * lat + a.dz * on;
      const ph = tt + (i + 1) * 1.7;
      const ground = g.terrain.heightAt(x, z);
      const y = (over ? overRim(past > 0 ? on : -1, over.speed, edge, ground) : ground) + Math.abs(Math.sin(ph)) * 0.12 * gait;
      // (each turns his own way about, and none quite square to the next)
      const face = yaw + (i < 0 ? 0 : Math.sin(i * 2.3) * (0.15 + 0.5 * turn)) + turn * Math.PI * (i % 2 ? 1 : -1);
      const [b, k] = i < 0 ? [this.lead, 0] as const : [this.herd, i] as const;
      b.set(k, x, y, z, face, Math.sin(ph) * 0.06 * gait);
      b.show(k, true);
    }
  }

  private herdOff(h: HerdEnd, dt: number): void {
    const g = this.g;
    const p = g.player.pos;
    const { turn, gait } = herdStep(h, dt, _herd);
    alongRoute(this.goneBy, h.d, _along);
    const away = Math.hypot(_along.x - p.x, _along.z - p.z);
    if (herdGone(h, away)) {
      this.gone = null;
      this.herd.clear();
      this.lead.clear();
      return;
    }
    // (standing: nothing to move)
    if (h.won && h.t > WALKS + 1) return;
    this.herdPose(this.goneBy, h.d, this.time * (h.won ? 4 : 11), gait, turn, h);
    if (gait > 0.1 && (this.hoofT -= dt) <= 0) {
      this.hoofT = h.won ? 0.6 : 0.35;
      _v.set(_along.x, g.terrain.heightAt(_along.x, _along.z), _along.z);
      if (h.won || h.d < h.long + 12) {
        g.sound.cue('hoof', _v, 0.35 + 0.5 * gait);
        g.vfx.dust(_v, 0.5 + gait);
      }
    }
  }

  private herdAt(run: Run, dt: number): void {
    const route = run.route!;
    const g = this.g;
    this.herdPose(route, run.d, this.time * (run.phase === 1 && run.pause <= 0 ? 11 : 3), 1, 0, null);
    const a = alongRoute(route, run.d, _along);
    run.site.set(a.x, g.terrain.heightAt(a.x, a.z), a.z);
    this.beam(0, a.x, run.site.y, a.z);
    if ((this.hoofT -= dt) <= 0) {
      this.hoofT = run.phase === 1 ? 0.35 : 1.2;
      g.sound.cue('hoof', run.site, run.phase === 1 ? 1 : 0.4);
      if (run.phase === 1) g.vfx.dust(run.site, 1.4);
    }
  }

  private tick(run: Run, dt: number): void {
    const g = this.g;
    // Resolve the fall before a final wave or the end of the storm.
    if (g.state.dead) return this.end(false, 'you went down');
    this.help(run);
    const p = g.player.pos;
    switch (run.def.kind) {
      case 'raid': {
        let dead = 0;
        let alive = 0;
        // (one put away for good is neither: counted as living, he kept the raid from ending)
        for (const m of run.mobs) if (m.dead) dead++;
        else if (!m.gone) alive++;
        run.n = dead;
        const up = run.mobs.filter((m) => !m.dead && !m.gone);
        raidAfter(p, up);
        const { runs, point } = (run.watch ??= new RaidWatch()).step(dt, up);
        g.mobs.pointed = point;
        // (it shows where a far one is; at arm's length it only hid him)
        if (point && point.wpos.distanceTo(p) > 12) this.beam(0, point.wpos.x, point.wpos.y, point.wpos.z);
        else this.beams.show(0, false);
        // (the clock is for the fight, not for the wait between one wave and the next)
        if (!runs) run.left += dt;
        if (run.phase === 1) {
          if ((run.pause -= dt) <= 0) this.wave(run);
        } else if (run.wave + 1 < run.def.waves!.length) {
          if (alive <= 1) {
            run.wave++;
            this.call(run);
          }
        } else if (alive === 0) return this.end(true);
        break;
      }
      case 'storm': {
        run.t += dt;
        // the canyon spits a wyrm now and then while it blows
        if (run.phase < 2 && run.t > (run.phase === 0 ? 12 : 42)) {
          run.phase++;
          const s = pickSite(HAPPENING_SITES[g.rpg.region] ?? [], p, 15, 70, mathRandom, (x, z) => g.terrain.heightAt(x, z), SAME_LEVEL, this.beside());
          const at = s ? _v.set(s.x, groundAt(g, s.x, s.z, s.y), s.z) : _v.set(p.x + 18, p.y, p.z);
          for (const id of run.def.enemies) this.spawn(run, id, at.x, at.y, at.z, 3, true);
        }
        if (g.rpg.region !== 'sorrow') return this.end(false, 'you left the canyon floor');
        if (run.left <= dt) return this.end(true);
        break;
      }
      case 'stampede': {
        if (run.pause > 0) run.pause -= dt;
        else if (run.phase === 0) {
          // gathering, then they go
          run.d = 0;
          if (run.def.duration - run.left > 6) {
            run.phase = 1;
            bus.emit('toast', { text: 'They are running for the rim!', kind: 'warn' });
          }
        } else run.d += run.t * dt;
        this.herdAt(run, dt);
        if (run.d >= routeLength(run.route!) - 0.5) return this.end(false, 'over the rim they went');
        break;
      }
      case 'wyrm':
        if (!run.leader) return this.end(false, 'it went back under');
        if (run.leader.dead) return this.end(true);
        if (run.def.duration - run.left > 5 && this.quake) {
          this.quake.stop(2);
          this.quake = null;
        }
        break;
      case 'mail':
        for (const k of run.sacks) {
          if (k.got || Math.abs(k.y - p.y) > 2.5 || Math.hypot(k.x - p.x, k.z - p.z) > 1.8) continue;
          k.got = true;
          run.n++;
          this.sack.show(k.i, false);
          this.beams.show(k.i, false);
          g.sound.cue('coin', p);
          if (run.n >= run.need) return this.end(true);
        }
        break;
      case 'rescue': {
        if (run.phase === 0) {
          run.n = 0;
          for (const m of run.mobs) if (m.dead) run.n++;
          if (run.n >= run.need) {
            run.phase = 1;
            bus.emit('toast', { text: 'Clear. See to the driver.', kind: 'quest' });
          }
        } else if (p.distanceTo(run.site) < 4.5) {
          bus.emit('toast', { text: '"Obliged, friend. Take this for your trouble."', kind: 'info' });
          return this.end(true);
        }
        break;
      }
      case 'strike':
        if (run.pause > 0) run.pause -= dt;
        break;
      case 'wanted':
        if (run.leader) this.beam(0, run.leader.wpos.x, run.leader.wpos.y, run.leader.wpos.z);
        if (!run.leader) return this.end(false, 'no sign of him');
        if (run.leader.dead) return this.end(true);
        if (run.leader.gone) return this.end(false, 'he slipped away');
        break;
    }
    run.left -= dt;
    if (run.left <= 0) return this.end(false, 'out of time');
    if (Math.hypot(run.site.x - p.x, run.site.z - p.z) > LEAVE && run.def.kind !== 'storm') return this.end(false, 'you left it behind');
    // (a storm is everywhere)
    if (run.def.kind !== 'storm') {
      const at = this.where()!;
      const d = Math.hypot(at.x - p.x, at.z - p.z);
      const been = (run.passed ??= new PassedBy()).step(d, d < 30 || run.mobs.some((m) => m.aggro && !m.dead), dt);
      this.hud.fold(been !== 'open');
      // (one a quest asked for stays until its clock runs out)
      if (been === 'over' && !run.forced) return this.end(false, '', true);
    }
    this.hud.setLine(this.line(run));
    this.hud.setValue(formatClock(run.left));
    this.hud.setUrgent(run.left < 15);
  }

  update(dt: number): void {
    const g = this.g;
    this.time += dt;
    const p = g.player.pos;
    if (this.run) this.tick(this.run, dt);
    if (this.gone) this.herdOff(this.gone, dt);

    // the storm blows in and out
    const want = this.run?.def.kind === 'storm' ? 1 : 0;
    if (want !== this.storm) {
      this.storm += (want - this.storm) * Math.min(1, dt * (want ? 0.25 : 0.4));
      if (Math.abs(want - this.storm) < 0.01) this.storm = want;
      atmo.uDust.value = this.storm;
    }

    for (const b of [this.herd, this.lead, this.wreck, this.seam, this.sack, this.beams]) b.update(dt, p.x, p.y, p.z);
    if (this.run) this.beamMat.uniforms.uT!.value = this.time;

    if ((this.checkT -= dt) <= 0) {
      this.checkT = 3;
      // Reconcile immediately before scheduling, including the first
      // check after an abandon or a failed run's retry timer.
      this.refreshWanted();
      this.schedule();
    }
  }

  dispose(): void {
    for (const f of this.off) f();
    this.quake?.stop(0);
  }
}
