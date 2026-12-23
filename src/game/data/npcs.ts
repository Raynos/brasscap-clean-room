// The people of Brasscap Mesa. `poi` is where they stand (src/world/pois.ts);
// quest scripts may move them (Wen Li starts captive in the Hanging Houses).

import type { NpcDef } from '../defs';

export const NPCS: NpcDef[] = [
  {
    id: 'larkin',
    name: 'Ada Larkin',
    role: 'Sheriff',
    look: 'larkin',
    poi: 'sheriff_office',
    idle: [
      'A dollar a day and all the trouble you can carry. Pay is the same either way.',
      'Every badge on that board is a man who thought the law ended at the rim.',
      "Crowe's got the railroad, the mines and half the canyon. I've got you.",
      "Keep your iron holstered on Main Street. Folks here have seen enough.",
    ],
  },
  {
    id: 'amos',
    name: 'Amos Clay',
    role: 'Deputy',
    look: 'amos',
    poi: 'cliff_lift_top',
    idle: [
      "Coffee's on at six. It's on at seven as well. I don't sleep.",
      'Eleven days a deputy. Thirty years a cook. Nobody ever saluted a stew.',
      "She lets me polish the star. It isn't dirty. It's just nice.",
    ],
  },
  {
    id: 'sam',
    name: 'Sam Reddick',
    role: 'Stoker',
    look: 'sam',
    poi: 'brasscap_halt',
    idle: [
      'Still got my coin?',
      "I whistle in my sleep now. Ask Kenji. He's started answering.",
      'A year of coal. I keep looking up to check that the sky kept going.',
    ],
  },
  {
    id: 'fitch',
    name: 'Gideon Fitch',
    role: 'Gunsmith',
    look: 'fitch',
    poi: 'gunsmith',
    shop: 'shop_gunsmith',
    idle: [
      'Clean it, oil it, and it will outlive you. That is the idea, anyhow.',
      'A gun is a promise. Make sure it is one you can keep.',
      'The Tin Hand buy rifles by the crate. I sell them one at a time, to the right sort.',
      'Bring me what they drop. Some of it is good steel in bad company.',
    ],
  },
  {
    id: 'odalys',
    name: 'Odalys Quint',
    role: 'General Store',
    look: 'odalys',
    poi: 'general_store',
    shop: 'shop_general',
    idle: [
      'Pelts, scrap, teeth. I buy what the canyon gives up. No questions.',
      'Dynamite is behind the counter. You sign the book.',
      'The freight comes up on the lift now, when Crowe lets it.',
      'Credit died with my husband. Cash on the counter.',
    ],
  },
  {
    id: 'mags',
    name: 'Big Mags Dolan',
    role: 'Saloon Keeper',
    look: 'mags',
    poi: 'saloon',
    shop: 'shop_saloon',
    idle: [
      'Whiskey, beans, or the news. The first two cost money.',
      'Dandy Jim drinks on the house. He decided that, not me.',
      'Break a glass, buy a glass. Break a man, take it outside.',
      "There's rye under the bar for folks I like. Keep at it.",
      'The piano player quit. Tin Hand shot the piano.',
    ],
  },
  {
    id: 'tobias',
    name: 'Tobias Reed',
    role: 'Stable Master',
    look: 'tobias',
    poi: 'stable',
    shop: 'shop_stable',
    idle: [
      'A good horse will carry you anywhere but out of your own mistakes.',
      'Saddlebags hold more than men think. Pack them proper.',
      'Lazy K stock is the best on the mesa. Kessler would tell you so himself.',
      "Don't run her down the Devil's Staircase. She'll do it, mind. She just won't forgive you.",
    ],
  },
  {
    id: 'wicks',
    name: 'Emmett Wicks',
    role: 'Telegraph Operator',
    look: 'wicks',
    poi: 'telegraph_office',
    idle: [
      'Line went quiet past the Needles. Somebody cut it, or something ate it.',
      'I hear everything that comes over the wire. Most of it I wish I did not.',
      'Dot, dash, dot. That is the sound of nobody coming to help.',
      'Telegraph wire runs clean down to the halt. Strong enough to ride, some say.',
    ],
  },
  {
    id: 'pruitt',
    name: 'Hester Pruitt',
    role: 'Homesteader',
    look: 'pruitt',
    poi: 'pruitt_homestead',
    idle: [
      'Bottles on the fence. Shoot them or leave them, but do not shoot the fence.',
      'Coyotes took three hens this week. The rustlers took the rest.',
      'My husband proved up this claim. I am proving I can keep it.',
      'You can see the whole mesa from Telegraph Hill. You can see them coming, too.',
    ],
  },
  {
    id: 'kessler',
    name: 'Walt Kessler',
    role: 'Rancher',
    look: 'kessler',
    poi: 'lazy_k',
    idle: [
      'Forty years on this range. Crowe thinks a piece of paper makes it his.',
      'My hands rode off or got buried. June and me are what is left of the Lazy K.',
      'You pay for a horse in sweat on this ranch, not silver.',
      'Cattle know weather before the sky does. They have been restless all week.',
    ],
  },
  {
    id: 'june',
    name: 'June Kessler',
    role: 'Wrangler',
    look: 'june',
    poi: 'race_start',
    idle: [
      'Round the rim and back. Beat my time and I will stand you a drink.',
      'Pa thinks I am too young to ride the canyon. Pa is wrong about most things lately.',
      'Lean into the turns. The horse does the rest.',
      'Nobody has beaten me since the spring. Nobody tries much anymore.',
    ],
  },
  {
    id: 'ignacio',
    name: 'Brother Ignacio',
    role: 'Last Friar of the Mission',
    look: 'ignacio',
    poi: 'boot_hill',
    idle: [
      'Every cross on this hill has a name. I know most of them.',
      'The bell has not rung for mass in three years. It rings for him now.',
      'Silas Mourn was a deacon once. Then he learned what men would pay for.',
      'Walk softly among the graves, friend. Some are not as quiet as they look.',
    ],
  },
  {
    id: 'jubal',
    name: 'Old Jubal',
    role: 'Prospector',
    look: 'jubal',
    poi: 'perdition',
    shop: 'shop_jubal',
    idle: [
      'Feel that? Ground hums when they move. Getting louder every year.',
      'Perdition had six hundred souls once. Now it has me and the wind.',
      'A wyrm does not hunt you. It hunts the shake of your boots.',
      'Silver does not grow in a vein that shape. I have said it for twenty years.',
      'Keep a stick of powder dry and a mule close. That is all the advice I have got.',
    ],
  },
  {
    id: 'rosa',
    name: 'Rosa Vega',
    role: 'Vaquera',
    look: 'rosa',
    poi: 'rosa_camp',
    shop: 'shop_rosa',
    idle: [
      'The rope is not a weapon. It is an argument you win before it starts.',
      'Throw the loop where the horse will be, not where it is.',
      'The Tin Hand ride like men who bought their horses yesterday.',
      'My father roped grizzlies in Sonora. I only rope outlaws. They are slower.',
    ],
  },
  {
    id: 'sato',
    name: 'Kenji Sato',
    role: 'Section Boss',
    look: 'sato',
    poi: 'brasscap_halt',
    shop: 'shop_halt',
    idle: [
      'I laid every tie between the portals. Crowe runs his train on my rails.',
      'The handcar is faster than it looks. Pump in rhythm, not in anger.',
      'All those years, she never once stopped at the Halt.',
      'My crew went down the Consolidated shaft and did not come up. I would like to know why.',
    ],
  },
  {
    id: 'wen',
    name: 'Wen Li',
    role: 'Mine Engineer',
    look: 'wen',
    poi: 'candlewick',
    idle: [
      'Crowe needed someone who could read rock. He did not need me to like it.',
      'The pumps are the only thing keeping the lower galleries dry. Mind them.',
      'That vein is warm. Rock is not warm. I told him so.',
      'Every shaft I surveyed for him leads to the same place.',
    ],
  },
  {
    id: 'agnes',
    name: 'Agnes Thorne',
    role: 'Shift Boss, Candlewick',
    look: 'agnes',
    poi: 'candlewick',
    shop: 'shop_candlewick',
    idle: [
      'Company store, company prices. The company is me, now.',
      'Lamp lit, cap on, eyes open. That is the whole of the safety talk.',
      'We used to mine silver. Now we mostly mine trouble.',
      'Twelve men on my shift last spring. Count us now.',
    ],
  },
  {
    id: 'pim',
    name: 'Pim',
    role: 'Canary Boy',
    look: 'pim',
    poi: 'candlewick',
    idle: [
      'Buttercup is singing. That means we are alive. Probably.',
      'I can run to the Pump House and back before a fuse burns down. Agnes timed me.',
      'There is a cave down past the Sump that sings back when Buttercup does.',
      'Are you a real gunfighter? Like in the books?',
    ],
  },
  {
    id: 'doc',
    name: 'Doc Halloran',
    role: 'Sawbones',
    look: 'doc',
    poi: 'doc_office',
    shop: 'shop_doc',
    idle: [
      'Sit down before you fall down. It saves us both trouble.',
      'Tonics close the holes. They do not stop you collecting new ones.',
      'I have dug more lead out of this town than the Consolidated has dug silver.',
      'The snake oils are honest. Mostly. The labels lie a little.',
    ],
  },
];

