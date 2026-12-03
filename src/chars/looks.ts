// Wardrobe: every person in the zone by look key.
import type { HumanLook } from './humanoid';

const SKIN = { fair: 0xd9a47c, tan: 0xb97a50, brown: 0x8a5634, dark: 0x5e3a24, pale: 0xe2b594, ashen: 0xa9aa98 };
/** The Tin Hand's red. */
const RED = 0x8a2f28;
const GOLD_TIN = 0xc9b98a;

export const LOOKS: Record<string, HumanLook> = {
  // ---- the player: a drifter in a dust-pale duster and a sweat-dark hat
  drifter: {
    skin: SKIN.tan,
    hair: 0x5a3f28,
    stubble: true,
    shirt: 0x4a525c,
    pants: 0x3b3a44,
    boots: 0x3a2618,
    gloves: 0x4a3222,
    hat: 'stetson',
    hatCol: 0x3d2c1f,
    hatBand: 0xb98a3c,
    coat: 'duster',
    coatCol: 0xb0946c,
    coatTrim: 0x6e5a40,
    yoke: true,
    bandana: 0xa8322a,
    scarfTails: true,
    gunbelt: true,
    holsters: 2,
    bedroll: 0x8c3a2a,
    spurs: true,
    moustache: false,
  },

  // ---- Brasscap
  larkin: { skin: SKIN.brown, hair: 0x1c1512, hairStyle: 'bun', female: true, shirt: 0x9c8f7a, pants: 0x3a3340, boots: 0x2e1f16, gloves: 0x3a2a1e, hat: 'stetson', hatCol: 0x8a7a62, hatBand: 0x2a2320, coat: 'vest', coatCol: 0x33363f, star: true, gunbelt: true, bandana: 0x2f4a6b, spurs: true },
  fitch: { skin: SKIN.pale, hair: 0x8a8580, hairStyle: 'bald', beard: true, moustache: true, specs: true, shirt: 0xc9c0a8, pants: 0x4a4038, boots: 0x33241a, gloves: 0x2a1c14, hat: 'none', coat: 'apron', coatCol: 0x5a3f2a },
  odalys: { skin: SKIN.dark, hair: 0x18120f, hairStyle: 'bun', female: true, shirt: 0xd8cdb4, pants: 0x4a3a30, boots: 0x30201a, hat: 'none', coat: 'dress', coatCol: 0x4d6a57, coatTrim: 0xd8cdb4, mantle: 0xd8cdb4 },
  mags: { skin: SKIN.fair, hair: 0xa8452a, hairStyle: 'bun', female: true, bulk: 1.18, shirt: 0xe0d2bb, pants: 0x3a2a2a, boots: 0x2a1c16, hat: 'none', coat: 'dress', coatCol: 0x8a2f3a, coatTrim: 0x2a1a1c, sash: 0x2a1a1c },
  tobias: { skin: SKIN.dark, hair: 0x1a1410, moustache: true, shirt: 0x6f7f8f, pants: 0x55432f, boots: 0x33241a, hat: 'gambler', hatCol: 0x6a543c, coat: 'vest', coatCol: 0x4a3524, bandana: 0xc9a23a, rope: true, spurs: true },
  wicks: { skin: SKIN.pale, hair: 0x4a3a2a, moustache: true, shirt: 0xe6dcc8, pants: 0x2f2f36, boots: 0x231a14, hat: 'bowler', hatCol: 0x24242a, coat: 'vest', coatCol: 0x5c2f2f, sash: 0x24242a },
  doc: { skin: SKIN.fair, hair: 0xbdb7ae, beard: true, specs: true, shirt: 0xe6dcc8, pants: 0x2a2a30, boots: 0x231a14, hat: 'top', hatCol: 0x1f1f24, coat: 'cavalry', coatCol: 0x24242c },
  pruitt: { skin: SKIN.fair, hair: 0x9c9388, hairStyle: 'bun', female: true, shirt: 0xcfc4ae, pants: 0x4a3a30, boots: 0x30201a, hat: 'stetson', hatCol: 0xb5a078, coat: 'dress', coatCol: 0x6a6f86, coatTrim: 0xcfc4ae, gunbelt: true },
  townsman_a: { skin: SKIN.fair, hair: 0x5a4030, moustache: true, shirt: 0xa8a08c, pants: 0x4a4038, boots: 0x33241a, hat: 'bowler', hatCol: 0x3a3028, coat: 'vest', coatCol: 0x5a4a3a },
  townsman_b: { skin: SKIN.brown, hair: 0x1c1512, beard: true, shirt: 0x8f6f52, pants: 0x3a3a44, boots: 0x2e1f16, hat: 'stetson', hatCol: 0x9a8566 },
  townswoman_a: { skin: SKIN.tan, hair: 0x2a1c14, hairStyle: 'long', female: true, shirt: 0xd8ccb6, pants: 0x4a3a30, boots: 0x30201a, hat: 'none', coat: 'dress', coatCol: 0xa8663f, coatTrim: 0xe0d2bb },
  townswoman_b: { skin: SKIN.pale, hair: 0xc9a25a, hairStyle: 'bun', female: true, shirt: 0xe6dcc8, pants: 0x4a3a30, boots: 0x30201a, hat: 'gambler', hatCol: 0xd8c9a8, coat: 'dress', coatCol: 0x556b8a, coatTrim: 0xe6dcc8 },

  // ---- the ranch, the canyon, the mines
  kessler: { skin: SKIN.fair, hair: 0x8a8076, moustache: true, bulk: 1.1, shirt: 0x7a8a6a, pants: 0x5a4632, boots: 0x33241a, gloves: 0x5a3a24, hat: 'stetson', hatCol: 0xc2b08a, coat: 'vest', coatCol: 0x6a4a30, gunbelt: true, spurs: true, bandana: 0x7a2f28 },
  june: { skin: SKIN.fair, hair: 0x8a4a2a, hairStyle: 'long', female: true, shirt: 0xb6453a, pants: 0x4a5a7a, boots: 0x3a2618, gloves: 0x5a3a24, hat: 'stetson', hatCol: 0x6a543c, bandana: 0xe0d2bb, scarfTails: true, gunbelt: true, spurs: true, rope: true },
  ignacio: { skin: SKIN.tan, hair: 0x2a2018, hairStyle: 'bald', beard: true, shirt: 0x5a4636, pants: 0x4a3a2c, boots: 0x30201a, hat: 'none', coat: 'poncho', coatCol: 0x5a4636, coatTrim: 0x7a6650 },
  jubal: { skin: SKIN.fair, hair: 0xd0c8bc, beard: true, moustache: true, shirt: 0x8a3f30, pants: 0x55483a, boots: 0x33241a, hat: 'miner', hatCol: 0x6a5a48, bandolier: true, pack: 'frame' },
  rosa: { skin: SKIN.brown, hair: 0x140f0c, hairStyle: 'long', female: true, shirt: 0xe6dcc8, pants: 0x2a2428, boots: 0x231a14, hat: 'sombrero', hatCol: 0x2a2428, hatBand: 0xc9973a, coat: 'poncho', coatCol: 0xa8322a, coatTrim: 0xe0c070, gunbelt: true, spurs: true },
  sato: { skin: SKIN.tan, hair: 0x14100e, moustache: true, shirt: 0x4a5a6a, pants: 0x3a3a40, boots: 0x231a14, hat: 'engineer', hatCol: 0x5a6a7a, hatBand: 0x2a3340, coat: 'vest', coatCol: 0x2a2a30, gloves: 0x3a2a1e, bandana: 0xa8322a },
  wen: { skin: SKIN.tan, hair: 0x14100e, hairStyle: 'bun', female: true, shirt: 0x6a7a8a, pants: 0x4a4038, boots: 0x30201a, hat: 'miner', hatCol: 0x7a6a50, coat: 'vest', coatCol: 0x5a4a3a, gloves: 0x3a2a1e },
  agnes: { skin: SKIN.dark, hair: 0x2a2420, hairStyle: 'bun', female: true, bulk: 1.12, shirt: 0x7a5a48, pants: 0x4a4038, boots: 0x30201a, hat: 'miner', hatCol: 0x5a4a3a, coat: 'apron', coatCol: 0x4a3a2c },
  pim: { skin: SKIN.fair, hair: 0xc9a25a, height: 0.72, shirt: 0x8a7a62, pants: 0x55483a, boots: 0x33241a, hat: 'miner', hatCol: 0x6a5a48, bandana: 0x4a6a8a },
  miner: { skin: SKIN.tan, hair: 0x3a2a1c, beard: true, shirt: 0x7a6a58, pants: 0x4a4038, boots: 0x30201a, hat: 'miner', hatCol: 0x6a5a48 },

  // ---- outlaws without plate
  // cattle thieves: a rope over the shoulder; their gunmen ride in long coats
  rustler: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x6a5a4a, pants: 0x4a3a2c, boots: 0x2e1f16, hat: 'stetson', hatCol: 0x2a221c, bandana: 0x55432f, mask: true, coat: 'vest', coatCol: 0x3a2e24, rope: true },
  rustler_gun: { skin: SKIN.fair, hair: 0x4a3a2a, shirt: 0x7a6a50, pants: 0x3a3a40, boots: 0x2e1f16, hat: 'gambler', hatCol: 0x33291f, bandana: 0x7a2f28, mask: true, gunbelt: true, coat: 'cavalry', coatCol: 0x4a3c30, spurs: true },
  // undertakers gone wrong: stovepipe hats and black frock coats
  grave_robber: { skin: SKIN.pale, hair: 0x2a2420, shirt: 0x4a463e, pants: 0x33302c, boots: 0x231a14, gloves: 0x1c1a18, hat: 'top', hatCol: 0x1c1a18, hatBand: 0x4a463e, bandana: 0x33302c, mask: true, coat: 'cavalry', coatCol: 0x2a2826 },
  // the Deacon's flock: cowled, robed, a red cord at the waist
  acolyte: { skin: SKIN.pale, hair: 0x1c1512, hairStyle: 'bald', shirt: 0x2a2424, pants: 0x1f1c1c, boots: 0x181412, hat: 'hood', hatCol: 0x24201f, coat: 'dress', coatCol: 0x24201f, coatTrim: 0x3a1614, mask: true, bandana: RED, sash: RED },
  // prospectors turned thief: the whole outfit on their backs
  claim_jumper: { skin: SKIN.fair, hair: 0x4a3a2a, beard: true, shirt: 0x5a5248, pants: 0x3a3630, boots: 0x231a14, hat: 'miner', hatCol: 0x3a3630, bandana: 0x4a463e, mask: true, pack: 'frame' },
  blast_sapper: { skin: SKIN.tan, hair: 0x1c1512, shirt: 0x6a3a2a, pants: 0x3a3630, boots: 0x231a14, hat: 'miner', hatCol: 0x4a2a20, bandana: 0x2a2420, mask: true, pack: 'keg', sticks: true, gloves: 0x2a1c14 },

  // ---- the Tin Hand: more plate the deeper you go, and every rank its own cut
  // cutthroat: one shoulder plate, a red sash, a blade
  tin_cutthroat: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x5a4a3c, pants: 0x3a3028, boots: 0x231a14, hat: 'stetson', hatCol: 0x2a221c, bandana: RED, mask: true, tin: 1, pauldrons: 1.15, pauldronSide: 'L', sash: RED },
  // gunhand: flat hat, a long dark coat, two guns
  tin_gunhand: { skin: SKIN.fair, hair: 0x3a2a1c, shirt: 0x4a4a52, pants: 0x2f2a28, boots: 0x231a14, hat: 'gambler', hatCol: 0x24201c, hatBand: RED, bandana: RED, mask: true, tin: 1, gunbelt: true, holsters: 2, coat: 'cavalry', coatCol: 0x2c2826, spurs: true },
  // rifleman: a soldier's cap, both shoulders plated, his blanket on his back
  tin_rifleman: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x4a4038, pants: 0x33302c, boots: 0x231a14, hat: 'cavalry', hatCol: 0x33302c, bandana: RED, mask: true, tin: 2, bandolier: true, bedroll: 0x6a6a70 },
  // dynamiter: a bowler, a keg on his back, sticks in his belt
  tin_dynamiter: { skin: SKIN.fair, hair: 0x8a4a2a, shirt: 0x6a3a2a, pants: 0x33302c, boots: 0x231a14, gloves: 0x2a1c14, hat: 'bowler', hatCol: 0x2a2420, bandana: RED, mask: true, tin: 1, pack: 'keg', sticks: true },
  // bruiser: a pot helm, bare arms, an apron of boiler plate
  tin_bruiser: { skin: SKIN.tan, hair: 0x2a2018, shirt: SKIN.tan, pants: 0x2a2624, boots: 0x1c1612, gloves: 0x2a1c14, tin: 3, helm: 'kelly', pauldrons: 1.4, coat: 'apron', coatCol: 0x5a6068, coatGloss: 0.8, bulk: 1.28, height: 1.1 },
  // rider: a crested helm and a duster for the saddle
  tin_rider: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x5a2a24, pants: 0x2f2a28, boots: 0x231a14, tin: 3, helm: 'crest', plume: RED, coat: 'duster', coatCol: 0x2a2420, gunbelt: true, spurs: true },
  // shotgunner: the train guard, a peaked helm and a long blue coat
  tin_shotgunner: { skin: SKIN.fair, hair: 0x2a2018, shirt: 0x4a3a30, pants: 0x2f2a28, boots: 0x231a14, tin: 3, helm: 'visor', hatBand: RED, bandolier: true, bulk: 1.1, coat: 'cavalry', coatCol: 0x2c3444, coatTrim: 0x1c2230 },
  // lookout: a wide hat and a blanket against the wind on the rim
  tin_lookout: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x4a4038, pants: 0x33302c, boots: 0x231a14, hat: 'sombrero', hatCol: 0x2a2420, hatBand: RED, bandana: RED, mask: true, tin: 2, coat: 'poncho', coatCol: 0x3a2e28, coatTrim: RED },
  // Crowe's Own: brass-yellow plate. The guard wears a crowned helm, tassets and a black cape
  tinplate_guard: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x2a2420, pants: 0x1f1c1a, boots: 0x181412, gloves: 0x181412, tin: 3, tinCol: GOLD_TIN, helm: 'crown', pauldrons: 1.3, tassets: true, mantle: 0x1c1614, bulk: 1.22, height: 1.08 },
  tinplate_marksman: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x2a2420, pants: 0x1f1c1a, boots: 0x181412, gloves: 0x181412, tin: 3, tinCol: GOLD_TIN, helm: 'crest', plume: 0x141210, coat: 'duster', coatCol: 0x1f1c1a, coatTrim: 0x6a5a34, yoke: true, bandolier: true },

  // ---- named outlaws
  // The Deacon: a preacher's hat, a black duster to the ankle, a blood-red stole
  boss_deacon: { skin: SKIN.pale, hair: 0x14100e, hairStyle: 'long', beard: true, shirt: 0x1c1a1a, pants: 0x161414, boots: 0x100e0c, gloves: 0x100e0c, hat: 'parson', hatCol: 0x121010, hatBand: RED, coat: 'duster', coatCol: 0x18161a, coatTrim: RED, yoke: true, stole: 0x9c2a22, gunbelt: true, tin: 1, tinCol: 0x7a7a80, height: 1.1 },
  // Boiler Bess: a railroad cap, bare arms, a boiler on her back with the stack lit
  boss_bess: { skin: SKIN.fair, hair: 0xa8452a, hairStyle: 'bun', female: true, bulk: 1.3, height: 1.12, shirt: SKIN.fair, pants: 0x2a2624, boots: 0x1c1612, gloves: 0x2a1c14, tin: 2, pauldrons: 1.3, coat: 'apron', coatCol: 0x4a4e56, coatGloss: 0.75, hat: 'engineer', hatCol: 0x5a6a7a, hatBand: 0x2a3340, pack: 'boiler', bandana: RED },
  // Ma Hobb: a widow's black, a shawl, spectacles, a cheroot, and enough powder to move a hill
  boss_ma_hobb: { skin: SKIN.fair, hair: 0xbdb7ae, hairStyle: 'bun', female: true, bulk: 1.2, shirt: 0x5a2a24, pants: 0x2a2624, boots: 0x1c1612, coat: 'dress', coatCol: 0x2a2224, coatTrim: RED, mantle: 0x6a2420, sticks: true, pack: 'keg', specs: true, smoke: true, tin: 1, hat: 'bowler', hatCol: 0x1c1a18, hatBand: RED },
  // Tinplate Crowe: a giant in brass plate with a crow's bill for a face and a comb of black feathers
  boss_crowe: { skin: SKIN.pale, hair: 0x8a8580, shirt: 0x1c1a1a, pants: 0x161414, boots: 0x100e0c, gloves: 0x100e0c, tin: 3, tinCol: 0xd8c27a, helm: 'beak', plume: 0x0e0c0c, pauldrons: 1.35, tassets: true, mantle: 0x100e0e, bulk: 1.4, height: 1.28, coat: 'duster', coatCol: 0x1c1410, coatTrim: 0xc9973a },
  // The Hanged Judge: grave-pale under a stovepipe hat, the rope still on him
  boss_hanged_judge: { skin: SKIN.ashen, hair: 0xd8d4cc, hairStyle: 'long', shirt: 0xcfc8b8, pants: 0x141214, boots: 0x0e0c0c, gloves: 0x0e0c0c, hat: 'top', hatCol: 0x121014, hatBand: 0x4a2a5a, coat: 'duster', coatCol: 0x17151a, coatTrim: 0x3a2a44, yoke: true, noose: true, gunbelt: true, holsters: 2 },
  // Gentleman Ash: all in white ash, one arm of polished tin, a lit cheroot
  boss_gentleman_ash: { skin: SKIN.pale, hair: 0x2a2624, moustache: true, shirt: 0x24222a, pants: 0xb8b2a6, boots: 0x2a2624, hat: 'gambler', hatCol: 0xd0cabc, hatBand: 0x1c1a1e, coat: 'duster', coatCol: 0xcfc9bb, coatTrim: 0x8a857a, yoke: true, bandana: 0x9c2a22, tinArm: 'R', tinCol: 0xc4ccd4, smoke: true, gunbelt: true, holsters: 2, spurs: true },
  dandy_jim: { skin: SKIN.pale, hair: 0xc9a25a, moustache: true, shirt: 0xe6dcc8, pants: 0x4a2a3a, boots: 0x231a14, hat: 'gambler', hatCol: 0x6a2a3a, hatBand: 0xe0c070, plume: 0x2f8a78, coat: 'cavalry', coatCol: 0x6a2a3a, gunbelt: true, holsters: 2, bandana: 0xe0c070, spurs: true },
};

