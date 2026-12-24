// The pure parts of the RPG layer: quest markers, conversations, regions,
// where people stand and which interactable the player means. No three.js,
// no DOM, so all of it is unit tested (logic.test.ts).

import type { V3 } from '../../core/events';
import type { NpcDef } from '../defs';
import type { Conversation, IQuestLog, QuestMarker, QuestView } from '../quests/types';
import type { Poi } from '../../world/pois';
import type { Shot } from '../director-logic';
import { SPAWN_REGIONS } from '../data/spawns';
import { SAM_WINCH } from '../../world/props/hands-on';
import { MINE_REGIONS } from './region-label';

// ------------------------------------------------------------------ markers

export interface MarkerLook {
  /** '' = nothing over the head. */
  glyph: '' | '!' | '?';
  tone: 'gold' | 'grey';
}

const NONE: MarkerLook = { glyph: '', tone: 'grey' };
const LOOK: Record<QuestMarker, MarkerLook> = {
  none: NONE,
  available: { glyph: '!', tone: 'gold' },
  low: { glyph: '!', tone: 'grey' },
  ready: { glyph: '?', tone: 'gold' },
  active: { glyph: '?', tone: 'grey' },
};

/** Yellow "!" take it, grey "!" too green for it, yellow "?" hand it in, grey "?" still at it. */
export function markerLook(m: QuestMarker): MarkerLook {
  return LOOK[m] ?? NONE;
}

/** The bounty board's marker: gold "!" for a poster you can take, grey "!" for ones above you. */
export function boardMarker(posted: readonly QuestView[], level: number): QuestMarker {
  let low = false;
  let active = false;
  for (const q of posted) {
    if (q.state === 'available') {
      if (q.level <= level) return 'available';
      low = true;
    } else if (q.state === 'active') active = true;
  }
  return active ? 'active' : low ? 'low' : 'none';
}

// ------------------------------------------------------------------ conversations

/**
 * What an NPC says right now: the quest log's conversation (hand-ins first,
 * then the in-progress beat or the offer, else small talk), plus every other
 * quest they can give you now, so a reminder never hides fresh work.
 */
export function buildConversation(ql: IQuestLog, npcId: string, level: number): Conversation {
  const conv = ql.talk(npcId);
  const have = new Set(conv.offers.map((q) => q.id));
  for (const q of ql.list('available')) {
    if (q.giver === npcId && q.level <= level && !have.has(q.id)) conv.offers.push(q);
  }
  return conv;
}

/** The bounty board as a conversation: a line about the posters, then each poster you can take. */
export function boardConversation(ql: IQuestLog, level: number): Conversation {
  const posted = ql.board();
  const offers = posted.filter((q) => q.state === 'available' && q.level <= level);
  const low = posted.filter((q) => q.state === 'available' && q.level > level);
  const mine = posted.filter((q) => q.state === 'active');
  let text: string;
  if (offers.length === 1) text = 'One fresh poster, the paste still wet. The County pays on proof.';
  else if (offers.length > 1) text = `${offers.length} fresh posters, curling in the sun. The County pays on proof.`;
  else if (mine.length) text = `Your poster is still up: ${mine[0]!.name.replace(/^Wanted: /, '')}. Bring them down and the County pays.`;
  else if (low.length) text = 'The posters left are for harder outlaws than you. Come back with more grit.';
  else text = 'Nothing new on the board. Even outlaws take a day off.';
  return { npc: 'board', lines: [{ who: 'board', text }], offers, turnIns: [] };
}

// ------------------------------------------------------------------ regions

export const REGION_NAMES: Record<string, string> = {
  brasscap: 'Brasscap',
  stage_road: 'The Stage Road',
  telegraph_hill: 'Telegraph Hill',
  needles: 'The Needles',
  lazy_k: 'Lazy K Range',
  boot_hill: 'Boot Hill',
  mission: 'Mission of the Brass Bell',
  draw: 'Stagecoach Draw',
  gulch: 'Rattlesnake Gulch',
  perdition: 'Perdition',
  high_rim: 'The High Rim',
  sorrow: 'The Sorrow',
  hanging_houses: 'The Hanging Houses',
  consolidated: 'Consolidated Workings',
  hollow: 'The Hollow',
  underhalt: 'Underhalt',
  deep_workings: 'The Deep Workings',
  mother_lode: 'The Mother Lode',
};