export const NPC_BY_ID: ReadonlyMap<string, NpcDef> = new Map(NPCS.map((n) => [n.id, n]));

export function getNpc(id: string): NpcDef | undefined {
  return NPC_BY_ID.get(id);
}

/** Small talk that stops being true, and the step of the story that ends it. */
const STALE: Readonly<Record<string, readonly [quest: string, step: number]>> = {
  'Dandy Jim drinks on the house. He decided that, not me.': ['mq04', 2],
  'Line went quiet past the Needles. Somebody cut it, or something ate it.': ['sq_dead_air', 2],
  'The bell has not rung for mass in three years. It rings for him now.': ['mq05', 6],
  'I laid every tie between the portals. Crowe runs his train on my rails.': ['mq08', 6],
  'My crew went down the Consolidated shaft and did not come up. I would like to know why.': ['mq12', 1],
  'The freight comes up on the lift now, when Crowe lets it.': ['mq12', 8],
  'Forty years on this range. Crowe thinks a piece of paper makes it his.': ['mq12', 8],
};

/** What somebody says with nothing else to say, less what the story has overtaken. */
export function idleOf(npc: NpcDef, past: (quest: string, step: number) => boolean): string[] {
  return npc.idle.filter((t) => !(t in STALE) || !past(...STALE[t]!));
}
export const STALE_LINES: readonly string[] = Object.keys(STALE);
