// Data shapes for everything the game is made of. Catalogues that fill these
// in live in src/game/data/; the systems that consume them live beside this.

export type Rarity = 'common' | 'fine' | 'rare' | 'epic' | 'legendary';

// ------------------------------------------------------------------ weapons

export type WeaponClass =
  // melee (always third person)
  | 'knife'
  | 'sabre'
  | 'pick'
  | 'maul'
  | 'hatchet'
  // ranged (first person while drawn)
  | 'revolvers'
  | 'lever'
  | 'coachgun'
  | 'buffalo'
  | 'crank'
  // thrown / tool
  | 'dynamite'
  | 'lariat';

export type WeaponSlot = 'melee' | 'ranged' | 'thrown' | 'tool';

/** How a gun that fires by itself runs. */
export interface AutoWorks {
  /** Seconds from still to its full rate, and from there back to still once let go. */
  up: number;
  down: number;
  /** Share of its rate it starts at. */
  from: number;
  /** Share of its rate left at the last round, for one that runs off a spring. */
  tired?: number;
  /** Degrees the cone has opened by after `run` rounds without a rest. */
  opens: number;
  run: number;
  /** Share of a walk left to whoever carries it while it fires. */
  pace?: number;
}

export interface WeaponDef {
  id: string;
  name: string;
  desc: string;
  cls: WeaponClass;
  slot: WeaponSlot;
  rarity: Rarity;
  /** Level needed to equip. */
  reqLevel: number;
  /** Shop price in silver dollars (0 = not sold). */
  price: number;
  /** Damage per hit, or per pellet for the coach gun, before level scaling. */
  damage: number;
  /** Chance 0..1 and multiplier of a critical hit (head shots always crit). */
  critChance: number;
  critMult: number;
  /** How hard a hit shoves / staggers, 0..1. */
  stagger: number;

  // --- melee
  /** Seconds each swing of the combo takes. */
  swingTimes?: number[];
  /** Damage multiplier of each swing in the combo. */
  swingMults?: number[];
  /** Reach in metres and the arc swept in degrees. */
  reach?: number;
  arc?: number;

  // --- ranged
  /** Rounds per minute, magazine size, seconds to reload the whole magazine. */
  rpm?: number;
  mag?: number;
  reload?: number;
  /** Pellets per shot and cone half-angle in degrees (hip / aimed). */
  pellets?: number;
  spread?: number;
  spreadAimed?: number;
  /** Full damage inside [0], none beyond [1] (metres). */
  falloff?: [number, number];
  /** Camera kick in degrees per shot. */
  recoil?: number;
  /** Field-of-view multiplier while aiming down sights (<1 zooms). */
  zoom?: number;
  /** Extra bodies a round passes through. */
  pierce?: number;
  /** It goes on by itself while the trigger is held, at `rpm` (auto-fire.ts). */
  auto?: AutoWorks;
  /** Rounds that go home at a time in a reload: a drum goes on with all of them (1 if not said, a pair of revolvers one each). */
  loads?: number;
  /** Every `n`th round out of the magazine hits `mult` times as hard and goes through `pierce` more bodies. */
  nth?: { n: number; mult: number; pierce: number };

  // --- thrown
  fuse?: number;
  radius?: number;

  /** Skill ids granted while this weapon is in hand (0-2). */
  skills: string[];
}

export interface SkillDef {
  id: string;
  name: string;
  desc: string;
  /** Icon key drawn by the HUD. */
  icon: string;
  cooldown: number;
  /** Stamina spent. */
  cost: number;
  /** Damage as a multiple of weapon damage. */
  mult: number;
  /** Free-form numbers the skill's implementation reads (radius, hits, ...). */
  params: Record<string, number>;
}

// ------------------------------------------------------------------ gear & items

export type GearSlot = 'hat' | 'coat' | 'boots' | 'charm';

export interface GearDef {
  id: string;
  name: string;
  desc: string;
  slot: GearSlot;
  rarity: Rarity;
  reqLevel: number;
  price: number;
  /** Flat bonuses. */
  armor?: number;
  maxHp?: number;
  maxStamina?: number;
  /** Fractions, e.g. 0.05 = +5%. */
  power?: number;
  crit?: number;
  moveSpeed?: number;
  reloadSpeed?: number;
  /** Visual key (hat shape / coat colour) for the character builder. */
  look: string;
}

export type ItemKind = 'consumable' | 'ammo' | 'material' | 'quest' | 'collectible' | 'junk';

export interface ItemDef {
  id: string;
  name: string;
  desc: string;
  kind: ItemKind;
  rarity: Rarity;
  /** Max per stack in the saddlebags. */
  stack: number;
  price: number;
  /** Sell value. */
  value: number;
  icon: string;
  /** Consumables: what using it does. */
  heal?: number;
  healOverTime?: { amount: number; seconds: number };
  stamina?: number;
  buff?: { stat: 'power' | 'armor' | 'moveSpeed' | 'crit'; amount: number; seconds: number };
  cooldown?: number;
}

/** Anything that can sit in the saddlebags. */
export type AnyItemDef = (WeaponDef & { type: 'weapon' }) | (GearDef & { type: 'gear' }) | (ItemDef & { type: 'item' });

// ------------------------------------------------------------------ enemies

/** Which body the renderer builds. */
export type Rig = 'humanoid' | 'quadruped' | 'serpent' | 'flyer' | 'crawler';

