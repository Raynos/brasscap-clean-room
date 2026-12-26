// Who sells what, and from which player level each line appears.

import type { ShopDef } from '../defs';
import { TACK } from './tack';

const s = (id: string, level: number) => ({ id, level });

export const SHOPS: ShopDef[] = [
  {
    id: 'shop_gunsmith',
    name: "Fitch's Guns",
    stock: [
      s('knife_bowie', 1),
      s('rev_navy', 2),
      s('sabre_cavalry', 4),
      s('lever_brass', 4),
      s('rev_peacemaker', 5),
      s('knife_skinner', 5),
      s('coach_sawn_off', 5),
      s('lever_saddle_carbine', 7),
      s('sabre_dragoon', 8),
      s('buffalo_big_fifty', 8),
      s('coach_messenger', 9),
      s('crank_organ', 7),
      s('crank_paymaster', 10),
      s('rev_watchmaker', 11),
      s('rev_schofield', 13),
      s('lever_tin_repeater', 12),
      s('buffalo_creedmoor', 12),
      s('coach_train_guard', 14),
      s('oil_hawkeye', 6),
      // the late tier (late-tier.ts): saved for over a few days of dailies
      s('rev_nickel', 13),
      s('sabre_presentation', 14),
      s('lever_high_rim', 14),
      // (always one a level or two above: what the next poster is ridden for)
      s('buffalo_lookout', 15),
      s('coach_howdah', 16),
      // dear: the last money a drifter makes has somewhere to go
      s('crank_undertaker', 17),
      s('lever_centennial', 18),
      s('rev_cattle_baron', 19),
    ],
  },
  {
    id: 'shop_general',
    name: 'Quint Mercantile',
    stock: [
      s('tonic_small', 1),
      s('jerky', 1),
      s('coffee', 1),
      s('hatchet_camp', 2),
      s('pick_miners', 3),
      s('hat_drummer_bowler', 3),
      s('coat_canvas_duster', 3),
      s('charm_horseshoe_nail', 2),
      s('saddlebag_strap', 3),
      s('dynamite_stick', 5),
      s('dyn_blasting', 5),
      s('coat_serape', 5),
      s('hatchet_woodsman', 6),
      s('hat_riverboat', 6),
      s('pick_hard_rock', 7),
      s('boots_stovepipe', 7),
      s('coat_shell_jacket', 8),
      s('hat_campaign', 9),
      s('beans', 9),
      s('dyn_railroad', 9),
      // the late tier (late-tier.ts)
      s('coat_drover', 12),
    ],
  },
  {
    id: 'shop_saloon',
    name: 'The Brass Bell Saloon',
    stock: [
      s('whiskey', 1),
      s('jerky', 1),
      s('coffee', 1),
      s('beans', 6),
      s('whiskey_rye', 10),
      s('coffee_strong', 10),
      s('canned_peaches', 15),
    ],
  },
  {
    id: 'shop_doc',
    name: "Doc Halloran's",
    stock: [
      s('tonic_small', 1),
      s('oil_jackrabbit', 3),
      s('oil_vigor', 4),
      s('tonic', 6),
      s('oil_ironhide', 6),
      s('charm_st_christopher', 7),
      s('oil_hawkeye', 8),
      s('tonic_strong', 11),
      s('oil_ironhide_strong', 14),
      s('tonic_great', 16),
    ],
  },
  {
    id: 'shop_stable',
    name: 'Reed Livery',
    stock: [
      s('saddlebag_strap', 1),
      s('coffee', 1),
      s('boots_jinglebob', 4),
      s('saddlebag_pouch', 6),
      s('boots_tracker', 9),
      s('saddlebag_tooled', 14),
      // the late tier (late-tier.ts)
      s('saddlebag_cavalry', 10),
      // what the mare wears (tack.ts), as the town comes back
      ...TACK.map((t) => ({ id: t.id, level: 1, stage: t.stage })),
    ],
  },
  {
    id: 'shop_jubal',
    name: "Jubal's Claim",
    stock: [
      s('whiskey', 1),
      s('beans', 7),
      s('tonic', 7),
      s('dynamite_stick', 7),
      s('pick_hard_rock', 7),
      s('buffalo_big_fifty', 8),
      s('dyn_railroad', 9),
      s('boots_tracker', 9),
      s('charm_rattle', 7),
    ],
  },
  {
    id: 'shop_rosa',
    name: "Rosa's Camp",
    stock: [
      s('jerky', 1),
      s('coffee_strong', 10),
      s('tonic', 10),
      s('lariat_reata', 10),
      s('hat_vaquero', 11),
      s('boots_vaquera', 11),
      s('coat_serape', 10),
      s('lariat_maguey', 14),
    ],
  },
  {
    id: 'shop_halt',
    name: 'Brasscap Halt Section House',
    stock: [
      s('coffee', 1),
      s('tonic', 8),
      s('maul_spike', 6),
      s('dynamite_stick', 8),
      s('maul_double_jack', 10),
      s('coach_messenger', 10),
      s('rev_schofield', 12),
      s('coat_tin_cuirass', 12),
    ],
  },
  {
    id: 'shop_candlewick',
    name: 'Candlewick Company Store',
    stock: [
      s('coffee_strong', 13),
      s('tonic_strong', 13),
      s('dynamite_stick', 13),
      s('canned_peaches', 13),
      s('pick_consolidated', 13),
      s('hat_lamp_cap', 13),
      s('coat_oilskin', 13),
      s('charm_canary_feather', 13),
      s('boots_hobnail', 14),
      s('saddlebag_tooled', 14),
      s('oil_ironhide_strong', 14),
      // dear, and the only coat and hat past the cuirass a working drifter can buy
      s('coat_longrider', 15),
      s('charm_watch_fob', 15),
      s('hat_silverbelly', 16),
      s('maul_trestle', 16),
      s('tonic_great', 16),
      s('dyn_giant_powder', 17),
      s('hat_cattle_baron', 18),
      s('boots_cattle_baron', 19),
      s('charm_golden_spike', 20),
    ],
  },
];

export const SHOP_BY_ID: ReadonlyMap<string, ShopDef> = new Map(SHOPS.map((x) => [x.id, x]));

export function getShop(id: string): ShopDef | undefined {
  return SHOP_BY_ID.get(id);
}