export const REGION_BANDS: Record<string, string> = {
  brasscap: 'Safe',
  stage_road: 'Lv 1–3',
  telegraph_hill: 'Lv 1–3',
  needles: 'Lv 4–6',
  lazy_k: 'Lv 4–6',
  boot_hill: 'Lv 4–6',
  mission: 'Lv 7–9',
  draw: 'Lv 7–9',
  gulch: 'Lv 7–9',
  perdition: 'Lv 7–9',
  high_rim: 'Lv 7–9',
  sorrow: 'Lv 10–12',
  hanging_houses: 'Lv 10–12',
  consolidated: 'Lv 13–15',
  hollow: 'Lv 13–15',
  underhalt: 'Lv 16–18',
  deep_workings: 'Lv 16–18',
  mother_lode: 'Lv 16–18',
};

/** The map always has the full band. A passing title only warns of a real gap. */
export function regionWarning(id: string, level: number): string | undefined {
  const band = REGION_BANDS[id];
  const low = Number(band?.match(/^Lv (\d+)/)?.[1]);
  return low >= level + 3 ? band : undefined;
}

export function arriving(grounded: boolean, mounted: boolean, train: boolean, lift: boolean): boolean {
  return !train && !lift && (grounded || mounted);
}

/** Covers the hand-off frames before the train seats the player and after
 * it lets go. A scene can still be playing while the world tick is paused. */
export function hidePlaces(opening: boolean, scene: boolean, scriptedTrain: boolean, firstRoof: boolean): boolean {
  return opening || scene || scriptedTrain || firstRoof;
}

export interface Anchor {
  region: string;
  x: number;
  z: number;
  /** Ground height; omitted = the highest surface there. */
  y?: number;
}

/**
 * Every outdoor camp (data/spawns.ts) anchors the region its id names, at the
 * middle of the camp, so a camp's kills count where the camp says it is. The
 * POIs alone are too sparse for that: grave robbers north of Boot Hill used
 * to fall to the Draw, the Chimney rattlers to the stage road.
 */
export const CAMP_ANCHORS: readonly Anchor[] = (() => {
  const camps = new Map<string, { region: string; xs: number[]; zs: number[]; ys: number[] }>();
  for (const r of SPAWN_REGIONS) {
    for (const s of r.spawns) {
      const key = s.camp ?? s.id;
      let c = camps.get(key);
      if (!c) camps.set(key, (c = { region: r.id, xs: [], zs: [], ys: [] }));
      c.xs.push(s.x);
      c.zs.push(s.z);
      if (s.y !== undefined) c.ys.push(s.y);
    }
  }
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  return [...camps.values()].map((c) => {
    const a: Anchor = { region: c.region, x: mean(c.xs), z: mean(c.zs) };
    if (c.ys.length) a.y = mean(c.ys);
    return a;
  });
})();

