// How the people of the mesa look, by NpcDef.look key. Each one should read
// at a glance from across Main Street: silhouette first (hat, coat, bulk,
// height), then colour.

import type { HumanLook } from '../../chars/humanoid';

const SKIN = { fair: 0xd9a47c, tan: 0xb97a50, brown: 0x8a5634, dark: 0x5e3a24, pale: 0xe2b594, ruddy: 0xc98a68 };
const BRASS = 0xc9973a;

export const NPC_LOOKS: Record<string, HumanLook> = {
  // Sheriff Ada Larkin: pale campaign hat, slate vest with the star, blue kerchief, gun on the hip.
  larkin: {
    skin: SKIN.brown, hair: 0x1c1512, hairStyle: 'bun', female: true,
    shirt: 0x9c8f7a, pants: 0x3a3340, boots: 0x2e1f16, gloves: 0x5a3a24,
    hat: 'stetson', hatCol: 0x8a7a62, hatBand: 0x2a2320,
    coat: 'vest', coatCol: 0x33363f, bandana: 0x2f4a6b, star: true, gunbelt: true, height: 1.02,
  },
  // Deputy Amos Clay: short, thick, droop-brimmed hat, patched coat, sandy grey hair.
  amos: {
    skin: SKIN.ruddy, hair: 0xb8a88a, moustache: true, height: 0.94, bulk: 1.18,
    shirt: 0xcfc0a0, pants: 0x4a4038, boots: 0x33241a,
    hat: 'stetson', hatCol: 0x5a4030, hatBand: 0x33241a, coat: 'duster', coatCol: 0x7a6a50, coatTrim: 0x5a4a36, star: true, gunbelt: true,
  },
  // Sam Reddick, a year at the firebox: wiry, black curls, ochre scarf at the neck, coal everywhere.
  sam: {
    skin: SKIN.dark, hair: 0x14100e, height: 1.0, bulk: 0.86,
    shirt: 0x5a5048, pants: 0x2e2a28, boots: 0x1c1612, hat: 'none', bandana: 0xc98a2a,
  },
  // Gideon Fitch, gunsmith: bareheaded, grey beard, leather shop apron, black work gloves.
  fitch: {
    skin: SKIN.pale, hair: 0x8a8580, beard: true, moustache: true,
    shirt: 0xc9c0a8, pants: 0x4a4038, boots: 0x33241a, gloves: 0x1f1a16,
    hat: 'none', coat: 'apron', coatCol: 0x5a3f2a, gunbelt: true, bulk: 1.06,
  },
  // Odalys Quint, mercantile: bottle-green dress, cream collar, hair up.
  odalys: {
    skin: SKIN.dark, hair: 0x18120f, hairStyle: 'bun', female: true,
    shirt: 0xd8cdb4, pants: 0x4a3a30, boots: 0x30201a,
    hat: 'none', coat: 'dress', coatCol: 0x3f6a52, coatTrim: 0xd8cdb4,
  },
  // Big Mags Dolan: broad, red hair, wine-red saloon dress with black trim.
  mags: {
    skin: SKIN.ruddy, hair: 0xb0482a, hairStyle: 'bun', female: true, bulk: 1.24, height: 1.04,
    shirt: 0xe0d2bb, pants: 0x3a2a2a, boots: 0x2a1c16,
    hat: 'none', coat: 'dress', coatCol: 0x8a2f3a, coatTrim: 0x1a1214, bandana: 0xe0c070,
  },
  // Tobias Reed, livery: long tan duster, sweat-dark stetson, gold kerchief.
  tobias: {
    skin: SKIN.dark, hair: 0x1a1410, moustache: true,
    shirt: 0x6f7f8f, pants: 0x55432f, boots: 0x4a2e1a, gloves: 0x6a4a30,
    hat: 'stetson', hatCol: 0x4a3828, hatBand: 0x8a6a48,
    coat: 'duster', coatCol: 0x9a7a54, coatTrim: 0x6a5238, bandana: 0xc9a23a, height: 1.05,
  },
  // Emmett Wicks, telegraph: thin, black bowler, white shirt, oxblood waistcoat.
  wicks: {
    skin: SKIN.pale, hair: 0x4a3a2a, moustache: true, bulk: 0.88, height: 0.97,
    shirt: 0xeee6d4, pants: 0x2f2f36, boots: 0x231a14,
    hat: 'bowler', hatCol: 0x1c1c22, coat: 'vest', coatCol: 0x6a2a2a, bandana: 0x2a2a30,
  },
  // Doc Halloran: black frock coat and flat-brim gambler, white beard.
  doc: {
    skin: SKIN.fair, hair: 0xe6e0d6, beard: true, moustache: true,
    shirt: 0xe6dcc8, pants: 0x2a2a30, boots: 0x161210,
    hat: 'gambler', hatCol: 0x141418, hatBand: 0x5a1c1c, coat: 'cavalry', coatCol: 0x1e1e26, coatTrim: 0x3a3a44,
  },
  // Hester Pruitt, homesteader: faded blue calico, sun-bleached stetson.
  pruitt: {
    skin: SKIN.fair, hair: 0x9c9388, hairStyle: 'bun', female: true,
    shirt: 0xcfc4ae, pants: 0x4a3a30, boots: 0x30201a, gloves: 0x8a6a48,
    hat: 'stetson', hatCol: 0xc8b48a, hatBand: 0x6a5a48, coat: 'dress', coatCol: 0x6a7896, coatTrim: 0xcfc4ae,
  },
  // Walt Kessler, rancher: big, white moustache, cream hat, cowhide vest, scattergun man.
  kessler: {
    skin: SKIN.ruddy, hair: 0xd6d0c6, moustache: true, bulk: 1.14, height: 1.04,
    shirt: 0x7a8a6a, pants: 0x5a4632, boots: 0x4a2e1a, gloves: 0x6a4a30,
    hat: 'stetson', hatCol: 0xd8c8a2, hatBand: 0x5a4632, coat: 'vest', coatCol: 0x6a4a30, gunbelt: true,
  },
  // June Kessler, wrangler: red shirt, denim, loose auburn hair, white kerchief.
  june: {
    skin: SKIN.fair, hair: 0x8a4a2a, hairStyle: 'long', female: true, height: 0.96,
    shirt: 0xb6453a, pants: 0x3f5478, boots: 0x5a3a24, gloves: 0x8a6a48,
    hat: 'stetson', hatCol: 0x6a543c, hatBand: BRASS, bandana: 0xeee6d4, gunbelt: true,
  },
  // Brother Ignacio: tonsured, bearded, brown habit (a long poncho), rope belt colour on the trim.
  ignacio: {
    skin: SKIN.tan, hair: 0x2a2018, hairStyle: 'bald', beard: true,
    shirt: 0x5a4636, pants: 0x4a3a2c, boots: 0x30201a,
    hat: 'none', coat: 'poncho', coatCol: 0x5a4130, coatTrim: 0xc8b48a, bulk: 1.05,
  },
  // Old Jubal: miner's hat, white beard to the chest, red flannel, bandolier of powder.
  jubal: {
    skin: SKIN.ruddy, hair: 0xd0c8bc, beard: true, moustache: true, height: 0.94,
    shirt: 0x8a3f30, pants: 0x55483a, boots: 0x33241a, gloves: 0x4a3a2c,
    hat: 'miner', hatCol: 0x6a5a48, bandolier: true, bandana: 0x3a5a6a,
  },
  // Rosa Vega, vaquera: black sombrero with gold band, red poncho, long black hair.
  rosa: {
    skin: SKIN.brown, hair: 0x140f0c, hairStyle: 'long', female: true,
    shirt: 0xe6dcc8, pants: 0x2a2428, boots: 0x231a14, gloves: 0x5a3a24,
    hat: 'sombrero', hatCol: 0x2a2428, hatBand: 0xc9973a, coat: 'poncho', coatCol: 0xa8322a, coatTrim: 0xe0c070, gunbelt: true,
  },
  // Kenji Sato, section boss: railroad cap, navy shirt, black waistcoat, neat moustache.
  sato: {
    skin: SKIN.tan, hair: 0x14100e, moustache: true,
    shirt: 0x34506a, pants: 0x2e2e36, boots: 0x1a1410, gloves: 0x2a2420,
    hat: 'cavalry', hatCol: 0x1f2836, coat: 'vest', coatCol: 0x1c1c22, bandana: 0xc9973a,
  },
  // Wen Li, mine engineer: small, hair up under a lamp cap, grey-blue work shirt, survey satchel colours.
  wen: {
    skin: SKIN.tan, hair: 0x14100e, hairStyle: 'bun', female: true, height: 0.93, bulk: 0.92,
    shirt: 0x5a7088, pants: 0x3a3630, boots: 0x30201a, gloves: 0x6a5a48,
    hat: 'miner', hatCol: 0x8a7a5a, coat: 'vest', coatCol: 0x4a4038, bandana: 0x2a4a3a,
  },
  // Agnes Thorne, shift boss: broad, dark leather apron, sooty lamp cap.
  agnes: {
    skin: SKIN.dark, softLight: true, hair: 0x2a2420, hairStyle: 'bun', female: true, bulk: 1.18, height: 1.03,
    shirt: 0x7a5a48, pants: 0x3a3630, boots: 0x1c1612, gloves: 0x2a2420,
    hat: 'miner', hatCol: 0x3a342c, coat: 'apron', coatCol: 0x2e2620, bandana: 0x8a2f28,
  },
  // Pim, canary boy: child-sized, oversized lamp cap, yellow kerchief for the bird.
  pim: {
    skin: SKIN.fair, hair: 0xc9a25a, height: 0.68, bulk: 0.9,
    shirt: 0x8a7a62, pants: 0x55483a, boots: 0x33241a,
    hat: 'miner', hatCol: 0x6a5a48, bandana: 0xf0c83a,
  },
};
