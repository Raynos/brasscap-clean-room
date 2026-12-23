// The game's ears: turns bus events and loose 'sfx' cue names into calls on
// the procedural audio engine (src/audio), and drives the listener, music
// state, ambience beds, positioned loops (river, campfires) and the
// low-health heartbeat from where the player is.
import * as THREE from 'three';
import { audio, SFX_NAMES, type LoopHandle, type MusicState, type SfxName } from '../audio';
import { bus, type V3 } from '../core/events';
import { atmo } from '../render/atmosphere';
import { MESA_Y, riverPath } from '../world/layout';
import { poi } from '../world/pois';
import { getDef } from './data';
import { getEnemy } from './data/enemies';
import type { EnemyDef, WeaponClass } from './defs';
import type { Game, System } from './game';

// ================================================================ cues

export interface CueSpec {
  name: SfxName;
  vol?: number;
  pitch?: number;
}
export type CueEntry = SfxName | SfxName[] | CueSpec;

/** A cue resolved to one concrete voice. */
export interface Resolved {
  name: SfxName;
  vol: number;
  pitch: number;
}

const SFX = new Set<string>(SFX_NAMES);

/** Gameplay cue name -> engine sound. Cues that already are SfxNames pass straight through. */
export const CUES: Record<string, CueEntry> = {
  // stance
  draw: 'hammer_cock',
  holster: { name: 'hammer_cock', pitch: 0.78, vol: 0.55 },
  // melee
  swing: 'swing_light',
  swing_heavy: 'swing_heavy',
  hit_blade: 'hit_slash',
  hit_heavy: 'hit_blunt',
  // guns (shot_${cls}: the class is 'revolvers', the sound 'shot_revolver')
  shot_revolvers: 'shot_revolver',
  hit_bullet: 'impact_flesh',
  hit_head: { name: 'impact_flesh', pitch: 1.3, vol: 1.25 },
  enemy_shot: { name: 'shot_revolver', vol: 0.85 },
  // abilities & items
  skill: { name: 'swing_heavy', pitch: 1.35, vol: 0.8 },
  drink: 'heal',
  fuse: 'fuse_light',
  pickup: 'loot',
  // ui-ish aliases
  click: 'ui_click',
  open: 'ui_open',
  close: 'ui_close',
  equip: 'ui_equip',
  error: 'ui_error',
};

const GUN_SOUND: Partial<Record<WeaponClass, 'revolver' | 'lever' | 'coachgun' | 'buffalo'>> = {
  revolvers: 'revolver',
  lever: 'lever',
  coachgun: 'coachgun',
  buffalo: 'buffalo',
};

/** Cue names nothing maps; filled as they are met (tests read it). */
export const missingCues = new Set<string>();

function pickEntry(e: CueEntry): Resolved {
  if (typeof e === 'string') return { name: e, vol: 1, pitch: 1 };
  if (Array.isArray(e)) return { name: e[Math.floor(Math.random() * e.length)]!, vol: 1, pitch: 1 };
  return { name: e.name, vol: e.vol ?? 1, pitch: e.pitch ?? 1 };
}

/**
 * Pure cue lookup. `weapon` is the weapon class involved (the player's
 * current weapon for reloads, the shooter's for enemy_shot). Unknown cues
 * return null and are remembered in `missingCues`.
 */
export function resolveCue(cue: string, weapon?: WeaponClass | null): Resolved | null {
  const gun = weapon ? GUN_SOUND[weapon] : undefined;
  switch (cue) {
    case 'reload':
      return { name: `reload_${gun ?? 'revolver'}`, vol: 1, pitch: 1 };
    case 'reload_open':
      return { name: gun === 'lever' || gun === 'buffalo' ? 'lever_cycle' : 'hammer_cock', vol: 0.6, pitch: 0.85 };
    case 'load_round':
      return { name: 'shell_drop', vol: 0.9, pitch: 1.5 };
    case 'reload_done':
      return { name: gun === 'lever' || gun === 'buffalo' ? 'lever_cycle' : 'hammer_cock', vol: 1, pitch: 1 };
    case 'enemy_shot':
      return { name: `shot_${gun ?? 'revolver'}`, vol: 0.85, pitch: 0.97 };
  }
  const e = CUES[cue];
  if (e) return pickEntry(e);
  if (SFX.has(cue)) return { name: cue as SfxName, vol: 1, pitch: 1 };
  missingCues.add(cue);
  return null;
}