/** Extra points that widen regions with few POIs (the stage road is one trailhead and a long road), then the camps. */
export const EXTRA_ANCHORS: readonly Anchor[] = [
  { region: 'stage_road', x: 262, z: 22 },
  { region: 'stage_road', x: 286, z: 30 },
  { region: 'stage_road', x: 304, z: 22 },
  { region: 'stage_road', x: 222, z: 22 },
  { region: 'stage_road', x: 200, z: 14 },
  { region: 'brasscap', x: 228, z: 70 },
  { region: 'brasscap', x: 228, z: 110 },
  // the field south of Hester's fence, where the cellar rattlers had their hole: a rustler shot down there is one of hers
  { region: 'telegraph_hill', x: 153.6, z: 113.6 },
  // the Hanging Houses: the alcove and the Walk down the face (world/houses.ts); the Landing below is the Sorrow's
  { region: 'hanging_houses', x: 96, z: 276, y: 216 },
  { region: 'hanging_houses', x: 101.5, z: 285, y: 190 },
  { region: 'hanging_houses', x: 101.5, z: 285, y: 150 },
  { region: 'hanging_houses', x: 101.5, z: 288, y: 100 },
  // inside Mission Butte: the Penitents' Stair on its way up (world/mission.ts)
  { region: 'mission', x: 104, z: 252, y: 276 },
  { region: 'mission', x: 73, z: 241, y: 292 },
  { region: 'mission', x: 96, z: 214, y: 308 },
  { region: 'mission', x: 92, z: 246, y: 326 },
  // the mines (world/mines.ts): stations, galleries and the chambers on the way down
  { region: 'hollow', x: 186, z: 97, y: 120 },
  { region: 'hollow', x: 112, z: 110, y: 13 },
  { region: 'consolidated', x: 186, z: 97, y: 60 },
  { region: 'consolidated', x: 240, z: 98, y: 60 },
  { region: 'consolidated', x: 232, z: 34, y: 94 },
  { region: 'consolidated', x: 342, z: 104, y: 49 },
  { region: 'underhalt', x: 322, z: 454, y: 20.4 },
  { region: 'high_rim', x: 316, z: 439, y: 160 },
  { region: 'deep_workings', x: 342, z: 442, y: 120 },
  { region: 'deep_workings', x: 357, z: 440, y: 80 },
  { region: 'deep_workings', x: 354, z: 440, y: 40 },
  { region: 'deep_workings', x: 372, z: 418, y: 28 },
  ...CAMP_ANCHORS,
];

/**
 * Region at a position: the nearest anchor (every POI plus EXTRA_ANCHORS),
 * with height differences counted double so a mine under a mesa, or the
 * canyon floor under a rim, wins over the surface right above it.
 */
export class RegionMap {
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly zs: Float32Array;
  private readonly hasY: Uint8Array;
  private readonly ids: string[];

  constructor(anchors: readonly Anchor[], groundAt?: (x: number, z: number) => number) {
    const n = anchors.length;
    this.xs = new Float32Array(n);
    this.ys = new Float32Array(n);
    this.zs = new Float32Array(n);
    this.hasY = new Uint8Array(n);
    this.ids = [];
    anchors.forEach((a, i) => {
      this.xs[i] = a.x;
      this.zs[i] = a.z;
      const y = a.y ?? groundAt?.(a.x, a.z);
      if (y !== undefined && Number.isFinite(y)) {
        this.ys[i] = y;
        this.hasY[i] = 1;
      }
      this.ids.push(a.region);
    });
  }

  static fromPois(pois: readonly Poi[], extra: readonly Anchor[] = EXTRA_ANCHORS, groundAt?: (x: number, z: number) => number): RegionMap {
    return new RegionMap([...pois.map((p) => ({ region: p.region, x: p.x, z: p.z, y: p.y })), ...extra], groundAt);
  }

  /** Only the map label asks for a particular layer. Combat and quest
   * credit use the authored camp anchors regardless of what is overhead. */
  at(pos: V3, below?: boolean): string {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < this.ids.length; i++) {
      if (below !== undefined && MINE_REGIONS.has(this.ids[i]!) !== below) continue;
      const dx = pos.x - this.xs[i]!;
      const dz = pos.z - this.zs[i]!;
      const dy = this.hasY[i] ? (pos.y - this.ys[i]!) * 2 : 0;
      const d = dx * dx + dz * dz + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return this.ids[best] ?? (below === undefined ? 'brasscap' : '');
  }
}

// ------------------------------------------------------------------ interactables

export interface Interactable {
  id: string;
  /** Where it is; may be moved after adding (NPCs turn, Wen moves). */
  pos: V3;
  /** Horizontal reach, metres. */
  radius: number;
  label: string;
  /** HUD icon name for the touch prompt. */
  icon?: string;
  /** Sent with the `interact` event ('npc', 'quest', 'travel', 'board', 'pickup'). */
  kind?: string;
  /** Wins ties against things around it (0 default). */
  priority?: number;
  /** A person's: `CLAIM.work` with a job to give or take back, `CLAIM.word` with something to say, else 0. */
  claim?(): number;
  enabled?(): boolean;
  use(): void;
}

