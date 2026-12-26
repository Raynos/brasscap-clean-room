// Fight balance: how long fights take and how dangerous they are at every
// level, with the kit a drifter really has (data/kit.ts: well-geared, and a
// careless one with every piece two tiers down). A model, not a simulation: the numbers
// come from rules/combat.ts and the data tables; how fights play out comes
// from the brains (mobs/brains.ts) and the assumptions written down here.
//
// BALANCE=1 npx vitest run src/game/data/balance.test.ts --silent=false
// prints the tables.
//
// Assumptions about the player:
//  - Melee: the combo held down, skills as they come off cooldown (kit.ts).
//    UPTIME is the share of the fight a blade is actually landing: lower on
//    things that circle, flee, fly or burrow, and on bosses with telegraphs
//    to step out of.
//  - Guns: the trigger held, reloads as they come (kit.ts gunDps), at the
//    distance the fight is had from; ACCURACY is the share of rounds that
//    land on a phone with aim assist. Coach-gun pellets land by body size.
//  - Standing still: every attack aimed at the player lands if it can
//    (gunfire by the cone the brain fires in: mob.ts fireShot). Dodging: a
//    competent player rolls out of DODGE of the telegraphed ones (a windup of
//    0.8 s or more, a ring on the ground, a thing in the air) and none of the
//    rest.
//  - Bosses are fought at the level the story walk takes them on
//    (kit.ts progress().questLevel), the Silver Queen and Old Thunder at 20
//    with the kit in hand on reaching it.
import { WARN } from '../mobs/fair-logic';
import { describe, expect, it } from 'vitest';
import type { Brain, EnemyDef, WeaponClass, WeaponDef } from '../defs';
import { AutoFire } from '../auto-fire';
import { armorReduction, enemyBaseDamage, enemyBaseHp, levelDiffTaken, MAX_LEVEL, bandLevels, toughness } from '../rules';
import { reloadSeconds, TRIGGER_REPEAT } from '../rules/combat';
import { ELITE_LEVEL_BONUS } from '../rules/enemy-level';
import { BOSS_LEVELS, ELITE_LEVELS, ENEMIES, getEnemy } from './enemies';
import { careless, classAtTier, gunDps, type Kit, kitArms, meleeDps, progress, type Range, shotDamage, skillDps, statsOf, steadyShare, wellGeared } from './kit';
import { WEAPONS } from './weapons';

// ================================================================== the player hitting

/** Share of a fight a blade is landing, by how the enemy fights. */
const UPTIME: Record<Exclude<Brain, 'boss'>, number> = {
  melee: 0.55, // stands and trades, steps back now and then
  gunner: 0.45, // holds range, backs off after a pistol-whip
  thrower: 0.4, // runs when you close
  rider: 0.3, // never stops moving
  beast: 0.4, // darts in and out
  snake: 0.55, // coiled, recoils after a strike
  wyrm: 0.4, // a third of the time under the ground
  flyer: 0.3, // only reachable on the swoop
  crawler: 0.5, // skitters sideways
};

/** Share of rounds that land, by how the enemy fights. */
const ACCURACY: Record<Exclude<Brain, 'boss'>, number> = {
  melee: 0.7,
  gunner: 0.65,
  thrower: 0.65,
  rider: 0.5,
  beast: 0.55,
  snake: 0.55,
  wyrm: 0.5, // under the ground a third of the time
  flyer: 0.45,
  crawler: 0.6,
};

/** Where a gun fight with this kind is had from. */
function rangeFor(d: EnemyDef, gun: 'coachgun' | 'other'): Range {
  const close = d.brain === 'melee' || d.brain === 'beast' || d.brain === 'crawler' || d.brain === 'snake';
  const distance = gun === 'coachgun' ? (close ? 4 : 7) : close ? 8 : 14;
  const big = d.scale >= 1.5 || d.boss;
  const pelletHit = big ? 0.85 : d.rig === 'humanoid' || d.rig === 'quadruped' ? 0.6 : 0.45;
  return { distance, pelletHit, headshots: d.rig === 'humanoid' ? 0.12 : 0.06 };
}

interface Offense {
  /** Seconds to kill, swinging and shooting. */
  melee: number;
  gun: number;
}

const ownHp = (d: EnemyDef, level: number): number => Math.max(1, Math.round(enemyBaseHp(level) * d.hpMult));
/** (whoever is well armed is met by tougher ones: rules/toughness.ts; not by those a boss calls in) */
const hpOf = (d: EnemyDef, level: number, k: Kit): number => Math.round(ownHp(d, level) * toughness(d, level, kitArms(k)));

function meleeRate(k: Kit, level: number): number {
  return meleeDps(k.melee, k.stats, level) + skillDps(k.melee, k.stats, level);
}

function gunRate(k: Kit, d: EnemyDef, level: number, distance?: number): number {
  const g = k.guns[0];
  if (!g) return 0;
  const r = rangeFor(d, g.cls === 'coachgun' ? 'coachgun' : 'other');
  if (distance !== undefined) r.distance = distance;
  return gunDps(g, k.stats, level, r) + skillDps(g, k.stats, level, r);
}

function killTime(k: Kit, d: EnemyDef, level: number): Offense {
  const kind = d.brain as Exclude<Brain, 'boss'>;
  const hp = hpOf(d, level, k);
  const g = gunRate(k, d, level) * ACCURACY[kind];
  return { melee: hp / (meleeRate(k, level) * UPTIME[kind]), gun: g > 0 ? hp / g : Infinity };
}

// ================================================================== the enemy hitting

/** One thing an enemy does, at the distance it is done from, against a player standing still. */
interface Atk {
  /** Expected damage of one go, in multiples of the enemy's hit (mult x hits that land). */
  dmg: number;
  /** The biggest single blow in it (one hurt event; a big spit's direct hit and splash count together). */
  peak: number;
  /** Seconds it ties the enemy up (windup + shots + recover). */
  dur: number;
  /** Choice weight. */
  w: number;
  tele: boolean;
}

/** Something that happens on a clock beside the attacks (bells, vents, quakes, charges). */
interface Every {
  dmg: number;
  peak: number;
  /** Seconds between. */
  every: number;
  tele: boolean;
}