/** What an enemy sounds like when it turns on you and when it drops. */
export function enemyVoice(d: Pick<EnemyDef, 'id' | 'look' | 'rig' | 'brain'>): { aggro: CueSpec; death: CueSpec } {
  const k = `${d.id} ${d.look}`;
  if (k.includes('silver_queen')) return { aggro: { name: 'queen_roar' }, death: { name: 'queen_roar', pitch: 0.75 } };
  if (d.brain === 'snake') return { aggro: { name: 'rattle' }, death: { name: 'snake_hiss', pitch: 0.8 } };
  if (d.rig === 'serpent') return { aggro: { name: 'wyrm_roar' }, death: { name: 'wyrm_roar', pitch: 0.72, vol: 0.9 } };
  if (d.rig === 'quadruped') {
    if (k.includes('cougar')) return { aggro: { name: 'cougar_snarl' }, death: { name: 'cougar_snarl', pitch: 0.75 } };
    return { aggro: { name: 'growl' }, death: { name: 'coyote_yip', pitch: 0.8 } };
  }
  if (d.rig === 'flyer') {
    if (k.includes('bat')) return { aggro: { name: 'bat_squeak' }, death: { name: 'bat_squeak', pitch: 0.75 } };
    return { aggro: { name: 'vulture_screech' }, death: { name: 'vulture_screech', pitch: 0.8, vol: 0.8 } };
  }
  if (d.rig === 'crawler') return { aggro: { name: 'crawler_chitter' }, death: { name: 'crawler_chitter', pitch: 0.7 } };
  return { aggro: { name: 'shout', vol: 0.8 }, death: { name: 'death', vol: 0.9 } };
}

// ================================================================ music

export interface MusicInputs {
  prev: MusicState;
  dead: boolean;
  /** Seconds of victory sting left (boss kill). */
  victory: number;
  /** A boss or elite is fighting the player. */
  boss: boolean;
  /** Any enemy is fighting the player. */
  combat: boolean;
  /** Seconds since the last enemy dropped aggro. */
  sinceCombat: number;
  /** Metres of rock above the player's head (terrain top minus player y). */
  overhead: number;
  /** Horizontal metres to Brasscap, Infinity when not on the town's level. */
  townDist: number;
  /** A quick-draw stand-off is on: everything else waits. */
  duel?: boolean;
}

/** How long combat music holds after the last enemy lets go. */
export const COMBAT_HOLD = 4;

/** Pure music choice with hysteresis (combat hold, mine and town edges). */
export function decideMusic(i: MusicInputs): MusicState {
  if (i.dead) return 'silence';
  if (i.duel) return 'duel';
  if (i.victory > 0) return 'victory';
  if (i.boss) return 'boss';
  if (i.combat) return 'combat';
  if ((i.prev === 'combat' || i.prev === 'boss') && i.sinceCombat < COMBAT_HOLD) return i.prev;
  if (i.overhead > 12 || (i.prev === 'mine' && i.overhead > 6)) return 'mine';
  if (i.townDist < 70 || (i.prev === 'town' && i.townDist < 90)) return 'town';
  return 'explore';
}

// ================================================================ rate limits