/** Which brain drives it. */
export type Brain =
  | 'melee' // closes and swings
  | 'gunner' // keeps range, strafes, shoots
  | 'thrower' // lobs dynamite from mid range
  | 'rider' // mounted gunner, circles at a gallop
  | 'beast' // pack animal: circles, lunges
  | 'snake' // coils, strikes when close
  | 'wyrm' // burrows, erupts under the player
  | 'flyer' // circles overhead, swoops
  | 'crawler' // skitters, leaps
  | 'boss'; // scripted by bossId

export type LevelBand = '1-3' | '4-6' | '7-9' | '10-12' | '13-15' | '16-18' | '20';

export interface EnemyDef {
  id: string;
  name: string;
  rig: Rig;
  brain: Brain;
  /** Visual key for the model factory (e.g. 'coyote', 'tin_cutthroat'). */
  look: string;
  band: LevelBand;
  /** Model scale. */
  scale: number;
  /** Multipliers on the level's baseline (1 = a standard enemy of that level). */
  hpMult: number;
  dmgMult: number;
  /** Metres per second when chasing. */
  speed: number;
  /** Aggro radius and how far it will chase from home. */
  sight: number;
  leash: number;
  /** Attack reach (melee) or preferred range (ranged). */
  range: number;
  /** Seconds between attacks. */
  attackEvery: number;
  /** 0..1: how much stagger it shrugs off. */
  poise: number;
  /** Loot table id. */
  loot: string;
  /** XP as a multiple of the level's baseline. */
  xpMult: number;
  /** For rare variants: the common enemy they replace, and the chance. */
  rareOf?: string;
  rareChance?: number;
  elite?: boolean;
  boss?: boolean;
  /** Weapon class shown in hand (humanoids). */
  weapon?: WeaponClass;
  /** Title under the name plate ("Tin Hand", "Wanted", ...). */
  title?: string;
}

export interface LootEntry {
  /** Item / weapon / gear id, or '$' for silver dollars. */
  id: string;
  chance: number;
  min: number;
  max: number;
}

export interface LootTable {
  id: string;
  /** Always-rolled entries. */
  rolls: LootEntry[];
  /** Pick at most one of these (weighted by chance). */
  oneOf?: LootEntry[];
}

// ------------------------------------------------------------------ world content

export interface NpcDef {
  id: string;
  name: string;
  /** Short role shown under the name ("Sheriff", "Gunsmith"). */
  role: string;
  /** Visual key for the character builder. */
  look: string;
  /** POI id where they stand. */
  poi: string;
  /** Shop id if they trade. */
  shop?: string;
  /** Lines said when there is nothing else to say. */
  idle: string[];
}

export interface ShopDef {
  id: string;
  name: string;
  /** Ids of weapons, gear and items sold, each with the level they unlock at, and the stage of the town (data/town-stages.ts). */
  stock: { id: string; level: number; stage?: 1 | 2 | 3 | 4 }[];
}

// ------------------------------------------------------------------ quests

// `where` (optional) is the POI id the quest marker points at while the
// objective is current; for 'collect' of an item no loot table drops, it is
// also where the world places the pickup.
export type ObjectiveDef =
  | { type: 'kill'; enemy: string | string[]; count: number; text: string; region?: string; where?: string }
  | { type: 'collect'; item: string; count: number; text: string; where?: string }
  | { type: 'talk'; npc: string; text: string }
  | { type: 'reach'; poi: string; radius?: number; text: string }
  | { type: 'interact'; id: string; text: string; where?: string }
  | { type: 'event'; event: string; key?: string; count?: number; text: string; where?: string };

export interface DialogLine {
  who: string; // npc id, or 'player'
  text: string;
  /** Its number in the spoken script (src/story/script.ts), when it has one: the voice clip's name. */
  id?: string;
}

export interface QuestDef {
  id: string;
  name: string;
  kind: 'main' | 'side' | 'bounty' | 'activity';
  /** Level at which the giver's "!" turns from grey to yellow. */
  level: number;
  /** Quest ids that must be complete first. */
  requires: string[];
  giver: string; // npc id, or 'board' for the bounty board, or 'auto'
  turnIn: string; // npc id, or 'auto'
  summary: string;
  /** What the journal says instead from that step on, when a step turns the story over. */
  turned?: { step: number; summary: string };
  /** Conversation when offered, when in progress, and when turned in. */
  offer: DialogLine[];
  progress: DialogLine[];
  complete: DialogLine[];
  /** Completed in order. */
  objectives: ObjectiveDef[];
  rewards: { xp: number; money: number; items?: { id: string; count: number }[]; choice?: string[] };
  /** Script keys emitted on accept / complete (the world reacts to these). */
  onAccept?: string[];
  /** Script keys fired when the objective at this index comes up (a poster that goes up after a shot, a horse for a chase). */
  onStep?: Readonly<Record<number, string[]>>;
  onComplete?: string[];
}

// ------------------------------------------------------------------ player save

export interface SaveData {
  version: number;
  level: number;
  xp: number;
  hp: number;
  money: number;
  pos: [number, number, number];
  /** Saddlebags: stack list. */
  bags: { id: string; count: number }[];
  equipped: {
    melee: string | null;
    ranged: string | null;
    ranged2: string | null;
    hat: string | null;
    coat: string | null;
    boots: string | null;
    charm: string | null;
    /** Dynamite (WeaponSlot 'thrown') and lariat (WeaponSlot 'tool'); optional for older saves. */
    thrown?: string | null;
    tool?: string | null;
  };
  ammo: Record<string, number>;
  quests: Record<string, { state: 'active' | 'ready' | 'done'; objective: number; count: number }>;
  flags: Record<string, number | string>;
  discovered: string[];
  collected: string[];
  bests: Record<string, number>;
  playSeconds: number;
}
