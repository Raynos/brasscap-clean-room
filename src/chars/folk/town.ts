// The people with no name: walkers, shop hands, passengers, the crowd at the Underhalt. They share one wardrobe (town.gang), and
// this puts a person together from it: a body, a face, what they wear, and the dyes. The program is the gangs' own.
import { buildHumanoid, type Humanoid, type HumanLook } from '../humanoid';
import { Foe, gangHere, loadGang, type FoeSpec, type Gang, type GangInfo } from './foe';

export const TOWN = 'town';

type Body = 'man' | 'big' | 'woman' | 'stout';
export interface TownWish {
  /** not this very person but somebody like them: their own colours, hat and coat, by the seed */
  vary?: boolean;
  /** they sit through what they are there for: a skirt that lies over the knees */
  sits?: boolean;
}

const hex = (c: number) => c.toString(16).padStart(6, '0');
/** 0 black to 1 white, as the eye takes it */
const light = (c: number) => (0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255)) / 255;
const pale = (c: number) => Math.min(c >> 16, (c >> 8) & 255, c & 255) / Math.max(c >> 16, (c >> 8) & 255, c & 255, 1);

/** hair as a dye: in the evening light its full colour is a yellow cap */
const shaded = (c: number) => [16, 8, 0].reduce((s, k) => s | (Math.round((((c >> k) & 255) * 0.72 + 0.1 * light(c) * 255)) << k), 0);

const SHIRTS = [0xb8a888, 0x6f8494, 0x8a4a34, 0xa07a34, 0x7a8a6a, 0xc9bda0, 0x5c5a6a, 0x9a6a4a];
const COATS = [0x553a2b, 0x4a5648, 0x3a3f4c, 0x6a4a30, 0x5c2f2c, 0x46423c, 0x7a6244];
const PANTS = [0x4a3d36, 0x3e3d44, 0x5a4632, 0x46505a, 0x37322e];
const FROCKS = [0x8a4a34, 0x556b8a, 0x5e6a42, 0x6a4058, 0xa8763f, 0x41666a, 0x7a3430, 0x6a5a4c];
const TRIMS = [0xd8ccb4, 0xc9b48c, 0x8a3a2c, 0x3f4a5a, 0xc8952e];
const HATS = [0x4a3426, 0x8a6a42, 0xb89a68, 0x33302e, 0x6a543c];
const SKINS = [0xd3a17d, 0xb97a50, 0x8a5634, 0x5e3a24, 0xc48c64, 0x744a30];
const HAIRS = [0x2a1c14, 0x1c1512, 0x5a3f28, 0x7a4426, 0xb08a50, 0xa8a298, 0x3a2a1c];