interface Fighter {
  atks: Atk[];
  every: Every[];
  /** Seconds between attack starts at least (attackEvery x the 0.95-1.25 roll). */
  cd: number;
  /** Seconds lost between attacks to footwork (backsteps, circling). */
  gap: number;
  /** Share of the time it is up and fighting (wyrms go under, the Queen dives). */
  up: number;
}

const DEG = Math.PI / 180;
/** Chance one round from a cone of `spread` degrees passes within 0.42 m of the chest at `d` metres (mob.ts fireShot). */
function shotLands(spread: number, d: number): number {
  const r = Math.max(0.01, d * Math.tan(spread * DEG));
  return Math.min(1, (0.42 / r) ** 2);
}

/** A volley: `shots` rounds of `pellets` each (mob.ts fireShot pays the first pellet in full-ish, the rest a little). */
function volley(o: { shots: number; spread: number; mult: number; pellets?: number; windup: number; recover: number; interval: number; w?: number }, d: number): Atk {
  const k = o.pellets ?? 1;
  const p = shotLands(o.spread, d);
  const fall = d > 40 ? 0.6 : 1;
  let per: number;
  let peak: number;
  if (k === 1) {
    per = p * o.mult;
    peak = o.mult;
  } else {
    const any = 1 - (1 - p) ** k;
    per = any * (o.mult / Math.sqrt(k)) + Math.max(0, k * p - any) * (o.mult / k) * 0.5;
    peak = o.mult / Math.sqrt(k) + (k - 1) * (o.mult / k) * 0.5;
  }
  return {
    dmg: per * o.shots * fall,
    peak: peak * fall,
    dur: Math.max(WARN, o.windup) + (o.shots - 1) * o.interval + o.recover,
    w: o.w ?? 1,
    tele: o.windup >= 0.8,
  };
}

const hit = (mult: number, windup: number, recover: number, w: number, tele = windup >= 0.8): Atk => ({ dmg: mult, peak: mult, dur: Math.max(WARN, windup) + recover, w, tele });

/** Spits fanned at a player `d` away: how many come within reach of the chest; big ones splash on top. */
function spit(o: { count: number; fan: number; mult: number; radius: number; windup: number; recover: number; w: number }, d: number): Atk {
  let n = 0;
  for (let i = 0; i < o.count; i++) {
    const off = o.count > 1 ? ((i / (o.count - 1)) * 2 - 1) * o.fan * 0.5 : 0;
    if (Math.abs(d * Math.tan(off * DEG)) < o.radius + 0.45) n++;
  }
  const one = o.mult * (o.radius > 0.6 ? 1.6 : 1);
  return { dmg: n * one, peak: one, dur: Math.max(WARN, o.windup) + o.recover, w: o.w, tele: true };
}

/** Commons, rares and elites: what their brain does at the distance it likes. */
function fighterOf(d: EnemyDef): Fighter {
  const cd = d.attackEvery * 1.1;
  const r = d.range;
  switch (d.brain) {
    case 'melee': {
      const atks: Record<string, Atk[]> = {
        knife: [hit(0.7, 0.45, 0.35, 3), hit(1.0, 0.55, 0.55, 2)],
        sabre: [hit(1.0, 0.55, 0.45, 3), hit(1.1, 0.6, 0.55, 2), hit(1.6, 0.95, 0.75, 1)],
        pick: [hit(0.8, 0.5, 0.4, 2), hit(1.0, 0.65, 0.5, 2), hit(1.7, 1.0, 0.85, 1.5)],
        hatchet: [hit(0.7, 0.45, 0.35, 3), hit(1.1, 0.6, 0.5, 2), hit(1.0, 0.75, 0.6, 1)],
        maul: [hit(1.0, 0.8, 0.6, 2), hit(1.7, 1.1, 0.9, 2), { ...hit(1.5, 1.25, 1.0, 1), tele: true }],
      };
      return { atks: atks[d.weapon ?? ''] ?? [hit(0.9, 0.5, 0.4, 3), hit(1.5, 0.95, 0.75, 1)], every: [], cd, gap: 0.35 * 0.42, up: 1 };
    }
    case 'gunner': {
      const at = d.weapon === 'coachgun' ? 6 : Math.min(40, Math.max(5, r * 0.7));
      const shot =
        d.weapon === 'lever'
          ? volley({ shots: 1.35, spread: 2, mult: 1, windup: 0.85, recover: 0.6, interval: 0.55 }, at)
          : d.weapon === 'coachgun'
            ? volley({ shots: d.rareOf || d.elite ? 1.5 : 1, spread: 9, pellets: 6, mult: 1.6, windup: 0.75, recover: 0.9, interval: 0.4 }, at)
            : d.weapon === 'buffalo'
              ? volley({ shots: 1, spread: 0.6, mult: 1.9, windup: 1.2, recover: 0.9, interval: 0 }, at)
              : volley({ shots: 3, spread: 4, mult: 0.7, windup: 0.6, recover: 0.5, interval: 0.28 }, at);
      // a marksman moves after every shot
      return { atks: [shot], every: [], cd, gap: d.weapon === 'buffalo' ? 1.5 : 0, up: 1 };
    }
    case 'thrower':
      // the first stick lands at the feet (scatter 0.6): about 0.9 of the blast
      return { atks: [{ dmg: 0.9, peak: 0.95, dur: 1.5, w: 1, tele: true }], every: [], cd, gap: 0, up: 1 };
    case 'rider':
      return {
        atks: [volley({ shots: 2, spread: 3.5, mult: 0.8, windup: 0.6, recover: 0.4, interval: 0.45 }, r)],
        every: [{ dmg: 1.4, peak: 1.4, every: 11.5, tele: true }],
        cd,
        gap: 0,
        up: 1,
      };
    case 'beast':
      return d.look === 'cougar'
        ? { atks: [{ ...hit(1.5, 0.8, 0.8, 2), dur: 2.3, tele: true }, hit(0.9, 0.5, 0.5, 1)], every: [], cd, gap: 1.05, up: 1 }
        : { atks: [hit(0.85, 0.45, 0.45, 3), { ...hit(1.0, 0.5, 0.6, 2), dur: 1.55, tele: true }], every: [], cd, gap: 0.85, up: 1 };
    case 'snake':
      return { atks: [hit(1.0, 0.45, 0.6, 1)], every: [], cd, gap: 0.4, up: 1 };
    case 'wyrm':
      return {
        atks: [hit(1.0, 0.6, 0.6, 3), hit(1.3, 0.9, 0.8, 1.5)],
        // up for 6-10 s, then under, tracking, and out of the ground under them
        every: [{ dmg: 1.4, peak: 1.4, every: 12, tele: true }],
        cd,
        gap: 0,
        up: 8 / 12,
      };
    case 'flyer':
      return d.look === 'cave_bat'
        ? { atks: [{ ...hit(0.8, 0.5, 0.7, 1), dur: 1.6, tele: true }], every: [], cd, gap: 0.3, up: 1 }
        : { atks: [{ ...hit(1.0, 0.7, 1.0, 1), dur: 2.2, tele: true }], every: [], cd, gap: 0.3, up: 1 };
    case 'crawler':
      return {
        // a claw and its follow-up, or the sting
        atks: [{ dmg: 1.4, peak: 0.7, dur: 1.55, w: 0.7, tele: false }, hit(1.6, 1.05, 0.8, 0.3)],
        every: [],
        cd,
        gap: 0.4,
        up: 1,
      };
    case 'boss':
      throw new Error(`boss ${d.id} has its own fight`);
  }
}