/** What a person in reach has over the other prompts there. */
export const CLAIM = {
  /** Something to say: they come before the mare. */
  word: 1,
  /** A job to give or take back: they come before everything. */
  work: 2,
  /** Having said their piece they have nothing more to say for this long, seconds (so she can be mounted beside them). */
  quiet: 30,
} as const;

/** Vertical reach for every interactable (metres). */
export const INTERACT_HEIGHT = 2.6;

/**
 * The one the player means: in reach, then nearest relative to its radius,
 * favouring what is in front of them. `fx, fz` is the facing (unit).
 *
 * People come first: somebody with work beats every other prompt in reach, and
 * anybody with something to say beats the mare. A speaker within 45 degrees
 * of straight ahead also beats a ride or activity post. Turn aside to
 * board or start the activity without having to talk first.
 */
export function pickInteractable(list: readonly Interactable[], px: number, py: number, pz: number, fx: number, fz: number, skipBoarding = false): Interactable | null {
  let best: Interactable | null = null;
  let bestS = Infinity;
  let bestC = 0;
  let person: Interactable | null = null;
  let personS = Infinity;
  let faced: Interactable | null = null;
  let facedS = Infinity;
  for (let i = 0; i < list.length; i++) {
    const it = list[i]!;
    if (skipBoarding && (it.kind === 'train' || it.kind === 'activity' || it.kind === 'travel')) continue;
    const dx = it.pos.x - px;
    const dz = it.pos.z - pz;
    const d2 = dx * dx + dz * dz;
    if (d2 > it.radius * it.radius) continue;
    if (Math.abs(it.pos.y - py) > INTERACT_HEIGHT) continue;
    if (it.enabled && !it.enabled()) continue;
    const d = Math.sqrt(d2);
    const facing = d > 0.05 ? (dx * fx + dz * fz) / d : 1;
    const s = d / it.radius - 0.35 * facing - (it.priority ?? 0);
    const c = it.claim?.() ?? 0;
    if (c >= CLAIM.word && s < personS) {
      personS = s;
      person = it;
    }
    if (c >= CLAIM.word && d > 0.05 && facing >= Math.SQRT1_2 && s < facedS) {
      facedS = s;
      faced = it;
    }
    const work = c >= CLAIM.work ? 1 : 0;
    if (work > bestC || (work === bestC && s < bestS)) {
      bestS = s;
      bestC = work;
      best = it;
    }
  }
  if (faced && (best?.kind === 'ride' || best?.kind === 'activity')) return faced;
  return best?.kind === 'horse' && person ? person : best;
}

/** A plain registry: add returns the remover. */
export class Interactions {
  readonly list: Interactable[] = [];

  add(it: Interactable): () => void {
    this.list.push(it);
    return () => this.remove(it.id);
  }

  remove(id: string): void {
    const i = this.list.findIndex((x) => x.id === id);
    if (i >= 0) this.list.splice(i, 1);
  }

  get(id: string): Interactable | undefined {
    return this.list.find((x) => x.id === id);
  }

  pick(px: number, py: number, pz: number, fx: number, fz: number, skipBoarding = false): Interactable | null {
    return pickInteractable(this.list, px, py, pz, fx, fz, skipBoarding);
  }
}

// ------------------------------------------------------------------ where people stand

const E = Math.PI / 2; // facing +x (east)
const W = -Math.PI / 2; // facing -x (west)

/** Where someone stands. `y` absent = drop onto the ground there; `deck` = on a boardwalk. */
export interface Spot {
  x: number;
  z: number;
  y?: number;
  yaw: number;
  /** Stands on a 0.34 m boardwalk (the ray from above finds it; this is the fallback). */
  deck?: boolean;
}

/**
 * Brasscap's people stand on the boardwalk beside their own door, facing Main
 * Street (west fronts at x=217.4 face east, east fronts at x=238.6 face west;
 * boardwalks are 2.6 m deep). Others stand by their place.
 */
