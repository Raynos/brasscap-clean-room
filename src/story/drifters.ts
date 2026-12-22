// The three drifters. Same story, same words, same reach; only the look (and
// one day the voice) is different. Nobody in the game says which you are.
// Built from today's wardrobe to stand near the paintings in
// docs/v3/art/cast/hero-1..3.jpg; the People lane has the real bodies.
import type { HumanLook } from '../chars/humanoid';

export interface Drifter {
  id: number;
  /** Under them on the choice. */
  name: string;
  sub: string;
  look: HumanLook;
}

const base = { gunbelt: true, holsters: 2, spurs: true } as const;

export const DRIFTERS: readonly Drifter[] = [
  {
    id: 0,
    name: 'The long coat',
    sub: 'Slept in it. Fought in it.',
    look: { ...base, skin: 0xb97a50, hair: 0x1c1512, hairStyle: 'long', female: true, shirt: 0x3a4658, pants: 0x33302e, boots: 0x2a1c14, gloves: 0x4a3222, hat: 'parson', hatCol: 0x24201e, hatBand: 0x5a3a24, coat: 'duster', coatCol: 0xc0a068, coatTrim: 0x7a6238, yoke: true, bandana: 0x9c2a26, scarfTails: true, bedroll: 0x7a3a2a },
  },
  {
    id: 1,
    name: 'The sheepskin',
    sub: 'Good hands. Bad luck.',
    look: { ...base, skin: 0x5e3a24, hair: 0x4a4440, beard: true, moustache: true, bulk: 1.12, shirt: 0x5a6270, pants: 0x4a4038, boots: 0x3a2618, gloves: 0xb08a4a, hat: 'stetson', hatCol: 0x7a4a26, hatBand: 0x3a2618, coat: 'cavalry', coatCol: 0x8a5228, coatTrim: 0xe0d2b0, bedroll: 0x6a4a30 },
  },
  {
    id: 2,
    name: 'The red blanket',
    sub: 'Has been told to go home. Hasn\'t one.',
    look: { ...base, skin: 0xd9a47c, hair: 0x2a1f18, hairStyle: 'short', shirt: 0x3a4a34, pants: 0xa8987a, boots: 0x1f1814, gloves: 0x3a2618, hat: 'bowler', hatCol: 0x33422e, hatBand: 0x1f1814, coat: 'poncho', coatCol: 0x8a2a26, coatTrim: 0xc9a25a, tucked: true },
  },
];

/** The chosen one, from the save's `drifter` flag. */
export const drifterOf = (flag: number | string | undefined): Drifter => DRIFTERS[Number(flag ?? 0)] ?? DRIFTERS[0]!;

/** Sam Reddick on the train: the red shirt, the braces, the band round the hair. */
export const SAM_ABOARD: HumanLook = { skin: 0x7a4a2e, hair: 0x18120f, hairStyle: 'short', shirt: 0x8a332a, pants: 0x3a322c, boots: 0x33241a, hat: 'none', bandana: 0xc9a23a, sleeves: 'rolled' };