interface Danger {
  /** Damage per second while standing still, and while dodging what can be read. */
  still: number;
  dodge: number;
  /** Biggest telegraphed and untelegraphed single blow, in hits. */
  tele: number;
  chip: number;
  /** The blow it lands most, in hits (weighted by how often). */
  typical: number;
}

const DODGE = 0.6;

function dangerOf(f: Fighter): Danger {
  const wsum = f.atks.reduce((n, a) => n + a.w, 0);
  let dmg = 0;
  let dmgDodge = 0;
  let dur = 0;
  let typical = 0;
  let tele = 0;
  let chip = 0;
  for (const a of f.atks) {
    const p = a.w / wsum;
    dmg += p * a.dmg;
    dmgDodge += p * a.dmg * (a.tele ? 1 - DODGE : 1);
    dur += p * Math.max(f.cd, a.dur);
    typical += p * a.peak;
    if (a.tele) tele = Math.max(tele, a.peak);
    else chip = Math.max(chip, a.peak);
  }
  const period = dur + f.gap;
  let still = (dmg / period) * f.up;
  let dodge = (dmgDodge / period) * f.up;
  for (const e of f.every) {
    still += e.dmg / e.every;
    dodge += (e.dmg * (e.tele ? 1 - DODGE : 1)) / e.every;
    if (e.tele) tele = Math.max(tele, e.peak);
    else chip = Math.max(chip, e.peak);
  }
  return { still, dodge, tele, chip, typical };
}

/** One of the enemy's hits (mult 1) landing on this kit's wearer. */
function hitOn(k: Kit, d: EnemyDef, level: number): number {
  const s = k.stats;
  return enemyBaseDamage(level) * d.dmgMult * levelDiffTaken(level, s.level) * (1 - armorReduction(s.armor, s.level));
}

interface Survival {
  /** Its typical hits the player takes to go down. */
  hits: number;
  /** Seconds to go down standing still / dodging. */
  still: number;
  dodge: number;
  /** Biggest telegraphed / untelegraphed blow as a share of max HP (on a high roll, +10%). */
  tele: number;
  chip: number;
}

function survival(k: Kit, d: EnemyDef, level: number, x: Danger): Survival {
  const one = hitOn(k, d, level);
  const hp = k.stats.maxHp;
  return {
    hits: hp / (one * x.typical),
    still: hp / (one * x.still),
    dodge: hp / (one * x.dodge),
    tele: (one * x.tele * 1.1) / hp,
    chip: (one * x.chip * 1.1) / hp,
  };
}

// ================================================================== bosses

interface Phase {
  /** Share of the health bar. */
  share: number;
  fighter: Fighter;
  /** Extra health to chew through: adds that come with the phase. */
  adds?: { id: string; n: number; level: number }[];
  /** Seconds it cannot be hit at all (dives, the run for the trestle). */
  away?: number;
}

interface BossFight {
  id: string;
  /** Player level the fight is had at. */
  level: number;
  /** Gun range and share of rounds that land; blade uptime; up-fraction for each. */
  gunAt: number;
  pelletHit: number;
  accuracy: number;
  uptime: number;
  /** A blade cannot reach (the Queen beside the train): only thrown skills land. */
  bladeOut?: boolean;
  phases: Phase[];
}

const bossCd = (id: string, scale = 1) => getEnemy(id)!.attackEvery * 1.1 * scale;

/** Seconds the great bell takes to come down, and whoever follows it to walk to the well. */
const DEACON_WELL = 16;
function deacon(): Phase[] {
  const at = 9; // he holds 9-18 m; a blade or a gun that pushes in finds him at the near end
  const ph = (n: number): Fighter => {
    const every = n >= 2 ? 2 : 3;
    return {
      atks: [
        volley({ shots: 3, spread: 4, mult: 0.75, windup: 0.6, recover: 0.45, interval: 0.28, w: every - 1 }, at),
        volley({ shots: 6, spread: 10, mult: 0.65, windup: 0.9, recover: 0.9, interval: 0.14, w: 1 }, at),
      ],
      // the toll: three rings out from him; standing at 9 m, about half of a ring is on you
      every: [{ dmg: 0.9 * 0.55, peak: 0.9, every: n >= 3 ? 8 : 12, tele: true }],
      cd: bossCd('boss_deacon'),
      gap: 0,
      up: 1,
    };
  };
  return [
    { share: 0.34, fighter: ph(1) },
    { share: 0.32, fighter: ph(2), adds: [{ id: 'acolyte', n: 2, level: 7 }] },
    // down the well after him (deacon-fall.ts): nobody hears the bells there but the two of them
    { share: 0.34, fighter: ph(3), away: DEACON_WELL },
  ];
}

function bess(): Phase[] {
  const ph = (n: number): Fighter => {
    const e = n >= 3 ? 0.8 : 1;
    return {
      atks: [hit(1.6, 1.0 * e, 0.8, 2, true), hit(1.0, Math.max(0.45, 0.6 * e), 0.5, 2), { ...hit(1.8, 1.2 * e, 1.0, n >= 2 ? 2 : 1), tele: true }],
      // a vent line down the deck: the near one is under you, and it lingers (0.5 + 5 ticks of 0.25)
      every: [{ dmg: 1.75 + (n >= 3 ? 1.5 : 0), peak: 0.5, every: n >= 3 ? 5 : n >= 2 ? 7 : 9, tele: true }],
      cd: bossCd('boss_bess', n >= 3 ? 0.7 : 1),
      gap: 0,
      up: 1,
    };
  };
  return [
    { share: 0.4, fighter: ph(1) },
    { share: 0.3, fighter: ph(2) },
    { share: 0.3, fighter: ph(3) },
  ];
}