/** Minimum seconds between two plays of the same sound. */
const GAP: Partial<Record<SfxName, number>> = {
  step_sand: 0.1, step_rock: 0.1, step_wood: 0.1, step_metal: 0.1, hoof: 0.08,
  coin: 0.07, loot: 0.12, loot_rare: 0.3, xp_tick: 0.25,
  impact_flesh: 0.05, impact_tin: 0.05, impact_rock: 0.05, hit_slash: 0.05, hit_blunt: 0.05,
  pain: 0.7, grunt: 0.5, heartbeat: 0.5, heal: 0.4, shout: 0.8,
  quest_progress: 0.3, ui_click: 0.04, ui_error: 0.25, explosion: 0.06,
};
const DEFAULT_GAP = 0.03;
/** Hard cap on one-shots started in one frame. */
const PER_FRAME = 8;

function nowSec(): number {
  return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
}

// ================================================================ the bridge

const _pos = new THREE.Vector3();
const _fwd = new THREE.Vector3();

export class AudioBridge implements System {
  private readonly last = new Map<string, number>();
  private frameCount = 0;
  private offs: (() => void)[] = [];
  private listener: V3 = { x: 0, y: 0, z: 0 };

  private music: MusicState = 'silence';
  private sinceCombat = 99;
  private victory = 0;
  private dead = false;
  private underground = false;
  private overhead = 0;

  private envT = 0;
  private readonly amb = { wind: 0.3, canyon: 0, cave: 0, storm: 0, town: 0 };
  private readonly town: { x: number; z: number; y: number } | null;

  private river: LoopHandle | null = null;
  private riverPts: [number, number, number][] | null = null;
  private readonly fires = new Map<THREE.Vector3, LoopHandle>();

  private hbT = 0;
  private stepSide = false;
  private lastHit = { at: -1, armored: false };
  private raf = 0;

  constructor(private readonly game: Game) {
    let town: AudioBridge['town'] = null;
    try {
      const p = poi('brasscap');
      town = { x: p.x, z: p.z, y: game.terrain.heightAt(p.x, p.z) };
    } catch {
      /* no town poi */
    }
    this.town = town;
    this.bindUnlock();
    this.bindEvents();
    // The engine schedules music ahead from its own clock; keep it fed even
    // while the game is paused (systems stop ticking then).
    if (typeof requestAnimationFrame !== 'undefined') {
      let prev = nowSec();
      const tick = () => {
        this.raf = requestAnimationFrame(tick);
        const t = nowSec();
        audio.update(Math.min(0.1, t - prev));
        prev = t;
        this.frameCount = 0;
      };
      this.raf = requestAnimationFrame(tick);
    }
  }

  // ------------------------------------------------------------ public

  /** Volume sliders, each 0..1 (the pause menu calls this). */
  setVolumes(master: number, music: number, sfx: number): void {
    audio.setVolumes({ master, music, sfx });
  }

  /** A UI sound by cue or SfxName (ui_click, ui_open, coin...). Never positioned. */
  ui(name: string): void {
    this.cue(name);
  }

  /** Play a gameplay cue (same mapping as the 'sfx' event). */
  cue(name: string, pos?: V3, vol = 1): void {
    const g = this.game;
    let weapon: WeaponClass | null | undefined;
    if (name === 'reload' || name === 'reload_done') weapon = g.combat?.current?.cls;
    else if (name === 'enemy_shot' && pos) weapon = this.shooterWeapon(pos);
    const r = resolveCue(name, weapon);
    if (!r) return;
    if (name === 'explosion' && pos && this.dist(pos) > 90) r.name = 'explosion_far';
    // the bullet / blade landed: tin men clang instead of thud
    const tin = nowSec() - this.lastHit.at < 0.1 && this.lastHit.armored;
    if (name === 'hit_bullet' && tin) {
      r.name = 'impact_tin';
      if (Math.random() < 0.3) this.play('ricochet', { vol: 0.5, delay: 0.05 });
    } else if ((name === 'hit_blade' || name === 'hit_heavy') && tin) this.play('impact_tin', { vol: 0.6 });
    this.play(r.name, { pos, vol: r.vol * vol, pitch: r.pitch });
    if (name === 'enemy_shot' && pos) this.whiz(pos);
  }