export const TOWN_SPOTS: Record<string, Spot> = {
  larkin: { x: 219.4, z: 57.2, yaw: E, deck: true },
  fitch: { x: 219.3, z: 88.0, yaw: E, deck: true },
  doc: { x: 219.3, z: 108.5, yaw: E, deck: true },
  mags: { x: 236.7, z: 77.6, yaw: W, deck: true },
  odalys: { x: 236.8, z: 99.6, yaw: W, deck: true },
  // (before the middle of their dark door, a way round them on both sides: at 53.6 they stood against a porch post)
  wicks: { x: 236.8, z: 52.0, yaw: W, deck: true },
  tobias: { x: 205.2, z: 106.4, yaw: E },
  // Brasscap Halt: on the platform by the station door, watching the line
  sato: { x: 260.9, z: 208.2, y: 21.75, yaw: 0.93 },
  // the Pruitt place: Hester in her yard below the porch steps
  pruitt: { x: 144.4, z: 69.2, yaw: 1.1 },
  // the Lazy K: Kessler in his yard below the porch; June by the best-times board at the Rim Race arch
  kessler: { x: 443.6, z: 250.2, yaw: W },
  june: { x: 412.0, z: 258.6, yaw: 0.3 },
  // Candlewick: Agnes at the company store counter, Wen under the mast, Pim at the head of the ore line
  agnes: { x: 127.4, z: 51.5, y: 120, yaw: E },
  wen: { x: 147.5, z: 57.5, y: 120, yaw: -1.92 },
  pim: { x: 151.0, z: 46.6, y: 120, yaw: 0 },
};

/** The place of someone who is not in the world at all. */
export const GONE = 'gone';

/** Named spots quest scripts can put people at. */
export const SCRIPT_SPOTS: Record<string, { poi: string; dx: number; dz: number; y?: number; yaw?: number }> = {
  // Behind the two front windows of the Lazy K. The solid house hides them.
  kessler_inside: { poi: 'lazy_k', dx: 18.6, dz: 1.45, yaw: W },
  june_inside: { poi: 'lazy_k', dx: 19.2, dz: -3.95, yaw: W },
  // Wen Li's cage by the river landing under the Hanging Houses
  wen_cage: { poi: 'houses_river', dx: 3.5, dz: -2.5 },
  // Amos Clay, day by day: at Hester's fence, on the rim going home, outside the office, at the porch table
  amos_fence: { poi: 'pruitt_homestead', dx: 5.5, dz: 1.5 },
  // (where he sets off from to walk home with you: story/walk.ts)
  amos_home: { poi: 'pruitt_homestead', dx: 5.5, dz: 1.5 },
  amos_rim: { poi: 'cliff_lift_top', dx: -6, dz: 3 },
  amos_office: { poi: 'sheriff_office', dx: 7.5, dz: 0 },
  amos_porch: { poi: 'saloon', dx: -6.5, dz: 1.5 },
  // Sam at the winch in the cavern, on the Underhalt platform, and home at the Halt; Sato and Ada beside them
  sam_winch: { poi: 'mother_lode', dx: -4, dz: 3, yaw: SAM_WINCH.yaw },
  // (on the trackside strip, clear of its edge and of both stairs: docs/v3/build/underhalt.md)
  sam_platform: { poi: 'underhalt', dx: -7.8, dz: 4.2, y: 21.75, yaw: 2.74 },
  sato_platform: { poi: 'underhalt', dx: -9.4, dz: 5.1, y: 21.75, yaw: 2.41 },
  wen_platform: { poi: 'underhalt', dx: -12, dz: 2.4, y: 21.75, yaw: 1.57 },
  sam_halt: { poi: 'brasscap_halt', dx: -5.5, dz: 4.5, y: 21.75 },
  larkin_halt: { poi: 'brasscap_halt', dx: -1.5, dz: 1.2, y: 21.75 },
};

/** On the strip at Underhalt, two metres from Sam and facing them: where the last ride begins, and a save from before the boarding wakes. */
export const UNDERHALT_STRIP = { x: 323, y: 21.75, z: 472.4, yaw: -0.4 } as const;