function hobb(): Phase[] {
  const ph = (n: number): Fighter => {
    const sticks = n + 1.5;
    return {
      atks: [
        { dmg: 1.1 * (0.93 + (sticks - 1) * 0.72), peak: 1.1, dur: 1.7, w: 2, tele: true },
        // the keg ring goes round you, not on you (one on you from phase 3)
        { dmg: n >= 3 ? 1.5 : 0, peak: 1.5, dur: 0, w: 1, tele: true },
      ],
      every: [],
      cd: bossCd('boss_ma_hobb', n >= 3 ? 0.8 : 1),
      gap: 0,
      up: 1,
    };
  };
  return [
    { share: 0.34, fighter: ph(1) },
    { share: 0.33, fighter: ph(2), adds: [{ id: 'tin_dynamiter', n: 1, level: 11 }] },
    { share: 0.33, fighter: ph(3) },
  ];
}

function crowe(): Phase[] {
  const ph = (n: number): Fighter => {
    const e = n >= 3 ? 0.8 : 1;
    const every: Every[] = [];
    // steam under you (0.6, then four ticks of 0.3 if you stay)
    if (n >= 2) every.push({ dmg: 1.8, peak: 0.6, every: 8, tele: true });
    // rocks: one on you, four more about
    if (n >= 3) every.push({ dmg: 2.5, peak: 1.6, every: 6, tele: true });
    return {
      atks: [
        // the overhead and the follow-up sweep
        { dmg: 3.2, peak: 1.8, dur: Math.max(0.9, 1.2 * e) + 1.0 + Math.max(0.9, e) + 0.9, w: 3, tele: true },
        ...(n >= 3 ? [{ ...hit(2.0, 1.1, 1.0, 2), tele: true }] : []),
      ],
      every,
      cd: bossCd('boss_crowe', n >= 3 ? 0.75 : 1),
      gap: 0,
      up: 1,
    };
  };
  return [
    { share: 0.3, fighter: ph(1) },
    { share: 0.28, fighter: ph(2) },
    { share: 0.22, fighter: ph(3) },
    // three runs, and spent (brains.ts croweLast)
    { share: 0.2, fighter: ph(3) },
  ];
}

/** Seconds the Silver Queen spends under after a drive-off before she is back up (queenFight: 4 s, then the rise). */
const QUEEN_DIVE = 5;
/** Seconds Sato needs to stand the train on the trestle for the last third (a guess: depends where the line is). */
const QUEEN_RUN = 20;
/** Share of the hunt she is there to be hit (cuttings keep her under; in the tunnel she is on the roofs). */
const QUEEN_UP = 0.85;

function queen(): Phase[] {
  const at = 17; // she runs 19 m out from the rails
  const ph = (n: number, up: number): Fighter => ({
    atks: [
      spit({ count: 3 + n, fan: 28 + 8 * n, mult: 0.7, radius: 1.5, windup: 1, recover: 0.8, w: 3 }, at),
      { ...hit(1.6, (n >= 3 ? 0.8 : 1) * 1.45, 1.1, 3), tele: true },
    ],
    every: [],
    cd: bossCd('boss_silver_queen', n >= 3 ? 0.7 : 0.9),
    gap: 0,
    up,
  });
  return [
    { share: 0.34, fighter: ph(1, QUEEN_UP) },
    { share: 0.33, fighter: ph(2, QUEEN_UP), away: QUEEN_DIVE },
    { share: 0.18, fighter: ph(3, 1), away: QUEEN_DIVE + QUEEN_RUN },
    // round and round the train
    { share: 0.15, fighter: ph(3, 0.7) },
  ];
}

/** Old Thunder: up 8-12 s, then under for about five (track, erupt, rise); twice in a row at the end. */
function thunder(): Phase[] {
  const ph = (n: number): Fighter => {
    const up = n >= 3 ? 11.5 / 21.5 : 10 / 15;
    const every: Every[] = [
      // the eruption under you, once each time he goes down
      { dmg: 1.45, peak: 1.45, every: n >= 3 ? 10.75 : 15, tele: true },
      // the quake on you while he is up
      { dmg: 1.05 * up, peak: 1.05, every: n >= 3 ? 5 : 7, tele: true },
    ];
    // rocks on each rise: one on you, some about
    if (n >= 3) every.push({ dmg: 1.6, peak: 1.15, every: 10.75, tele: true });
    return {
      atks: [hit(1.15, 0.85, 0.8, 3, true), hit(1.25, 1.2, 1.0, 2, true), ...(n >= 3 ? [{ ...hit(1.45, 1.4, 1.0, 2), tele: true }] : [])],
      every,
      cd: bossCd('boss_old_thunder'),
      gap: 0,
      up,
    };
  };
  return [
    { share: 0.4, fighter: ph(1) },
    { share: 0.3, fighter: ph(2) },
    { share: 0.3, fighter: ph(3) },
  ];
}

function questLevelOf(bossId: string): number {
  const p = progress();
  for (const [q, l] of p.questLevel) if (q.startsWith('mq') && QUEST_BOSS[q] === bossId) return l;
  return BOSS_LEVELS[bossId]!;
}
/** The main quest that ends each dungeon boss. */
const QUEST_BOSS: Record<string, string> = { mq05: 'boss_deacon', mq08: 'boss_bess', mq09: 'boss_ma_hobb', mq12: 'boss_crowe' };

