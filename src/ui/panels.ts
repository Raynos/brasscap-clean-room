// Menu panels: saddlebags, character, journal, map, shop, dialogue and pause.
// DOM + CSS only (panels.css). One sheet element is re-filled per panel; the
// dialogue is a separate bottom sheet over the game. #ui's layout class
// (portrait | landscape | desktop) decides the arrangement.

import { stepsShown } from './quest-steps';
import './panels.css';
import './signs.css';
import './paper.css';
import './talk.css';
import './trade.css';
import { paintUnseen } from './first-paint';
import { artFor, loadItemArt, painting, receipt } from './item-art';
import './bugle.css';
import { BUGLE, cutUrl, issues } from '../game/extras/editions';
import './timetable.css';
import { dailyNotice } from './notices';
import { hintDevice } from './hint-device';
import { PanelFocus } from './panel-focus';
import { WantsPanel } from './wants-panel';
import { inOrder } from '../game/data/counter';
import { inTrunk, stow, stowable, trunkRoom, trunkUsed, unstow } from '../game/data/trunk';
import { GunGuide } from './gun-guide';
import { bus } from '../core/events';
import { railMask } from '../game/extras/rail-sites';
import { accessible, directions, loadRoutes } from './map/directions';
import { doorway, LAYERS, lookouts, northScale, placeLevel, type Layer } from './map/survey';
import type { RouteMap } from './map/route';
import { TrailMarker, type Aim } from './map/marker';
import { liftWalk } from './map/long-drop';
import { PAYROLL, type Payroll } from '../game/extras/payroll';
import { PORTRAITS } from '../world/props/portraits';
import { buyCarStage, CAR_STAGES, railwayCarStage } from '../game/extras/car';
import { buyFit, FITS, fitName, fittings, fittedGun, nameOf } from '../game/extras/fittings';
import { formatClock } from '../game/extras/logic';
import type { AnyItemDef, GearDef, ItemDef, WeaponClass, WeaponDef } from '../game/defs';
import { tackOf } from '../game/data/tack';
import { stageOf } from '../game/data/town-stages';
import { BAG_UPGRADE_SLOTS, getDef, getNpc, getShop, getSkill, RARITY_COLOR, RARITY_NAME } from '../game/data';
import { sheets } from '../game/data/doors';
import type { Conversation, IQuestLog, QuestView, Waypoint } from '../game/quests/types';
import { armorReduction, weaponBaseHit, weaponDps } from '../game/rules/combat';
import { roomless, slotsFor, type EquipSlot } from '../game/rules/inventory';
import { levelColor, type LevelColor } from '../game/rules/leveling';
import type { PlayerState } from '../game/rules/player-state';
import { buy, sell, sellValue, shopStock } from '../game/rules/shop';
import { defaultSettings, input, type Device } from '../input';
import { QUICK, type ChatLog, type ChatTab } from '../game/rpg/chat-logic';
import { POIS, type PoiKind } from '../world/pois';
import { icon } from './icons';
import { activitiesAt, buildPins, type MapPin } from './mappins';
import { buildMarks, MapRenderer, poiGlyph, ZONE_M, type MapMark, type MapView } from './minimap';
import { buildRecords, playTime, trackRecords, type RecordSection, type RecordsView } from './records';

/** The word for pressing on screen, in the device in hand's terms. */
function tapWord(root: HTMLElement): string {
  const d = hintDevice(input.device, root);
  return d === 'touch' ? 'Tap' : d === 'pad' ? 'Press A' : 'Click';
}

function woodcut(id: string): string {
  const faces = PORTRAITS[id];
  if (!faces) return icon('hat');
  const cuts = faces.map(i => `<i style="background-position:${i % 4 * 100 / 3}% ${(i >> 2) * 100 / 3}%"></i>`).join('');
  return `<div class="woodcut" aria-hidden="true">${icon('hat')}${cuts}</div>`;
}

function stockSummary(def: AnyItemDef, st: PlayerState): string {
  const slot = targetSlot(def, st);
  return slot ? headline(def, slot, st) || typeLine(def) : typeLine(def);
}

export type PanelName = 'map' | 'bags' | 'quests' | 'character' | 'chat' | 'pause';
type Mode = PanelName | 'shop';
/** A shop of one's own: the sheet of a shop, and nothing is paid. */
const TRUNK = 'trunk';

export interface PanelDeps {
  payroll?: () => Payroll;
  requestSave?: () => void;
  /** hud.panels */
  root: HTMLElement;
  state: PlayerState;
  quests: IQuestLog;
  terrain: { heightAt(x: number, z: number): number };
  locomotive?: () => MapView['locomotive'];
  player: { pos: { x: number; y: number; z: number }; yaw: number };
  /** Called when any panel opens/closes so the game can pause. */
  onOpenChange(open: boolean): void;
  /** Fast-travel to a discovered hitching-post POI. */
  travel(poiId: string): void;
  /** ui_click, ui_open, ui_close, ui_equip, ui_error, coin */
  play(sfx: string): void;
  /** Volume sliders, each 0..1. Called on change and once at start if saved settings exist. */
  onFps?: (on: boolean) => void;
  onVolume?: (master: number, music: number, sfx: number, voice: number) => void;
  /** Say a script line (its number) as it comes up in a talk, or hush (null). */
  say?: (id: string | null, words?: { who: string; text: string }) => void;
  /** Who made the voices, under the sound settings. */
  voiceCredit?: string;
  /** And the music (its licence asks for it: docs/v3/build/licences.md). */
  musicCredit?: string;
  /** "Save & Quit to title". Defaults to location.reload(). */
  quit?: () => string | void;
  /** "Unstuck": the nearest open ground, or pressed again soon after, the hitching post (game/unstuck.ts). */
  unstuck?: () => void;
  /** The chat log (src/game/rpg/chat.ts). */
  chat?: ChatDeps;
}

/** What the chat panel reads and does. */
export interface ChatDeps {
  readonly log: ChatLog;
  /** Bumped on every new line. */
  readonly revision: number;
  quick(id: string): void;
  setOpen(on: boolean): void;
}

// ------------------------------------------------------------------ names

const REGION: Record<string, [string, string]> = {
  brasscap: ['Brasscap', 'Safe'],
  stage_road: ['The Stage Road', 'Lv 1–3'],
  telegraph_hill: ['Telegraph Hill', 'Lv 1–3'],
  needles: ['The Needles', 'Lv 4–6'],
  lazy_k: ['Lazy K Range', 'Lv 4–6'],
  boot_hill: ['Boot Hill', 'Lv 4–6'],
  mission: ['Mission of the Brass Bell', 'Lv 7–9'],
  draw: ['Stagecoach Draw', 'Lv 7–9'],
  gulch: ['Rattlesnake Gulch', 'Lv 7–9'],
  perdition: ['Perdition', 'Lv 7–9'],
  high_rim: ['The High Rim', 'Lv 7–9'],
  sorrow: ['The Sorrow', 'Lv 10–12'],
  hanging_houses: ['The Hanging Houses', 'Lv 10–12'],
  consolidated: ['Consolidated Workings', 'Lv 13–15'],
  hollow: ['The Hollow', 'Lv 13–15'],
  underhalt: ['Underhalt', 'Lv 16–18'],
  deep_workings: ['The Deep Workings', 'Lv 16–18'],
  mother_lode: ['The Mother Lode', 'Lv 16–18'],
};

const POI_KIND: Record<PoiKind, string> = {
  town: 'Town',
  trailhead: 'Trailhead',
  shop: 'Business',
  landmark: 'Landmark',
  camp: 'Camp',
  dungeon: 'Dungeon',
  mine: 'Mine',
  vista: 'Vista',
  ride: 'Ride',
  activity: 'Activity',
  travel: 'Hitching Post',
};

const SLOT_NAME: Record<EquipSlot, string> = {
  melee: 'Melee',
  ranged: 'Ranged I',
  ranged2: 'Ranged II',
  thrown: 'Thrown',
  tool: 'Lariat',
  hat: 'Hat',
  coat: 'Coat',
  boots: 'Boots',
  charm: 'Charm',
};
const SLOT_GLYPH: Record<EquipSlot, string> = {
  melee: 'melee',
  ranged: 'ranged',
  ranged2: 'rifle',
  thrown: 'dynamite',
  tool: 'lariat',
  hat: 'hat',
  coat: 'coat',
  boots: 'boots',
  charm: 'charm',
};

const CLASS_NAME: Record<WeaponClass, string> = {
  knife: 'Knife',
  sabre: 'Sabre',
  pick: 'Pick',
  maul: 'Maul',
  hatchet: 'Hatchet',
  revolvers: 'Revolvers',
  lever: 'Lever-Action',
  coachgun: 'Coach Gun',
  buffalo: 'Buffalo Rifle',
  dynamite: 'Dynamite',
  lariat: 'Lariat',
};
const CLASS_GLYPH: Record<WeaponClass, string> = {
  knife: 'knife',
  sabre: 'melee',
  pick: 'pick',
  maul: 'maul',
  hatchet: 'hatchet',
  revolvers: 'ranged',
  lever: 'rifle',
  coachgun: 'shotgun',
  buffalo: 'rifle',
  dynamite: 'dynamite',
  lariat: 'lariat',
};
const ITEM_KIND: Record<ItemDef['kind'], string> = {
  consumable: 'Consumable',
  ammo: 'Explosive',
  material: 'Trade Good',
  junk: 'Curio',
  quest: 'Quest Item',
  collectible: 'Collectible',
};
const LEVEL_COLOR: Record<LevelColor, string> = {
  grey: '#a39a8c',
  green: '#86c46a',
  yellow: '#f4d03e',
  orange: '#f08a3a',
  red: '#ea4d3c',
};
const QUEST_KIND: Record<QuestView['kind'], string> = {
  main: 'Main Story',
  side: 'Side Job',
  bounty: 'Bounty',
  activity: 'Pastime',
};

const QUEST_GROUP: Record<QuestView['kind'], string> = {
  main: 'Main Story',
  side: 'Side Jobs',
  bounty: 'Bounties',
  activity: 'Pastimes',
};

const NAV: { id: PanelName; ic: string; label: string; key: string }[] = [
  { id: 'map', ic: 'map', label: 'Map', key: 'M' },
  { id: 'quests', ic: 'quests', label: 'Journal', key: 'J' },
  { id: 'bags', ic: 'bags', label: 'Bags', key: 'B' },
  { id: 'character', ic: 'character', label: 'Rider', key: 'K' },
  { id: 'chat', ic: 'chat', label: 'Talk', key: 'L' },
  { id: 'pause', ic: 'gear', label: 'System', key: 'Esc' },
];

// ------------------------------------------------------------------ helpers

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESC[c]!);
}

function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function coin(n: number, cls = ''): string {
  return `<span class="cn ${cls}">${icon('cash')}<b>${fmtInt(n)}</b></span>`;
}

function hexA(hex: string, a: number): string {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
}

function rarityVars(def: AnyItemDef): string {
  const c = RARITY_COLOR[def.rarity];
  return `--rc:${c};--rb:${hexA(c, 0.26)}`;
}

/** Which glyph stands for an item. */
export function itemGlyph(def: AnyItemDef): string {
  if (def.type === 'weapon') return CLASS_GLYPH[def.cls];
  if (def.type === 'gear') return def.slot;
  const k = def.icon;
  if (k === 'saddlebag') return 'bags';
  if (/^(tonic|whiskey|oil)/.test(k)) return 'bottle';
  if (/^(jerky|beans|peaches)/.test(k)) return 'can';
  if (/^coffee/.test(k)) return 'mug';
  if (/^(pelt|snakeskin|wing|carapace|scale$)/.test(k)) return 'hide';
  if (k === 'feather') return 'feather';
  if (/^(stinger|tooth)/.test(k)) return 'tooth';
  if (/^(tin|cap_blast|nugget|ore|scale_silver|spoor)/.test(k)) return 'nugget';
  if (/^(cards|watch|locket)/.test(k)) return 'watch';
  if (k === 'badge') return 'star';
  if (/^(deed|ledger|map|poster|novel)/.test(k)) return 'scroll';
  if (/^(key|token|valve)/.test(k)) return 'key';
  if (k === 'spectacles') return 'eye';
  if (k === 'brass_cap') return 'coin';
  switch (def.kind) {
    case 'ammo':
      return 'dynamite';
    case 'consumable':
      return 'bottle';
    case 'material':
      return 'hide';
    case 'quest':
      return 'scroll';
    case 'collectible':
      return 'star';
    default:
      return 'watch';
  }
}

function reqLevel(def: AnyItemDef): number {
  return def.type === 'item' ? 0 : def.reqLevel;
}

function typeLine(def: AnyItemDef): string {
  const r = RARITY_NAME[def.rarity];
  if (def.type === 'weapon') return `${r} ${CLASS_NAME[def.cls]}`;
  if (def.type === 'gear') return `${r} ${SLOT_NAME[def.slot]}`;
  return `${r} ${ITEM_KIND[def.kind]}`;
}

/** A rarity-coloured item tile. */
function tile(def: AnyItemDef, opts: { count?: number; level?: number; cls?: string; tag?: string } = {}): string {
  const lock = opts.level !== undefined && reqLevel(def) > opts.level;
  const n = opts.count && opts.count > 1 ? `<span class="n">${opts.count}</span>` : '';
  return `<span class="it ${opts.cls ?? ''} ${lock ? 'lock' : ''} q-${def.rarity}" style="${rarityVars(def)}">${painting(artFor(def))}${icon(itemGlyph(def))}${n}${
    lock ? `<i class="lk">${icon('lock')}</i>` : ''
  }</span>`;
}

// ------------------------------------------------------------------ stats

type Fmt = 'int' | 'pct' | 'dec1' | 's' | 'm' | 'rpm';
interface Stat {
  k: string;
  label: string;
  v: number;
  fmt: Fmt;
  display?: string;
  /** 1 = more is better, -1 = less is better, 0 = neutral. */
  dir: 1 | -1 | 0;
}

function fmtStat(v: number, f: Fmt, sign = false): string {
  const sg = sign && v > 0 ? '+' : v < 0 ? '−' : '';
  const a = Math.abs(v);
  switch (f) {
    case 'pct':
      return `${sg}${(a * 100).toFixed(a < 0.1 && Math.round(a * 1000) % 10 !== 0 ? 1 : 0)}%`;
    case 'dec1':
      return `${sg}${a.toFixed(1)}`;
    case 's':
      return `${sg}${a.toFixed(1)} s`;
    case 'm':
      return `${sg}${Number.isInteger(Math.round(a * 10) / 10) ? Math.round(a) : a.toFixed(1)} m`;
    case 'rpm':
      return `${sg}${Math.round(a)} rpm`;
    default:
      return `${sg}${fmtInt(a)}`;
  }
}

function weaponStats(w: WeaponDef, st: PlayerState): Stat[] {
  if (!fittings(w)) w = fittedGun(w, st.save)!;
  const out: Stat[] = [];
  const lvl = st.level;
  const melee = w.slot === 'melee';
  const ranged = w.slot === 'ranged';
  const hit = weaponBaseHit(w, lvl, st.power);
  // per shot, so a scattergun compares fairly with a revolver
  const count = w.cls === 'coachgun' ? (w.pellets ?? 1) : 1;
  out.push({ k: 'dmg', label: 'Damage', v: Math.round(hit * count), fmt: 'int', dir: 1,
    display: count > 1 ? `${Math.round(hit)} × ${count}` : undefined });
  if (melee || ranged) out.push({ k: 'dps', label: 'Damage / sec', v: Math.round(weaponDps(w, lvl, st.power)), fmt: 'int', dir: 1 });
  if (w.critChance > 0) out.push({ k: 'crit', label: 'Crit chance', v: w.critChance, fmt: 'pct', dir: 1 });
  if (w.rpm) out.push({ k: 'rpm', label: 'Fire rate', v: w.rpm, fmt: 'rpm', dir: 1 });
  if (w.mag) out.push({ k: 'mag', label: 'Rounds', v: w.mag, fmt: 'int', dir: 1 });
  if (w.reload) out.push({ k: 'reload', label: 'Reload', v: w.reload, fmt: 's', dir: -1 });
  if (w.reach && (melee || w.slot === 'tool')) out.push({ k: 'reach', label: 'Reach', v: w.reach, fmt: 'm', dir: 1 });
  if (w.falloff && ranged) out.push({ k: 'range', label: 'Range', v: w.falloff[0], fmt: 'm', dir: 1 });
  if (w.radius) out.push({ k: 'radius', label: 'Blast radius', v: w.radius, fmt: 'm', dir: 1 });
  if (w.fuse) out.push({ k: 'fuse', label: 'Fuse', v: w.fuse, fmt: 's', dir: -1 });
  return out;
}

function gearStats(g: GearDef): Stat[] {
  const out: Stat[] = [];
  if (g.armor) out.push({ k: 'armor', label: 'Armour', v: g.armor, fmt: 'int', dir: 1 });
  if (g.maxHp) out.push({ k: 'maxHp', label: 'Health', v: g.maxHp, fmt: 'int', dir: 1 });
  if (g.maxStamina) out.push({ k: 'maxStamina', label: 'Stamina', v: g.maxStamina, fmt: 'int', dir: 1 });
  if (g.power) out.push({ k: 'power', label: 'Power', v: g.power, fmt: 'pct', dir: 1 });
  if (g.crit) out.push({ k: 'crit', label: 'Crit chance', v: g.crit, fmt: 'pct', dir: 1 });
  if (g.moveSpeed) out.push({ k: 'moveSpeed', label: 'Move speed', v: g.moveSpeed, fmt: 'pct', dir: 1 });
  if (g.reloadSpeed) out.push({ k: 'reloadSpeed', label: 'Reload speed', v: g.reloadSpeed, fmt: 'pct', dir: 1 });
  return out;
}

function statsOf(def: AnyItemDef, st: PlayerState): Stat[] {
  if (def.type === 'weapon') return weaponStats(def, st);
  if (def.type === 'gear') return gearStats(def);
  return [];
}

function effectLines(d: ItemDef): string[] {
  const out: string[] = [];
  if (d.heal) out.push(`Restores <b>${d.heal}</b> health at once`);
  if (d.healOverTime) out.push(`Restores <b>${d.healOverTime.amount}</b> health over ${d.healOverTime.seconds} s`);
  if (d.stamina) out.push(`Restores <b>${d.stamina}</b> stamina`);
  if (d.buff) {
    const n = d.buff.stat === 'armor' ? `${d.buff.amount}` : `${Math.round(d.buff.amount * 100)}%`;
    const what = { power: 'power', armor: 'armour', moveSpeed: 'move speed', crit: 'crit chance' }[d.buff.stat];
    out.push(`<b>+${n}</b> ${what} for ${d.buff.seconds} s`);
  }
  const bag = BAG_UPGRADE_SLOTS[d.id];
  if (bag) out.push(`Adds <b>${bag}</b> saddlebag slots`);
  if (tackOf(d.id)) out.push('Worn by the mare, for all to see');
  if (d.cooldown) out.push(`Cooldown ${d.cooldown} s`);
  return out;
}