/** In quest 13 the train waits at Underhalt for whoever is not on it, up to the Queen's end: there he wakes, from a death as from a save. */
export function wakesAtUnderhalt(q: { stateOf(id: string): string; objectiveIndex(id: string): number }): boolean {
  return q.stateOf('mq13') === 'active' && q.objectiveIndex('mq13') <= 4;
}

/** On the ledge over Crowe's hall, looking down into it. */
export const CROWE_LEDGE = { x: 371.3, y: 32.25, z: 420.9, yaw: 1.53 } as const;

/** Whoever dies at Crowe wakes on that ledge: the nearest post is Underhalt's, and all his men between there and here stand again. */
export function wakesAtCrowe(q: { stateOf(id: string): string; objectiveIndex(id: string): number }, p: { x: number; y: number; z: number }): boolean {
  return q.stateOf('mq12') === 'active' && q.objectiveIndex('mq12') === 7 && p.y < 60 && Math.hypot(p.x - 393, p.z - 422) < 45;
}

/**
 * Where an NPC stands: their town spot, else around their POI. People who
 * share a POI (Candlewick) stand in a loose ring facing outward.
 */
export function npcSpot(npc: NpcDef, place: string, pois: (id: string) => Poi | undefined, sharing: readonly string[]): Spot | null {
  if (place === npc.poi && TOWN_SPOTS[npc.id]) return TOWN_SPOTS[npc.id]!;
  const s = SCRIPT_SPOTS[place];
  if (s) {
    const p = pois(s.poi);
    return p ? { x: p.x + s.dx, z: p.z + s.dz, y: s.y ?? p.y, yaw: s.yaw ?? Math.atan2(-s.dx, -s.dz) } : null;
  }
  const p = pois(place);
  if (!p) return null;
  const i = Math.max(0, sharing.indexOf(npc.id));
  const n = Math.max(1, sharing.length);
  const a = 0.6 + (i / n) * Math.PI * 2;
  const r = n > 1 ? 3.2 : 2.4;
  const dx = Math.cos(a) * r;
  const dz = Math.sin(a) * r;
  return { x: p.x + dx, z: p.z + dz, y: p.y, yaw: Math.atan2(dx, dz) };
}

/** Flag key that holds where a scripted NPC is (`npc:wen:captive` → flag `npc:wen` = 'captive'). */
export const npcFlag = (id: string) => `npc:${id}`;

/**
 * The place (POI id or SCRIPT_SPOTS key) an NPC stands right now. Wen Li is
 * Ma Hobb's captive in the Hanging Houses until mq09 frees her, then at
 * Candlewick; scripts `npc:wen:captive` / `npc:wen:candlewick` set the flag,
 * and the quest state decides when there is none.
 */
export function npcPlace(npc: NpcDef, flag: number | string | undefined, questState: (id: string) => string, siege = false): string {
  // Resolve from the current save on load and every quest revision, even with an old npc: flag.
  if (npc.id === 'june' || npc.id === 'kessler') return siege ? npc.id + '_inside' : npc.poi;
  if (npc.id === 'wen') {
    const f = typeof flag === 'string' ? flag : questState('mq09') === 'done' ? 'candlewick' : 'captive';
    // (cut loose, she does not wait behind the bars for the hand-in: Rosa has already seen her go by)
    if (f === 'captive' && questState('mq09') === 'ready') return 'candlewick';
    return f === 'captive' ? 'wen_cage' : f === 'candlewick' ? 'candlewick' : f;
  }
  // Amos is dead once Main Street has seen it, and Sam is nobody's to find until the cavern:
  // by the story's own state, so a save from before either of them was in the game reads right
  if (npc.id === 'amos' && questState('mq04') === 'done') return GONE;
  if (typeof flag === 'string' && flag) return flag;
  if (npc.id === 'amos' && questState('mq01') === 'done') return questState('mq02') === 'active' ? 'amos_fence' : 'amos_office';
  if (npc.id === 'sam') return questState('mq13') === 'done' ? 'sam_halt' : questState('mq12') === 'done' || questState('mq12') === 'ready' ? 'sam_platform' : GONE;
  return npc.poi;
}

// ------------------------------------------------------------------ scripts