function bossFights(): BossFight[] {
  return [
    { id: 'boss_deacon', level: questLevelOf('boss_deacon'), gunAt: 11, pelletHit: 0.45, accuracy: 0.65, uptime: 0.35, phases: deacon() },
    { id: 'boss_bess', level: questLevelOf('boss_bess'), gunAt: 6, pelletHit: 0.7, accuracy: 0.6, uptime: 0.5, phases: bess() },
    { id: 'boss_ma_hobb', level: questLevelOf('boss_ma_hobb'), gunAt: 15, pelletHit: 0.35, accuracy: 0.6, uptime: 0.3, phases: hobb() },
    { id: 'boss_crowe', level: questLevelOf('boss_crowe'), gunAt: 7, pelletHit: 0.75, accuracy: 0.6, uptime: 0.5, phases: crowe() },
    { id: 'boss_silver_queen', level: BOSS_LEVELS.boss_silver_queen!, gunAt: 17, pelletHit: 1, accuracy: 0.65, uptime: 0.5, bladeOut: true, phases: queen() },
    { id: 'boss_old_thunder', level: MAX_LEVEL, gunAt: 12, pelletHit: 1, accuracy: 0.65, uptime: 0.5, phases: thunder() },
  ];
}

interface BossResult {
  fight: BossFight;
  melee: number;
  gun: number;
  surv: Survival;
}

function bossResult(k: Kit, f: BossFight): BossResult {
  const d = getEnemy(f.id)!;
  const L = BOSS_LEVELS[f.id]!;
  const hp = hpOf(d, L, k);
  const g = k.guns[0];
  const r: Range = { distance: f.gunAt, pelletHit: f.pelletHit, headshots: d.rig === 'humanoid' ? 0.12 : 0.04 };
  const gun = g ? (gunDps(g, k.stats, L, r) + skillDps(g, k.stats, L, r)) * f.accuracy : 0;
  const thrown = (id: string) => id === 'knife_throw' || id === 'hatchet_throw';
  const blade = f.bladeOut ? skillDps(k.melee, k.stats, L, r, thrown) : meleeRate(k, L) * f.uptime;
  let melee = 0;
  let shot = 0;
  let worst: Survival | undefined;
  let tele = 0;
  let chip = 0;
  for (const p of f.phases) {
    const up = p.fighter.up;
    let addHp = 0;
    for (const a of p.adds ?? []) addHp += ownHp(getEnemy(a.id)!, a.level) * a.n;
    const part = hp * p.share;
    // the adds are cut down with the same hands, at their own pace
    const addM = addHp / (meleeRate(k, L) * UPTIME.melee);
    const addG = addHp / Math.max(1e-9, gunRate(k, getEnemy(p.adds?.[0]?.id ?? 'acolyte')!, L) * ACCURACY.melee);
    melee += part / Math.max(1e-9, blade * up) + (p.adds ? addM : 0) + (p.away ?? 0);
    shot += part / Math.max(1e-9, gun * up) + (p.adds ? addG : 0) + (p.away ?? 0);
    const s = survival(k, d, L, dangerOf(p.fighter));
    tele = Math.max(tele, s.tele);
    chip = Math.max(chip, s.chip);
    if (!worst || s.still < worst.still) worst = s;
  }
  return { fight: f, melee, gun: shot, surv: { ...worst!, tele, chip } };
}

// ================================================================== the roster by level

/** Commons met at a player level: their band's kinds, at that level (past the last band, its top). */
function commonsAt(level: number): { def: EnemyDef; level: number }[] {
  const out: { def: EnemyDef; level: number }[] = [];
  for (const d of ENEMIES) {
    if (d.rareOf || d.elite || d.boss) continue;
    const [lo, hi] = bandLevels(d.band);
    if (level >= lo && level <= hi) out.push({ def: d, level });
    else if (level > 18 && hi === 18) out.push({ def: d, level: 18 });
  }
  return out;
}

function raresAt(level: number): { def: EnemyDef; level: number }[] {
  return ENEMIES.filter((d) => d.rareOf).flatMap((d) => {
    const [lo, hi] = bandLevels(d.band);
    if (level >= lo && level <= hi) return [{ def: d, level }];
    if (level > 18 && hi === 18) return [{ def: d, level: 18 }];
    return [];
  });
}

