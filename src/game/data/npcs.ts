// The people of Brasscap Mesa. `poi` is where they stand (src/world/pois.ts);
// quest scripts may move them (Wen Li starts captive in the Hanging Houses).

import { ownTalk, talkOf } from '../../story/small-talk';
import { STAGES } from './town-stages';
import type { NpcDef } from '../defs';

export const NPCS: NpcDef[] = [
  {
    id: 'larkin',
    name: 'Ada Larkin',
    role: 'Sheriff',
    look: 'larkin',
    poi: 'sheriff_office',
    idle: talkOf('larkin'),
  },
  {
    id: 'amos',
    name: 'Amos Clay',
    role: 'Deputy',
    look: 'amos',
    poi: 'cliff_lift_top',
    idle: talkOf('amos'),
  },
  {
    id: 'sam',
    name: 'Sam Reddick',
    role: 'Stoker',
    look: 'sam',
    poi: 'brasscap_halt',
    idle: talkOf('sam'),
  },
  {
    id: 'fitch',
    name: 'Gideon Fitch',
    role: 'Gunsmith',
    look: 'fitch',
    poi: 'gunsmith',
    shop: 'shop_gunsmith',
    idle: talkOf('fitch'),
  },
  {
    id: 'odalys',
    name: 'Odalys Quint',
    role: 'General Store',
    look: 'odalys',
    poi: 'general_store',
    shop: 'shop_general',
    idle: talkOf('odalys'),
  },
  {
    id: 'mags',
    name: 'Big Mags Dolan',
    role: 'Saloon Keeper',
    look: 'mags',
    poi: 'saloon',
    shop: 'shop_saloon',
    idle: talkOf('mags'),
  },
  {
    id: 'tobias',
    name: 'Tobias Reed',
    role: 'Stable Master',
    look: 'tobias',
    poi: 'stable',
    shop: 'shop_stable',
    idle: talkOf('tobias'),
  },
  {
    id: 'wicks',
    name: 'Emmett Wicks',
    role: 'Telegraph Operator',
    look: 'wicks',
    poi: 'telegraph_office',
    idle: talkOf('wicks'),
  },
  {
    id: 'pruitt',
    name: 'Hester Pruitt',
    role: 'Homesteader',
    look: 'pruitt',
    poi: 'pruitt_homestead',
    idle: talkOf('pruitt'),
  },
  {
    id: 'kessler',
    name: 'Walt Kessler',
    role: 'Rancher',
    look: 'kessler',
    poi: 'lazy_k',
    idle: talkOf('kessler'),
  },
  {
    id: 'june',
    name: 'June Kessler',
    role: 'Wrangler',
    look: 'june',
    poi: 'race_start',
    idle: talkOf('june'),
  },
  {
    id: 'ignacio',
    name: 'Brother Ignacio',
    role: 'Last Friar of the Mission',
    look: 'ignacio',
    poi: 'boot_hill',
    idle: talkOf('ignacio'),
  },
  {
    id: 'jubal',
    name: 'Old Jubal',
    role: 'Prospector',
    look: 'jubal',
    poi: 'perdition',
    shop: 'shop_jubal',
    idle: talkOf('jubal'),
  },
  {
    id: 'rosa',
    name: 'Rosa Vega',
    role: 'Vaquera',
    look: 'rosa',
    poi: 'rosa_camp',
    shop: 'shop_rosa',
    idle: talkOf('rosa'),
  },
  {
    id: 'sato',
    name: 'Kenji Sato',
    role: 'Section Boss',
    look: 'sato',
    poi: 'brasscap_halt',
    shop: 'shop_halt',
    idle: talkOf('sato'),
  },
  {
    id: 'wen',
    name: 'Wen Li',
    role: 'Mine Engineer',
    look: 'wen',
    poi: 'candlewick',
    idle: talkOf('wen'),
  },
  {
    id: 'agnes',
    name: 'Agnes Thorne',
    role: 'Shift Boss, Candlewick',
    look: 'agnes',
    poi: 'candlewick',
    shop: 'shop_candlewick',
    idle: talkOf('agnes'),
  },
  {
    id: 'pim',
    name: 'Pim',
    role: 'Canary Boy',
    look: 'pim',
    poi: 'candlewick',
    idle: talkOf('pim'),
  },
  {
    id: 'doc',
    name: 'Doc Halloran',
    role: 'Sawbones',
    look: 'doc',
    poi: 'doc_office',
    shop: 'shop_doc',
    idle: talkOf('doc'),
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
  "Crowe's got the railroad, the mines and half the canyon. I've got you.": ['mq12', 8],
  'Dot, dash, dot. That is the sound of nobody coming to help.': ['mq08', 6],
  'Feel that? Ground hums when they move. Getting louder every year.': ['mq13', 5],
  'Twelve men on my shift last spring. Count us now.': ['mq13', 5],
};

/** What somebody says with nothing else to say, less what the story has overtaken. */
export function idleOf(npc: NpcDef, past: (quest: string, step: number) => boolean): string[] {
  const said = npc.idle.filter((t) => !(t in STALE) || !past(...STALE[t]!));
  const stage = STAGES.findLast((s) => !s.after || past(s.after, 99))?.stage ?? 1;
  const own = ownTalk(npc.id, stage);
  return own ? [own.text, ...said] : said;
}
export const STALE_LINES: readonly string[] = Object.keys(STALE);