/**
 * May this place be found (and so travelled to) yet? The Halt is where the
 * river leaves you in the opening, and it is one lift ride below town: until
 * the Long Drop is your job it is not a place you can go back to.
 */
export function findable(poiId: string, questState: (id: string) => string): boolean {
  if (poiId !== 'brasscap_halt') return true;
  const s = questState('mq06');
  return s === 'active' || s === 'ready' || s === 'done';
}

/** Script keys the world systems read back as flags (`script:<key>` = 1). */
export const RECORDED_SCRIPTS = ['happening:', 'duel:open:', 'queen:', 'train:', 'pumps:', 'mission:', 'houses:', 'thunder:', 'horse:granted', 'ending:roll', 'scene:', 'opening:', 'foreman:'] as const;

export function isRecordedScript(key: string): boolean {
  return RECORDED_SCRIPTS.some((p) => key.startsWith(p));
}

/** `npc:<id>:<place>` → [id, place]. */
export function parseNpcScript(key: string): [string, string] | null {
  const m = /^npc:([a-z0-9_]+):([a-z0-9_]+)$/.exec(key);
  return m ? [m[1]!, m[2]!] : null;
}

/**
 * What the RPG layer does with a `script` event (rpg.ts): an NPC move is kept
 * as `npc:<id>` = place, a recorded script as `script:<key>` = 1, anything
 * else is left to whoever listens. Says which it was ('npc' means people
 * need re-placing).
 */
export function recordWorldScript(st: { setFlag(key: string, value: number | string): void }, key: string): 'npc' | 'recorded' | null {
  const npc = parseNpcScript(key);
  if (npc) {
    st.setFlag(npcFlag(npc[0]), npc[1]);
    return 'npc';
  }
  if (isRecordedScript(key)) {
    st.setFlag(`script:${key}`, 1);
    return 'recorded';
  }
  return null;
}

// ------------------------------------------------------------------ discovery

/** Metres (horizontal) and vertical tolerance for finding a place. */
export const DISCOVER_RADIUS = 22;
export const DISCOVER_HEIGHT = 30;

export function inDiscoverRange(px: number, py: number, pz: number, x: number, y: number, z: number): boolean {
  const dx = px - x;
  const dz = pz - z;
  return dx * dx + dz * dz <= DISCOVER_RADIUS * DISCOVER_RADIUS && Math.abs(py - y) <= DISCOVER_HEIGHT;
}

/** Main Street, from its middle to the lift and the depot, metres. */
const STREET = { x: 228, z: 92, r: 75 } as const;

/** Discoveries worth a banner. Shops and trailheads only toast, and so does what stands in town: its own name has just been up (three cards came one after the other, one of them for the lift just ridden). */
export function discoveryBanner(poi: Pick<Poi, 'kind' | 'x' | 'z'>): boolean {
  return poi.kind !== 'shop' && poi.kind !== 'trailhead' && (poi.kind === 'mine' || Math.hypot(poi.x - STREET.x, poi.z - STREET.z) > STREET.r);
}

/**
 * Places found on one walk, said in one line: "Discovered: Telegraph Office,
 * Sheriff's Office and 2 more". A hitching post among them says what it is
 * for, the first time (`teach`).
 */
export function discoveryLine(found: readonly { name: string; post: boolean }[], teach: boolean): string {
  const names = found.map((f) => f.name);
  const list = names.length <= 3 ? names.slice(0, -1).join(', ') + (names.length > 1 ? ' and ' : '') + names[names.length - 1] : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
  const post = found.find((f) => f.post);
  return `Discovered: ${list}${post && teach ? `. ${names.length > 1 ? `${post.name} has a hitching post` : 'A hitching post'}: ride here from the map` : ''}`;
}

// ------------------------------------------------------------------ a talk holds

/** A talk holds the drifter where it began (the stick does nothing while the words are up). */
export const TALK = {
  /** Carried further than this from where it began (a blow, a platform, a horse), the talk is over. */
  slip: 2.5,
  /** And further than this from whoever they were talking to (who may have been moved by a script). */
  apart: 6.5,
} as const;

