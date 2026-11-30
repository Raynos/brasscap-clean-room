// Wardrobe: every person in the zone by look key.
import type { HumanLook } from './humanoid';

const SKIN = { fair: 0xd9a47c, tan: 0xb97a50, brown: 0x8a5634, dark: 0x5e3a24, pale: 0xe2b594 };

export const LOOKS: Record<string, HumanLook> = {
  // ---- the player: a drifter in a dust-pale duster and a sweat-dark hat
  drifter: {
    skin: SKIN.tan,
    hair: 0x2c2018,
    shirt: 0x7d2f25,
    pants: 0x3b3a44,
    boots: 0x3a2618,
    gloves: 0x4a3222,
    hat: 'stetson',
    hatCol: 0x3d2c1f,
    hatBand: 0xb98a3c,
    coat: 'duster',
    coatCol: 0xb59a74,
    coatTrim: 0x7a6548,
    bandana: 0xa8322a,
    gunbelt: true,
    moustache: false,
  },

  // ---- Brasscap
  larkin: { skin: SKIN.brown, hair: 0x1c1512, hairStyle: 'bun', female: true, shirt: 0x9c8f7a, pants: 0x3a3340, boots: 0x2e1f16, hat: 'stetson', hatCol: 0x8a7a62, hatBand: 0x2a2320, coat: 'vest', coatCol: 0x33363f, star: true, gunbelt: true, bandana: 0x2f4a6b },
  fitch: { skin: SKIN.pale, hair: 0x8a8580, beard: true, moustache: true, shirt: 0xc9c0a8, pants: 0x4a4038, boots: 0x33241a, hat: 'none', coat: 'apron', coatCol: 0x5a3f2a },
  odalys: { skin: SKIN.dark, hair: 0x18120f, hairStyle: 'bun', female: true, shirt: 0xd8cdb4, pants: 0x4a3a30, boots: 0x30201a, hat: 'none', coat: 'dress', coatCol: 0x4d6a57, coatTrim: 0xd8cdb4 },
  mags: { skin: SKIN.fair, hair: 0xa8452a, hairStyle: 'bun', female: true, bulk: 1.18, shirt: 0xe0d2bb, pants: 0x3a2a2a, boots: 0x2a1c16, hat: 'none', coat: 'dress', coatCol: 0x8a2f3a, coatTrim: 0x2a1a1c },
  tobias: { skin: SKIN.dark, hair: 0x1a1410, moustache: true, shirt: 0x6f7f8f, pants: 0x55432f, boots: 0x33241a, hat: 'gambler', hatCol: 0x6a543c, coat: 'vest', coatCol: 0x4a3524, bandana: 0xc9a23a },
  wicks: { skin: SKIN.pale, hair: 0x4a3a2a, moustache: true, shirt: 0xe6dcc8, pants: 0x2f2f36, boots: 0x231a14, hat: 'bowler', hatCol: 0x24242a, coat: 'vest', coatCol: 0x5c2f2f },
  doc: { skin: SKIN.fair, hair: 0xbdb7ae, beard: true, shirt: 0xe6dcc8, pants: 0x2a2a30, boots: 0x231a14, hat: 'gambler', hatCol: 0x1f1f24, coat: 'cavalry', coatCol: 0x24242c },
  pruitt: { skin: SKIN.fair, hair: 0x9c9388, hairStyle: 'bun', female: true, shirt: 0xcfc4ae, pants: 0x4a3a30, boots: 0x30201a, hat: 'stetson', hatCol: 0xb5a078, coat: 'dress', coatCol: 0x6a6f86, coatTrim: 0xcfc4ae },
  townsman_a: { skin: SKIN.fair, hair: 0x5a4030, moustache: true, shirt: 0xa8a08c, pants: 0x4a4038, boots: 0x33241a, hat: 'bowler', hatCol: 0x3a3028, coat: 'vest', coatCol: 0x5a4a3a },
  townsman_b: { skin: SKIN.brown, hair: 0x1c1512, beard: true, shirt: 0x8f6f52, pants: 0x3a3a44, boots: 0x2e1f16, hat: 'stetson', hatCol: 0x9a8566 },
  townswoman_a: { skin: SKIN.tan, hair: 0x2a1c14, hairStyle: 'long', female: true, shirt: 0xd8ccb6, pants: 0x4a3a30, boots: 0x30201a, hat: 'none', coat: 'dress', coatCol: 0xa8663f, coatTrim: 0xe0d2bb },
  townswoman_b: { skin: SKIN.pale, hair: 0xc9a25a, hairStyle: 'bun', female: true, shirt: 0xe6dcc8, pants: 0x4a3a30, boots: 0x30201a, hat: 'gambler', hatCol: 0xd8c9a8, coat: 'dress', coatCol: 0x556b8a, coatTrim: 0xe6dcc8 },

  // ---- the ranch, the canyon, the mines
  kessler: { skin: SKIN.fair, hair: 0x8a8076, moustache: true, bulk: 1.1, shirt: 0x7a8a6a, pants: 0x5a4632, boots: 0x33241a, hat: 'stetson', hatCol: 0xc2b08a, coat: 'vest', coatCol: 0x6a4a30, gunbelt: true },
  june: { skin: SKIN.fair, hair: 0x8a4a2a, hairStyle: 'long', female: true, shirt: 0xb6453a, pants: 0x4a5a7a, boots: 0x3a2618, hat: 'stetson', hatCol: 0x6a543c, bandana: 0xe0d2bb, gunbelt: true },
  ignacio: { skin: SKIN.tan, hair: 0x2a2018, hairStyle: 'bald', beard: true, shirt: 0x5a4636, pants: 0x4a3a2c, boots: 0x30201a, hat: 'none', coat: 'poncho', coatCol: 0x5a4636, coatTrim: 0x7a6650 },
  jubal: { skin: SKIN.fair, hair: 0xd0c8bc, beard: true, moustache: true, shirt: 0x8a3f30, pants: 0x55483a, boots: 0x33241a, hat: 'miner', hatCol: 0x6a5a48, bandolier: true },
  rosa: { skin: SKIN.brown, hair: 0x140f0c, hairStyle: 'long', female: true, shirt: 0xe6dcc8, pants: 0x2a2428, boots: 0x231a14, hat: 'sombrero', hatCol: 0x2a2428, hatBand: 0xc9973a, coat: 'poncho', coatCol: 0xa8322a, coatTrim: 0xe0c070, gunbelt: true },
  sato: { skin: SKIN.tan, hair: 0x14100e, moustache: true, shirt: 0x4a5a6a, pants: 0x3a3a40, boots: 0x231a14, hat: 'cavalry', hatCol: 0x2a3340, coat: 'vest', coatCol: 0x2a2a30 },
  wen: { skin: SKIN.tan, hair: 0x14100e, hairStyle: 'bun', female: true, shirt: 0x6a7a8a, pants: 0x4a4038, boots: 0x30201a, hat: 'miner', hatCol: 0x7a6a50, coat: 'vest', coatCol: 0x5a4a3a },
  agnes: { skin: SKIN.dark, hair: 0x2a2420, hairStyle: 'bun', female: true, bulk: 1.12, shirt: 0x7a5a48, pants: 0x4a4038, boots: 0x30201a, hat: 'miner', hatCol: 0x5a4a3a, coat: 'apron', coatCol: 0x4a3a2c },
  pim: { skin: SKIN.fair, hair: 0xc9a25a, height: 0.72, shirt: 0x8a7a62, pants: 0x55483a, boots: 0x33241a, hat: 'miner', hatCol: 0x6a5a48 },
  miner: { skin: SKIN.tan, hair: 0x3a2a1c, beard: true, shirt: 0x7a6a58, pants: 0x4a4038, boots: 0x30201a, hat: 'miner', hatCol: 0x6a5a48 },

  // ---- outlaws without plate
  rustler: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x6a5a4a, pants: 0x4a3a2c, boots: 0x2e1f16, hat: 'stetson', hatCol: 0x2a221c, bandana: 0x55432f, mask: true, coat: 'vest', coatCol: 0x3a2e24 },
  rustler_gun: { skin: SKIN.fair, hair: 0x4a3a2a, shirt: 0x7a6a50, pants: 0x3a3a40, boots: 0x2e1f16, hat: 'gambler', hatCol: 0x33291f, bandana: 0x7a2f28, mask: true, gunbelt: true },
  rustler_foreman: { skin: SKIN.tan, hair: 0x1c1512, moustache: true, bulk: 1.1, shirt: 0x8a2f28, pants: 0x2a2a30, boots: 0x231a14, hat: 'stetson', hatCol: 0x1c1814, hatBand: 0xc9973a, coat: 'duster', coatCol: 0x2a2622, bandana: 0x8a2f28, gunbelt: true },
  grave_robber: { skin: SKIN.pale, hair: 0x2a2420, shirt: 0x4a463e, pants: 0x33302c, boots: 0x231a14, hat: 'bowler', hatCol: 0x1c1a18, bandana: 0x33302c, mask: true, coat: 'cavalry', coatCol: 0x2a2826 },
  acolyte: { skin: SKIN.pale, hair: 0x1c1512, hairStyle: 'bald', shirt: 0x2a2424, pants: 0x1f1c1c, boots: 0x181412, hat: 'none', coat: 'poncho', coatCol: 0x24201f, coatTrim: 0x8a2f28, mask: true, bandana: 0x8a2f28 },
  claim_jumper: { skin: SKIN.fair, hair: 0x4a3a2a, beard: true, shirt: 0x5a5248, pants: 0x3a3630, boots: 0x231a14, hat: 'miner', hatCol: 0x3a3630, bandana: 0x4a463e, mask: true },
  blast_sapper: { skin: SKIN.tan, hair: 0x1c1512, shirt: 0x6a3a2a, pants: 0x3a3630, boots: 0x231a14, hat: 'miner', hatCol: 0x4a2a20, bandolier: true, bandana: 0x2a2420, mask: true },

  // ---- the Tin Hand: more plate the deeper you go
  tin_cutthroat: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x5a4a3c, pants: 0x3a3028, boots: 0x231a14, hat: 'stetson', hatCol: 0x2a221c, bandana: 0x8a2f28, mask: true, tin: 1 },
  tin_gunhand: { skin: SKIN.fair, hair: 0x3a2a1c, shirt: 0x4a4a52, pants: 0x2f2a28, boots: 0x231a14, hat: 'gambler', hatCol: 0x24201c, bandana: 0x8a2f28, mask: true, tin: 1, gunbelt: true },
  tin_sergeant: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x5a2a24, pants: 0x2f2a28, boots: 0x231a14, tin: 3, tinCol: 0xa9b0b6, bandana: 0x8a2f28, gunbelt: true, bulk: 1.08 },
  tin_rifleman: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x4a4038, pants: 0x33302c, boots: 0x231a14, hat: 'cavalry', hatCol: 0x33302c, bandana: 0x8a2f28, mask: true, tin: 2, bandolier: true },
  tin_dynamiter: { skin: SKIN.fair, hair: 0x8a4a2a, shirt: 0x6a3a2a, pants: 0x33302c, boots: 0x231a14, hat: 'bowler', hatCol: 0x2a2420, bandana: 0x8a2f28, mask: true, tin: 1, bandolier: true },
  tin_bruiser: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x3a3430, pants: 0x2a2624, boots: 0x1c1612, tin: 3, bulk: 1.28, height: 1.1 },
  tin_rider: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x5a2a24, pants: 0x2f2a28, boots: 0x231a14, tin: 3, coat: 'duster', coatCol: 0x2a2420, gunbelt: true },
  tin_shotgunner: { skin: SKIN.fair, hair: 0x2a2018, shirt: 0x4a3a30, pants: 0x2f2a28, boots: 0x231a14, tin: 3, bandolier: true, bulk: 1.1 },
  tin_lookout: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x4a4038, pants: 0x33302c, boots: 0x231a14, hat: 'sombrero', hatCol: 0x2a2420, bandana: 0x8a2f28, mask: true, tin: 2, coat: 'poncho', coatCol: 0x3a2e28, coatTrim: 0x8a2f28 },
  tinplate_guard: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x2a2420, pants: 0x1f1c1a, boots: 0x181412, tin: 3, tinCol: 0xc9b98a, bulk: 1.22, height: 1.08 },
  tinplate_marksman: { skin: SKIN.tan, hair: 0x2a2018, shirt: 0x2a2420, pants: 0x1f1c1a, boots: 0x181412, tin: 3, tinCol: 0xc9b98a, coat: 'duster', coatCol: 0x1f1c1a, bandolier: true },

  // ---- named outlaws
  boss_deacon: { skin: SKIN.pale, hair: 0x14100e, hairStyle: 'long', beard: true, shirt: 0x1c1a1a, pants: 0x161414, boots: 0x100e0c, hat: 'gambler', hatCol: 0x100e0e, hatBand: 0x8a2f28, coat: 'duster', coatCol: 0x161416, coatTrim: 0x8a2f28, gunbelt: true, tin: 1, tinCol: 0x7a7a80, height: 1.1 },
  boss_bess: { skin: SKIN.fair, hair: 0xa8452a, hairStyle: 'bun', female: true, bulk: 1.3, height: 1.12, shirt: 0x3a3430, pants: 0x2a2624, boots: 0x1c1612, tin: 2, coat: 'apron', coatCol: 0x2a2420, hat: 'cavalry', hatCol: 0x2a3340 },
  boss_ma_hobb: { skin: SKIN.fair, hair: 0xbdb7ae, hairStyle: 'bun', female: true, bulk: 1.2, shirt: 0x5a2a24, pants: 0x2a2624, boots: 0x1c1612, coat: 'dress', coatCol: 0x3a2a2a, coatTrim: 0x8a2f28, bandolier: true, tin: 1, hat: 'bowler', hatCol: 0x1c1a18 },
  boss_crowe: { skin: SKIN.pale, hair: 0x8a8580, shirt: 0x1c1a1a, pants: 0x161414, boots: 0x100e0c, tin: 3, tinCol: 0xd8c27a, bulk: 1.4, height: 1.28, coat: 'duster', coatCol: 0x1c1410, coatTrim: 0xc9973a },
  dandy_jim: { skin: SKIN.pale, hair: 0xc9a25a, moustache: true, shirt: 0xe6dcc8, pants: 0x4a2a3a, boots: 0x231a14, hat: 'gambler', hatCol: 0x6a2a3a, hatBand: 0xe0c070, coat: 'cavalry', coatCol: 0x6a2a3a, gunbelt: true },
};

export function lookFor(key: string): HumanLook {
  return LOOKS[key] ?? LOOKS.townsman_a!;
}