/** The slot an item would go to, and what is there now. */
function targetSlot(def: AnyItemDef, st: PlayerState): EquipSlot | null {
  const slots = slotsFor(def);
  if (!slots.length) return null;
  for (const s of slots) if (!st.save.equipped[s]) return s;
  return slots[0]!;
}

/** Headline delta of `def` against what is in `slot` (for compact rows). */
function headline(def: AnyItemDef, slot: EquipSlot, st: PlayerState): string {
  const curId = st.save.equipped[slot];
  const cur = curId ? getDef(curId) : undefined;
  const a = statsOf(def, st);
  const b = cur ? statsOf(cur, st) : [];
  const key = def.type === 'weapon' ? (a.find((s) => s.k === 'dps') ? 'dps' : 'dmg') : a[0]?.k;
  if (!key) return '';
  const sa = a.find((s) => s.k === key);
  if (!sa) return '';
  const sb = b.find((s) => s.k === key);
  const d = sa.v - (sb?.v ?? 0);
  const cls = Math.abs(d) < 1e-6 ? 'eq' : d * (sa.dir || 1) > 0 ? 'up' : 'dn';
  return `<em class="dl ${cls}">${esc(sa.label)} ${Math.abs(d) < 1e-6 ? '=' : fmtStat(d, sa.fmt, true)}</em>`;
}

// ------------------------------------------------------------------ settings persistence

interface Prefs {
  look: number;
  mouse: number;
  invertY: boolean;
  gyro: boolean;
  fps: boolean;
  master: number;
  music: number;
  sfx: number;
  voice: number;
}
const PREFS_KEY = 'brasscap.prefs';

function loadPrefs(): { prefs: Prefs; saved: boolean } {
  const prefs: Prefs = { look: 1, mouse: 1, invertY: input.settings.invertY, gyro: input.settings.gyro, fps: true, master: 0.8, music: 0.6, sfx: 0.9, voice: 1 };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      Object.assign(prefs, JSON.parse(raw));
      return { prefs, saved: true };
    }
  } catch {
    /* private mode */
  }
  return { prefs, saved: false };
}

// ------------------------------------------------------------------ dialogue steps

type Step = { k: 'line'; who: string; text: string; id?: string } | { k: 'reward'; q: QuestView } | { k: 'offer'; q: QuestView };

interface Aside {
  name: string;
  choices: { label: string; choose(): void }[];
}

interface Talk {
  aside?: Aside;
  conv: Conversation;
  done: () => void;
  steps: Step[];
  i: number;
  shown: number;
  t: number;
  choice: string | null;
}

// ------------------------------------------------------------------ panels

export class Panels {
  readonly map: MapRenderer;
  private deps: PanelDeps;
  private root: HTMLElement;
  private ui: HTMLElement;
  private sheet: HTMLElement;
  private head: HTMLElement;
  private nav: HTMLElement;
  private tabs: HTMLElement;
  private body: HTMLElement;
  private snack: HTMLElement;
  private modal: HTMLElement;
  private modalOk: (() => void) | null = null;
  private dlgEl: HTMLElement;
  private catchEl: HTMLElement;

  private mode: Mode | null = null;
  private wasOpen = false;
  private dirty = false;
  private qRev = -1;
  private renderToken = 0;

  // per-panel state
  private selBag = -1;
  private selSlot: EquipSlot | null = null;
  private tryOn: string | null = null;
  riderCanvas?: HTMLCanvasElement;
  private cTab: 'gear' | 'skills' | 'records' = 'gear';
  private selRec: RecordSection | null = null;
  private qTab: 'active' | 'available' | 'done' | 'saving' = 'active';
  private readonly wants: WantsPanel;
  private edition = -1;
  private chatTab: ChatTab = 'talk';
  private chatRev = -1;
  private chatOn = false;
  private selQuest: string | null = null;
  private shop: { id: string; npc: string; tab: 'buy' | 'sell' | 'fit'; sel: string | null } = { id: '', npc: '', tab: 'buy', sel: null };
  private qty = 1;
  private compareSlot: EquipSlot | null = null;
  private heldPointer: number | null = null;
  private pausePage: 'settings' | 'controls' | null = null;
  private ctlDevice: Device = 'touch';
  private prefs: Prefs;

  // map
  private mapEl: HTMLElement;
  private mapCanvas: HTMLCanvasElement;
  private mapCtx: CanvasRenderingContext2D;
  private mapW = 0;
  private mapH = 0;
  private mapDirty = true;
  private mapFit = true;
  private routes?: RouteMap;
  private routeRequest = false;
  private surveyFailed = false;
  private marker?: TrailMarker;
  private liveMark?: Waypoint;
  private markAge = 0;
  private readonly guided: Waypoint[] = [];
  walkingAim?: Aim;
  private legend = false;
  private selPoi: string | null = null;
  private view: MapView;
  private marks: MapMark[] = [];
  private marksN = -1;
  private railOpen = 0;
  private wps: Waypoint[] = [];
  private wpRev = -1;
  private pins: MapPin[] = [];
  /** Finds, places and level when the pins were last built (-1 = build them). */
  private pinsN = -1;
  private ptrs = new Map<number, { x: number; y: number }>();
  private gest = { d0: 0, s0: 1, mx: 0, my: 0, wx: 0, wz: 0, moved: 0, t0: 0 };

  // dialogue
  private talk: Talk | null = null;
  private payrollSheet = false;
  private cueSeen = false;
  private readonly focus: PanelFocus;

  private readonly offs: (() => void)[] = [];
  private readonly gone = new AbortController();