  dispose(): void {
    for (const off of this.offs) off();
    this.offs = [];
    if (this.raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.raf);
    this.river?.stop(0.5);
    this.river = null;
    for (const h of this.fires.values()) h.stop(0.5);
    this.fires.clear();
  }

  // ------------------------------------------------------------ frame

  update(dt: number): void {
    const g = this.game;
    this.frameCount = 0;
    const cam = g.gfx.camera;
    cam.getWorldPosition(_pos);
    cam.getWorldDirection(_fwd);
    this.listener.x = _pos.x;
    this.listener.y = _pos.y;
    this.listener.z = _pos.z;
    audio.setListener(_pos, _fwd);

    const mobs = g.mobs;
    if (mobs && mobs.inCombat > 0) this.sinceCombat = 0;
    else this.sinceCombat += dt;
    if (this.victory > 0) this.victory -= dt;

    // low health heartbeat
    const st = g.state;
    const frac = st.maxHp > 0 ? st.hp / st.maxHp : 1;
    if (!st.dead && frac < 0.25) {
      this.hbT -= dt;
      if (this.hbT <= 0) {
        this.play('heartbeat', { vol: 0.7 + (0.25 - frac) * 1.6 });
        this.hbT = frac < 0.12 ? 0.75 : 0.9;
      }
    } else this.hbT = 0;

    this.envT -= dt;
    if (this.envT <= 0) {
      this.envT = 0.25;
      this.environment();
    }
  }

  /** ~4x a second: where are we, what should it sound like. */
  private environment(): void {
    const g = this.game;
    const p = g.player.pos;
    this.overhead = g.terrain.heightAt(p.x, p.z) - p.y;
    this.underground = this.overhead > 12 || (this.underground && this.overhead > 6);

    let townDist = Infinity;
    if (this.town && !this.underground && p.y > this.town.y - 25) townDist = Math.hypot(p.x - this.town.x, p.z - this.town.z);

    // music
    let boss = false;
    if (g.mobs) for (const m of g.mobs.list) if (m.aggro && !m.dead && (m.def.boss || m.def.elite)) boss = true;
    const next = decideMusic({
      duel: !!this.game.duels?.active,
      prev: this.music,
      dead: this.dead,
      victory: this.victory,
      boss,
      combat: !!g.mobs && g.mobs.inCombat > 0,
      sinceCombat: this.sinceCombat,
      overhead: this.overhead,
      townDist,
    });
    if (next !== this.music) {
      this.music = next;
      audio.music(next);
    }

    // ambience beds, eased
    const under = this.underground;
    const tgt = {
      wind: under ? 0.04 : THREE.MathUtils.clamp(0.2 + ((p.y - 150) / 100) * 0.6, 0.15, 0.85),
      canyon: under ? 0 : THREE.MathUtils.clamp((MESA_Y - 30 - p.y) / 100, 0, 1),
      cave: under ? THREE.MathUtils.clamp((this.overhead - 4) / 12, 0.5, 1) : 0,
      // the dust a storm raises is what the air is drawn with: what is seen is what is heard
      storm: atmo.uDust.value * (under ? 0.25 : 1),
      town: THREE.MathUtils.clamp(1 - (townDist - 30) / 50, 0, 1),
    };
    const a = this.amb;
    for (const k of ['wind', 'canyon', 'cave', 'storm', 'town'] as const) a[k] += (tgt[k] - a[k]) * 0.35;
    audio.setAmbience(a);

    this.loops(p);
  }

