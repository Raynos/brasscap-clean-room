// Weapon skills (two per class) and the universal skills every drifter has.
// `mult` is a multiple of the weapon's hit damage; `params` hold the tunables
// the combat code reads (metres, seconds, counts, fractions).

import type { SkillDef, WeaponClass } from '../defs';

export const SKILLS: SkillDef[] = [
  // ---- knife
  {
    id: 'knife_lunge',
    name: 'Lunge',
    desc: 'Close six metres in a heartbeat and open a wound that bleeds for 5 seconds.',
    icon: 'skill_lunge',
    cooldown: 6,
    cost: 20,
    mult: 1.6,
    params: { distance: 6, bleedFrac: 0.25, bleedSeconds: 5 },
  },
  {
    id: 'knife_throw',
    name: 'Throw Knife',
    desc: 'A flick of the wrist, good to 25 metres. The cut bleeds for 4 seconds, and a head pays half as much again.',
    icon: 'skill_throw_knife',
    cooldown: 8,
    cost: 15,
    mult: 2,
    params: { range: 25, bleedFrac: 0.2, bleedSeconds: 4, headshotMult: 1.5 },
  },
  // ---- sabre
  {
    id: 'sabre_whirl',
    name: 'Whirl',
    desc: 'Two full turns of steel that clear a ring 3.2 metres round you.',
    icon: 'skill_whirl',
    cooldown: 8,
    cost: 30,
    mult: 1.3,
    params: { radius: 3.2, hits: 2, interval: 0.25 },
  },
  {
    id: 'sabre_charge',
    name: 'Cavalry Charge',
    desc: 'Drive 10 metres forward, point first. From the saddle it lands half as hard again.',
    icon: 'skill_charge',
    cooldown: 10,
    cost: 25,
    mult: 2,
    params: { distance: 10, stagger: 0.8, mountedMult: 1.5 },
  },
  // ---- pick
  {
    id: 'pick_sunder',
    name: 'Sunder',
    desc: 'Drive the point through the seam of the plate. For 8 seconds they take 30% more and half their footing is gone.',
    icon: 'skill_sunder',
    cooldown: 9,
    cost: 25,
    mult: 1.8,
    params: { armorBreak: 0.3, seconds: 8, poiseBreak: 0.5 },
  },
  {
    id: 'pick_cave_in',
    name: 'Cave-In',
    desc: 'Bring the pick down two-handed. The ground cracks, and everyone within 3 metres is stunned for 1.5 seconds.',
    icon: 'skill_cave_in',
    cooldown: 14,
    cost: 35,
    mult: 2.2,
    params: { radius: 3, stun: 1.5 },
  },
  // ---- maul
  {
    id: 'maul_quake',
    name: 'Quake Slam',
    desc: 'Eight pounds of railroad iron into the dirt. The shock throws men off their feet within 5 metres.',
    icon: 'skill_quake',
    cooldown: 12,
    cost: 35,
    mult: 2,
    params: { radius: 5, stagger: 1, falloffEdge: 0.5 },
  },
  {
    id: 'maul_spike',
    name: 'Spike Driver',
    desc: 'One swing, all the way through. Ignores half of any armour it meets and stuns for 1.2 seconds.',
    icon: 'skill_spike',
    cooldown: 9,
    cost: 25,
    mult: 3,
    params: { stun: 1.2, armorPierce: 0.5 },
  },
  // ---- hatchet
  {
    id: 'hatchet_throw',
    name: 'Hatchet Throw',
    desc: 'End over end to 22 metres, and it sticks. Pick it up on the way past and it is ready to throw again.',
    icon: 'skill_hatchet_throw',
    cooldown: 6,
    cost: 15,
    mult: 1.8,
    params: { range: 22, stagger: 0.6, pickup: 1.6 },
  },
  {
    id: 'hatchet_flurry',
    name: 'Kindling',
    desc: 'Four short chops, quick as splitting firewood.',
    icon: 'skill_flurry',
    cooldown: 10,
    cost: 30,
    mult: 0.8,
    params: { hits: 4, interval: 0.15 },
  },
  // ---- revolvers
  {
    id: 'rev_fan',
    name: 'Fan the Hammer',
    desc: 'Palm the hammer and empty both cylinders, 12 rounds, in the time it takes to blink.',
    icon: 'skill_fan',
    cooldown: 9,
    cost: 20,
    mult: 1,
    params: { shots: 12, interval: 0.07, spreadMult: 2 },
  },
  {
    id: 'rev_deadeye',
    name: 'Dead Eye',
    desc: 'The world slows to a crawl for 4 seconds. Look at a man to mark him, up to 6 marks, then let the hammers fall.',
    icon: 'skill_deadeye',
    cooldown: 26,
    cost: 40,
    mult: 1.5,
    params: { timeScale: 0.3, seconds: 4, marks: 6 },
  },
  // ---- lever
  {
    id: 'lever_rapid',
    name: 'Rapid Lever',
    desc: 'Work the lever like a telegraph key. Twice the rate for 4 seconds, and half as much kick again.',
    icon: 'skill_rapid',
    cooldown: 12,
    cost: 20,
    mult: 1,
    params: { rpmMult: 2, seconds: 4, recoilMult: 1.5 },
  },
  {
    id: 'lever_crack',
    name: 'Crack Shot',
    desc: 'One careful round that finds the gap and goes on through 2 more.',
    icon: 'skill_crack',
    cooldown: 9,
    cost: 15,
    mult: 2.2,
    params: { pierce: 2, critBonus: 0.5 },
  },
  // ---- coach gun
  {
    id: 'coach_both',
    name: 'Both Barrels',
    desc: 'Pull both triggers at once. The kick moves you; the buckshot moves them more.',
    icon: 'skill_both_barrels',
    cooldown: 6,
    cost: 15,
    mult: 1,
    params: { barrels: 2, knockback: 8, selfPush: 3 },
  },
  {
    id: 'coach_slug',
    name: 'Punch Load',
    desc: 'A solid slug in place of shot. Reaches three times as far, goes through 1 man and knocks each flat.',
    icon: 'skill_slug',
    cooldown: 10,
    cost: 20,
    mult: 3.5,
    params: { pierce: 1, knockback: 12, falloffMult: 3 },
  },
  // ---- buffalo rifle
  {
    id: 'buffalo_steady',
    name: 'Steady Shot',
    desc: 'Hold your breath. For 4 seconds the sway stops, the glass comes in tight and each round hits a quarter harder.',
    icon: 'skill_steady',
    cooldown: 8,
    cost: 10,
    mult: 1.25,
    params: { sway: 0, seconds: 4, zoomMult: 0.7 },
  },
  {
    id: 'buffalo_big_fifty',
    name: 'Big Fifty',
    desc: 'A double charge of powder. It goes through the first man, the second, and the wall.',
    icon: 'skill_big_fifty',
    cooldown: 15,
    cost: 30,
    mult: 2.5,
    params: { pierce: 3, walls: 1, wallDepth: 1.5, stagger: 1 },
  },
  // ---- dynamite
  {
    id: 'dyn_cook',
    name: 'Cook the Fuse',
    desc: 'Hold the lit stick and count. Let go late and it bursts in the air. Hold too long and it goes from your hand anyway.',
    icon: 'skill_cook',
    cooldown: 0.5,
    cost: 0,
    mult: 1.15,
    params: { minFuse: 0.4, holdFrom: 0.18 },
  },
  {
    id: 'dyn_bundle',
    name: 'Bundle of Three',
    desc: 'Hold for 1 second and two more are wired on. Spends 3 sticks, hits like 3.',
    icon: 'skill_bundle',
    cooldown: 18,
    cost: 30,
    mult: 1,
    params: { sticks: 3, holdSeconds: 1 },
  },
  // ---- lariat
  {
    id: 'lariat_hogtie',
    name: 'Hogtie',
    desc: 'Rope them, drop them, tie them: 4 seconds on the ground. Riders come out of the saddle.',
    icon: 'skill_hogtie',
    cooldown: 14,
    cost: 30,
    mult: 0,
    params: { holdSeconds: 4, dismount: 1 },
  },
  {
    id: 'lariat_grapple',
    name: 'Haul Up',
    desc: 'Snag a hook on the lip of a cliff and haul yourself up the rope, or let yourself down it.',
    icon: 'skill_grapple',
    cooldown: 3,
    cost: 10,
    mult: 0,
    params: { pullSpeed: 15 },
  },
  // ---- universal
  {
    id: 'dodge',
    name: 'Dodge',
    desc: 'Throw yourself out of the way. Lead goes where you were.',
    icon: 'skill_dodge',
    cooldown: 0.6,
    cost: 20,
    mult: 0,
    params: { distance: 6.4, iframes: 0.42 },
  },
  {
    id: 'heal_tonic',
    name: 'Drink Tonic',
    desc: 'Pull the cork with your teeth and drink the strongest tonic in your bags.',
    icon: 'skill_tonic',
    cooldown: 0,
    cost: 0,
    mult: 0,
    params: {},
  },
];

/** The two skills of each weapon class: [granted by every tier, granted from fine up]. */
export const CLASS_SKILLS: Record<WeaponClass, [string, string]> = {
  knife: ['knife_lunge', 'knife_throw'],
  sabre: ['sabre_whirl', 'sabre_charge'],
  pick: ['pick_sunder', 'pick_cave_in'],
  maul: ['maul_quake', 'maul_spike'],
  hatchet: ['hatchet_throw', 'hatchet_flurry'],
  revolvers: ['rev_fan', 'rev_deadeye'],
  lever: ['lever_rapid', 'lever_crack'],
  coachgun: ['coach_both', 'coach_slug'],
  buffalo: ['buffalo_steady', 'buffalo_big_fifty'],
  dynamite: ['dyn_cook', 'dyn_bundle'],
  lariat: ['lariat_hogtie', 'lariat_grapple'],
};

export const UNIVERSAL_SKILLS = ['dodge', 'heal_tonic'] as const;

export const SKILL_BY_ID: ReadonlyMap<string, SkillDef> = new Map(SKILLS.map((s) => [s.id, s]));

export function getSkill(id: string): SkillDef | undefined {
  return SKILL_BY_ID.get(id);
}