  constructor(deps: PanelDeps) {
    const { signal } = this.gone;
    this.deps = deps;
    this.root = deps.root;
    this.wants = new WantsPanel({
      state: deps.state,
      play: (sfx) => deps.play(sfx),
      flash: (text, bad) => this.flash(text, bad),
      confirm: (title, text, ok, fn) => this.confirm(title, text, ok, fn),
      render: () => (this.talk && !this.mode ? this.showStep() : this.render(false)),
      clear: () => (this.shop.sel = null),
      save: () => deps.requestSave?.(),
    });
    this.ui = (deps.root.closest('#ui') as HTMLElement | null) ?? deps.root;
    this.map = new MapRenderer(deps.terrain);
    this.offs.push(bus.on('poi:discovered', ({ poiId }) => this.map.survey.found(poiId)));
    this.root.classList.add('pn');
    const query = new URLSearchParams(location.search);
    const trim = query.get('trim');
    this.root.classList.toggle('pine', trim === 'teal');
    this.root.classList.toggle('paper', query.has('paper') || (trim !== 'red' && trim !== 'teal'));

    const lp = loadPrefs();
    this.prefs = lp.prefs;
    this.applyPrefs(lp.saved);
    this.ctlDevice = hintDevice(input.device, this.ui);
    this.offs.push(trackRecords(deps.state));

    this.root.insertAdjacentHTML(
      'beforeend',
      `<div class="pn-scrim" data-act="close"></div>
      <section class="pn-sheet" role="dialog" aria-labelledby="pn-title" aria-modal="true">
        <div class="pn-bar"></div>
        <header class="pn-head"><h2 id="pn-title" class="pn-title"></h2><p class="pn-sub"></p></header>
        <nav class="pn-nav"></nav>
        <button type="button" class="pn-x" data-act="close" aria-label="Close">${icon('close')}<kbd>Esc</kbd></button>
        <div class="pn-tabs"></div>
        <div class="pn-body"></div>
      </section>
      <div class="pn-dlg-catch" data-act="dlgnext"></div>
      <section class="pn-dlg" data-act="dlgnext" aria-live="polite"></section>
      <div class="pn-modal" data-act="mcancel"><div class="pm-card" role="alertdialog" data-act="noop"><h3></h3><p></p><div class="pm-acts"><button type="button" class="pb" data-act="mcancel">Cancel</button><button type="button" class="pb pri" data-act="mok">OK</button></div></div></div>
      <div class="pn-snack" role="status"></div>`,
    );
    const q = <T extends HTMLElement>(s: string) => this.root.querySelector(s) as T;
    this.sheet = q('.pn-sheet');
    this.head = q('.pn-head');
    this.nav = q('.pn-nav');
    this.tabs = q('.pn-tabs');
    this.body = q('.pn-body');
    this.snack = q('.pn-snack');
    this.modal = q('.pn-modal');
    this.dlgEl = q('.pn-dlg');
    this.catchEl = q('.pn-dlg-catch');
    this.focus = new PanelFocus(this.root, () => {
      if (this.modal.classList.contains('on')) return this.modal;
      if (this.talk) return this.dlgEl;
      if (this.mode && this.layout() === 'portrait' && this.hasSelection()) return this.body.querySelector('.pn-detail');
      return this.mode ? this.sheet : null;
    }, signal);
    this.nav.innerHTML = NAV.map(
      (n) => `<button type="button" class="nv nv-${n.id}" data-act="nav" data-arg="${n.id}">${icon(n.ic)}<span>${n.label}</span><kbd>${n.key}</kbd></button>`,
    ).join('');

    // map view (kept alive across renders so the canvas and its gestures persist)
    this.mapEl = document.createElement('div');
    this.mapEl.className = 'mp-view';
    this.mapEl.innerHTML = `<canvas></canvas>
      <div class="mp-levels" role="group" aria-label="Height">${LAYERS.map(l => `<button type="button" data-act="layer" data-arg="${l}" aria-pressed="${l === 'All'}">${l}</button>`).join('')}</div>
      <div class="mp-ctl"><button type="button" class="mb" data-act="zin" aria-label="Zoom in">${icon('plus')}</button><button type="button" class="mb" data-act="zout" aria-label="Zoom out">${icon('minus')}</button><button type="button" class="mb" data-act="recenter" aria-label="Centre on me">${icon('compass')}</button></div>
      <button type="button" class="mp-legbtn" data-act="legend">${icon('quests')}<span>Legend</span></button>
      <div class="mp-leg"></div>
      <p class="mp-hint"><kbd>Wheel</kbd> zoom · <kbd>Drag</kbd> pan · <kbd>Click</kbd> a place</p>`;
    this.mapCanvas = this.mapEl.querySelector('canvas')!;
    this.mapCtx = this.mapCanvas.getContext('2d')!;
    const p = deps.player;
    this.view = { cx: p.pos.x, cz: p.pos.z, scale: 1, dpr: 1, player: p, pois: this.marks, waypoints: this.wps, pins: this.pins, selected: null, corner: { w: 64, h: 170 } };
    this.bindMap();
    // (the sheet's two pictures are fetched and cut out in a quiet moment, not when it is first opened)
    const fetchSheet = (): void => { if (!this.gone.signal.aborted) this.map.survey.load(() => { this.mapDirty = true; }); };
    setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(fetchSheet, { timeout: 5000 }) : fetchSheet()), 9000);

    // A chat or inventory event must never replace a button between
    // pointerdown and click. Release before click, after this event task.
    this.root.addEventListener('pointerdown', e => {
      if (e.isPrimary) this.heldPointer = e.pointerId;
    });
    const release = (e: PointerEvent) => {
      if (e.pointerId === this.heldPointer) this.heldPointer = null;
    };
    window.addEventListener('pointerup', release, { signal });
    window.addEventListener('pointercancel', release, { signal });
    window.addEventListener('blur', () => { this.heldPointer = null; }, { signal });
    window.addEventListener('resize', () => {
      // The portrait changes columns, and the wide pause page has a
      // second pane. Rebuild once on rotation, after HUD.layout has run.
      if (this.mode === 'character' || this.mode === 'pause') this.dirty = true;
    }, { signal });
    this.root.addEventListener('click', this.onClick);
    this.root.addEventListener('pointerdown', this.onSliderDown);
    this.root.addEventListener('keydown', this.onKey);
    // iOS only shows :active when a touch listener exists up the tree.
    this.root.addEventListener('touchstart', () => {}, { passive: true });

    const touch = () => (this.dirty = true);
    for (const ev of ['item:gained', 'item:lost', 'item:equipped', 'item:used', 'money:changed', 'xp:gained', 'player:levelup', 'poi:discovered', 'quest:accepted', 'quest:progress', 'quest:completed'] as const) {
      this.offs.push(bus.on(ev, touch));
    }
  }

  // ================================================================== public

  private painted = false;

  /** Somebody walks up to a counter, or to the trunk: its sheet is painted once, unseen, so that opening it holds nothing up. Once is enough for all of them. */
  prepare(shopId: string, npcId: string): void {
    if (this.painted || this.wasOpen || this.isOpen) return;
    this.painted = true;
    loadItemArt(this.ui);
    const copy = this.root.cloneNode(true) as HTMLElement;
    const put = (at: string, html: string): void => void (copy.querySelector(at)!.innerHTML = html);
    const was = [this.mode, this.shop, this.qty] as const;
    // (what it would say with the first thing picked; all in this one breath, so nobody finds it half open)
    [this.mode, this.shop, this.qty] = ['shop', { id: shopId, npc: npcId, tab: 'sell', sel: '0' }, 1];
    try {
      put('.pn-tabs', this.tabsHtml([['buy', 'Buy', -1], ['sell', 'Sell', -1]], 'sell'));
      put('.pn-title', 'Brasscap');
      put('.pn-sub', 'Brasscap');
      put('.pn-body', this.shopHtml());
    } finally {
      [this.mode, this.shop, this.qty] = was;
    }
    (copy.querySelector('.pn-sheet') as HTMLElement).dataset.panel = 'shop';
    copy.querySelector('.pn-sheet')!.classList.add('nonav');
    copy.querySelector('.pn-split')?.classList.add('sel');
    copy.querySelector('.pn-modal')!.classList.add('on');
    copy.classList.add('open', 'at-once');
    void paintUnseen(copy, this.root, () => this.isOpen).catch((e) => console.warn('panels: not painted ahead', e));
  }

  /** The shop whose counter is being looked at. */
  get atShop(): string | null {
    return this.mode === 'shop' ? this.shop.id : null;
  }

  get isOpen(): boolean {
    return this.mode !== null || this.talk !== null;
  }

  /** Which panel is up ('shop' for a store), or null. */
  get current(): Mode | null {
    return this.mode;
  }

  /** A job is on the table: offered, or handed in with its pay to choose. The world waits for the answer. */
  get asking(): boolean {
    const k = this.talk?.steps[this.talk.i]?.k;
    return k === 'offer' || k === 'reward';
  }

  /** A scene has the input: its pause menu may open, and nothing else (whoever asks: a key, a tab, a hitching post). */
  private mayOpen(name: PanelName): boolean {
    if (input.heldBy('sheet') || input.heldBy('title')) return false;
    return name === 'pause' || !input.heldBy('scene');
  }

  open(name: PanelName): void {
    if (this.talk || !this.mayOpen(name)) return;
    const was = this.mode;
    if (was === name) return;
    this.mode = name;
    this.resetTransient();
    if (name === 'map') {
      // Opening the sheet teaches the lesson, even before the coach speaks.
      if (!this.deps.state.getFlag('coach:map')) this.deps.state.setFlag('coach:map', 1);
      this.view.layer = 'All';
      this.map.survey.unfold();
      this.map.survey.load(() => { this.mapDirty = true; });
      this.requestRoutes();
      this.mapFit = true;
      this.pinsN = -1;
      this.mapDirty = true;
    }
    // the controls page opens on the device in hand
    if (name === 'pause') this.ctlDevice = hintDevice(input.device, this.ui);
    this.show(was === null);
  }

  /**
   * Every sheet painted once, unseen, for sheets-on-title.ts: held halfway in for a moment, and then all the way, as it
   * will be. Never of the sheets the game has: to it one would be open meanwhile.
   */
  async rehearse(stop: () => boolean): Promise<void> {
    const { classList } = this.root;
    this.map.survey.load(() => {});
    this.shop = { id: 'shop_general', npc: '', tab: 'buy', sel: null };
    // (the map last: its two pictures are on their way)
    for (const m of ['bags', 'character', 'shop', 'quests', 'pause', 'map'] as const) {
      classList.add('open', 'halfway');
      // (only for as long as it is written down: a key on the title is not for a sheet)
      this.mode = m;
      this.render(true);
      if (m === 'map') {
        this.mapFit = this.mapDirty = true;
        this.drawMap();
      }
      // (something in the rider's frame, which is laid over the sheet by itself)
      const frame = this.riderCanvas;
      if (frame) {
        frame.width = 800;
        frame.height = 660;
        frame.getContext('2d')?.fillRect(9, 9, 700, 600);
      }
      this.mode = null;
      this.riderCanvas = undefined;
      this.swapped();
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        if (stop()) return;
        if (i === 2) classList.remove('halfway');
      }
    }
  }

  dispose(): void {
    this.gone.abort();
    for (const off of this.offs) off();
    this.root.remove();
  }

  openShop(shopId: string, npcId: string): void {
    if (this.talk) this.endTalk(false);
    const was = this.mode;
    this.compareSlot = null;
    this.mode = 'shop';
    this.shop = { id: shopId, npc: npcId, tab: 'buy', sel: null };
    this.qty = 1;
    this.show(was === null);
  }

  /** `lines`: words, or a line of the script by its number, which is heard once it is recorded. */
  openAside(name: string, lines: readonly (string | { id: string; text: string })[], choices: Aside['choices'] = []): void {
    if (this.isOpen || !this.mayOpen('quests')) return;
    this.openDialogue({ npc: 'passer', lines: lines.map(l => typeof l === 'string' ? { who: 'passer', text: l } : { who: 'passer', ...l }), offers: [], turnIns: [] },
      () => {}, { name, choices });
  }

  openDialogue(conv: Conversation, done: () => void, aside?: Aside): void {
    this.payrollSheet = false;
    if (this.mode) this.hideSheet();
    const steps: Step[] = [];
    // The board hands us a notice followed by today's posters. Keep them
    // together on one sheet so the first tap reaches the offered job.
    const lines = conv.npc === 'board' ? conv.lines.slice(0, 1) : conv.lines;
    for (const l of lines) steps.push({ k: 'line', who: l.who, text: l.text, id: l.id });
    for (const q of conv.turnIns) steps.push({ k: 'reward', q });
    for (const q of conv.offers) steps.push({ k: 'offer', q });
    if (!steps.length) {
      // (small talk comes with the conversation: none there, and there is a reason for it)
      steps.push({ k: 'line', who: conv.npc, text: '…' });
    }
    this.talk = { conv, done, steps, aside, i: 0, shown: 0, t: 0, choice: null };
    this.root.classList.add('talking');
    this.deps.play('ui_open');
    this.setOpen(true);
    this.showStep();
  }

  close(): void {
    if (this.modal.classList.contains('on')) this.closeModal();
    if (this.talk) this.endTalk(true);
    if (!this.mode) return;
    this.hideSheet();
    this.deps.play('ui_close');
    this.syncOpen();
  }

  update(dt: number): void {
    if (this.isOpen && input.device === 'pad') this.focus.poll(dt);
    if (this.isOpen && input.pressed('confirm') && this.focus.activate()) return;
    // modal first: it swallows everything
    if (this.modal.classList.contains('on')) {
      if (input.pressed('cancel')) this.closeModal();
      else if (input.pressed('confirm')) this.modalConfirm();
      return;
    }
    if (this.talk) {
      this.tickTalk(dt);
      if (this.talk.aside && input.pressed('cancel')) this.endTalk(true);
      else if (input.pressed('confirm') || input.pressed('cancel')) this.dlgKey();
      return;
    }
    for (const a of ['map', 'bags', 'quests', 'character', 'chat'] as const) {
      if (a === 'chat' && !this.deps.chat) continue;
      if (input.pressed(a)) {
        if (this.mode === a) this.close();
        else this.open(a);
      }
    }
    if (input.pressed('pause')) {
      if (this.mode) this.close();
      else this.open('pause');
    }
    if (this.mode && input.pressed('cancel')) this.back();
    // the chat log knows when it is being read; it redraws as lines come in
    const chat = this.deps.chat;
    if (chat && (this.mode === 'chat') !== this.chatOn) {
      this.chatOn = this.mode === 'chat';
      chat.setOpen(this.chatOn);
    }
    if (chat && this.mode === 'chat' && chat.revision !== this.chatRev) this.dirty = true;

    if (!this.mode) return;
    if (this.heldPointer === null && (this.dirty || this.deps.quests.revision !== this.qRev)) {
      this.dirty = false;
      this.qRev = this.deps.quests.revision;
      this.mapDirty = true;
      this.render(false);
    }
    if (this.mode === 'map') this.drawMap();
  }

  /** Draw the HUD minimap (e.g. hud.miniCanvas, size = its pixel width). */
  private readonly guide = new GunGuide();

  private requestRoutes(): void {
    if (this.routes || this.routeRequest) return;
    this.routeRequest = true;
    void loadRoutes().then(r => {
      this.routes = r;
      this.marker = new TrailMarker(r,(x,z)=>this.deps.terrain.heightAt(x,z));
      if (this.mode === 'map') this.dirty = true;
    }).catch(() => {
      // A bad connection leaves the compass usable. Retry on the next map visit.
      this.surveyFailed = true;
      this.routeRequest = false;
    });
  }

  private guidePoints(): Waypoint[] {
    const primary = this.wps[0];
    // On the first walk the same lamps lead the eye, the map and the
    // tracker. No graph download has to finish before the first turn.
    const walk = primary?.questId === 'mq01' && this.deps.state.save.quests.mq01?.objective === 2
      ? liftWalk(this.deps.player.pos) : undefined;
    if (primary && walk) {
      this.walkingAim = {...walk.pts[0]!, last:walk.pts.length === 1, remaining:walk.walk, leg:walk.leg};
      this.guided.length = this.wps.length;
      this.guided[0] = {...primary, ...this.walkingAim};
      for (let i=1; i<this.wps.length; i++) this.guided[i] = this.wps[i]!;
      return this.guided;
    }
    if (!primary || !this.marker) {
      this.walkingAim = undefined;
      if (primary && !this.routeRequest && !this.surveyFailed) this.requestRoutes();
      return this.wps;
    }
    // Moving foes and townsfolk can change position between log revisions.
    if (!this.liveMark || this.liveMark.questId !== primary.questId || this.markAge++ >= 5) {
      this.markAge = 0;
      this.liveMark = this.deps.quests.waypoints().find(w => w.questId === primary.questId) ?? primary;
    }
    const moving = Math.abs(input.moveX) + Math.abs(input.moveY) > .05;
    const aim = this.walkingAim = this.marker.aim(this.deps.player.pos,this.liveMark,this.deps.state.save,moving ? .1 : 0);
    this.guided.length = this.wps.length;
    this.guided[0] = {...primary, ...aim};
    for (let i=1;i<this.wps.length;i++) this.guided[i] = this.wps[i]!;
    return this.guided;
  }
  drawMinimap(ctx: CanvasRenderingContext2D, size: number, yaw = this.deps.player.yaw): void {
    this.syncMarks();
    const points = this.guidePoints();
    if (this.root.parentElement) this.guide.update(this.root.parentElement, points, this.deps.player.pos, yaw, this.walkingAim);
    this.map.drawMini(ctx, size, this.deps.player, this.marks, points, this.pins, this.deps.locomotive?.());
  }

  /** Harness/debug: select something in the open panel (bag index, slot, quest id, stock id, poi id, settings|controls). */
  select(key: string): void {
    switch (this.mode) {
      case 'bags':
        this.selBag = Number(key);
        break;
      case 'character':
        this.tryOn = null;
        this.compareSlot = null;
        if (this.cTab === 'records') this.selRec = key as RecordSection;
        else this.selSlot = key as EquipSlot;
        break;
      case 'quests':
        this.selQuest = key;
        break;
      case 'shop':
        this.shop.sel = key;
        break;
      case 'map':
        this.selPoi = key;
        this.mapDirty = true;
        break;
      case 'pause':
        this.pausePage = key === 'controls' ? 'controls' : 'settings';
        break;
    }
    this.render(false);
  }

  /** Harness/debug: switch the sub-tab (active|available|done, buy|sell, gear|skills|records). */
  setTab(tab: string): void {
    if (tab === 'active' || tab === 'available' || tab === 'done' || tab === 'saving') this.qTab = tab;
    if (tab === 'gear' || tab === 'skills' || tab === 'records') {
      this.cTab = tab;
      this.tryOn = null;
      this.selSlot = null;
      this.selRec = null;
    }
    if (tab === 'buy' || tab === 'sell' || (tab === 'fit' && this.shop.id === 'shop_gunsmith')) this.shop.tab = tab;
    this.render(false);
  }

  // ================================================================== open / close plumbing

  private layout(): 'portrait' | 'landscape' | 'desktop' {
    const c = this.ui.classList;
    return c.contains('desktop') ? 'desktop' : c.contains('landscape') ? 'landscape' : 'portrait';
  }

  private resetTransient(): void {
    this.tryOn = null;
    this.compareSlot = null;
    this.selBag = -1;
    this.selSlot = null;
    this.selRec = null;
    this.selQuest = null;
    this.selPoi = null;
    this.legend = false;
    this.pausePage = this.layout() === 'portrait' ? null : 'settings';
    this.qty = 1;
  }

  /** What is on the sheet slides in. */
  private swapped(): void {
    this.body.classList.remove('swap');
    void this.body.offsetWidth;
    this.body.classList.add('swap');
  }

  private show(fresh: boolean): void {
    this.snack.classList.remove('on');
    this.render(true);
    this.swapped();
    if (fresh) {
      this.root.classList.add('open');
      this.deps.play('ui_open');
    } else {
      this.deps.play('ui_click');
    }
    this.setOpen(true);
  }

  private hideSheet(): void {
    if (this.edition >= 0) {
      this.body.replaceChildren();
      this.edition = -1;
    }
    this.mode = null;
    this.riderCanvas = undefined;
    this.root.classList.remove('open');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  private setOpen(open: boolean): void {
    if (open === this.wasOpen) return;
    this.wasOpen = open;
    if (open) loadItemArt(this.ui);
    // (by name: in the middle of a scene the scene still has it when this closes)
    input.take('panel', open);
    this.deps.onOpenChange(open);
  }

  private syncOpen(): void {
    this.setOpen(this.mode !== null || this.talk !== null);
  }

  /** Cancel: close the topmost thing. */
  private back(): void {
    const portrait = this.layout() === 'portrait';
    if ((this.mode === 'character' && this.tryOn) || (portrait && this.hasSelection())) {
      this.deselect();
      this.deps.play('ui_click');
      return;
    }
    if (this.mode === 'map' && this.legend) {
      this.legend = false;
      this.mapEl.classList.remove('leg');
      return;
    }
    this.close();
  }

  private hasSelection(): boolean {
    switch (this.mode) {
      case 'bags':
        return this.selBag >= 0;
      case 'character':
        return this.cTab === 'records' ? this.selRec !== null : this.selSlot !== null;
      case 'quests':
        // (on a wide screen the Saving page always has one thing picked)
        return this.selQuest !== null || (this.qTab === 'saving' && this.layout() !== 'portrait');
      case 'shop':
        return this.shop.sel !== null;
      case 'map':
        return this.selPoi !== null;
      case 'pause':
        return this.pausePage !== null;
      default:
        return false;
    }
  }

  private clearSelection(): void {
    this.tryOn = null;
    this.compareSlot = null;
    this.selBag = -1;
    this.selSlot = null;
    this.selRec = null;
    this.selQuest = null;
    this.shop.sel = null;
    this.selPoi = null;
    if (this.layout() === 'portrait') this.pausePage = null;
    this.qty = 1;
    this.mapDirty = true;
  }

  private deselect(): void {
    if (this.mode === 'character' && this.tryOn) {
      this.tryOn = null;
      this.compareSlot = null;
      this.render(false);
      return;
    }
    this.clearSelection();
    const split = this.body.querySelector('.pn-split');
    if (this.layout() !== 'portrait' || !split) {
      this.render(false);
      return;
    }
    split.classList.remove('sel');
    split.querySelectorAll('.on[data-act]').forEach((e) => e.classList.remove('on'));
    const tok = ++this.renderToken;
    setTimeout(() => {
      if (tok === this.renderToken && this.mode) this.render(false);
    }, 240);
  }

  private flash(text: string, bad = false): void {
    this.snack.textContent = text;
    this.snack.classList.toggle('bad', bad);
    this.snack.classList.remove('on');
    void this.snack.offsetWidth;
    this.snack.classList.add('on');
    if (bad) this.deps.play('ui_error');
  }

  private confirm(title: string, text: string, ok: string, fn: () => void, danger = false): void {
    this.modal.querySelector('h3')!.textContent = title;
    this.modal.querySelector('p')!.textContent = text;
    const b = this.modal.querySelector('[data-act="mok"]') as HTMLButtonElement;
    b.textContent = ok;
    b.classList.toggle('danger', danger);
    b.classList.toggle('pri', !danger);
    this.modalOk = fn;
    this.modal.classList.add('on');
    this.deps.play('ui_click');
    b.focus({ preventScroll: true });
  }

  private closeModal(): void {
    this.modal.classList.remove('on');
    this.modalOk = null;
  }

  private modalConfirm(): void {
    const fn = this.modalOk;
    this.closeModal();
    fn?.();
  }

  // ================================================================== events

  private onClick = (e: MouseEvent): void => {
    const t = (e.target as Element).closest<HTMLElement>('[data-act]');
    if (!t || !this.root.contains(t)) return;
    if (t instanceof HTMLButtonElement && t.disabled) return;
    const arg = t.dataset.arg ?? '';
    this.act(t.dataset.act!, arg);
  };

  private onKey = (e: KeyboardEvent): void => {
    const sl = (e.target as HTMLElement).closest?.('[data-sl]') as HTMLElement | null;
    if (sl && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      e.stopPropagation();
      const v = Number(sl.style.getPropertyValue('--v') || 0) + (e.key === 'ArrowRight' ? 0.05 : -0.05);
      this.setSlider(sl, Math.max(0, Math.min(1, v)));
      this.savePrefs();
    }
  };

  private act(a: string, arg: string): void {
    const st = this.deps.state;
    if (this.wants.act(a, arg)) return;
    switch (a) {
      // ---- chrome
      case 'close':
        this.close();
        return;
      case 'nav':
        if (arg === this.mode) return;
        this.open(arg as PanelName);
        return;
      case 'bugle':
        if (this.mode !== 'quests') return;
        this.openPaper(Number(arg));
        return;
      case 'tab':
        this.edition = -1;
        if (this.mode === 'quests') this.qTab = arg as typeof this.qTab;
        if (this.mode === 'shop') this.shop.tab = arg as typeof this.shop.tab;
        if (this.mode === 'character') this.cTab = arg as typeof this.cTab;
        if (this.mode === 'chat') this.chatTab = arg as ChatTab;
        this.clearSelection();
        this.deps.play('ui_click');
        this.render(false);
        return;
      case 'deselect':
        this.deselect();
        return;
      case 'quick':
        this.deps.chat?.quick(arg);
        this.deps.play('ui_click');
        return;
      case 'mok':
        this.modalConfirm();
        return;
      case 'mcancel':
        this.closeModal();
        return;
      case 'noop':
        return;

      // ---- bags
      case 'compare':
        this.compareSlot = arg === 'ranged2' ? 'ranged2' : 'ranged';
        this.render(false);
        return;
      case 'pick':
        this.pick(() => (this.selBag = Number(arg)), this.selBag === Number(arg));
        return;
      case 'sort':
        st.inv.sort();
        this.selBag = -1;
        this.deps.play('ui_click');
        this.render(false);
        return;
      case 'use': {
        const r = st.useItem(arg);
        if (r.ok) {
          this.deps.play('ui_click');
          this.flash(`Used ${getDef(arg)?.name ?? arg}`);
          if (this.selBag >= st.save.bags.length || st.save.bags[this.selBag]?.id !== arg) this.selBag = -1;
        } else {
          const why = { missing: 'You have none left', unknown: 'Unknown item', 'not-usable': "That can't be used", cooldown: 'Not ready yet', full: 'Already at full strength', dead: "You're in no state for that" }[r.reason];
          this.flash(why, true);
        }
        this.render(false);
        return;
      }
      case 'equip': {
        const [id, slot] = arg.split('|') as [string, EquipSlot | undefined];
        this.doEquip(id, slot || undefined);
        return;
      }
      case 'drop': {
        const i = Number(arg);
        const s = st.save.bags[i];
        if (!s) return;
        const name = getDef(s.id)?.name ?? s.id;
        this.confirm(
          s.count > 1 ? `Drop ${s.count} × ${name}?` : `Drop ${name}?`,
          'Left in the dust. You will not see it again.',
          'Drop',
          () => {
            st.takeItem(s.id, s.count);
            this.selBag = -1;
            this.deps.play('ui_click');
            this.render(false);
          },
          true,
        );
        return;
      }

      // ---- character
      case 'slot':
        this.tryOn = null;
        this.pick(() => (this.selSlot = arg as EquipSlot), this.selSlot === arg);
        return;
      case 'try': {
        const def = getDef(arg);
        if (!this.selSlot || !def || !slotsFor(def).includes(this.selSlot) || !st.save.bags.some(b => b.id === arg)) return;
        this.tryOn = arg;
        this.compareSlot = null;
        this.deps.play('ui_click');
        this.render(false);
        return;
      }
      case 'rec':
        this.pick(() => (this.selRec = arg as RecordSection), this.selRec === arg);
        return;
      case 'unequip': {
        const r = st.unequip(arg as EquipSlot);
        if (r.ok) {
          this.deps.play('ui_equip');
          this.flash(`${getDef(r.previous ?? '')?.name ?? 'Item'} back in the saddlebags`);
        } else this.flash(r.reason === 'bags-full' ? 'Your saddlebags are full' : 'Nothing to take off', true);
        this.render(false);
        return;
      }

      // ---- quests
      case 'quest':
        this.pick(() => (this.selQuest = arg), this.selQuest === arg);
        return;
      case 'abandon': {
        const q = this.deps.quests.view(arg);
        if (!q) return;
        this.confirm(`Abandon ${q.name}?`, 'Progress is lost. You can take it up again from whoever offered it.', 'Abandon', () => {
          if (this.deps.quests.abandon(arg)) {
            this.selQuest = null;
            this.deps.play('ui_close');
            this.flash(`Abandoned ${q.name}`);
          } else this.flash("That can't be abandoned", true);
          this.render(false);
        }, true);
        return;
      }

      // ---- map
      case 'layer':
        this.view.layer = arg as Layer;
        this.clearSelection();
        this.legend = false;
        this.render(false);
        this.deps.play('ui_click');
        return;
      case 'zin':
        this.zoomAt(this.mapW / 2, this.mapH / 2, 1.5);
        return;
      case 'zout':
        this.zoomAt(this.mapW / 2, this.mapH / 2, 1 / 1.5);
        return;
      case 'recenter':
        this.view.scale = Math.max(this.view.scale, 3);
        this.view.cx = this.deps.player.pos.x;
        this.view.cz = this.deps.player.pos.z;
        this.clampView();
        this.mapDirty = true;
        this.deps.play('ui_click');
        return;
      case 'legend':
        this.legend = !this.legend;
        this.mapEl.classList.toggle('leg', this.legend);
        this.deps.play('ui_click');
        return;
      case 'wp': {
        const w = this.wps[Number(arg)];
        if (!w) return;
        this.view.cx = w.x;
        this.view.cz = w.z;
        this.clampView();
        this.mapDirty = true;
        this.deps.play('ui_click');
        if (this.layout() === 'portrait') this.deselect();
        return;
      }
      case 'poi':
        this.selPoi = arg;
        this.mapDirty = true;
        this.render(false);
        return;
      case 'ride': {
        const p = POIS.find((x) => x.id === arg);
        if (!p) return;
        this.confirm(`Ride to ${p.name}?`, 'Your horse knows the way. You will arrive at the hitching post.', 'Ride', () => {
          this.close();
          this.deps.travel(arg);
        });
        return;
      }

      // ---- shop
      case 'fit': {
        if (this.mode !== 'shop' || this.shop.id !== 'shop_gunsmith' || this.shop.tab !== 'fit') return;
        const [id, bit] = arg.split(':');
        const f = FITS.find(f => f.bit === Number(bit));
        if (!id || !f || !st.canAfford(f.price)) return;
        const gun = getDef(id);
        if (gun?.type !== 'weapon') return;
        const name = fitName(gun.cls, f);
        this.confirm(`Fit ${name.toLowerCase()}?`, `${gun.name} · $${f.price}. You'll have $${st.money - f.price} left.`, 'Fit', () => {
          if (buyFit(st, id, f.bit)) { this.render(false); this.flash(name + ' fitted'); }
          else this.flash('Check the gun and your purse.', true);
        });
        return;
      }
      case 'buy-car': {
        if (this.talk?.conv.npc !== 'board') return;
        const i = Number(arg);
        const stage = CAR_STAGES[i];
        if (!stage || !st.canAfford(stage.price)) return;
        this.confirm(`${stage.name} · $${stage.price}`, `${stage.note} You'll have $${st.money - stage.price} left.`, 'Buy', () => {
          if (!buyCarStage(st, i)) return;
          this.deps.requestSave?.();
          this.showStep();
          this.flash('Railway car · ' + stage.name);
        });
        return;
      }
      case 'run-list': {
        if (this.talk?.conv.npc !== 'board') return;
        const run = this.deps.payroll?.();
        if (!run?.available) return;
        if (run.active) {
          this.confirm('Call off the run?', 'You will forfeit the pay.', 'Call off', () => { run.stop(); this.close(); });
        } else {
          this.payrollSheet = !this.payrollSheet;
          this.showStep();
        }
        return;
      }
      case 'run-take': {
        if (this.talk?.conv.npc !== 'board' || !this.payrollSheet) return;
        if (this.deps.payroll?.().start(Number(arg))) this.close();
        else this.flash('Finish the job at hand first.', true);
        return;
      }
      case 'poster': {
        const t = this.talk;
        if (t?.conv.npc !== 'board') return;
        const i = t.steps.findIndex(s => s.k === 'offer' && s.q.id === arg);
        if (i < 0) return;
        // Put this poster first without skipping the rest of the offers.
        t.steps.splice(1, 0, ...t.steps.splice(i, 1));
        this.nextStep();
        return;
      }
      case 'stock':
        this.pick(() => {
          this.shop.sel = arg;
          this.qty = 1;
        }, this.shop.sel === arg);
        return;
      case 'qty':
        this.qty = Math.max(1, Math.min(this.qtyMax(), arg === 'max' ? this.qtyMax() : this.qty + Number(arg)));
        this.deps.play('ui_click');
        this.render(false);
        return;
      case 'buy':
        this.doBuy();
        return;
      case 'sell':
        if (this.shop.sel !== null && st.save.bags[Number(this.shop.sel)]?.id === arg) this.doSell();
        else this.render(false);
        return;

      // ---- pause
      case 'resume':
        this.close();
        return;
      case 'page':
        this.pick(() => (this.pausePage = arg as 'settings' | 'controls'), this.pausePage === arg && this.layout() === 'portrait');
        return;
      case 'ctl':
        this.ctlDevice = arg as Device;
        this.deps.play('ui_click');
        this.render(false);
        return;
      case 'toggle': {
        const k = arg as 'invertY' | 'gyro' | 'fps';
        this.prefs[k] = !this.prefs[k];
        if (k === 'gyro' && this.prefs.gyro) void input.requestGyroPermission().then((ok) => {
          if (!ok) {
            this.prefs.gyro = false;
            this.flash('Motion access was refused', true);
            this.applyPrefs(false);
            this.render(false);
          }
        });
        this.applyPrefs(false);
        this.savePrefs();
        this.deps.play('ui_click');
        this.render(false);
        return;
      }
      case 'unstuck':
        // out of the menu and into the world first, so the move is seen
        this.close();
        this.deps.unstuck?.();
        return;
      case 'quit':
        this.confirm('Save & quit to title?', 'Return to the title after saving your progress?', 'Quit', () => {
          if (!this.deps.quit) return location.reload();
          const warning = this.deps.quit();
          if (warning) this.flash(warning, true);
        }, true);
        return;

      // ---- dialogue
      case 'aside': {
        const t = this.talk;
        if (t && t.i === t.steps.length - 1) {
          const answer = t.aside?.choices[Number(arg)];
          if (answer) { this.endTalk(true); answer.choose(); }
        }
        return;
      }
      case 'dlgnext':
        this.dlgTap();
        return;
      case 'accept': {
        const t = this.talk;
        const s = t?.steps[t.i];
        if (!t || s?.k !== 'offer') return;
        if (this.deps.quests.accept(s.q.id)) {
          // (the quest log says it once: its card, or a line if a card is already up)
          this.deps.play('ui_equip');
        } else this.deps.play('ui_error');
        this.nextStep();
        return;
      }
      case 'later':
        this.deps.play('ui_click');
        this.nextStep();
        return;
      case 'choose': {
        if (!this.talk) return;
        this.talk.choice = arg;
        this.deps.play('ui_click');
        this.showStep();
        return;
      }
      case 'collect': {
        const t = this.talk;
        const s = t?.steps[t.i];
        if (!t || s?.k !== 'reward') return;
        if (s.q.rewards.choice.length && !t.choice) return;
        if (this.deps.quests.turnIn(s.q.id, t.choice ?? undefined)) this.deps.play('coin');
        else this.deps.play('ui_error');
        this.nextStep();
        return;
      }
      case 'trade': {
        const t = this.talk;
        if (!t?.conv.shop) return;
        const shop = t.conv.shop;
        const npc = t.conv.npc;
        this.endTalk(true);
        this.openShop(shop, npc);
        return;
      }
      case 'bye':
        this.endTalk(true);
        return;
    }
  }

  /** Select something: re-render; on phones slide the detail sheet in. */
  private pick(set: () => void, same: boolean): void {
    const portrait = this.layout() === 'portrait';
    if (same && portrait) {
      this.deselect();
      return;
    }
    this.compareSlot = null;
    const had = this.hasSelection();
    set();
    this.renderToken++;
    this.deps.play('ui_click');
    this.render(false, portrait && !had);
  }

  private doEquip(id: string, slot?: EquipSlot): void {
    const st = this.deps.state;
    const r = st.equip(id, slot);
    if (r.ok) {
      this.deps.play('ui_equip');
      this.flash(`Equipped ${getDef(id)?.name ?? id}`);
      if (this.mode === 'bags') this.selBag = -1;
      if (this.mode === 'character') this.clearSelection();
    } else {
      const lvl = reqLevel(getDef(id)!);
      const why = { unknown: 'Unknown item', 'not-equippable': "That can't be worn", 'wrong-slot': "That doesn't go there", level: `Requires level ${lvl}`, 'not-in-bags': 'Not in your saddlebags', 'bags-full': 'Your saddlebags are full', empty: 'Nothing there' }[r.reason];
      this.flash(why, true);
    }
    this.render(false);
  }

  // ================================================================== rendering

  private render(fresh: boolean, slideDetail = false): void {
    const m = this.mode;
    if (!m) return;
    const active = document.activeElement;
    const restore = !fresh && active instanceof HTMLElement && this.sheet.contains(active) ? active.dataset : null;
    const st = this.deps.state;
    this.dirty = false;
    this.qRev = this.deps.quests.revision;
    this.renderToken++;
    this.sheet.dataset.panel = m;
    this.sheet.classList.toggle('nonav', m === 'shop' || input.heldBy('scene'));
    for (const b of this.nav.children) b.classList.toggle('on', (b as HTMLElement).dataset.arg === m);

    // keep scroll positions of the list and (same item) detail
    const prevList = (this.body.querySelector('[data-scroll="list"]') as HTMLElement | null)?.scrollTop ?? 0;
    const detailEl = this.body.querySelector('[data-scroll="detail"]') as HTMLElement | null;
    const prevDetailKey = detailEl?.dataset.key ?? '';
    const prevDetail = detailEl?.scrollTop ?? 0;

    let title = '';
    let sub = '';
    let tabs = '';
    let html = '';
    switch (m) {
      case 'bags':
        title = 'Saddlebags';
        html = this.bagsHtml();
        break;
      case 'character':
        title = 'Rider';
        sub = `Level ${st.level} Drifter`;
        tabs = this.tabsHtml([
          ['gear', 'Outfit', -1],
          ['skills', 'Skills', -1],
          ['records', 'Records', -1],
        ], this.cTab);
        html = this.cTab === 'records' ? this.recordsHtml() : this.charHtml();
        break;
      case 'quests': {
        title = 'Journal';
        if (this.edition >= 0) {
          title = 'Brasscap Bugle';
          const archive = issues(st.save);
          const at = archive.indexOf(this.edition);
          const link = (n: number, label: string) => `<button type="button" data-act="bugle" data-arg="${archive[n] ?? -1}" ${archive[n] === undefined ? 'disabled' : ''}>${label}</button>`;
          tabs = `<div class="seg">${link(at + 1, this.edition === 8 ? 'Back page' : 'Older')}<button type="button" data-act="tab" data-arg="${this.qTab}">Journal</button>${link(at - 1, this.edition === 7 ? 'Front page' : 'Newer')}</div>`;
          const e = BUGLE[this.edition]!;
          html = `<div class="pn-scroll bugle-scroll"><article class="bugle-page">
            <h2>Brasscap Bugle</h2><header>No. ${this.edition + 1} · Brasscap Mesa · Five cents</header>
            <h3>${e.headline}</h3><img src="${cutUrl(e)}" alt=""><div><p>${e.left}</p><p>${e.right}</p></div>
            <footer>All that is fit and some that is not</footer></article></div>`;
          break;
        }
        const ql = this.deps.quests;
        const na = ql.list('active').length + ql.list('ready').length;
        const nv = ql.list('available').length;
        const nd = ql.list('done').length;
        sub = `${na} under way`;
        tabs = this.tabsHtml([
          ['active', 'Active', na],
          ['available', 'Available', nv],
          ['done', 'Done', nd],
          ['saving', 'Saving', -1],
        ], this.qTab);
        html = this.qTab === 'saving' ? this.split(this.wants.journal(this.selQuest, this.layout() !== 'portrait')) : this.questsHtml();
        break;
      }
      case 'map': {
        title = 'Map';
        const near = this.nearestPoi();
        sub = near ? `${REGION[near.region]?.[0] ?? near.region}` : 'Brasscap Mesa';
        html = this.mapHtml();
        break;
      }
      case 'shop': {
        const shop = getShop(this.shop.id);
        const npc = getNpc(this.shop.npc);
        title = this.shop.id === TRUNK ? 'Your trunk' : shop?.name ?? 'Store';
        sub = this.shop.id === TRUNK ? 'Room nine, the Mesa House' : npc ? `${npc.name} · ${npc.role}` : '';
        tabs = this.tabsHtml([
          ['buy', this.shop.id === TRUNK ? 'In the trunk' : 'Buy', -1],
          ['sell', this.shop.id === TRUNK ? 'In your bags' : 'Sell', -1],
          ...(this.shop.id === 'shop_gunsmith' ? [['fit', 'Fit gun', -1] as [string, string, number]] : []),
        ], this.shop.tab);
        html = this.shopHtml();
        break;
      }
      case 'chat': {
        const chat = this.deps.chat;
        title = 'Talk';
        sub = 'Folk within earshot';
        if (chat) {
          this.chatRev = chat.revision;
          tabs = this.tabsHtml([
            ['talk', 'Talk', chat.log.tab('talk').length],
            ['ledger', 'Ledger', chat.log.tab('ledger').length],
          ], this.chatTab);
          // quick replies and emotes over the talk: a row of chips inside the frame, the lines in a list under it
          const quick = `<div class="pn-ltop ct-quick"><span class="lbl">Say</span>${QUICK.map((q) => `<button type="button" class="ct-chip" data-act="quick" data-arg="${q.id}">${esc(q.label)}</button>`).join('')}</div>`;
          html = `<div class="pn-list ct">${this.chatTab === 'talk' ? quick : ''}<div class="pn-scroll" data-scroll="list">${this.chatHtml(chat)}</div></div>`;
        }
        break;
      }
      case 'pause':
        title = 'Paused';
        sub = `Played ${this.playTime()}`;
        html = this.pauseHtml();
        break;
    }
    (this.head.querySelector('.pn-title') as HTMLElement).textContent = title;
    (this.head.querySelector('.pn-sub') as HTMLElement).textContent = sub;
    this.tabs.innerHTML = tabs;
    this.body.innerHTML = html;
    this.riderCanvas = this.body.querySelector<HTMLCanvasElement>('.ch-portrait canvas') ?? undefined;

    const split = this.body.querySelector('.pn-split');
    if (m === 'map') {
      (this.body.querySelector('.mp-host') as HTMLElement).replaceChildren(this.mapEl);
      (this.mapEl.querySelector('.mp-leg') as HTMLElement).innerHTML = this.legendHtml();
      this.mapEl.classList.toggle('leg', this.legend);
      this.mapEl.querySelectorAll<HTMLElement>('[data-act="layer"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.arg === this.view.layer)));
      this.mapDirty = true;
      this.resizeMap();
    }
    if (split && this.hasSelection()) {
      if (slideDetail) {
        void (split as HTMLElement).offsetWidth;
      }
      split.classList.add('sel');
    }
    const list = this.body.querySelector('[data-scroll="list"]') as HTMLElement | null;
    if (list && !fresh) list.scrollTop = prevList;
    const det = this.body.querySelector('[data-scroll="detail"]') as HTMLElement | null;
    if (det && !fresh && det.dataset.key === prevDetailKey) det.scrollTop = prevDetail;
    if (restore && !active?.isConnected) {
      const buttons = this.sheet.querySelectorAll<HTMLButtonElement>('button:enabled');
      const match = Array.from(buttons).find(b => b.dataset.act === restore.act && b.dataset.arg === restore.arg);
      const first = this.body.querySelector<HTMLElement>('.sel .pn-detail button:not(.pn-grab):enabled');
      (first && slideDetail ? first : match)?.focus({ preventScroll: true });
    }
  }

  private tabsHtml(tabs: [string, string, number][], on: string, extra = ''): string {
    return `<div class="seg">${tabs
      .map(([id, label, n]) => `<button type="button" class="${id === on ? 'on' : ''}" data-act="tab" data-arg="${id}">${label}${n >= 0 ? `<i>${n}</i>` : ''}</button>`)
      .join('')}</div>${extra}`;
  }

  private split(o: { cls?: string; top?: string; list: string; detail: string; key: string; foot?: string; empty?: string }): string {
    const has = this.hasSelection();
    return `<div class="pn-split ${o.cls ?? ''} ${has ? '' : 'none'}">
      <div class="pn-list">${o.top ? `<div class="pn-ltop">${o.top}</div>` : ''}<div class="pn-scroll" data-scroll="list">${o.list}</div></div>
      <div class="pn-dscrim" data-act="deselect"></div>
      <aside class="pn-detail">
        <button type="button" class="pn-grab" data-act="deselect" aria-label="Close details"><i></i>${icon('back')}</button>
        <div class="pn-scroll" data-scroll="detail" data-key="${esc(o.key)}">${has ? o.detail : (o.empty ?? '')}</div>
        ${has && o.foot ? `<div class="pn-dfoot">${o.foot}</div>` : ''}
      </aside>
    </div>`;
  }

  // ------------------------------------------------------------------ item card

  private itemCard(def: AnyItemDef, o: { count?: number; compare?: EquipSlot | null; price?: string; equippedIn?: EquipSlot }): string {
    const st = this.deps.state;
    // (a gun Fitch has cut a name in goes by it)
    const cut = def.type === 'weapon' ? nameOf(fittings(fittedGun(def, st.save))) : '';
    if (cut) def = { ...def, name: `“${cut}” ${def.name}` };
    const lvl = reqLevel(def);
    const stats = statsOf(def, st);
    const both = o.compare && slotsFor(def).length === 2;
    if (both && this.compareSlot) o.compare = this.compareSlot;
    const curId = o.compare ? st.save.equipped[o.compare] : null;
    const cur = curId ? getDef(curId) : undefined;
    const old = cur ? statsOf(cur, st) : [];
    let rows = '';
    for (const s of stats) {
      const b = old.find((x) => x.k === s.k);
      let delta = '';
      if (o.compare) {
        const d = s.v - (b?.v ?? 0);
        if (Math.abs(d) > 1e-6) delta = `<em class="${d * (s.dir || 1) > 0 ? 'up' : 'dn'}">${fmtStat(d, s.fmt, true)}</em>`;
        else if (cur) delta = '<em class="eq">=</em>';
      }
      rows += `<div class="st"><span>${esc(s.label)}</span><b>${s.display ?? fmtStat(s.v, s.fmt)}</b>${delta}</div>`;
    }
    for (const b of old) {
      if (stats.find((x) => x.k === b.k)) continue;
      rows += `<div class="st gone"><span>${esc(b.label)}</span><b>—</b><em class="${b.dir >= 0 ? 'dn' : 'up'}">${fmtStat(-b.v, b.fmt, true)}</em></div>`;
    }
    const fx = def.type === 'item' ? effectLines(def) : [];
    const skills =
      def.type === 'weapon' && def.skills.length
        ? `<div class="cd-sk">${def.skills
            .map((id) => getSkill(id))
            .filter((s) => !!s)
            .map((s) => `<span class="chip" title="${esc(s!.desc)}">${icon('star')}${esc(s!.name)}</span>`)
            .join('')}</div>`
        : '';
    const sv = sellValue(def.id);
    const where = o.equippedIn ? `<p class="cd-eq">${icon('check')}Equipped · ${SLOT_NAME[o.equippedIn]}</p>` : '';
    const vs = both ? `<div class="vs-pair">${(['ranged', 'ranged2'] as const).map((sl, i) => {
      const id = st.save.equipped[sl];
      const name = id ? getDef(id)?.name : undefined;
      return `<button type="button" data-act="compare" data-arg="${sl}" aria-pressed="${sl === o.compare}"><b>vs ${i ? 'II' : 'I'}</b> ${esc(name ?? 'Empty')}</button>`;
    }).join('')}</div>` : o.compare
      ? cur
        ? `<p class="cd-vs">Compared with <b style="color:${RARITY_COLOR[cur.rarity]}">${esc(cur.name)}</b> · ${SLOT_NAME[o.compare]}</p>`
        : `<p class="cd-vs">${SLOT_NAME[o.compare]} slot is empty</p>`
      : '';
    return `<div class="icard" style="${rarityVars(def)}">
      <div class="cd-head">${tile(def, { count: o.count, cls: 'big' })}<div class="cd-tt"><h3>${esc(def.name)}</h3><p>${typeLine(def)}</p>${
        lvl > 1 ? `<p class="req ${lvl > st.level ? 'bad' : ''}">Requires level ${lvl}</p>` : ''
      }</div></div>
      ${where}
      ${rows ? `${vs}<div class="cd-stats">${rows}</div>` : ''}
      ${fx.length ? `<ul class="cd-fx">${fx.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}
      ${skills}
      <p class="cd-desc">${esc(def.desc)}</p>
      <div class="cd-meta">${o.price ?? (sv > 0 ? `<span>Sells for ${coin(sv)}</span>` : `<span class="dim">Can't be sold</span>`)}${
        def.type === 'item' && def.stack > 1 && o.count ? `<span>Stack ${o.count} / ${def.stack}</span>` : ''
      }</div>
    </div>`;
  }

  // ------------------------------------------------------------------ bags

  private bagsHtml(): string {
    const st = this.deps.state;
    const bags = st.save.bags;
    if (this.selBag >= bags.length) this.selBag = -1;
    let [grid, small, n] = ['', '', 0];
    bags.forEach((s, i) => {
      const def = getDef(s.id);
      if (!def) return;
      const free = roomless(s.id);
      const cell = `<button type="button" class="slotb ${!free && n >= st.inv.capacity ? 'over' : ''} ${i === this.selBag ? 'on' : ''}" data-act="pick" data-arg="${i}" aria-label="${esc(def.name)}">${tile(def, { count: s.count, level: st.level })}</button>`;
      if (free) small += cell;
      else [grid, n] = [grid + cell, n + 1];
    });
    for (; n < st.inv.capacity; n++) grid += `<span class="slotb empty"><span class="it"></span></span>`;
    if (small) grid += `<h5 class="pn-h">Takes no room</h5>${small}`;
    const used = st.inv.used;
    const cap = st.inv.capacity;
    const top = `<div class="bg-cap"><span class="lbl">Slots</span><b>${used}</b><span class="of">/ ${cap}</span><i class="bar"><i style="transform:scaleX(${Math.min(1, used / cap).toFixed(3)})"></i></i></div>${coin(
      st.money,
      'purse',
    )}<button type="button" class="pb sm ghost" data-act="sort">${icon('sort')}<span>Sort</span></button>`;

    let detail = '';
    let foot = '';
    const s = bags[this.selBag];
    const def = s ? getDef(s.id) : undefined;
    if (s && def) {
      const slot = slotsFor(def).length === 2 && this.compareSlot ? this.compareSlot : targetSlot(def, st);
      detail = this.itemCard(def, { count: s.count, compare: slot });
      const drop =
        def.type === 'item' && def.kind === 'quest'
          ? ''
          : `<button type="button" class="pb ghost" data-act="drop" data-arg="${this.selBag}">Drop</button>`;
      if (def.type === 'item') {
        const usable = def.kind === 'consumable' || BAG_UPGRADE_SLOTS[def.id] !== undefined;
        const lbl = BAG_UPGRADE_SLOTS[def.id] !== undefined ? 'Fit to saddle' : tackOf(def.id) ? 'Put on her' : 'Use';
        foot = drop + (usable ? `<button type="button" class="pb pri grow" data-act="use" data-arg="${def.id}">${lbl}</button>` : `<p class="note grow">${def.kind === 'quest' ? 'Needed for a quest' : 'Sell it to a trader'}</p>`);
      } else {
        const lock = reqLevel(def) > st.level;
        const slots = slotsFor(def);
        if (slots.length > 1) {
          foot =
            drop +
            slots.map((sl) => `<button type="button" class="pb ${sl === slot ? 'pri' : ''} grow" data-act="equip" data-arg="${def.id}|${sl}" ${lock ? 'disabled' : ''}>Equip ${SLOT_NAME[sl].replace('Ranged ', '')}</button>`).join('');
        } else {
          foot = drop + `<button type="button" class="pb pri grow" data-act="equip" data-arg="${def.id}" ${lock ? 'disabled' : ''}>${lock ? `Level ${reqLevel(def)} needed` : def.type === 'gear' ? 'Wear' : 'Equip'}</button>`;
        }
      }
    }
    return this.split({
      cls: 'bags',
      top,
      list: `<div class="bg-grid">${grid}</div>`,
      detail,
      key: s ? `b${this.selBag}:${s.id}` : '',
      foot,
      empty: this.emptyHtml('bags', 'Saddlebags', `${tapWord(this.ui)} an item to inspect it, use it or put it on.`),
    });
  }

  /** The chat log: newest first, in the ledger's row style. */
  private chatHtml(chat: ChatDeps): string {
    const lines = chat.log.tab(this.chatTab).slice().reverse();
    if (!lines.length) {
      return this.chatTab === 'talk'
        ? this.emptyHtml('chat', 'Quiet', 'Nobody has said anything yet. Folk nearby talk now and then; say howdy.')
        : this.emptyHtml('bags', 'Nothing yet', 'Loot and money picked up on the road are written down here.');
    }
    const rows = lines
      .map((l) => {
        const who = l.who ? `<b>${esc(l.who)}${l.forYou ? ' · to you' : ''}</b>` : '';
        const text = l.emote ? `<i>${esc(l.text)}</i>` : esc(l.text);
        const tint = l.color ? ` style="color:${esc(l.color)}"` : '';
        const item = l.channel === 'loot' ? receipt(l.text, l.color) : undefined;
        const picture = item ? tile(item) : l.channel === 'money' ? `<span class="it purse">${painting('coin-purse')}${icon('cash')}</span>` : '';
        return `<div class="row ct-row${l.forYou ? ' you' : ''}">${picture}<span class="rw-t">${who}<small${tint}>${text}</small></span></div>`;
      })
      .join('');
    // (a short log does not leave the page looking unfinished: a line says that is all of it)
    const end = this.chatTab === 'talk' ? 'That is all anyone has said. Folk nearby talk now and then.' : 'That is all you have picked up so far.';
    return `<div class="rows">${rows}</div><p class="ct-end">${end}</p>`;
  }

  private emptyHtml(ic: string, title: string, text: string): string {
    return `<div class="pn-empty">${icon(ic)}<h4>${title}</h4><p>${text}</p></div>`;
  }

  // ------------------------------------------------------------------ character

  private skillsHtml(): string {
    const list = (['melee', 'ranged', 'ranged2'] as const).map(slot => {
      const w = this.deps.state.weapon(slot);
      if (!w?.skills.length) return '';
      const rows = w.skills.map((id, i) => {
        const skill = getSkill(id);
        if (!skill) return '';
        const key = this.layout() === 'desktop' ? ['Q', 'E'][i] : ['I', 'II'][i];
        return `<section><h4><span>${key}</span>${esc(skill.name)}</h4>
          <p>${esc(skill.desc)}</p><small>${skill.cost} stamina · ${skill.cooldown} s cooldown</small></section>`;
      }).join('');
      return `<article class="ch-skills"><h3>${icon(CLASS_GLYPH[w.cls])}${esc(w.name)}</h3>${rows}</article>`;
    }).join('');
    return list || this.emptyHtml('star', 'Weapon skills', 'Equip a weapon to see its skills.');
  }

  private charHtml(): string {
    const st = this.deps.state;
    const eq = st.save.equipped;
    const preview = this.tryOn && st.save.bags.some(b => b.id === this.tryOn) ? getDef(this.tryOn) : undefined;
    const slot = this.compareSlot ?? this.selSlot;
    const trial = preview && slot && slotsFor(preview).includes(slot);
    const attrs = trial ? ` data-preview="${preview.id}" data-slot="${slot}"` : '';
    const portrait = `<button type="button" class="ch-portrait" aria-label="Turn your rider and mare"><canvas${attrs}></canvas><span>Drag to turn</span></button>`;
    const upright = this.layout() === 'portrait';
    if (trial) {
      const locked = reqLevel(preview) > st.level;
      const wear = preview.type === 'gear' ? 'Wear' : slot === 'ranged2' ? 'Equip II' : slot === 'ranged' ? 'Equip I' : 'Equip';
      return this.split({
        cls: 'char trying',
        list: upright ? '' : portrait,
        detail: (upright ? portrait : '') + this.itemCard(preview, { compare: slot }),
        key: 'try-' + preview.id,
        foot: `<button type="button" class="pb ghost" data-act="deselect">Back</button>
          <button type="button" class="pb pri grow" data-act="equip" data-arg="${preview.id}|${slot}" ${locked ? 'disabled' : ''}>${locked ? `Level ${reqLevel(preview)} needed` : wear}</button>`,
      });
    }
    if (this.cTab === 'skills') return this.split({
      cls: 'char', list: this.skillsHtml(), empty: upright ? '' : portrait, detail: '', key: '',
    });
    const slotBtn = (s: EquipSlot) => {
      const id = eq[s];
      const def = id ? getDef(id) : undefined;
      const inner = def ? tile(def) : `<span class="it socket">${icon(SLOT_GLYPH[s])}</span>`;
      return `<button type="button" class="dslot ${this.selSlot === s ? 'on' : ''} ${def ? '' : 'emp'}" data-act="slot" data-arg="${s}">${inner}<span class="sl">${SLOT_NAME[s]}<strong>${def ? esc(def.name) : 'Empty'}</strong></span></button>`;
    };
    const left = (['hat', 'coat', 'boots', 'charm'] as EquipSlot[]).map(slotBtn).join('');
    const right = (['melee', 'ranged', 'ranged2', 'thrown', 'tool'] as EquipSlot[]).map(slotBtn).join('');
    const xpF = st.xpNeeded > 0 ? Math.min(1, st.xp / st.xpNeeded) : 1;
    const mw = st.weapon('melee');
    const rw = st.weapon('ranged');
    const red = armorReduction(st.armor, st.level);
    const row = (k: string, v: string, note = '') => `<div class="cs"><span>${k}</span><b>${v}</b>${note ? `<small>${note}</small>` : ''}</div>`;
    const list = `${upright ? portrait : ''}<div class="ch-doll"><div class="ch-col">${left}</div><div class="ch-col">${right}</div></div>
      <div class="ch-xp"><div class="ch-xpt"><span>Level ${st.level}</span><b>${st.xpNeeded > 0 ? `${fmtInt(st.xp)} / ${fmtInt(st.xpNeeded)} XP` : 'Max level'}</b></div><i class="bar"><i style="transform:scaleX(${xpF.toFixed(4)})"></i></i></div>
      <div class="ch-stats">
        ${row('Health', `${fmtInt(Math.ceil(st.hp))} / ${fmtInt(st.maxHp)}`)}
        ${row('Stamina', fmtInt(st.maxStamina))}
        ${row('Armour', fmtInt(st.armor), red > 0 ? `−${Math.round(red * 100)}% damage` : '')}
        ${row('Power', `+${Math.round(st.power * 100)}%`)}
        ${row('Crit chance', `+${Math.round(st.crit * 100)}%`)}
        ${row('Move speed', `${Math.round(st.moveSpeed * 100)}%`)}
        ${row('Reload speed', `${Math.round(st.reloadSpeed * 100)}%`)}
        ${row('Money', coin(st.money))}
        ${mw ? row('Melee', `${Math.round(weaponDps(mw, st.level, st.power))}`, 'dmg / sec') : ''}
        ${rw ? row('Ranged', `${Math.round(weaponDps(rw, st.level, st.power))}`, 'dmg / sec') : ''}
      </div>`;

    let detail = '';
    let foot = '';
    const s = this.selSlot;
    if (s) {
      const id = eq[s];
      const def = id ? getDef(id) : undefined;
      if (def) {
        detail = this.itemCard(def, { equippedIn: s });
        foot = `<button type="button" class="pb grow" data-act="unequip" data-arg="${s}">Take off</button>`;
      } else {
        detail = `<div class="icard"><div class="cd-head"><span class="it big socket">${icon(SLOT_GLYPH[s])}</span><div class="cd-tt"><h3 class="plain">${SLOT_NAME[s]}</h3><p>Nothing equipped</p></div></div></div>`;
      }
      // what in the bags could go here
      const cands: string[] = [];
      for (const b of st.save.bags) {
        const d = getDef(b.id);
        if (!d || !slotsFor(d).includes(s)) continue;
        const lock = reqLevel(d) > st.level;
        cands.push(
          `<button type="button" class="row" data-act="try" data-arg="${d.id}">${tile(d, { level: st.level })}<span class="rw-t"><b style="color:${RARITY_COLOR[d.rarity]}">${esc(d.name)}</b><small>${lock ? `Requires level ${reqLevel(d)}` : typeLine(d)}</small></span>${lock ? '' : headline(d, s, st)}</button>`,
        );
      }
      detail += `<h5 class="pn-h">Compare from your saddlebags</h5>${
        cands.length ? `<div class="rows">${cands.join('')}</div>` : `<p class="pn-none">Nothing in your saddlebags fits here.</p>`
      }`;
    }
    return this.split({
      cls: 'char',
      list,
      detail,
      key: s ?? '',
      foot,
      empty: upright ? '' : portrait,
    });
  }


  // ------------------------------------------------------------------ records

  private recordsHtml(): string {
    const r = buildRecords(this.deps.state.save);
    // wide layouts always have a page open on the right
    if (this.layout() !== 'portrait' && !this.selRec) this.selRec = 'pastimes';
    const totals = `<div class="rc-tot">${r.totals
      .map((t) => `<div class="rc-s"><b>${t.money ? coin(Number(t.value)) : esc(t.value)}</b><span>${esc(t.label)}</span><small>${esc(t.note)}</small></div>`)
      .join('')}</div>`;
    const medals = (m: string) => r.pastimes.filter((p) => p.medal === m).length;
    const setsDone = r.sets.filter((s) => s.done || s.found >= s.total).length;
    const taken = r.bounties.filter((b) => b.state === 'taken').length;
    const posted = r.bounties.filter((b) => b.state === 'posted').length;
    const walked = r.regions.filter((x) => x.seen || x.found > 0).length;
    const boss = r.trophies.find((g) => g.id === 'boss')!;
    const SEC: [RecordSection, string, string, string][] = [
      ['pastimes', 'medal', 'Pastimes', r.count.pastimes[0] ? `${medals('gold')} gold · ${medals('silver')} silver · ${medals('bronze')} bronze` : 'No runs on the board yet'],
      ['finds', 'eye', 'Finds', `${setsDone} of ${r.sets.length} sets complete`],
      ['bounties', 'poster', 'Bounties', taken || posted ? `${taken} taken · ${posted} on the board` : r.count.bounties[0] ? 'Every poster up is claimed' : 'No poster on the board yet'],
      ['trophies', 'skull', 'Trophies', `Bosses ${boss.got} of ${boss.rows.length}`],
      ['places', 'compass', 'Places', `${walked} of ${r.regions.length} regions walked`],
    ];
    const rows = SEC.map(([id, ic, name, sub]) => {
      const [a, b] = r.count[id];
      return `<button type="button" class="row rc ${this.selRec === id ? 'on' : ''}" data-act="rec" data-arg="${id}"><span class="pg rcg">${icon(ic)}</span><span class="rw-t"><b>${name}</b><small>${esc(sub)}</small><i class="bar"><i style="transform:scaleX(${(b ? a / b : 0).toFixed(3)})"></i></i></span><span class="rc-n"><b>${a}</b><small>of ${b}</small></span></button>`;
    }).join('');
    const sel = this.selRec;
    return this.split({
      cls: 'records',
      list: `${totals}<h5 class="pn-h">Ledger</h5><div class="rows">${rows}</div>`,
      detail: sel ? this.recordPage(sel, r) : '',
      key: sel ?? '',
    });
  }

  private recordPage(sec: RecordSection, r: RecordsView): string {
    const head = (title: string, note: string) => `<h4 class="pz-h">${title}</h4><p class="rc-lead">${note}</p>`;
    const tally = (a: number, b: number) => `<span class="rc-tl"><b>${a}</b> / ${b}</span>`;
    switch (sec) {
      case 'pastimes': {
        const row = (p: RecordsView['pastimes'][number]) =>
          `<div class="row rcp ${p.best ? '' : 'none'}"><span class="md ${p.medal || (p.best ? 'ran' : '')}">${icon(p.duel ? 'ranged' : 'medal')}</span><span class="rw-t"><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></span><span class="rc-b"><b>${p.best || '–'}</b><small>${esc(p.best ? p.next || (p.duel ? 'Fastest draw' : 'Gold') : p.duel ? 'Not yet won' : p.next)}</small></span></div>`;
        const acts = r.pastimes.filter((p) => !p.duel);
        const duels = r.pastimes.filter((p) => p.duel);
        const haps = r.happenings
          .map((h) => `<li class="${h.done ? 'got' : ''}"><i>${h.done ? icon('check') : ''}</i>${esc(h.name)}</li>`)
          .join('');
        return `${head('Pastimes', 'Every contest keeps your best. Beat it and the board is rewritten.')}
          <h5 class="pn-h">Contests ${tally(acts.filter((p) => p.best).length, acts.length)}</h5><div class="rows">${acts.map(row).join('')}</div>
          <h5 class="pn-h">Quick draws ${tally(duels.filter((p) => p.best).length, duels.length)}</h5><div class="rows">${duels.map(row).join('')}</div>
          <h5 class="pn-h">Happenings ${tally(r.happenings.filter((h) => h.done).length, r.happenings.length)}</h5><ul class="rc-ck">${haps}</ul>`;
      }
      case 'finds':
        return `${head('Finds', 'Things left lying about the mesa, from the high rim to the deepest mine.')}${r.sets
          .map((s) => {
            const got = s.finds.filter(Boolean);
            const left = s.total - s.found;
            return `<section class="rc-set ${s.found >= s.total ? 'done' : ''}"><h5 class="pn-h">${esc(s.name)} ${tally(s.found, s.total)}</h5><i class="bar"><i style="transform:scaleX(${(s.total ? s.found / s.total : 0).toFixed(3)})"></i></i><p class="rc-d">${esc(s.desc)}</p>${
              got.length ? `<ul class="rc-fd ${s.kind}">${got.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''
            }<p class="pn-none">${left ? `${left} still out there.` : 'All found.'}</p></section>`;
          })
          .join('')}`;
      case 'bounties': {
        const label = { claimed: 'Claimed', taken: 'Taken', posted: 'On the board', unknown: '' };
        const known = r.bounties.filter((b) => b.state !== 'unknown');
        const rest = r.bounties.length - known.length;
        return `${head('Bounties', "The sheriff's board has a poster for every outlaw worth the paper.")}<div class="rows">${known
          .map(
            (b) =>
              `<div class="row rcb ${b.state}"><span class="pg rcg">${b.state === 'claimed' ? icon('check') : icon('poster')}</span><span class="rw-t"><b>${esc(b.name)}</b><small>${label[b.state]} · Level ${b.level}</small></span>${coin(b.money)}</div>`,
          )
          .join('')}</div>${rest ? `<p class="pn-none">${known.length ? `${rest} more ${rest === 1 ? 'poster is' : 'posters are'} not yet printed.` : 'No poster has gone up yet.'}</p>` : ''}`;
      }
      case 'trophies':
        return `${head('Trophies', 'The named and the rare. A name is written here once its owner is in the ground.')}${r.trophies
          .map(
            (g) =>
              `<h5 class="pn-h">${g.name} ${tally(g.got, g.rows.length)}</h5><ul class="rc-tp">${g.rows
                .filter((t) => t.kills)
                .map((t) => `<li class="got"><b>${esc(t.name)}</b><small>${t.title ? `${esc(t.title)} · ` : ''}×${t.kills}</small></li>`)
                .join('')}${'<li>?</li>'.repeat(g.rows.length - g.got)}</ul>`,
          )
          .join('')}`;
      case 'places':
        return `${head('Places', 'Country you have set foot in, and how much of it you have put a name to.')}<div class="rows">${r.regions
          .map((x) => {
            const known = x.seen || x.found > 0;
            const reg = REGION[x.id];
            return `<div class="row rcr ${known ? '' : 'none'}"><span class="rw-t"><b>${known ? esc(reg?.[0] ?? x.id) : 'Unexplored country'}</b><small>${known ? esc(reg?.[1] ?? '') : 'Somewhere on the mesa'}</small><i class="bar"><i style="transform:scaleX(${(x.total ? x.found / x.total : 0).toFixed(3)})"></i></i></span><span class="rc-n"><b>${x.found}</b><small>of ${x.total}</small></span></div>`;
          })
          .join('')}</div>`;
    }
  }

  // ------------------------------------------------------------------ quests

  openPaper(index = issues(this.deps.state.save)[0]): void {
    if (index === undefined || !issues(this.deps.state.save).includes(index)) return;
    this.open('quests');
    if (this.mode !== 'quests') return;
    this.edition = index;
    this.render(true);
  }

  private questsHtml(): string {
    if (this.qTab === 'saving') return '';
    const ql = this.deps.quests;
    const st = this.deps.state;
    const list = this.qTab === 'active' ? [...ql.list('ready'), ...ql.list('active')] : ql.list(this.qTab);
    const order = { main: 0, side: 1, bounty: 2, activity: 3 };
    list.sort((a, b) => order[a.kind] - order[b.kind] || (a.state === 'ready' ? -1 : 0) - (b.state === 'ready' ? -1 : 0) || a.level - b.level);
    if (this.selQuest && !list.find((q) => q.id === this.selQuest)) this.selQuest = null;
    if (!this.selQuest && this.layout() !== 'portrait') this.selQuest = list[0]?.id ?? null;
    let html = '';
    let lastKind = '';
    for (const q of list) {
      if (q.kind !== lastKind) {
        lastKind = q.kind;
        html += `<h5 class="pn-h">${QUEST_GROUP[q.kind]}</h5>`;
      }
      const cur = q.objectives[q.current];
      const line =
        q.state === 'ready'
          ? `<span class="rd">${icon('check')}Return to ${esc(this.npcName(q.turnIn))}</span>`
          : q.state === 'done'
            ? 'Completed'
            : q.state === 'available'
              ? esc(q.giver === 'board' ? 'Posted on the bounty board' : `Offered by ${this.npcName(q.giver)}`)
              : cur
                ? `${esc(cur.text)}${cur.need ? ` <b>${cur.count ?? 0}/${cur.need}</b>` : ''}`
                : '';
      const lc = LEVEL_COLOR[levelColor(q.level, st.level)];
      html += `<button type="button" class="qc ${q.kind} ${q.state} ${this.selQuest === q.id ? 'on' : ''}" data-act="quest" data-arg="${q.id}"><i class="lvl" style="--lc:${lc}">${q.level}</i><span class="qc-t"><b>${q.kind === 'main' ? icon('star') : ''}${esc(q.name)}</b><small>${line}</small></span></button>`;
    }
    if (!list.length) {
      html = this.emptyHtml(
        'quests',
        this.qTab === 'done' ? 'Nothing finished yet' : this.qTab === 'available' ? 'No work on offer' : 'No quests under way',
        this.qTab === 'available' ? 'Folks with a gold ! over their heads have work for you.' : 'Talk to the people of Brasscap. Someone always needs a hand.',
      );
    }
    const q = this.selQuest ? ql.view(this.selQuest) : undefined;
    let foot = '';
    if (q && (q.state === 'active' || q.state === 'ready') && q.kind !== 'main') {
      foot = `<button type="button" class="pb ghost danger grow" data-act="abandon" data-arg="${q.id}">Abandon</button>`;
    }
    return this.split({
      cls: 'quests',
      list: (issues(st.save).length ? '<button type="button" class="qc bugle-link" data-act="bugle" data-arg="' + issues(st.save)[0] + '">Read the Brasscap Bugle</button>' : '') + html,
      detail: q ? this.questCard(q) : '',
      key: q?.id ?? '',
      foot,
      empty: this.emptyHtml('quests', 'Journal', 'Pick a quest to read the details, objectives and pay.'),
    });
  }

  private npcName(id: string): string {
    if (id === 'board') return 'the Bounty Board';
    if (id === 'auto') return '';
    return getNpc(id)?.name ?? id;
  }

  private rewardsHtml(q: QuestView, choose = false, chosen: string | null = null): string {
    const r = q.rewards;
    let h = `<div class="rw">${r.xp ? `<span class="rw-xp">${icon('star')}<b>${fmtInt(r.xp)}</b> XP</span>` : ''}${r.money ? `<span class="rw-m">${painting('coin-purse')}${coin(r.money)}</span>` : ''}</div>`;
    const item = (id: string, count: number, act = '') => {
      const d = getDef(id);
      if (!d) return '';
      const on = chosen === id ? 'on' : '';
      const inner = `${tile(d, { count })}<span class="rw-t"><b style="color:${RARITY_COLOR[d.rarity]}">${esc(d.name)}</b><small>${typeLine(d)}</small></span>${act ? `<i class="pick">${icon('check')}</i>` : ''}`;
      return act ? `<button type="button" class="row ri ${on}" data-act="${act}" data-arg="${id}">${inner}</button>` : `<div class="row ri">${inner}</div>`;
    };
    if (r.items.length) h += `<div class="rows">${r.items.map((i) => item(i.id, i.count)).join('')}</div>`;
    if (r.choice.length) h += `<h6 class="rw-ch">Choose one</h6><div class="rows">${r.choice.map((id) => item(id, 1, choose ? 'choose' : '')).join('')}</div>`;
    return h;
  }

  private questCard(q: QuestView, inDialogue = false): string {
    const st = this.deps.state;
    const lc = LEVEL_COLOR[levelColor(q.level, st.level)];
    const giver = this.npcName(q.giver);
    const obj = q.objectives
      .slice(0, stepsShown(q))
      .map((o, i) => {
        const cls = o.done ? 'done' : i === q.current && q.state === 'active' ? 'cur' : q.state === 'available' ? '' : 'later';
        const n = o.need ? `<b>${o.done ? o.need : (o.count ?? 0)}/${o.need}</b>` : '';
        return `<li class="${cls}"><i>${o.done ? icon('check') : ''}</i><span>${esc(o.text)}</span>${n}</li>`;
      })
      .join('');
    const ready = q.state === 'ready' ? `<p class="qd-ready">${icon('check')}Ready to hand in to <b>${esc(this.npcName(q.turnIn))}</b></p>` : '';
    return `<div class="qd ${q.kind}">
      <p class="qk">${q.kind === 'main' ? icon('star') : ''}${QUEST_KIND[q.kind]}</p>
      <h3>${esc(q.name)}</h3>
      <p class="qd-meta"><i class="lvl" style="--lc:${lc}">${q.level}</i><span>Level ${q.level}${giver && !inDialogue ? ` · ${esc(q.giver === 'board' ? 'Bounty Board' : giver)}` : ''}</span></p>
      ${ready}
      <p class="qd-sum">${esc(q.summary)}</p>
      <h5 class="pn-h">Objectives</h5>
      <ul class="obj">${obj}</ul>
      <h5 class="pn-h">Rewards</h5>
      ${this.rewardsHtml(q)}
    </div>`;
  }

  // ------------------------------------------------------------------ map

  private syncMarks(): void {
    const disc = this.deps.state.save.discovered;
    const mask = railMask(this.deps.state.save.flags);
    if (disc.length !== this.marksN || mask !== this.railOpen) {
      this.marksN = disc.length;
      this.railOpen = mask;
      buildMarks(disc, this.marks, this.deps.state.save.flags);
      this.mapDirty = true;
    }
    const rev = this.deps.quests.revision;
    if (rev !== this.wpRev) {
      this.wpRev = rev;
      this.liveMark = undefined;
      const w = this.deps.quests.waypoints();
      this.wps.length = 0;
      this.wps.push(...w);
      this.pinsN = -1;
      this.mapDirty = true;
    }
    // pins follow the quest log, finds, places and level (bests and kills: on opening the map)
    const save = this.deps.state.save;
    const n = save.collected.length + disc.length + save.level * 4096 + sheets(save.flags).length * 0.1;
    if (n !== this.pinsN) {
      this.pinsN = n;
      buildPins(save, this.deps.quests, this.pins);
      this.mapDirty = true;
    }
  }

  private nearestPoi() {
    const p = this.deps.player.pos;
    let best = POIS[0]!;
    let bd = Infinity;
    for (const x of POIS) {
      const d = (x.x - p.x) ** 2 + (x.z - p.z) ** 2;
      if (d < bd) {
        bd = d;
        best = x;
      }
    }
    return best;
  }

  private mapHtml(): string {
    this.syncMarks();
    const m = this.selPoi ? this.marks.find((x) => x.id === this.selPoi) : undefined;
    const pin = this.selPoi && !m ? this.pins.find((x) => x.id === this.selPoi) : undefined;
    const lookout = m && lookouts[m.id];
    const target = m ? lookout ?? doorway(m.id) ?? POIS.find(p => p.id === m.id) : pin ?? this.wps[0];
    const from = this.deps.player.pos;
    const walk = !this.selPoi && this.wps[0]?.questId === 'mq01' && this.deps.state.save.quests.mq01?.objective === 2
      ? liftWalk(from) : undefined;
    const route = this.view.route = walk ? {pts:[from,...walk.pts], walk:walk.walk} : this.routes && target ? this.routes.path(from, {
      ...target, y: 'y' in target && target.y !== undefined ? target.y : this.deps.terrain.heightAt(target.x, target.z),
    }, (l,up) => accessible(this.deps.state.save,l,up)) : null;
    const way = route ? directions(route) : this.routes ? 'No surveyed path' : '';
    let detail = pin ? this.pinHtml(pin) + (way ? `<p class="poi-d">${way}</p>` : '') : '';
    let foot = '';
    if (m) {
      const poi = POIS.find((p) => p.id === m.id)!;
      const reg = REGION[poi.region];
      const p = this.deps.player.pos;
      const end = lookout ?? doorway(m.id) ?? poi;
      const dist = Math.hypot(end.x - p.x, end.z - p.z);
      const here = dist < 10 && Math.abs((end.y ?? this.deps.terrain.heightAt(end.x,end.z)) - p.y) < 6;
      const wpHere = this.wps.filter((w) => w.poi === m.id || Math.hypot(w.x - poi.x, w.z - poi.z) < 12);
      const kind = m.travel ? 'Hitching Post' : POI_KIND[m.kind];
      detail = `<div class="poi">
        <div class="poi-h"><span class="pg ${m.named ? (m.travel ? 'tr' : m.kind) : 'unk'}">${m.named ? icon(poiGlyph(m)) : '?'}</span><div><h3>${esc(m.name)}${lookout ? ' lookout' : ''}</h3><p>${m.named ? `${kind} · ` : ''}${esc(reg?.[0] ?? '')}${reg ? ` <span class="dim">${reg[1]}</span>` : ''}</p></div></div>
        <p class="poi-d">${here ? `${icon('compass')}You are here` : `${icon('compass')}${Math.round(dist)} m ${this.bearing(end.x - p.x, end.z - p.z)}`}</p>
        ${!here && way ? `<p class="poi-q">${way}</p>` : ''}
        <p class="pn-none">${placeLevel(poi,this.deps.terrain)} · ${m.discovered ? 'Visited' : 'Unexplored'}</p>
        ${m.reopened ? `<p class="poi-q">${icon('flag')}${esc(m.reopened)}</p>` : ''}
        ${wpHere.map((w) => `<p class="poi-q">${icon('bang')}${esc(w.label)}</p>`).join('')}
        ${m.named && m.kind === 'activity' ? activitiesAt(poi.x, poi.z).map((a) => this.bestHtml(a.id)).join('') : ''}
        ${m.travel && !m.discovered ? `<p class="pn-none">Find this hitching post on horseback to ride here from any other.</p>` : ''}
      </div>`;
      if (m.travel && m.discovered && !here) foot = `<button type="button" class="pb pri grow" data-act="ride" data-arg="${m.id}">${icon('horseshoe')}Ride to ${esc(m.name)}</button>`;
    }
    const wps = this.wps
      .map((w, i) => {
        const q = this.deps.quests.view(w.questId);
        return `<button type="button" class="row wp" data-act="wp" data-arg="${i}"><i class="dia ${i === 0 ? 'main' : ''}"></i><span class="rw-t"><b>${esc(w.label)}</b><small>${esc(q?.name ?? '')}</small></span></button>`;
      })
      .join('');
    const side = `<h5 class="pn-h">Tracked</h5>${wps ? `<div class="rows">${wps}</div>` : `<p class="pn-none">No objectives to show.</p>`}<h5 class="pn-h">Legend</h5>${this.legendHtml()}`;
    return this.split({
      cls: 'map',
      list: `<div class="mp-host"></div>`,
      detail,
      key: m?.id ?? pin?.id ?? '',
      foot,
      empty: side,
    });
  }

  /** "Best 420 · Silver · Gold at 500" for an activity, or that it is still to run. */
  private bestHtml(actId: string): string {
    const r = buildRecords(this.deps.state.save).pastimes.find((p) => p.id === actId);
    if (!r) return '';
    const medal = r.medal ? `<span class="md ${r.medal}">${icon('medal')}</span>` : `<span class="md ${r.best ? 'ran' : ''}">${icon('medal')}</span>`;
    return `<div class="poi-b">${medal}<span class="rw-t"><b>${r.best ? `Best ${esc(r.best)}` : 'No run on the board'}</b><small>${esc(r.next || 'Gold')}</small></span></div>`;
  }

  /** The detail card of a pin (someone with work, a pastime, a find, a beaten foe). */
  private pinHtml(pin: MapPin): string {
    const p = this.deps.player.pos;
    const dist = Math.hypot(pin.x - p.x, pin.z - p.z);
    const where = `<p class="poi-d">${dist < 12 ? `${icon('compass')}You are here` : `${icon('compass')}${Math.round(dist)} m ${this.bearing(pin.x - p.x, pin.z - p.z)}`}</p>`;
    const head = (cls: string, mark: string, title: string, sub: string) =>
      `<div class="poi-h"><span class="pg ${cls}">${mark}</span><div><h3>${esc(title)}</h3><p>${esc(sub)}</p></div></div>`;
    switch (pin.kind) {
      case 'activity':
        return `<div class="poi">${head('activity', icon('aim'), pin.name, 'Pastime')}${where}<p class="poi-t">${esc(pin.note)}</p>${this.bestHtml(pin.id.slice(4))}</div>`;
      case 'find':
        return `<div class="poi">${head('find', icon(pin.glyph), pin.name, pin.id.startsWith('sheet:') ? 'On your survey sheet' : 'Found')}${where}<p class="poi-t read">${esc(pin.note)}</p></div>`;
      case 'foe':
        return `<div class="poi">${head('foe', icon('poster'), pin.name, 'Named enemy')}${where}<p class="poi-t">${esc(pin.note.replace(/^./, (ch) => ch.toUpperCase()))}. The likes of this one do not stay buried long.</p></div>`;
      default: {
        const q = this.deps.quests;
        const npc = pin.id === 'board' ? 'board' : pin.id.slice(4);
        const pay = q.list('ready').filter((x) => x.turnIn === npc);
        const work = (npc === 'board' ? q.board() : q.list('available')).filter((x) => x.state === 'available' && x.giver === npc);
        const lvl = this.deps.state.level;
        const line = (x: QuestView, mark: string, cls: string, tail: string) =>
          `<p class="poi-q ${cls}"><i class="qm">${mark}</i><span>${esc(x.name)}<small>${tail}</small></span></p>`;
        const rows = [
          ...pay.map((x) => line(x, '?', '', 'Pay waiting')),
          ...work.map((x) => (x.level > lvl ? line(x, '!', 'low', `Level ${x.level} · too green yet`) : line(x, '!', '', `Level ${x.level}`))),
        ].join('');
        const mark = pin.kind === 'handin' ? '?' : '!';
        return `<div class="poi">${head(`qp ${pin.kind}`, mark, pin.name, pin.note)}${where}${rows || `<p class="poi-q"><i class="qm">?</i><span>Wants a word with you</span></p>`}</div>`;
      }
    }
  }

  private bearing(dx: number, dz: number): string {
    const a = (Math.atan2(dx, -dz) * 180) / Math.PI;
    const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
    return dirs[(Math.round(a / 45) + 8) % 8]!;
  }

  private legendHtml(): string {
    const item = (cls: string, ic: string, label: string) => `<li><span class="pg ${cls}">${ic === '?' || ic === '!' ? ic : icon(ic)}</span>${label}</li>`;
    return `<h6 class="leg-h">Your business</h6><ul class="leg">
      <li><span class="pg you">${icon('you')}</span>You</li>
      <li><span class="pg"><i class="dia main"></i></span>Tracked objective</li>
      ${item('qp offer', '!', 'Work offered')}
      ${item('qp handin', '?', 'Pay waiting')}
      ${item('tr', 'horseshoe', 'Hitching post')}
      ${item('reopened', 'train', 'Locomotive')}
      <li><span class="pg visited">${icon('peak')}</span>Visited</li>
      <li><span class="pg mp-door"></span>Entrance</li>
      ${item('reopened', 'flag', 'Line reopened')}
      ${item('activity', 'aim', 'Pastime')}
    </ul><h6 class="leg-h">The country</h6><ul class="leg">
      ${item('town', 'town', 'Town')}
      ${item('landmark', 'peak', 'Landmark')}
      ${item('camp', 'tent', 'Camp')}
      ${item('dungeon', 'skull', 'Dungeon')}
      ${item('mine', 'pick', 'Mine')}
      ${item('vista', 'eye', 'Vista')}
      ${item('trailhead', 'flag', 'Trailhead')}
      ${item('unk', '?', 'Unexplored')}
    </ul><h6 class="leg-h">Your marks</h6><ul class="leg">
      ${item('find', 'coin', 'Find')}
      ${item('foe', 'poster', 'Named enemy')}
    </ul>`;
  }

  private bindMap(): void {
    const cv = this.mapCanvas;
    cv.style.touchAction = 'none';
    // Pointer-up opens the detail sheet at once. Suppress the compatibility
    // click, which would hit the sheet that just appeared under the finger.
    cv.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    // the desktop sheet is scaled (--k): bring the pointer back to layout px
    const local = (e: PointerEvent | WheelEvent) => {
      const r = cv.getBoundingClientRect();
      const k = r.width > 1 ? cv.offsetWidth / r.width : 1;
      return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
    };
    const rebase = () => {
      const pts = [...this.ptrs.values()];
      const g = this.gest;
      g.s0 = this.view.scale;
      if (pts.length >= 2) {
        g.d0 = Math.max(10, Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y));
        g.mx = (pts[0]!.x + pts[1]!.x) / 2;
        g.my = (pts[0]!.y + pts[1]!.y) / 2;
      } else if (pts.length === 1) {
        g.mx = pts[0]!.x;
        g.my = pts[0]!.y;
      }
      g.wx = this.view.cx + (g.mx - this.mapW / 2) / this.view.scale;
      g.wz = this.view.cz + (g.my - this.mapH / 2) / northScale(this.view.scale,this.mapW,this.mapH);
    };
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      cv.setPointerCapture(e.pointerId);
      this.ptrs.set(e.pointerId, local(e));
      if (this.ptrs.size === 1) {
        this.gest.moved = 0;
        this.gest.t0 = performance.now();
      } else this.gest.moved = 99;
      rebase();
      this.mapEl.classList.add('drag');
    });
    cv.addEventListener('pointermove', (e) => {
      const p = this.ptrs.get(e.pointerId);
      if (!p) return;
      const n = local(e);
      this.gest.moved += Math.hypot(n.x - p.x, n.y - p.y);
      p.x = n.x;
      p.y = n.y;
      const pts = [...this.ptrs.values()];
      const g = this.gest;
      let mx = pts[0]!.x;
      let my = pts[0]!.y;
      let s = g.s0;
      if (pts.length >= 2) {
        mx = (pts[0]!.x + pts[1]!.x) / 2;
        my = (pts[0]!.y + pts[1]!.y) / 2;
        s = g.s0 * (Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) / g.d0);
      }
      this.view.scale = this.clampScale(s);
      // keep the grabbed world point under the fingers
      this.view.cx = g.wx - (mx - this.mapW / 2) / this.view.scale;
      this.view.cz = g.wz - (my - this.mapH / 2) / northScale(this.view.scale,this.mapW,this.mapH);
      this.clampView();
      this.mapDirty = true;
    });
    const up = (e: PointerEvent) => {
      if (!this.ptrs.has(e.pointerId)) return;
      const n = local(e);
      const tap = this.ptrs.size === 1 && this.gest.moved < 8 && performance.now() - this.gest.t0 < 600;
      this.ptrs.delete(e.pointerId);
      rebase();
      if (!this.ptrs.size) this.mapEl.classList.remove('drag');
      if (tap && e.type === 'pointerup') this.mapTap(n.x, n.y);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const n = local(e);
        const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
        this.zoomAt(n.x, n.y, Math.exp(-e.deltaY * unit * 0.0016));
      },
      { passive: false },
    );
    new ResizeObserver(() => this.resizeMap()).observe(this.mapEl);
  }

  private mapTap(x: number, y: number): void {
    const hit = this.map.hitTest(x, y, this.mapW, this.mapH, this.view);
    if (hit) {
      this.pick(() => (this.selPoi = hit.id), false);
      this.mapDirty = true;
    } else if (this.selPoi) {
      this.deselect();
    }
  }

  private minScale(): number {
    return MapRenderer.fitScale(this.mapW || 300, this.mapH || 300);
  }

  private clampScale(s: number): number {
    return Math.max(this.minScale(), Math.min(9, s));
  }

  private clampView(): void {
    const v = this.view;
    // allow panning until the zone edge reaches the middle of the view
    v.cx = Math.max(-10, Math.min(ZONE_M + 10, v.cx));
    v.cz = Math.max(-10, Math.min(ZONE_M + 10, v.cz));
    const halfW = this.mapW / 2 / v.scale;
    const halfH = this.mapH / 2 / northScale(v.scale,this.mapW,this.mapH);
    if (halfW * 2 >= ZONE_M + 20) v.cx = ZONE_M / 2;
    if (halfH * 2 >= ZONE_M + 20) v.cz = ZONE_M / 2;
  }

  private zoomAt(x: number, y: number, f: number): void {
    const v = this.view;
    const wx = v.cx + (x - this.mapW / 2) / v.scale;
    const wz = v.cz + (y - this.mapH / 2) / northScale(v.scale,this.mapW,this.mapH);
    v.scale = this.clampScale(v.scale * f);
    v.cx = wx - (x - this.mapW / 2) / v.scale;
    v.cz = wz - (y - this.mapH / 2) / northScale(v.scale,this.mapW,this.mapH);
    this.clampView();
    this.mapDirty = true;
  }

  private resizeMap(): void {
    if (this.mode !== 'map') return;
    // layout size: the sheet may still be mid scale-in transition
    const w = this.mapEl.offsetWidth;
    const h = this.mapEl.offsetHeight;
    if (w < 2 || h < 2) return;
    // keep the ink sharp when the desktop sheet is scaled up
    const zoom = Math.max(1, this.mapEl.getBoundingClientRect().width / w);
    const dpr = Math.min(2.5, (window.devicePixelRatio || 1) * zoom);
    if (w !== this.mapW || h !== this.mapH || dpr !== this.view.dpr) {
      if (!this.mapW || this.view.scale <= this.minScale() + .001) this.mapFit = true;
      this.mapW = w;
      this.mapH = h;
      this.view.dpr = dpr;
      this.mapCanvas.width = Math.round(w * dpr);
      this.mapCanvas.height = Math.round(h * dpr);
      this.mapDirty = true;
    }
    if (this.mapFit) {
      this.mapFit = false;
      this.view.cx = this.view.cz = ZONE_M / 2;
      this.view.scale = this.minScale();
    }
    this.view.scale = this.clampScale(this.view.scale);
    this.clampView();
    // (a phone has the zoom buttons at the foot of the map: panels.css .mp-ctl)
    if (this.view.corner) this.view.corner.bottom = this.layout() !== 'desktop';
  }

  private drawMap(): void {
    this.syncMarks();
    if ((!this.mapDirty && !this.map.survey.spreading) || this.mapW < 2) return;
    this.mapDirty = false;
    this.view.selected = this.selPoi;
    this.view.locomotive = this.deps.locomotive?.();
    const layer = this.view.layer;
    const all = !layer || layer === 'All';
    this.view.pois = all ? this.marks : this.marks.filter((_,i) => placeLevel(POIS[i]!,this.deps.terrain) === layer);
    this.view.pins = all ? this.pins : this.pins.filter(p => placeLevel(p,this.deps.terrain) === layer);
    this.view.waypoints = all ? this.wps : this.wps.filter(p => placeLevel(p,this.deps.terrain) === layer);
    this.map.drawFull(this.mapCtx, this.mapW, this.mapH, this.view);
  }

  // ------------------------------------------------------------------ shop

  private qtyMax(): number {
    const st = this.deps.state;
    if (this.shop.id === TRUNK) return 1;
    const sel = this.shop.sel;
    if (!sel) return 1;
    if (this.shop.tab === 'buy') {
      const def = getDef(sel);
      if (!def || !def.price) return 1;
      const stack = def.type === 'item' ? def.stack : 1;
      return Math.max(1, Math.min(stack, Math.floor(st.money / def.price), st.inv.spaceFor(sel)));
    }
    const s = st.save.bags[Number(sel)];
    return Math.max(1, s?.count ?? 1);
  }

  private fitList(): string {
    const st = this.deps.state;
    const seen = new Set<string>();
    let list = '';
    for (const slot of ['ranged', 'ranged2'] as const) {
      const w = st.weapon(slot);
      if (!w || seen.has(w.id)) continue;
      seen.add(w.id);
      list += '<h3>' + esc(w.name) + '</h3>';
      for (const f of FITS) {
        const on = !!(fittings(w) & f.bit);
        const v = w[f.stat]! / (f.stat === 'reload' ? Math.max(.5, st.reloadSpeed) : 1);
        const fmt = (x: number) => Number(x.toFixed(3)) + f.unit;
        const change = fmt(v) + (on ? '' : ' → ' + fmt(v * f.scale));
        list += `<button type="button" class="row stk" data-act="fit" data-arg="${w.id}:${f.bit}" ${on || st.money < f.price ? 'disabled' : ''}>
          <span class="rw-t"><b>${fitName(w.cls, f)}</b><small>${f.label} · ${change}</small></span>
          ${on ? '<strong>Fitted</strong>' : coin(f.price, st.money < f.price ? 'bad' : '')}</button>`;
      }
    }
    return `<div class="shop gun-fits"><div class="purse">${coin(st.money)} <span>Fitch’s bench</span></div>
      <div class="rows">${list || this.emptyHtml('hat', 'No gun in hand', 'Equip a gun, then bring it to Fitch.')}</div></div>`;
  }

  /** The trunk in room nine: what is in it, what is in the bags, and a stack goes from the one to the other. */
  private trunkHtml(): string {
    const st = this.deps.state;
    const out = this.shop.tab === 'buy';
    const from = out ? inTrunk(st) : st.save.bags;
    const list = from.map((s, i) => {
      const def = getDef(s.id);
      if (!def) return '';
      const no = !out && !stowable(s.id);
      return `<button type="button" class="row stk ${no ? 'locked' : ''} ${this.shop.sel === String(i) ? 'on' : ''}" data-act="stock" data-arg="${i}">${tile(def, { count: s.count })}<span class="rw-t"><b style="color:${RARITY_COLOR[def.rarity]}">${esc(def.name)}</b><small>${typeLine(def)}</small></span>${no ? '<span class="lv">Keep it by you</span>' : ''}</button>`;
    }).join('') || (out ? this.emptyHtml('bags', 'An empty trunk', 'Put in what you want to keep and not carry.') : this.emptyHtml('bags', 'Empty saddlebags', 'Nothing to put in.'));
    const s = this.shop.sel !== null ? from[Number(this.shop.sel)] : undefined;
    const def = s && getDef(s.id);
    const can = !!s && (out || stowable(s.id));
    return this.split({
      cls: 'shop',
      top: `<div class="bg-cap"><span class="lbl">Trunk</span><b>${trunkUsed(st)}</b><span class="of">/ ${trunkRoom(st)}</span></div><div class="bg-cap"><span class="lbl">Bags</span><b>${st.inv.used}</b><span class="of">/ ${st.inv.capacity}</span></div>`,
      list: `<div class="rows">${list}</div>`,
      detail: s && def ? this.itemCard(def, { count: s.count, compare: targetSlot(def, st) }) : '',
      key: s ? `t${this.shop.tab}${this.shop.sel}:${s.id}` : '',
      foot: s && def ? `<button type="button" class="pb pri grow" data-act="${out ? 'buy' : 'sell'}" data-arg="${s.id}" ${can ? '' : 'disabled'}>${out ? 'Take it out' : can ? 'Put it in' : 'Keep it by you'}</button>` : '',
      empty: this.emptyHtml('bags', 'Your trunk', out ? 'Pick something to take out.' : 'Pick something from your saddlebags to put in.'),
    });
  }

  private moveTrunk(): void {
    const st = this.deps.state;
    const out = this.shop.tab === 'buy';
    if (this.shop.sel === null) return;
    const n = (out ? unstow : stow)(st, Number(this.shop.sel));
    if (n) this.shop.sel = null;
    this.deps.play(n ? 'loot' : 'ui_click');
    if (!n) this.flash(out ? 'Your saddlebags are full' : 'The trunk is full', true);
    else this.deps.requestSave?.();
    this.render(false);
  }

  private shopHtml(): string {
    if (this.shop.id === TRUNK) return this.trunkHtml();
    const st = this.deps.state;
    const tab = this.shop.tab;
    if (tab === 'fit') return this.fitList();
    let list = '';
    let detail = '';
    let foot = '';
    let key = '';
    const receipt = (n: number, unit: number) =>
      `<div class="receipt"><span>${n} × $${Math.abs(unit)}</span><b>$${st.money} → $${st.money + unit * n}</b></div>`;
    if (tab === 'buy') {
      const stock = shopStock(this.shop.id, st.level, true, stageOf(st.save.quests), st.save.flags);
      const want = this.wants.shelf(this.shop.id, this.shop.sel);
      if (want) [list, detail, foot, key] = [want.list, want.detail, want.foot, want.key];
      // (Fitch's best stands at the head of the shelf with its price, and what is worse than the gun in hand at its foot)
      const { glass, rest } = this.shop.id === 'shop_gunsmith' ? inOrder(st, stock) : { glass: [], rest: stock };
      for (const l of [...glass, ...rest]) {
        const cant = l.price > st.money;
        const shown = glass.includes(l);
        if (glass.length && (l === glass[0] || l === rest[0])) list += `<h5 class="pn-h">${shown ? 'Under the glass' : 'On the rack'}</h5>`;
        list += `<button type="button" class="row stk ${l.locked ? 'locked' : ''} ${cant ? 'cant' : ''} ${this.shop.sel === l.id ? 'on' : ''}" data-act="stock" data-arg="${l.id}">${tile(l.def, {
          level: st.level,
        })}<span class="rw-t"><b style="color:${RARITY_COLOR[l.def.rarity]}">${esc(l.def.name)}</b><small>${stockSummary(l.def, st)}${shown && l.locked ? ` · Level ${l.level}` : ''}</small></span>${
          l.locked && !shown ? `<span class="lv">${icon('lock')}${l.wait ? 'Later' : `Lv ${l.level}`}</span>` : coin(l.price, cant ? 'bad' : '')
        }</button>`;
      }
      if (!stock.length && !list) list = this.emptyHtml('coin', 'Sold out', 'Nothing for sale today.');
      const line = stock.find((l) => l.id === this.shop.sel);
      if (line) {
        key = line.id;
        const n = Math.min(this.qty, this.qtyMax());
        const total = line.price * n;
        const stack = line.def.type === 'item' && line.def.stack > 1;
        detail = this.itemCard(line.def, { compare: targetSlot(line.def, st), price: `<span>Price ${coin(line.price)}${stack ? ' each' : ''}</span>` });
        const why = line.locked
          ? line.wait ?? `Level ${line.level} needed`
          : total > st.money
            ? 'Not enough money'
            : st.inv.spaceFor(line.id) < n
              ? 'Saddlebags full'
              : '';
        foot =
          (why ? '' : receipt(n, -line.price)) + (stack ? this.stepper(n) : '') + this.wants.saveItem(line.id) +
          `<button type="button" class="pb pri grow" data-act="buy" ${why ? 'disabled' : ''}>${why || `Buy ${n > 1 ? `${n} ` : ''}· ${coin(total)}`}</button>`;
      }
    } else {
      const bags = st.save.bags;
      bags.forEach((s, i) => {
        const def = getDef(s.id);
        if (!def) return;
        const v = sellValue(s.id);
        list += `<button type="button" class="row stk ${v ? '' : 'locked'} ${this.shop.sel === String(i) ? 'on' : ''}" data-act="stock" data-arg="${i}">${tile(def, {
          count: s.count,
        })}<span class="rw-t"><b style="color:${RARITY_COLOR[def.rarity]}">${esc(def.name)}</b><small>${typeLine(def)}</small></span>${v ? coin(v) + (s.count > 1 ? '<span class="unit">each</span>' : '') : `<span class="lv">Won't buy</span>`}</button>`;
      });
      if (!bags.length) list = this.emptyHtml('bags', 'Empty saddlebags', 'Nothing to sell.');
      const s = this.shop.sel !== null ? bags[Number(this.shop.sel)] : undefined;
      const def = s ? getDef(s.id) : undefined;
      if (s && def) {
        key = `s${this.shop.sel}:${s.id}`;
        const v = sellValue(s.id);
        const n = Math.min(this.qty, s.count);
        detail = this.itemCard(def, { count: s.count, compare: targetSlot(def, st), price: v ? `<span>Pays ${coin(v)}${s.count > 1 ? ' each' : ''}</span>` : `<span class="dim">The trader won't take this</span>` });
        foot = (v ? receipt(n, v) : '') + (s.count > 1 && v ? this.stepper(n) : '') + `<button type="button" class="pb pri grow" data-act="sell" data-arg="${s.id}" ${v ? '' : 'disabled'}>${v ? `Sell ${n > 1 ? `${n} ` : ''}· ${coin(v * n)}` : "Won't buy"}</button>`;
      }
    }
    return this.split({
      cls: 'shop',
      top: `<div class="bg-cap"><span class="lbl">Slots</span><b>${st.inv.used}</b><span class="of">/ ${st.inv.capacity}</span></div>${coin(st.money, 'purse')}`,
      list: `<div class="rows">${list}</div>`,
      detail,
      key,
      foot,
      empty: this.emptyHtml('coin', tab === 'buy' ? 'For sale' : 'Sell', tab === 'buy' ? 'Pick something to see the price and how it compares.' : 'Pick something from your saddlebags to sell.'),
    });
  }

  private stepper(n: number): string {
    const max = this.qtyMax();
    return `<span class="step"><button type="button" class="pb ico ghost" data-act="qty" data-arg="-1" ${n <= 1 ? 'disabled' : ''} aria-label="Fewer">${icon('minus')}</button><b>${n}</b><button type="button" class="pb ico ghost" data-act="qty" data-arg="1" ${
      n >= max ? 'disabled' : ''
    } aria-label="More">${icon('plus')}</button></span>`;
  }

  private doBuy(): void {
    if (this.shop.id === TRUNK) return this.moveTrunk();
    const st = this.deps.state;
    const id = this.shop.sel;
    if (!id) return;
    const n = Math.min(this.qty, this.qtyMax());
    const r = buy(st, this.shop.id, id, n);
    if (r.ok) {
      this.deps.play('coin');
      this.flash(`Bought ${n > 1 ? `${n} × ` : ''}${getDef(id)?.name ?? id}`);
      this.qty = 1;
      this.shop.sel = null;
    } else {
      const why = { 'unknown-shop': 'Shop is closed', 'not-stocked': 'Not stocked', locked: 'Not for you yet', 'not-for-sale': 'Not for sale', money: 'Not enough money', 'bags-full': 'Your saddlebags are full', 'not-owned': '', unsellable: '', 'bad-count': '' }[r.reason];
      this.flash(why || "Can't buy that", true);
    }
    this.render(false);
  }

  private doSell(): void {
    if (this.shop.id === TRUNK) return this.moveTrunk();
    const st = this.deps.state;
    if (this.shop.sel === null) return;
    const i = Number(this.shop.sel);
    const s = st.save.bags[i];
    if (!s) return;
    const n = Math.min(this.qty, s.count);
    const name = getDef(s.id)?.name ?? s.id;
    const go = () => {
      if (st.save.bags[i]?.id !== s.id || st.save.bags[i]!.count < n) {
        this.flash('Saddlebags changed', true);
        this.shop.sel = null;
        this.render(false);
        return;
      }
      const r = sell(st, s.id, n);
      if (r.ok) {
        this.deps.play('coin');
        this.flash(`Sold ${n > 1 ? `${n} × ` : ''}${name} for $${r.money}`);
        this.shop.sel = null;
        this.qty = 1;
      } else this.flash(r.reason === 'unsellable' ? "The trader won't take that" : "Can't sell that", true);
      this.render(false);
    };
    const def = getDef(s.id);
    if (def && def.rarity !== 'common' && def.type !== 'item') this.confirm(`Sell ${name}?`, `${RARITY_NAME[def.rarity]} pieces are hard to come by. You’ll receive $${sellValue(s.id) * n}.`, 'Sell', go);
    else go();
  }

  // ------------------------------------------------------------------ pause

  private playTime(): string {
    return playTime(this.deps.state.save.playSeconds);
  }

  private pauseHtml(): string {
    if (!this.pausePage && this.layout() !== 'portrait') this.pausePage = 'settings';
    const page = this.pausePage;
    const btn = (act: string, arg: string, ic: string, label: string, cls = '') =>
      `<button type="button" class="pz-b ${cls} ${page === arg && arg ? 'on' : ''}" data-act="${act}" data-arg="${arg}">${icon(ic)}<span>${label}</span>${act === 'page' ? icon('back', 'chev') : ''}</button>`;
    const list = `<div class="pz-menu">
      ${btn('resume', '', 'jump', 'Resume', 'pri')}
      ${btn('page', 'settings', 'gear', 'Settings')}
      ${btn('page', 'controls', this.ctlDevice === 'kbm' ? 'keyboard' : this.ctlDevice === 'pad' ? 'gamepad' : 'interact', 'Controls')}
      ${this.deps.unstuck && !input.heldBy('scene') ? btn('unstuck', '', 'compass', 'Unstuck', 'quiet') : ''}
      ${btn('quit', '', 'close', 'Save &amp; Quit to Title', 'quiet')}
    </div><p class="pz-ver">Brasscap Mesa · Level ${this.deps.state.level} · ${this.playTime()}</p>`;
    const detail = page === 'controls' ? this.controlsHtml() : this.settingsHtml();
    return this.split({ cls: 'pause page', list, detail, key: page ?? '' });
  }

  private slider(id: string, label: string, v: number, out: string): string {
    return `<div class="set"><label>${label}</label><output>${out}</output><div class="sl" data-sl="${id}" tabindex="0" role="slider" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(v * 100)}" aria-valuetext="${out}" style="--v:${v.toFixed(3)}"><i></i><b></b></div></div>`;
  }

  private toggle(id: 'invertY' | 'gyro' | 'fps', label: string, note = ''): string {
    const on = this.prefs[id];
    return `<button type="button" class="set tg ${on ? 'on' : ''}" data-act="toggle" data-arg="${id}" role="switch" aria-checked="${on}"><span><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span><i></i></button>`;
  }

  private settingsHtml(): string {
    const p = this.prefs;
    const look = (m: number) => (m - 0.3) / 2.2;
    const touch = this.layout() !== 'desktop' || input.device === 'touch';
    const mouse = !new URLSearchParams(location.search).has('touch') &&
      matchMedia('(any-pointer: fine) and (any-hover: hover)').matches;
    return `<h4 class="pz-h">Settings</h4>
      <h5 class="pn-h">Aiming</h5>
      ${touch ? this.slider('look', 'Touch look speed', look(p.look), `${p.look.toFixed(1)}×`) : ''}
      ${mouse ? this.slider('mouse', 'Mouse sensitivity', look(p.mouse), `${p.mouse.toFixed(1)}×`) : ''}
      ${this.toggle('invertY', 'Invert look up / down')}
      ${touch ? this.toggle('gyro', 'Gyro aim', 'Tilt the phone to fine-tune your aim') : ''}
      <h5 class="pn-h">Picture</h5>
      ${this.toggle('fps', 'Frame counter', 'Frames a second, in the corner')}
      <h5 class="pn-h">Sound</h5>
      ${this.slider('master', 'Master volume', p.master, `${Math.round(p.master * 100)}%`)}
      ${this.slider('music', 'Music', p.music, `${Math.round(p.music * 100)}%`)}
      ${this.slider('voice', 'Voices', p.voice, `${Math.round(p.voice * 100)}%`)}
      ${this.slider('sfx', 'Effects', p.sfx, `${Math.round(p.sfx * 100)}%`)}
      ${this.deps.voiceCredit ? `<p class="pn-note">${this.deps.voiceCredit}</p>` : ''}
      ${this.deps.musicCredit ? `<p class="pn-note">${this.deps.musicCredit}</p>` : ''}`;
  }

  private controlsHtml(): string {
    const d = this.ctlDevice;
    const seg = `<div class="seg">${(
      [
        ['touch', 'Touch'],
        ['kbm', 'Keyboard'],
        ['pad', 'Gamepad'],
      ] as const
    )
      .map(([id, l]) => `<button type="button" class="${d === id ? 'on' : ''}" data-act="ctl" data-arg="${id}">${l}</button>`)
      .join('')}</div>`;
    let rows: [string, string][] = [];
    if (d === 'touch') {
      const T: [string, string][] = [
        ['attack', 'Swing, or fire in first person'],
        ['aim', 'Aim down the sights'],
        ['dodge', 'Dodge roll'],
        ['jump', 'Jump'],
        ['star', 'Weapon skills'],
        ['heal', 'Drink a tonic'],
        ['dynamite', 'Throw dynamite'],
        ['lariat', 'Throw the lariat'],
        ['holster', 'Draw / holster'],
        ['swap', 'Swap guns'],
        ['reload', 'Reload'],
        ['mount', 'Call, mount or dismount'],
        ['interact', 'Talk, open, pick up'],
      ];
      return `<h4 class="pz-h">Controls</h4>${seg}<div class="ctl-g"><p><b>Left thumb</b> moves on the left. Push to the rim to run.</p><p><b>Right thumb</b> drags to look around.</p></div><ul class="ctl">${T.map(
        ([ic, l]) => `<li><span class="kc rd">${icon(ic)}</span>${l}</li>`,
      ).join('')}</ul>`;
    }
    if (d === 'kbm') {
      rows = [
        ['W A S D', 'Move'],
        ['Shift', 'Run'],
        ['Mouse', 'Look'],
        ['Left click', 'Swing / fire'],
        ['Right click', 'Aim (again to stop)'],
        ['Space', 'Jump'],
        ['C', 'Dodge roll'],
        ['Q · E', 'Weapon skills'],
        ['R', 'Reload'],
        ['F', 'Talk, open, pick up'],
        ['X', 'Draw / holster'],
        ['1 · 2', 'Melee / guns'],
        ['H', 'Tonic'],
        ['G', 'Dynamite'],
        ['T', 'Lariat'],
        ['V', 'Horse'],
        ['M', 'Map'],
        ['J', 'Journal'],
        ['B · I', 'Saddlebags'],
        ['K', 'Rider'],
        ['L', 'Talk and ledger'],
        ['Esc', 'Pause / close'],
      ];
    } else {
      rows = [
        ['L stick', 'Move (click to run)'],
        ['R stick', 'Look'],
        ['RT', 'Swing / fire'],
        ['LT', 'Aim'],
        ['A', 'Jump · confirm'],
        ['B', 'Dodge · back'],
        ['X', 'Talk, open, pick up'],
        ['Y', 'Draw / holster'],
        ['LB · RB', 'Weapon skills'],
        ['D-pad up', 'Tonic'],
        ['D-pad down', 'Lariat'],
        ['D-pad left', 'Reload'],
        ['D-pad right', 'Dynamite'],
        ['R3', 'Horse'],
        ['View', 'Map'],
        ['Menu', 'Pause'],
      ];
    }
    return `<h4 class="pz-h">Controls</h4>${seg}<ul class="ctl">${rows.map(([k, l]) => `<li><span class="kc">${k.split(' · ').map((x) => `<kbd>${x}</kbd>`).join('')}</span>${l}</li>`).join('')}</ul>`;
  }

  private onSliderDown = (e: PointerEvent): void => {
    const sl = (e.target as Element).closest<HTMLElement>('[data-sl]');
    if (!sl) return;
    e.preventDefault();
    sl.setPointerCapture(e.pointerId);
    sl.focus({ preventScroll: true });
    const r = sl.getBoundingClientRect();
    const inset = 14 * r.width / sl.offsetWidth;
    const set = (ev: PointerEvent) => {
      const v = (ev.clientX - r.left - inset) / Math.max(1, r.width - 2 * inset);
      this.setSlider(sl, Math.max(0, Math.min(1, v)));
    };
    set(e);
    const up = () => {
      sl.removeEventListener('pointermove', set);
      sl.removeEventListener('pointerup', up);
      sl.removeEventListener('pointercancel', up);
      sl.classList.remove('drag');
      this.savePrefs();
      this.deps.play('ui_click');
    };
    sl.classList.add('drag');
    sl.addEventListener('pointermove', set);
    sl.addEventListener('pointerup', up);
    sl.addEventListener('pointercancel', up);
  };

  private setSlider(sl: HTMLElement, v: number): void {
    const id = sl.dataset.sl!;
    sl.style.setProperty('--v', v.toFixed(3));
    sl.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    const out = sl.parentElement?.querySelector('output');
    const p = this.prefs;
    if (id === 'look' || id === 'mouse') {
      const m = Math.round((0.3 + v * 2.2) * 10) / 10;
      p[id] = m;
      if (out) out.textContent = `${m.toFixed(1)}×`;
    } else {
      const k = id as 'master' | 'music' | 'sfx' | 'voice';
      p[k] = Math.round(v * 100) / 100;
      if (out) out.textContent = `${Math.round(v * 100)}%`;
    }
    if (out) sl.setAttribute('aria-valuetext', out.textContent ?? '');
    this.applyPrefs(id === 'master' || id === 'music' || id === 'sfx' || id === 'voice');
  }

  private applyPrefs(volumes: boolean): void {
    const d = defaultSettings();
    const s = input.settings;
    const p = this.prefs;
    s.touchLookH = d.touchLookH * p.look;
    s.touchLookV = d.touchLookV * p.look;
    s.mouseSens = d.mouseSens * p.mouse;
    s.invertY = p.invertY;
    s.gyro = p.gyro;
    this.deps.onFps?.(p.fps);
    if (volumes) this.deps.onVolume?.(p.master, p.music, p.sfx, p.voice);
  }

  private savePrefs(): void {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs));
    } catch {
      /* private mode */
    }
  }

  // ================================================================== dialogue

  private showStep(): void {
    const t = this.talk;
    if (!t) return;
    const s = t.steps[t.i]!;
    const npc = getNpc(t.conv.npc);
    const me = s.k === 'line' && s.who === 'player';
    const who = s.k === 'line' ? (me ? undefined : getNpc(s.who)) : npc;
    const board = t.conv.npc === 'board';
    const name = t.aside?.name ?? (me ? 'You' : (who?.name ?? npc?.name ?? (board ? 'Bounty Board' : '')));
    const role = me ? '' : (who?.role ?? (board && s.k === 'line' ? (this.payrollSheet ? 'SILVER PAYROLL' : 'TODAY') : ''));
    const trade = t.conv.shop ? `<button type="button" class="pb ghost sm" data-act="trade">${icon('cash')}<span>Trade</span></button>` : '';
    let body = '';
    let acts = '';
    if (board && s.k === 'line') {
      const daily = t.conv.lines.slice(1).map(l => dailyNotice(l.text) ?? `<p class="poster">${esc(l.text)}</p>`).join('');
      const jobs = t.conv.offers.map(q =>
        `<button type="button" class="poster" data-act="poster" data-arg="${esc(q.id)}"><small>WANTED</small>${woodcut(q.id)}<strong>${esc(q.name.replace(/^Wanted: /, ''))}</strong><b>${q.rewards.money ? '$' + q.rewards.money : 'Reward'}</b></button>`).join('');
      const st = this.deps.state;
      const i = railwayCarStage(st.save) + 1;
      const stage = CAR_STAGES[i];
      const car = st.getFlag('train_owned') && stage
        ? `<button type="button" class="poster" data-act="buy-car" data-arg="${i}" ${st.money < stage.price ? 'disabled' : ''}>
          <small>YOUR RAILWAY CAR · ${i + 1} / 5</small>${icon('train')}<strong>${stage.name}</strong>
          <span>${stage.note}</span><span>In hand $${st.money}</span><b>$${stage.price}</b></button>` : '';
      const wants = this.wants.posters();
      body = `<div class="dl-card notices">${daily}${car}${wants}${jobs || (!daily && !car && !wants ? `<p>${esc(s.text)}</p>` : '')}</div>`;
      acts = `<button type="button" class="pb pri grow" data-act="dlgnext">${jobs ? 'Read poster' : 'Done'}</button>`;
      const run = this.deps.payroll?.();
      if (run?.available && this.payrollSheet) {
        body = `<div class="dl-card notices">${PAYROLL.map((q, i) =>
          `<button type="button" class="poster" data-act="run-take" data-arg="${i}"><small>PAYROLL</small>${icon('cash')}<strong>${q.name}</strong><span>${q.spots.length} guard${i ? 's' : ''} · Rear cars</span><span>Board at the Halt</span><b>$${q.pay}</b></button>`).join('')}</div>`;
        acts = '<button type="button" class="pb grow" data-act="run-list">Back to posters</button>';
      } else if (run?.available) {
        const label = run.active ? 'Call off run' : run.wait ? 'Payroll in ' + formatClock(run.wait) : 'Silver payroll';
        acts = `<button type="button" class="pb grow" data-act="run-list" ${!run.active && run.wait ? 'disabled' : ''}>${label}</button>` + acts;
      }
    } else if (s.k === 'line') {
      body = `<p class="dl-text"><span class="a"></span><span class="b"></span></p>`;
      const last = t.i === t.steps.length - 1;
      const device = hintDevice(input.device, this.ui);
      const key = device === 'kbm' ? 'Enter' : device === 'pad' ? 'A' : '';
      const cue = `${key ? 'Press ' + key : 'Tap'} ${last ? 'to finish' : 'to continue'}`;
      const action = key ? `<kbd>${key}</kbd>${last ? 'Finish' : 'Continue'}` : this.cueSeen ? '' : cue;
      acts = `${trade}<button type="button" class="dl-more" data-act="dlgnext" aria-label="${cue}">${action}<i></i></button>`;
      if (last && t.aside?.choices.length) acts = t.aside.choices.map((c, i) =>
        `<button type="button" class="pb grow" data-act="aside" data-arg="${i}">${esc(c.label)}</button>`).join('');
    } else if (s.k === 'offer') {
      body = `<div class="dl-card">${this.questCard(s.q, true)}</div>`;
      acts = `${trade}<span class="grow"></span><button type="button" class="pb ghost" data-act="later">Later</button><button type="button" class="pb pri" data-act="accept">Accept</button>`;
    } else {
      const need = s.q.rewards.choice.length > 0 && !t.choice;
      body = `<div class="dl-card done"><p class="qk">${icon('check')}Quest complete</p><h3>${esc(s.q.name)}</h3>${this.rewardsHtml(s.q, true, t.choice)}</div>`;
      acts = `${trade}<span class="grow"></span><button type="button" class="pb pri" data-act="collect" ${need ? 'disabled' : ''}>${need ? 'Choose a reward' : 'Collect'}</button>`;
    }
    this.dlgEl.className = `pn-dlg on ${s.k} ${me ? 'me' : ''}`;
    this.dlgEl.classList.toggle('board', board);
    this.dlgEl.innerHTML = `<div class="dl-plate"><b>${esc(name)}</b>${role ? `<small>${esc(role)}</small>` : ''}</div>
      <div class="dl-box"><button type="button" class="dl-x" data-act="bye" aria-label="Leave">${icon('close')}</button>${body}<div class="dl-acts">${acts}</div></div>`;
    if (hintDevice(input.device, this.ui) === 'kbm') {
      for (const b of this.dlgEl.querySelectorAll<HTMLButtonElement>('.dl-acts .pb:enabled')) {
        const act = b.dataset.act;
        if (act === 'accept' || act === 'later' || act === 'collect' || act === 'dlgnext') {
          const cap = document.createElement('kbd');
          cap.textContent = act === 'later' ? 'Esc' : 'Enter';
          b.prepend(cap);
        }
      }
    }
    this.catchEl.classList.add('on');
    this.deps.say?.((s.k === 'line' && s.id) || null, s.k === 'line' ? s : undefined);
    if (s.k === 'line') {
      t.shown = board || t.aside || matchMedia('(prefers-reduced-motion: reduce)').matches ? s.text.length : 0;
      t.t = 0;
      this.paintLine();
    }
  }

  private paintLine(): void {
    const t = this.talk;
    if (!t) return;
    const s = t.steps[t.i]!;
    if (s.k !== 'line') return;
    const a = this.dlgEl.querySelector('.dl-text .a');
    const b = this.dlgEl.querySelector('.dl-text .b');
    if (!a || !b) return;
    a.textContent = s.text.slice(0, t.shown);
    b.textContent = s.text.slice(t.shown);
    this.dlgEl.classList.toggle('typing', t.shown < s.text.length);
  }

  private tickTalk(dt: number): void {
    const t = this.talk;
    if (!t) return;
    const s = t.steps[t.i];
    if (s?.k !== 'line' || t.shown >= s.text.length) return;
    t.t += dt;
    let changed = false;
    for (;;) {
      const prev = s.text[t.shown - 1] ?? '';
      const delay = /[.!?]/.test(prev) ? 0.2 : /[,;:—]/.test(prev) ? 0.09 : 0.022;
      if (t.t < delay || t.shown >= s.text.length) break;
      t.t -= delay;
      t.shown++;
      changed = true;
    }
    if (changed) this.paintLine();
  }

  /** A tap anywhere: finish the line, or go on. Cards need their buttons. */
  private dlgTap(): void {
    const t = this.talk;
    if (!t) return;
    const s = t.steps[t.i]!;
    if (s.k !== 'line') return;
    if (t.shown < s.text.length) {
      t.shown = s.text.length;
      this.paintLine();
      return;
    }
    if (t.conv.npc !== 'board') this.cueSeen = true;
    if (t.i === t.steps.length - 1 && t.aside?.choices.length) {
      this.dlgEl.querySelector<HTMLElement>('[data-act=aside]')?.focus({ preventScroll: true });
      return;
    }
    this.deps.play('ui_click');
    this.nextStep();
  }

  /** Enter / A / Esc / B in a conversation. */
  private dlgKey(): void {
    const t = this.talk;
    if (!t) return;
    const s = t.steps[t.i]!;
    if (s.k === 'line') this.dlgTap();
    else if (s.k === 'offer') this.act(input.pressed('confirm') ? 'accept' : 'later', '');
    else if (!s.q.rewards.choice.length || t.choice) this.act('collect', '');
  }

  private nextStep(): void {
    const t = this.talk;
    if (!t) return;
    t.i++;
    t.choice = null;
    if (t.i >= t.steps.length) this.endTalk(true);
    else this.showStep();
  }

  private endTalk(sound: boolean): void {
    const t = this.talk;
    if (!t) return;
    this.talk = null;
    this.deps.say?.(null);
    this.dlgEl.classList.remove('on');
    this.catchEl.classList.remove('on');
    this.root.classList.remove('talking');
    if (sound) this.deps.play('ui_close');
    this.syncOpen();
    t.done();
  }
}