  private loops(p: THREE.Vector3): void {
    // river: one loop that slides along the bank with you
    const r = this.riverNearest(p);
    const rd = Math.hypot(r.x - p.x, r.y - p.y, r.z - p.z);
    if (rd < 60) {
      if (!this.river) this.river = audio.loop('river', { pos: r });
      else this.river.setPos(r);
    } else if (rd > 70 && this.river) {
      this.river.stop(1.5);
      this.river = null;
    }

    // the two nearest campfires
    const fires = this.game.world?.dresser?.fires ?? [];
    const near: { f: THREE.Vector3; d: number }[] = [];
    for (const f of fires) {
      const d = f.distanceTo(p);
      if (d < 36) near.push({ f, d });
    }
    near.sort((x, y) => x.d - y.d);
    const keep = new Set<THREE.Vector3>();
    for (const n of near.slice(0, 2)) if (n.d < 30 || this.fires.has(n.f)) keep.add(n.f);
    for (const [f, h] of this.fires) {
      if (!keep.has(f)) {
        h.stop(1);
        this.fires.delete(f);
      }
    }
    for (const f of keep) if (!this.fires.has(f)) this.fires.set(f, audio.loop('campfire', { pos: f }));
  }

  private riverNearest(p: THREE.Vector3): V3 {
    const pts = (this.riverPts ??= riverPath().pts);
    let best = Infinity;
    const out = { x: 0, y: 0, z: 0 };
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const ez = b[2] - a[2];
      const l2 = ex * ex + ey * ey + ez * ez || 1;
      const t = THREE.MathUtils.clamp(((p.x - a[0]) * ex + (p.y - a[1]) * ey + (p.z - a[2]) * ez) / l2, 0, 1);
      const x = a[0] + ex * t;
      const y = a[1] + ey * t;
      const z = a[2] + ez * t;
      const d = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2;
      if (d < best) {
        best = d;
        out.x = x;
        out.y = y;
        out.z = z;
      }
    }
    return out;
  }

  // ------------------------------------------------------------ plumbing

  private play(name: SfxName, o: { pos?: V3; vol?: number; pitch?: number; delay?: number } = {}): void {
    const t = nowSec();
    const gap = GAP[name] ?? DEFAULT_GAP;
    const prev = this.last.get(name);
    if (prev !== undefined && t - prev < gap) return;
    if (this.frameCount >= PER_FRAME) return;
    this.last.set(name, t);
    this.frameCount++;
    audio.play(name, o);
  }

  private dist(p: V3): number {
    const l = this.listener;
    return Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z);
  }

  /** The weapon of the living enemy nearest a muzzle position. */
  private shooterWeapon(pos: V3): WeaponClass | null {
    const mobs = this.game.mobs;
    if (!mobs) return null;
    let best = 16;
    let w: WeaponClass | null = null;
    for (const m of mobs.list) {
      if (m.dead) continue;
      const d = (m.wpos.x - pos.x) ** 2 + (m.wpos.z - pos.z) ** 2;
      if (d < best) {
        best = d;
        w = m.def.weapon ?? null;
      }
    }
    return w;
  }

  /** Some enemy shots crack past your ear. */
  private whiz(from: V3): void {
    const d = this.dist(from);
    if (d < 6 || d > 120 || Math.random() > 0.35) return;
    const l = this.listener;
    const s = Math.random() < 0.5 ? -1 : 1;
    this.play('bullet_whiz', {
      pos: { x: l.x + _fwd.z * 1.5 * s, y: l.y + 0.3, z: l.z - _fwd.x * 1.5 * s },
      delay: d / 343,
      vol: 0.8,
    });
  }

  private mob(uid: number) {
    const L = this.game.mobs?.list;
    if (L) for (const m of L) if (m.uid === uid) return m;
    return null;
  }

  private stepSound(): SfxName {
    if (this.game.player.mode === 'ride') return 'hoof';
    if (this.underground || this.game.player.pos.y < MESA_Y - 50) return 'step_rock';
    return 'step_sand';
  }

  private bindUnlock(): void {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      if (!audio.ready) audio.unlock();
    };
    const opts = { capture: true, passive: true } as const;
    for (const ev of ['pointerdown', 'touchend', 'keydown'] as const) {
      window.addEventListener(ev, unlock, opts);
      this.offs.push(() => window.removeEventListener(ev, unlock, opts));
    }
  }

  private bindEvents(): void {
    const on = this.offs;
    const g = this.game;
    on.push(bus.on('sfx', ({ name, pos, vol }) => this.cue(name, pos, vol ?? 1)));

    // ---- body
    on.push(
      bus.on('player:step', ({ speed }) => {
        this.stepSide = !this.stepSide;
        this.play(this.stepSound(), {
          vol: THREE.MathUtils.clamp(0.35 + speed / 12, 0.35, 1),
          pitch: this.stepSide ? 0.96 : 1.04,
        });
      }),
    );
    on.push(bus.on('player:jump', () => this.play('jump')));
    on.push(
      bus.on('player:land', ({ impact }) => {
        if (impact > 10) this.play('land_hard', { vol: THREE.MathUtils.clamp(impact / 16, 0.7, 1.2) });
        else if (impact > 1.5) this.play('land', { vol: THREE.MathUtils.clamp(0.35 + impact / 12, 0.35, 1) });
      }),
    );
    on.push(bus.on('player:roll', () => this.play('roll')));
    on.push(
      bus.on('player:damaged', ({ amount }) => {
        const big = amount > g.state.maxHp * 0.15;
        this.play('impact_flesh', { vol: big ? 0.8 : 0.5, pitch: 0.85 });
        this.play('pain', { vol: big ? 1 : 0.75 });
      }),
    );
    on.push(
      bus.on('player:died', () => {
        this.dead = true;
        this.envT = 0;
      }),
    );
    on.push(
      bus.on('player:respawned', () => {
        this.dead = false;
        this.envT = 0;
      }),
    );
    on.push(bus.on('mount:changed', ({ mounted }) => this.play('mount', { pitch: mounted ? 1 : 0.9, vol: mounted ? 1 : 0.7 })));

    // ---- enemies
    on.push(
      bus.on('enemy:damaged', ({ uid }) => {
        const m = this.mob(uid);
        this.lastHit.at = nowSec();
        this.lastHit.armored = !!m?.body.armored;
      }),
    );
    on.push(
      bus.on('enemy:aggro', ({ uid, defId }) => {
        const d = getEnemy(defId);
        const m = this.mob(uid);
        if (!d || !m) return;
        const v = enemyVoice(d).aggro;
        this.play(v.name, { pos: m.wpos, vol: v.vol, pitch: v.pitch });
      }),
    );
    on.push(
      bus.on('enemy:killed', ({ defId, pos, boss }) => {
        const d = getEnemy(defId);
        if (d) {
          const v = enemyVoice(d).death;
          this.play(v.name, { pos, vol: v.vol, pitch: v.pitch });
        }
        if (boss) {
          this.victory = 8;
          this.envT = 0;
        }
      }),
    );

    // ---- progression, loot, quests
    on.push(bus.on('player:levelup', () => this.play('level_up')));
    on.push(bus.on('xp:gained', () => this.play('xp_tick', { vol: 0.6 })));
    on.push(
      bus.on('money:changed', ({ delta }) => {
        if (delta > 0) this.play('coin');
      }),
    );
    on.push(
      bus.on('item:gained', ({ itemId }) => {
        const r = getDef(itemId)?.rarity;
        if (r === 'rare' || r === 'epic' || r === 'legendary') this.play('loot_rare');
      }),
    );
    on.push(bus.on('item:equipped', () => this.play('ui_equip')));
    on.push(bus.on('chest:opened', () => this.play('chest_open')));
    on.push(bus.on('collectible:found', () => this.play('loot_rare', { vol: 0.8 })));
    on.push(bus.on('poi:discovered', () => this.play('discover')));
    on.push(bus.on('quest:accepted', () => this.play('quest_accept')));
    on.push(bus.on('quest:progress', () => this.play('quest_progress')));
    on.push(bus.on('quest:objective', () => this.play('quest_progress')));
    on.push(bus.on('quest:completed', () => this.play('quest_complete')));
    on.push(
      bus.on('toast', ({ kind }) => {
        if (kind === 'loot') this.play('loot');
        else if (kind === 'warn') this.play('ui_error', { vol: 0.7 });
      }),
    );
  }
}