/** Elites fought at their own level (bands' top + 2, or a story level). */
function elitesAt(level: number): { def: EnemyDef; level: number }[] {
  return ENEMIES.filter((d) => d.elite).flatMap((d) => {
    const l = ELITE_LEVELS[d.id] ?? Math.min(MAX_LEVEL, bandLevels(d.band)[1] + ELITE_LEVEL_BONUS);
    return l === level ? [{ def: d, level: l }] : [];
  });
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

interface Row {
  level: number;
  kit: Kit;
  /** Median over the commons at this level. */
  common: Offense;
  commonMin: Offense;
  commonMax: Offense;
  hits: number;
  still: number;
  dodge: number;
  rare: Offense;
  elite: Offense | null;
}

function rowFor(kit: Kit, level: number): Row {
  const cs = commonsAt(level).map((c) => ({ ...c, ttk: killTime(kit, c.def, c.level), s: survival(kit, c.def, c.level, dangerOf(fighterOf(c.def))) }));
  const rs = raresAt(level).map((c) => killTime(kit, c.def, c.level));
  // (Lariat Lou is a boss's fight in all but the name, and has his own line below)
  const es = elitesAt(level).filter((c) => c.def.id !== 'elite_lariat_lou').map((c) => killTime(kit, c.def, c.level));
  const pick = (f: (o: Offense) => number, agg: (xs: number[]) => number, xs: Offense[]) => agg(xs.map(f));
  const off = (xs: Offense[], agg: (xs: number[]) => number): Offense => ({ melee: pick((o) => o.melee, agg, xs), gun: pick((o) => o.gun, agg, xs) });
  return {
    level,
    kit,
    common: off(cs.map((c) => c.ttk), median),
    commonMin: off(cs.map((c) => c.ttk), (x) => Math.min(...x)),
    commonMax: off(cs.map((c) => c.ttk), (x) => Math.max(...x)),
    hits: median(cs.map((c) => c.s.hits)),
    still: median(cs.map((c) => c.s.still)),
    dodge: median(cs.map((c) => c.s.dodge)),
    rare: off(rs, median),
    elite: es.length ? off(es, median) : null,
  };
}

const LEVELS = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
const geared = LEVELS.map((l) => rowFor(wellGeared(l), l));
const loose = LEVELS.map((l) => rowFor(careless(l), l));
const bosses = bossFights().map((f) => ({ geared: bossResult(wellGeared(f.level), f), careless: bossResult(careless(f.level), f) }));

// ================================================================== tables

const n0 = (x: number, w: number) => (Number.isFinite(x) && x < 1e5 ? Math.round(x).toString() : '-').padStart(w);
const n1 = (x: number, w: number) => (Number.isFinite(x) ? x.toFixed(1) : '-').padStart(w);
const pair = (o: Offense | null, w: number) => (o ? `${n1(o.melee, 0)}/${n1(o.gun, 0)}` : '').padStart(w);

function levelTable(rows: Row[], title: string): string {
  const head = ' L   HP arm  mel  gun |  common   | hits| die s/dg  |   rare    |   elite';
  const lines = rows.map((r) => {
    const s = r.kit.stats;
    const m = meleeRate(r.kit, r.level);
    const g = r.kit.guns[0] ? gunRate(r.kit, commonsAt(r.level)[0]!.def, r.level) : 0;
    return `${n0(r.level, 2)} ${n0(s.maxHp, 4)} ${n0(s.armor, 3)} ${n0(m, 4)} ${n0(g, 4)} |${pair(r.common, 10)} |${n1(r.hits, 4)} |${pair({ melee: r.still, gun: r.dodge }, 10)} |${pair(r.rare, 10)} |${pair(r.elite, 10)}`;
  });
  return [title, head, ...lines].join('\n');
}

function bossTable(): string {
  const head = 'boss             lvl |  mel s  gun s | care m/g  | die s/dg | tele chip';
  const lines = bosses.map(({ geared: b, careless: c }) => {
    const name = b.fight.id.replace('boss_', '').padEnd(16);
    return `${name} ${n0(b.fight.level, 3)} |${n0(b.melee, 6)} ${n0(b.gun, 6)} |${`${n0(c.melee, 0)}/${n0(c.gun, 0)}`.padStart(10)} |${`${n0(b.surv.still, 0)}/${n0(b.surv.dodge, 0)}`.padStart(9)} | ${n0(b.surv.tele * 100, 3)}% ${n0(b.surv.chip * 100, 3)}%`;
  });
  return [head, ...lines].join('\n');
}

function kitTable(): string {
  return LEVELS.map((l) => {
    const k = wellGeared(l);
    const id = (s: string | undefined, w = 16) => (s ?? '-').slice(0, w).padEnd(w);
    const ids = [k.melee.id, k.guns[0]?.id, k.gear.coat?.id].map((s) => id(s)).join(' ');
    return `${n0(l, 2)} $${n0(progress().money[l]!, 5)} ${ids} ${id(k.gear.hat?.id, 14)}`.trimEnd();
  }).join('\n');
}

// ================================================================== classes side by side

const BLADES: WeaponClass[] = ['knife', 'sabre', 'hatchet', 'pick', 'maul'];
const GUNS: WeaponClass[] = ['revolvers', 'lever', 'coachgun', 'buffalo', 'crank'];
const CLASS_LEVELS = [4, 8, 12, 16, 20];
/** The tier classes are set side by side at. */
const SIDE_TIER = 'fine';

/** The well-geared kit with one class's plainest weapon at the side-by-side tier and this level in hand. */
function kitWith(cls: WeaponClass, level: number): Kit {
  const k = wellGeared(level);
  const w = classAtTier(cls, SIDE_TIER, level);
  // (and the other arm of the same tier: foes are as tough as the two of them ask)
  return GUNS.includes(cls) ? { ...k, guns: [w], melee: classAtTier(k.melee.cls, SIDE_TIER, level) } : { ...k, melee: w, guns: k.guns.map((g) => classAtTier(g.cls, SIDE_TIER, level)) };
}

/** Median seconds to kill the commons at a level with one class at the side-by-side tier. */
function classCommon(cls: WeaponClass, level: number): number {
  const k = kitWith(cls, level);
  const ts = commonsAt(level).map((c) => killTime(k, c.def, c.level));
  return median(ts.map((t) => (GUNS.includes(cls) ? t.gun : t.melee)));
}

/** Seconds a boss fight takes with one class at the side-by-side tier. */
function classBoss(cls: WeaponClass, f: BossFight): number {
  const r = bossResult(kitWith(cls, f.level), f);
  return GUNS.includes(cls) ? r.gun : r.melee;
}

// ------------------------------------------------------------ several at once

/** Seconds to bring a gun from the man who fell to the next. */
const SWITCH = 0.35;
/** Seconds a gun takes over `n` men of `hp` standing together `far` off, shot by shot: what a ball does past the last of a man's health is lost, and so is whatever a running gun lets go on the way to the next one. */
function rowOfMen(w: WeaponDef, k: Kit, level: number, n: number, hp: number, far: number): number {
  const DT = 1 / 120;
  const pellets = w.pellets ?? 1;
  const r: Range = { distance: w.cls === 'coachgun' ? Math.min(far, 5) : far, pelletHit: 0.6, headshots: 0.12 };
  const more = 1 + skillDps(w, k.stats, level, r) / gunDps(w, k.stats, level, r);
  const hit = (shotDamage(w, k.stats, level, r) / steadyShare(w, r)) * more;
  const lands = 0.7 * steadyShare(w, r);
  const mag = w.mag!;
  const men = Array.from({ length: n }, () => hp);
  const auto = w.auto && new AutoFire(w.auto);
  const gap = 60 / w.rpm! + (w.cls === 'revolvers' ? 0 : TRIGGER_REPEAT);
  let [t, clip, cd, turn, load, acc] = [0, mag, 0, 0, 0, 0];
  while (men.length && t < 300) {
    t += DT;
    cd -= DT;
    turn -= DT;
    if (load > 0) {
      if ((load -= DT) <= 0) clip = mag;
      continue;
    }
    let out = 0;
    if (auto) out = auto.step(DT, { held: true, rounds: clip, mag, rpm: w.rpm! });
    else if (cd <= 0 && turn <= 0) (out = 1), (cd = gap);
    for (; out > 0; out--) {
      clip--;
      if (turn > 0) continue;
      acc += lands;
      if (acc < 1) continue;
      acc -= 1;
      men[0]! -= hit;
      // shot that goes by one man finds another beside him one time in three; a ball that goes through finds one behind him one in four
      if (men[1] !== undefined) men[1] -= hit * (pellets > 1 ? (0.4 / 0.6) * 0.33 : (w.pierce ?? 0) > 0 ? 0.25 : 0);
      if (men[0]! <= 0) men.shift(), (turn = SWITCH);
      if (!men.length) break;
    }
    if (clip <= 0) (load = Math.max(reloadSeconds(w, k.stats.reloadSpeed), cd)), auto?.stop();
  }
  return t;
}
const CROWD = 5;
function classRow(cls: WeaponClass, level: number, n = CROWD, far = 8): number {
  const k = kitWith(cls, level);
  // (over every kind met there: whether a man wants a fourth ball or not is a whole ball, and one kind alone says too much)
  const hps = commonsAt(level).map((c) => hpOf(c.def, c.level, k));
  return hps.reduce((t, hp) => t + rowOfMen(k.guns[0]!, k, level, n, hp, far), 0) / hps.length;
}

const KEEP_AWAY = ['boss_deacon', 'boss_ma_hobb', 'boss_silver_queen'];

function classTable(): string {
  const fights = bosses.map((b) => b.geared.fight).filter((f) => f.id !== 'boss_silver_queen');
  const head = `class       ${CLASS_LEVELS.map((l) => `L${l}`.padStart(5)).join('')} |${fights.map((f) => f.id.replace(/boss_(ma_|old_)?/, '').slice(0, 7).padStart(8)).join('')}`;
  const lines = [...BLADES, ...GUNS].map((c) => `${c.padEnd(11)} ${CLASS_LEVELS.map((l) => n1(classCommon(c, l), 5)).join('')} |${fights.map((f) => n0(classBoss(c, f), 8)).join('')}`);
  const rows = GUNS.map((c) => `${c.padEnd(11)} ${CLASS_LEVELS.map((l) => n1(classRow(c, l), 5)).join('')} |${CLASS_LEVELS.map((l) => n1(classRow(c, l, 1, 28), 6)).join('')}`);
  return [
    `Same tier (${SIDE_TIER}, at level): seconds, commons | bosses`, head, ...lines, '',
    `${CROWD} commons together at 8 m | one alone at 28 m, by level as above`, ...rows,
  ].join('\n');
}

/** Every kind at every level it is met (BALANCE=kinds). */
function kindTable(): string {
  const out: string[] = [];
  for (const l of LEVELS) {
    const k = wellGeared(l);
    for (const c of [...commonsAt(l), ...raresAt(l), ...elitesAt(l)]) {
      const t = killTime(k, c.def, c.level);
      const s = survival(k, c.def, c.level, dangerOf(fighterOf(c.def)));
      out.push(`${n0(l, 2)} ${c.def.id.padEnd(26)} ${pair(t, 11)} hits ${n1(s.hits, 5)} die ${pair({ melee: s.still, gun: s.dodge }, 10)}`);
    }
  }
  return out.join('\n');
}

export function tables(): string {
  return [
    levelTable(geared, 'Well-geared: seconds to kill (melee/gun), to die (still/dodging)'),
    '',
    levelTable(loose, 'Careless (every piece two tiers down)'),
    '',
    bossTable(),
    '',
    classTable(),
    '',
    ' L $money well-geared kit: melee, gun, coat, hat',
    kitTable(),
  ].join('\n');
}

// ================================================================== targets

describe('fight balance', () => {
  it.runIf(!!process.env.BALANCE)('prints the tables (BALANCE=1, or BALANCE=kinds for every kind)', () => {
    const text = process.env.BALANCE === 'kinds' ? kindTable() : tables();
    console.log(text);
    expect(text).toBeTruthy();
  });

  it('the tables fit in 80 columns', () => {
    for (const line of tables().split('\n')) expect(line.length, line).toBeLessThanOrEqual(80);
  });

  /** Both ways of fighting, where the kit has a gun. */
  const ways = (o: Offense) => (Number.isFinite(o.gun) ? [o.melee, o.gun] : [o.melee]);
  const best = (o: Offense) => Math.min(o.melee, o.gun);

  it('a common takes 2.5-6 s, and the drifter outlasts 8 of its hits', () => {
    for (const r of geared) {
      for (const t of ways(r.common)) {
        expect(t, `L${r.level}`).toBeGreaterThanOrEqual(r.level === MAX_LEVEL ? 2.2 : 2.5);
        expect(t, `L${r.level}`).toBeLessThanOrEqual(6);
      }
      expect(r.hits, `L${r.level}`).toBeGreaterThanOrEqual(8);
    }
  });

  it('a rare or an elite takes 12-25 s', () => {
    for (const r of geared) {
      for (const o of [r.rare, r.elite]) {
        if (!o) continue;
        for (const t of ways(o)) {
          // (at the cap the Queen's own loot is in hand now: she falls before 20, not at it)
          expect(t, 'L' + r.level).toBeGreaterThanOrEqual(r.level === MAX_LEVEL ? 11 : 12);
          expect(t, `L${r.level}`).toBeLessThanOrEqual(25);
        }
      }
    }
  });

  it('Lariat Lou takes 30-60 s of steady shooting or cutting: with his rope, his spills and his six, two to three minutes', () => {
    const lous = geared.flatMap((r) => elitesAt(r.level).filter((c) => c.def.id === 'elite_lariat_lou').map((c) => killTime(wellGeared(r.level), c.def, c.level)));
    expect(lous.length).toBeGreaterThan(0);
    for (const o of lous) {
      expect(best(o)).toBeGreaterThanOrEqual(30);
      expect(best(o)).toBeLessThanOrEqual(60);
    }
  });

  // about 35%: the biggest is L5 to L6, where the Buffalo Skinner and the Peacemakers come off the shelf
  it('no level-to-level jump in a common fight past about 35%', () => {
    for (let i = 1; i < geared.length; i++) {
      const [a, b] = [geared[i - 1]!.common, geared[i]!.common];
      for (const [x, y] of [[a.melee, b.melee], [best(a), best(b)]] as const) {
        expect(Math.max(x, y) / Math.min(x, y), `L${i}->L${i + 1}`).toBeLessThanOrEqual(1.36);
      }
    }
  });

  it('a careless drifter is within 1.6x of a well-geared one', () => {
    for (let i = 0; i < geared.length; i++) {
      const [g, c] = [geared[i]!, loose[i]!];
      for (const [x, y] of [[g.common, c.common], [g.rare, c.rare], [g.elite, c.elite]] as const) {
        if (!x || !y) continue;
        expect(y.melee / x.melee, `L${g.level}`).toBeLessThanOrEqual(1.6);
        if (Number.isFinite(x.gun)) expect(y.gun / x.gun, `L${g.level}`).toBeLessThanOrEqual(1.6);
      }
    }
    for (const b of bosses) {
      if (!b.geared.fight.bladeOut) expect(b.careless.melee / b.geared.melee, b.geared.fight.id).toBeLessThanOrEqual(1.6);
      expect(b.careless.gun / b.geared.gun, b.geared.fight.id).toBeLessThanOrEqual(1.6);
    }
  });

  /**
   * How long each lasts by a person's hands, seconds. What was played (tools/bots/fight.js `person`, or its quick
   * hands made up to a person's) over what this table gives for the same fight, `by`; and the time in it when
   * nobody can hurt them, `also`: the way down the well, what Crowe asks besides (his posts, his men, his pipes:
   * crowe-length.test.ts plays it), the Queen under the ground.
   * The Deacon was played in two halves (80 s to the bell, 47 s from there, at a tenth more health).
   * The Queen (211 s), Crowe (182 s, his two guards with him) and Ma Hobb (125 s, on her deck) from full health.
   */
  const PLAYED: readonly { id: string; level: number; by: number; also: number; is: readonly [number, number] }[] = [
    { id: 'boss_deacon', level: 7, by: 2.36, also: 24, is: [90, 120] },
    // (205 s as played: left at that)
    { id: 'boss_bess', level: 11, by: 3.15, also: 0, is: [120, 210] },
    { id: 'boss_ma_hobb', level: 12, by: 2.61, also: 0, is: [120, 180] },
    { id: 'boss_crowe', level: 16, by: 2.31, also: 95, is: [180, 240] },
    { id: 'boss_silver_queen', level: 18, by: 1.25, also: 42, is: [180, 240] },
    { id: 'boss_old_thunder', level: 20, by: 1.66, also: 0, is: [120, 180] },
  ];
  it.each(PLAYED)('$id lasts as long as was asked, by a person\'s hands', ({ id, level, by, also, is }) => {
    const f = { ...bossFights().find((x) => x.id === id)!, level };
    const away = f.phases.reduce((s, p) => s + (p.away ?? 0), 0);
    const secs = (bossResult(wellGeared(level), f).gun - away) * by + also;
    if (process.env.LENGTHS) process.stderr.write(`LEN ${id} ${secs.toFixed(0)} (table ${(bossResult(wellGeared(level), f).gun - away).toFixed(1)})\n`);
    expect(secs).toBeGreaterThanOrEqual(is[0]);
    expect(secs).toBeLessThanOrEqual(is[1]);
  });

  it('no boss is over in under 40 s, played without a fault', () => {
    for (const b of bosses) for (const t of [b.geared.melee, b.geared.gun]) expect(t, b.geared.fight.id).toBeGreaterThanOrEqual(40);
  });

  it('no telegraphed boss blow takes 40% of a well-geared drifter, no untelegraphed one 12%', () => {
    for (const b of bosses) {
      expect(b.geared.surv.tele, b.geared.fight.id).toBeLessThanOrEqual(0.4);
      expect(b.geared.surv.chip, b.geared.fight.id).toBeLessThanOrEqual(0.12);
    }
  });

  it('guns and blades at the same tier are within 25% over a fight; guns win on bosses that keep away', () => {
    for (const l of CLASS_LEVELS) {
      const blades = median(BLADES.map((c) => classCommon(c, l)));
      const guns = median(GUNS.map((c) => classCommon(c, l)));
      expect(Math.max(blades, guns) / Math.min(blades, guns), `L${l}`).toBeLessThanOrEqual(1.25);
    }
    for (const id of KEEP_AWAY) {
      const b = bosses.find((x) => x.geared.fight.id === id)!.geared;
      if (b.fight.bladeOut) continue;
      expect(b.gun, id).toBeLessThanOrEqual(b.melee);
      expect(classBoss('revolvers', b.fight), id).toBeLessThan(median(BLADES.map((c) => classBoss(c, b.fight))));
    }
  });

  it('the crank gun is one of the guns against one man, the first of them against five, and the last at a distance', () => {
    const others = GUNS.filter((c) => c !== 'crank');
    for (const l of CLASS_LEVELS) {
      const one = others.map((c) => classCommon(c, l));
      // (inside what the other four spread over, a tenth either way)
      expect(classCommon('crank', l), `L${l} one`).toBeGreaterThanOrEqual(Math.min(...one) * 0.9);
      expect(classCommon('crank', l), `L${l} one`).toBeLessThanOrEqual(Math.max(...one) * 1.1);
      const five = others.map((c) => classRow(c, l));
      expect(classRow('crank', l), `L${l} five`).toBeLessThanOrEqual(Math.min(...five));
      expect(classRow('crank', l), `L${l} five`).toBeGreaterThanOrEqual(Math.min(...five) * 0.7);
      expect(classRow('crank', l, 1, 28), `L${l} far`).toBeGreaterThan(classRow('lever', l, 1, 28) * 1.5);
    }
  });

  it('every gun that runs by itself is worth what a gun of its level is worth', () => {
    const at = (w: WeaponDef): number => {
      const s = statsOf(Math.max(w.reqLevel, 8), []);
      return [8, 14].reduce((n, distance) => n + gunDps(w, s, s.level, { distance: w.cls === 'coachgun' ? distance / 2 : distance, pelletHit: 0.6, headshots: 0.12 }) / 2, 0);
    };
    const autos = WEAPONS.filter((w) => w.auto);
    expect(autos.length).toBeGreaterThanOrEqual(8);
    for (const w of autos) {
      const near = WEAPONS.filter((o) => o.slot === 'ranged' && !o.auto && Math.abs(o.reqLevel - w.reqLevel) <= 3 && o.rarity === w.rarity).map(at);
      expect(near.length, w.id).toBeGreaterThan(0);
      if (process.env.BALANCE) console.log(w.id.padEnd(18), at(w).toFixed(0).padStart(4), '|', near.map((n) => n.toFixed(0)).join(' '));
      expect(at(w), w.id).toBeGreaterThanOrEqual(Math.min(...near) * 0.8);
      expect(at(w), w.id).toBeLessThanOrEqual(Math.max(...near) * 1.25);
    }
  });
});
