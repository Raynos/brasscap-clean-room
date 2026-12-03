// Reasons to ride back: the pure half. Three posters a day on the board,
// seeded by the date so everyone's Tuesday is the same Tuesday; a rule a day
// for each of the three dungeons, with its reward paid once a day; and the
// save keys that remember what was done today. daily.ts wires it in.

/** The day a date falls on, by the drifter's own clock: "2026-12-02". */
export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dd}`;
}

/** A steady random stream from a word (FNV-1a into mulberry32). */
export function seeded(key: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ daily posters

export interface PosterTemplate {
  id: string;
  /** The poster's head. */
  name: string;
  /** What it says. */
  text: string;
  /** Enemy ids that count (a rare of one counts too). */
  targets: string[];
  need: number;
  /** The level band's floor: posted for drifters at or above it. */
  level: number;
}

/** Work the County pays for any day: thinning what comes back to the roads. */
export const POSTER_POOL: PosterTemplate[] = [
  { id: 'coyotes', name: 'Coyotes on the Stage Road', text: 'Coyotes taking calves along the Stage Road. 8 hides, paid on sight.', targets: ['coyote'], need: 8, level: 1 },
  { id: 'rustlers', name: 'Rustlers at the Lazy K', text: 'Rustlers cutting the Lazy K fence. Run off 6.', targets: ['rustler', 'rustler_gun'], need: 6, level: 1 },
  { id: 'rattlers', name: 'Rattlers in the Wash', text: 'The wash is crawling. Kill 6 rattlesnakes before the stage horses go lame.', targets: ['rattler'], need: 6, level: 1 },
  { id: 'cutthroats', name: 'Tin Hand in the Needles', text: 'Tin Hand cutthroats and gunhands in the Needles. 6 of them, any make.', targets: ['tin_cutthroat', 'tin_gunhand'], need: 6, level: 4 },
  { id: 'graves', name: 'Robbers on Boot Hill', text: 'Graves dug up again on Boot Hill. 5 robbers, no questions.', targets: ['grave_robber'], need: 5, level: 4 },
  { id: 'wyrmlings', name: 'Wyrmling Clutch', text: 'Wyrmlings out of the rocks and into the corrals. 6.', targets: ['wyrmling'], need: 6, level: 4 },
  { id: 'riflemen', name: 'Riflemen over the Draw', text: 'Tin Hand riflemen and dynamiters over Stagecoach Draw. 6.', targets: ['tin_rifleman', 'tin_dynamiter'], need: 6, level: 7 },
  { id: 'scorpions', name: 'Scorpions in Perdition', text: 'Giant scorpions in Perdition. 5 tails for the assayer.', targets: ['scorpion'], need: 5, level: 7 },
  { id: 'cougars', name: 'Cougar Trouble', text: 'Cougars on the gulch trail. 4 pelts.', targets: ['cougar'], need: 4, level: 7 },
  { id: 'bruisers', name: 'Tin Hand on the Rim', text: 'Bruisers, riders and shotgunners on the High Rim. 6.', targets: ['tin_bruiser', 'tin_rider', 'tin_shotgunner'], need: 6, level: 10 },
  { id: 'canyon', name: 'Canyon Wyrms', text: 'Canyon wyrms nesting under the Sorrow trestle. 4.', targets: ['canyon_wyrm'], need: 4, level: 10 },
  { id: 'jumpers', name: 'Claim Jumpers', text: 'Claim jumpers and sappers in the Consolidated. 6.', targets: ['claim_jumper', 'blast_sapper'], need: 6, level: 13 },
  { id: 'crawlers', name: 'Lode Crawlers', text: 'Lode crawlers in the Workings. 6, and mind the walls.', targets: ['lode_crawler', 'cave_bat'], need: 6, level: 13 },
  { id: 'tinplate', name: "Crowe's Own", text: 'Tinplate guards and marksmen still holding the Hollow. 6.', targets: ['tinplate_guard', 'tinplate_marksman'], need: 6, level: 16 },
  { id: 'deep', name: 'The Deep Ones', text: 'Deep crawlers and silverbacks in the Deep Workings. 4.', targets: ['deep_crawler', 'silverback_wyrm'], need: 4, level: 16 },
];

/** How many posters a day. */
export const DAILY_POSTERS = 3;

export interface DailyPoster extends PosterTemplate {
  money: number;
  /** Share of a level's experience. */
  xpShare: number;
}

/** The County's rate: a little better than the kills alone, scaled to the band. */
export function posterPay(t: PosterTemplate): { money: number; xpShare: number } {
  return { money: Math.round(12 + t.level * 4 + t.need), xpShare: 0.12 };
}

/**
 * Today's posters for a drifter of `level`: three from the bands they can
 * stand in, the nearest band first, shuffled by the date. The same day and
 * band always give the same three.
 */
export function dailyPosters(day: string, level: number, pool = POSTER_POOL, n = DAILY_POSTERS): DailyPoster[] {
  const fit = pool.filter((t) => t.level <= Math.max(1, level));
  const top = Math.max(...fit.map((t) => t.level));
  // the band they are in, then the one below, then any
  const rank = (t: PosterTemplate) => (t.level === top ? 0 : t.level >= top - 3 ? 1 : 2);
  const rand = seeded(`${day}:${top}`);
  const keyed = fit.map((t) => ({ t, k: rank(t) + rand() }));
  keyed.sort((a, b) => a.k - b.k);
  return keyed.slice(0, n).map(({ t }) => ({ ...t, ...posterPay(t) }));
}

/** Does a kill of `defId` (or a rare whose look is its common's) count for the poster? */
export function countsFor(p: PosterTemplate, defId: string, look?: string): boolean {
  return p.targets.includes(defId) || (look !== undefined && p.targets.includes(look));
}

// ------------------------------------------------------------------ dungeons under daily rules

export interface DungeonDaily {
  id: string;
  name: string;
  /** The boss whose fall pays the daily reward. */
  boss: string;
  /** The band's floor (the reward scales from it). */
  level: number;
}

export const DAILY_DUNGEONS: DungeonDaily[] = [
  { id: 'mission', name: 'Mission of the Brass Bell', boss: 'boss_deacon', level: 7 },
  { id: 'hanging_houses', name: 'The Hanging Houses', boss: 'boss_bess', level: 10 },
  { id: 'mother_lode', name: 'The Mother Lode', boss: 'boss_crowe', level: 16 },
];

export interface DungeonRule {
  id: string;
  name: string;
  text: string;
  /** Multipliers the fight takes (1 = as built). */
  foeHp: number;
  foeDamage: number;
  /** Multiplier on the daily reward. */
  pay: number;
}

export const DUNGEON_RULES: DungeonRule[] = [
  { id: 'thick', name: 'Thick Hide', text: 'Everything inside takes a third more killing.', foeHp: 1.33, foeDamage: 1, pay: 1.3 },
  { id: 'mean', name: 'Mean Drunk', text: 'They hit a quarter harder today.', foeHp: 1, foeDamage: 1.25, pay: 1.3 },
  { id: 'payday', name: 'Payday', text: 'Payroll came in. The reward is half again.', foeHp: 1, foeDamage: 1, pay: 1.5 },
  { id: 'glass', name: 'Glass Jaw', text: 'They go down easier, and pay less for it.', foeHp: 0.8, foeDamage: 1, pay: 0.8 },
  { id: 'both', name: 'Bad Day', text: 'Tougher and meaner both. The reward is doubled.', foeHp: 1.2, foeDamage: 1.15, pay: 2 },
];

/** Each dungeon's rule for the day: seeded by day and dungeon, so the three rarely match. */
export function dungeonRule(day: string, dungeonId: string, rules = DUNGEON_RULES): DungeonRule {
  const r = seeded(`${day}:dungeon:${dungeonId}`)();
  return rules[Math.min(rules.length - 1, Math.floor(r * rules.length))]!;
}

/** The daily reward for clearing a dungeon under its rule: once a day. */
export function dungeonPay(d: DungeonDaily, rule: DungeonRule): { money: number; xpShare: number } {
  return { money: Math.round((40 + d.level * 10) * rule.pay), xpShare: Math.min(0.5, 0.25 * rule.pay) };
}

// ------------------------------------------------------------------ what was done today

/** Save keys (the player's flags). */
export const DAILY_DAY = 'daily:day';
export const posterKey = (id: string) => `daily:poster:${id}`;
export const posterPaidKey = (id: string) => `daily:paid:${id}`;
export const dungeonPaidKey = (id: string) => `daily:dungeon:${id}`;

type Flags = Record<string, string | number>;

/** A new day wipes yesterday's counts and claims; true if it did. */
export function rollDay(flags: Flags, day: string): boolean {
  if (flags[DAILY_DAY] === day) return false;
  for (const k of Object.keys(flags)) if (k.startsWith('daily:')) delete flags[k];
  flags[DAILY_DAY] = day;
  return true;
}

/** Count a kill toward a poster; returns the new count (capped at need). */
export function countPoster(flags: Flags, p: DailyPoster): number {
  const n = Math.min(p.need, (Number(flags[posterKey(p.id)]) || 0) + 1);
  flags[posterKey(p.id)] = n;
  return n;
}

export function posterCount(flags: Flags, p: DailyPoster): number {
  return Number(flags[posterKey(p.id)]) || 0;
}

/** Pay a poster once: true the first time it is done today, false after. */
export function claimPoster(flags: Flags, p: DailyPoster): boolean {
  if (posterCount(flags, p) < p.need || flags[posterPaidKey(p.id)]) return false;
  flags[posterPaidKey(p.id)] = 1;
  return true;
}

/** Pay a dungeon once a day: true the first time today. */
export function claimDungeon(flags: Flags, id: string): boolean {
  if (flags[dungeonPaidKey(id)]) return false;
  flags[dungeonPaidKey(id)] = 1;
  return true;
}