/**
 * Is a talk still on? It holds the drifter, so nothing he does ends it but the
 * words or the close button: what ends it here is the world carrying the two
 * apart, a blow landing, a fight starting close by, or death. (A talk box that
 * stayed up while its speaker was thirty metres off was the bug.)
 */
export function talkHolds(t: { moved: number; apart: number; hurt: boolean; fight: boolean; dead: boolean }): boolean {
  return !t.dead && !t.hurt && !t.fight && t.moved <= TALK.slip && t.apart <= TALK.apart;
}

/** Somebody who speaks: their feet; which way they look, if they do not turn to the drifter; and whether they sit or kneel. */
export interface Speaker {
  pos: P3;
  yaw?: number;
  low?: boolean;
  /** Turn them this way at once, as the picture is cut to them (whoever can turn). */
  turn?: (yaw: number) => void;
}

/**
 * The picture of a talk, one rule for everybody the drifter can speak with: the lens is laid before the speaker's face,
 * and the director goes round it until nothing is before that face, not the drifter either (director.ts `pickFace`).
 * Whoever turns to the drifter is seen from there. One who does not is seen from before them, off the side away from
 * the drifter (a drifter behind them has it on their own side, or they would look over a shoulder). `at` is the face: keep it.
 */
export function talkShot(who: Speaker, me: { x: number; z: number }, at: P3): Shot {
  const him = who.pos;
  const [dx, dz] = [me.x - him.x, me.z - him.z];
  at.x = him.x;
  at.y = him.y + (who.low ? 1.1 : 1.5);
  at.z = him.z;
  const look = { rank: 'talk', subject: at, aimTall: -0.23, fov: 34, fovTall: 54 } as const;
  if (who.yaw === undefined) return { ...look, facing: Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, dz) : 0, dist: Math.max(1.55, Math.min(1.9, Math.hypot(dx, dz) + 0.2)), height: 0.1, side: 0.2 };
  const [s, c] = [Math.sin(who.yaw), Math.cos(who.yaw)];
  const away = (dx * c - dz * s >= 0 ? -1 : 1) * (dx * s + dz * c < -0.5 ? -1 : 1);
  return { ...look, facing: who.yaw, dist: 1.68, height: 0.12, side: away * (who.low ? 0.34 : 0.2), beside: who.low };
}

/** How far to the drifter's side of the lens one looks who speaks, radians: with the drifter out of the picture, and in it. And how far a head turns on its shoulders. */
export const GAZE = { out: 0.15, both: 0.35, neck: 1.1 } as const;

/**
 * Which way they look who speak to the drifter: the drifter is where the picture has them, by the lens and a little to
 * their own side of it. (They looked to where the drifter stood: with the lens gone round a post that was out of the
 * picture, and one saw an ear.) `at` is who speaks, `me` the drifter, `eye` the lens, `out`: the drifter is not in the picture.
 */
export function gazeYaw(at: { x: number; z: number }, me: { x: number; z: number }, eye: { x: number; z: number }, out: boolean): number {
  const lens = Math.atan2(eye.x - at.x, eye.z - at.z);
  const off = Math.atan2(me.x - at.x, me.z - at.z) - lens;
  const most = out ? GAZE.out : GAZE.both;
  return lens + Math.max(-most, Math.min(most, Math.atan2(Math.sin(off), Math.cos(off))));
}
/** The turn of a head, from a body that looks toward `yaw`, to look toward `to`. */
export const neckTurn = (yaw: number, to: number): number => Math.max(-GAZE.neck, Math.min(GAZE.neck, Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw))));

interface P3 {
  x: number;
  y: number;
  z: number;
}

/** Which way one looks who wakes at `me` with the next thing to do at `to`: toward it, or as near to that as leaves the lens room behind them. Null: they are there already. */
export function wakeYaw(me: { x: number; z: number }, to: { x: number; z: number }, room: (yaw: number) => boolean): number | null {
  const [dx, dz] = [to.x - me.x, to.z - me.z];
  if (Math.hypot(dx, dz) < 3) return null;
  const yaw = Math.atan2(dx, dz);
  return yaw + ([0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05].find((a) => room(yaw + a)) ?? 0);
}