/** a run of numbers from one seed, 0 to 1 */
function dice(seed: number): () => number {
  let s = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** somebody like them */
function varied(look: HumanLook, seed: number): HumanLook {
  const d = dice(seed * 7 + 3);
  const one = <T>(of: readonly T[]): T => of[Math.floor(d() * of.length)]!;
  const own: HumanLook = { ...look, skin: one(SKINS), hair: one(HAIRS), shirt: one(SHIRTS), pants: one(PANTS), hatCol: one(HATS), height: (look.height ?? 1) * (0.95 + 0.08 * d()) };
  if (own.skin === 0x5e3a24 || own.skin === 0x744a30) own.hair = one([0x1c1512, 0x2a2420, 0x8a8580]);
  if (look.female) {
    own.coat = 'dress';
    own.coatCol = one(FROCKS);
    own.coatTrim = one(TRIMS);
    own.hairStyle = one(['bun', 'long', 'bun']);
    own.hat = one(['none', 'none', 'bowler', 'none', 'straw'] as const) as HumanLook['hat'];
    own.bulk = d() < 0.3 ? 1.15 : 1;
    if (d() < 0.35) own.mantle = one(TRIMS);
    return own;
  }
  own.coatCol = one(COATS);
  own.beard = d() < 0.3;
  own.moustache = d() < 0.45;
  own.bulk = d() < 0.28 ? 1.15 : 1;
  if (look.hat !== 'miner') {
    own.hat = one(['none', 'bowler', 'stetson', 'gambler', 'sombrero', 'stetson']);
    own.coat = one(['vest', 'cavalry', 'none', 'vest', 'cavalry', 'none']);
  }
  own.bandana = d() < 0.35 ? one([0x9a3a2c, 0xc8952e, 0x3f5a78, 0xd8ccb4]) : undefined;
  return own;
}

const HAT: Record<string, string> = {
  stetson: 'outlaw hat', slouch: 'outlaw hat', gambler: 'flat hat', cavalry: 'flat hat', parson: 'flat hat', top: 'bowler', bowler: 'bowler',
  sombrero: 'sombrero', straw: 'straw hat', miner: 'lamp cap', engineer: 'rail cap',
};

/** What this look is in the new wardrobe. The same look and seed give the same person each time. */
export function dressed(info: Pick<GangInfo, 'pieces' | 'kit'>, asked: HumanLook, seed: number, { vary = false, sits = false }: TownWish = {}): FoeSpec {
  const look = vary ? varied(asked, seed) : asked;
  const d = dice(seed * 13 + 5);
  const has = (body: string, part: string) => `mid.${body}.${part}` in info.pieces;
  const { skin, hair = 0x2a1c14, bulk = 1 } = look;
  const frock = !!look.female && (look.coat === 'dress' || look.coat === undefined || look.coat === 'none');
  const heavy = bulk >= 1.07;
  const body: Body = look.female ? (heavy && frock ? 'stout' : 'woman') : heavy ? 'big' : 'man';
  const grey = pale(hair) > 0.75 && light(hair) > 0.4;
  const dark = light(skin) < 0.36;

  let face = 'a';
  if (body === 'man') face = grey ? 'old' : dark ? 'c' : look.beard || d() < 0.6 ? 'a' : 'b';
  else if (body === 'big') face = dark || d() < 0.5 ? 'a' : 'b';
  else if (body === 'woman') face = grey ? 'old' : dark ? 'b' : d() < 0.55 ? 'a' : 'c';
  else face = grey ? 'old' : 'a';

  // (one of the flock: the scarf is their hood, and not every face has one)
  const hood = !!look.female && look.hat === 'hood';
  if (hood) face = [face, 'b', 'old', 'a'].find((f) => has(body, `headscarf@${f}`)) ?? face;

  const wears: string[] = [];
  const on = (...parts: string[]) => {
    for (const p of parts) {
      const w = has(body, `${p}@${face}`) ? `${p}@${face}` : p;
      if (has(body, w) || has('man', w)) {
        wears.push(w);
        return true;
      }
    }
    return false;
  };
  const dyes: Record<string, string> = { skin: hex(skin), tin: hex(shaded(hair)), shirt: hex(look.shirt), trousers: hex(look.pants), hat: hex(look.hatCol ?? 0x6a543c) };
  let hat = HAT[look.hat ?? 'none'];

  if (look.female) {
    on('smooth face');
    if (hat === 'bowler' || hat === 'flat hat') hat = 'boater';
    const scarf = !hat && has(body, `headscarf@${face}`) && (d() < 0.4 || hood);
    if (scarf) {
      on('headscarf');
      dyes.hat = hex(hood ? look.hatCol ?? 0x24201f : look.coatTrim ?? 0x8a3428);
    } else {
      on('whole hair');
      if (look.hairStyle === 'long') on('long hair', 'bun');
      else on('bun');
    }
    if (look.specs || (grey && d() < 0.4)) on('spectacles');
    on('hands');
    if (frock) {
      if (look.coat === 'dress') dyes.trousers = hex(look.coatCol ?? look.shirt);
      dyes.coat = hex(look.coat === 'dress' ? look.coatCol ?? look.shirt : look.shirt);
      dyes.accent = hex(look.coatTrim ?? look.bandana ?? 0xd8ccb4);
      on('bodice');
      on(...(sits ? ['lap skirt', 'skirt'] : ['skirt']));
      on('waistband');
      const more = d();
      if (look.mantle !== undefined) on('shawl');
      else if (more < 0.4 && !sits && !hood) on('linen apron');
      if (more > 0.6 && !sits) on('hem band');
      on('shoes');
    } else {
      dyes.coat = hex(look.coatCol ?? 0x5a4030);
      dyes.accent = hex(look.bandana ?? 0xc9b48c);
      on('shirt');
      on('kerchief');
      if (look.coat !== 'none') on('waistcoat');
      on('work trousers');
      on('work boots');
      on('belt');
    }
    if (hat) on(hat);
  } else {
    on(look.stubble || d() < 0.35 ? 'rough face' : 'head', 'head', 'rough face');
    if (look.hairStyle === 'bald') on('fringe', 'crop');
    else on(...(hat ? ['crop', 'fringe'] : ['short hair', 'fringe', 'crop']));
    if (look.beard) on('beard', 'moustache');
    else if (look.moustache) on('moustache');
    if (look.specs) on('spectacles');
    dyes.coat = hex(look.coatCol ?? 0x553a2b);
    dyes.accent = hex(look.bandana ?? look.sash ?? 0x7a2c22);
    const neck = () => on(...(look.bandana !== undefined ? ['kerchief'] : ['collar']));
    const long = look.coat === 'cavalry' || look.coat === 'duster' || look.coat === 'dress';
    const cuffs = () => on('cuffed hands', 'hands');
    if (long && body === 'man') {
      cuffs();
      on('chest');
      neck();
      on('jacket');
    } else if (look.coat === 'poncho' && body === 'man') {
      on('shirt');
      on('poncho');
    } else if (look.coat === 'apron') {
      on('shirt');
      neck();
      on('leather apron');
    } else if (look.coat === 'vest' || long || look.coat === 'poncho') {
      if (body === 'man' && d() < 0.6) {
        cuffs();
        on('sleeves');
        on('chest');
      } else on('shirt');
      neck();
      if (look.bandana === undefined && body === 'man') on('tie');
      on('waistcoat');
    } else {
      on('shirt');
      neck();
      if (d() < 0.6) on('braces');
      else on('belt');
    }
    if (!wears.some((w) => w.includes('hands'))) on('hands');
    const work = body === 'big' || look.hat === 'miner' || look.hat === 'engineer' || look.coat === 'apron' || (look.coat !== 'vest' && !long && d() < 0.6);
    on(work ? 'work trousers' : 'trousers');
    on(work ? 'work boots' : 'shoes');
    if (hat) on(hat);
  }
  const spec: FoeSpec = { body, wears, dyes, parts: { skirt: frock && !wears.includes('lap skirt') } };
  const seat = hat && (info.kit?.[body]?.[hat] ?? info.kit?.man?.[hat]);
  if (seat) spec.hat = seat;
  return spec;
}

/** what tells one of them from the next, at a glance: for the check that neighbours are no twins */
export const manner = (s: FoeSpec): string => [s.body, ...s.wears.filter((w) => !/hands|shoes|boots|belt|collar/.test(w))].join(' ');

let settled = false;
let first: Promise<unknown> = Promise.resolve();
/** What the line is wanted for before the wardrobe: on a slow one it is a sixth of all that comes, and the way on waited for it. */
export const townAfter = (what: Promise<unknown>): void => void (first = what);
/** The wardrobe, fetched behind the game. Whoever is built before it is in wears the old body. */
export async function bringTown(never = false): Promise<Gang | null> {
  try {
    if (never) return null;
    await first;
    return await loadGang(TOWN);
  } catch (e) {
    console.warn('the townspeople could not be loaded; the old bodies stand in', e);
    return null;
  } finally {
    settled = true;
  }
}
/** it is here, or will not come: people who need not be there yet wait for this */
export const townSettled = (): boolean => settled;
export const townHere = (): boolean => !!gangHere(TOWN);

/** a body from the wardrobe, if it is here */
export function townBody(look: HumanLook, seed: number, wish?: TownWish): Foe | null {
  const gang = gangHere(TOWN);
  if (!gang) return null;
  const spec = dressed(gang.info, look, seed, wish);
  const own = wish?.vary ? varied(look, seed) : look;
  const h = new Foe(gang, TOWN, own, seed, spec);
  h.crowd = true;
  h.root.userData.manner = manner(spec);
  return h;
}

export const someone = (look: HumanLook, seed: number, wish?: TownWish): Humanoid => townBody(look, seed, wish) ?? buildHumanoid(look, seed);