/** A named enemy's own cut, laid over the look of the rank it is drawn from (so its build and hit capsule stay the rank's). */
const OWN: Record<string, Partial<HumanLook>> = {
  // ---- rares
  rustler_foreman: { hatCol: 0x1c1814, hatBand: 0xc9973a, moustache: true, mask: false, bandana: RED, shirt: 0x8a2f28, coat: 'duster', coatCol: 0x2a2622, rope: false, gunbelt: true },
  tin_sergeant: { hat: undefined, tin: 3, tinCol: 0xa9b0b6, helm: 'crest', pauldronSide: undefined, pauldrons: 1.1, shirt: 0x5a2a24 },
  tin_deadeye: { hatCol: 0x6a1f1c, hatBand: 0xd8dde2, coatCol: 0x3a1c1a },
  tin_sharpshooter: { hatCol: 0x6a1f1c, bedroll: 0x8a2f28 },
  tin_powderman: { hat: 'top', hatCol: 0x2a2420, hatBand: RED },
  ironmonger: { tinCol: 0x3a3c42, coatCol: 0x2a2c30 },
  roughrider_captain: { tinCol: 0xa9b0b6, plume: 0xe6dcc8, coatCol: 0x3a1c1a, mantle: RED },
  tinplate_captain: { plume: 0xe6dcc8, mantle: 0x7a1f1c },
  tinplate_sniper: { plume: 0xe6dcc8, coatCol: 0x3a1c1a },
  claim_boss: { hat: 'bowler', hatCol: 0x2a2420, coat: 'vest', coatCol: 0x4a2a20 },
  body_snatcher: { coatCol: 0x3a2a3a, hatBand: 0x7a5a8a },
  bell_ringer: { hatCol: 0x5a1a16, coatCol: 0x5a1a16, sash: 0xd8b45a, bandana: 0x181412 },
  master_sapper: { hat: 'bowler', hatCol: 0x4a2a20 },
  // ---- elites
  elite_coyote_kate: { female: true, hair: 0xa8452a, hairStyle: 'long', mask: false, bandana: 0xc9a23a, shirt: 0x7a3a2a, hatCol: 0x6a543c, hatBand: 0xc9a23a, scarfTails: true },
  elite_three_finger_hale: { coatCol: 0x4a3524, hatCol: 0x4a3524, mask: false, moustache: true, gloves: 0x181412 },
  elite_one_eyed_ezra: { mask: false, patch: true, beard: true, hair: 0x8a8580, hat: 'stetson', hatCol: 0x33302c },
  elite_whitlock_cain: { hat: 'bowler', hatCol: 0x3a4a3a, coat: 'duster', coatCol: 0x4a5a4a, coatTrim: 0x2a332a, mask: false, hair: 0xc9a25a, moustache: true, bandana: 0xd8cdb4 },
  elite_whitlock_abel: { hat: 'bowler', hatCol: 0x3a4a3a, coat: 'duster', coatCol: 0x4a5a4a, coatTrim: 0x2a332a, mask: false, hair: 0xc9a25a, moustache: true, bandana: 0xd8cdb4, rope: false },
  elite_lariat_lou: { rope: true, plume: 0xc9a23a, coatCol: 0x5a4632 },
  elite_tin_marshal: { star: true, tinCol: 0x8a9098, coatCol: 0x6a7078 },
  elite_sawbones_mccready: { hat: 'bowler', hatCol: 0x1c1a18, mask: false, specs: true, beard: false, moustache: true, coat: 'apron', coatCol: 0x7a2a24, pack: undefined, shirt: 0xcfc8b8 },
  elite_mule_kick_malone: { hat: 'bowler', hatCol: 0x2a2420, beard: true, mask: false },
  elite_iron_voss: { tinCol: 0x4a4c52, mantle: 0x7a1f1c },
};

export function lookFor(key: string): HumanLook {
  return LOOKS[key] ?? LOOKS.townsman_a!;
}

/**
 * The look of an enemy. Rares and elites wear their rank where it can be seen
 * across a street: a rare has a pale plume and a red sash, an elite a crimson
 * cape and plume. A named one's own cut (OWN) goes on top of its rank's look.
 */
export function lookForEnemy(def: { id: string; look: string; rareOf?: string; elite?: boolean }): HumanLook {
  const base = LOOKS[def.id] ?? LOOKS[def.look] ?? LOOKS.townsman_a!;
  const own = OWN[def.id];
  // the rank and file are built lean; a boss is one of a kind and keeps the full cut
  const look: HumanLook = { ...base, ...own, lean: !def.id.startsWith('boss_') };
  if (def.elite) {
    if (look.plume === undefined) look.plume = 0xb23a2a;
    if (look.mantle === undefined) look.mantle = 0x7a1f1c;
    if (look.hatBand === undefined || look.hatBand === RED) look.hatBand = 0xd8b45a;
  } else if (def.rareOf) {
    if (look.plume === undefined) look.plume = 0xe6dcc8;
    if (look.sash === undefined) look.sash = 0xb23a2a;
  }
  return look;
}
