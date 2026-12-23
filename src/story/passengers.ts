// One casting list. The first nine have the same seats and Sunday clothes
// they had in the opening. Four who can walk are last to get in the boxcar.
import type { HumanLook } from '../chars/humanoid';
import { ROSTER, type Bought } from './roster';
import { NINE } from './sets/nine';

const whole = ['Isaac Freeman', 'Will Sorley', 'Mercy Oduya', 'Bridget Noonan'];
const alive = ROSTER.filter(p => !p.dead);
const byName = (name: string) => alive.find(p => p.name === name)!;
export const SAM = byName('Samuel Reddick'), WEN = byName('Wen Li');
export const HELP = whole.map(byName);
export const WAITING = [
  ...NINE.map(p => byName(p.name)),
  ...alive.filter(p => !p.coach && p !== SAM && p !== WEN && !HELP.includes(p)),
];
const passengers = [...WAITING, ...HELP];
export const COACH = passengers.slice(0, 21);
export const BOXES = [passengers.slice(21, 34), passengers.slice(34)];

const blue = 0x485f6f, soot = 0x2b2321, leather = 0x473022, linen = 0xdccbb1;
const close: HumanLook[] = [
  { skin: 0x694131, hair: 0x211a19, beard: true, shirt: blue, pants: soot, boots: leather, coat: 'apron', coatCol: 0x69432c, sleeves: 'rolled', bulk: 1.12 },
  { skin: 0xd3a17d, hair: 0x75462d, shirt: 0xb14d37, pants: 0x3e454d, boots: soot, bandana: linen, height: 0.97, bulk: 0.92 },
  { skin: 0x613726, hair: 0x211a17, hairStyle: 'bun', female: true, shirt: linen, pants: 0x493539, boots: leather, coat: 'vest', coatCol: 0x42706b, sleeves: 'rolled' },
  { skin: 0xd6a588, hair: 0x813825, hairStyle: 'long', female: true, shirt: 0xdfae59, pants: soot, boots: leather, coat: 'dress', coatCol: 0x66384a, bulk: 1.15 },
];

const wool = [0x516c75, 0xad6648, 0x675464, 0xd1b78e, 0x585c40, 0x8f3540, 0x346462, 0x926637, 0x514333, 0x626682, 0x683c31];
const hats = ['miner', 'none', 'stetson', 'bowler', 'none', 'engineer', 'none'] as const;
const skirts = ['Dolores', 'Clara', 'Annie', 'Lin', 'Hattie', 'Fanny', 'Sofia', 'Amparo', 'Wilhelmina', 'Tilda', 'Pearl', 'Ysabel'];
const skins = [0x8f5336, 0x683e2b, 0xd4a27e, 0xb57350, 0xd3ae89, 0x905834, 0xb98662];
const hair = [soot, 0x874d33, 0x292222, 0x35251e, 0xa49888, 0x181519];

export function clothes(p: Bought): HumanLook {
  const actor = HELP.indexOf(p);
  if (actor >= 0) return close[actor]!;
  const i = WAITING.indexOf(p);
  if (i < NINE.length) return NINE[i]!.look;
  const female = skirts.includes(p.name.split(' ')[0]!);
  const hat = hats[i % hats.length]!;
  return {
    skin: skins[i % skins.length]!, hair: hair[i % hair.length], female,
    hairStyle: female ? i % 2 ? 'long' : 'bun' : 'short', beard: !female && i % 3 === 0,
    shirt: wool[(3 * i + 1) % wool.length]!, pants: i % 2 ? 0x443535 : 0x35333c, boots: soot,
    coat: female ? 'dress' : i % 3 ? 'vest' : 'none', coatCol: wool[i % wool.length]!,
    hat, hatCol: [0x493935, 0x907451, 0x473d37, blue, 0xb49061][i % 5],
    bandana: i % 3 ? undefined : i % 2 ? linen : 0xbf4830,
    height: 0.92 + 0.027 * (p.lamp % 7), bulk: 0.89 + 0.071 * (i % 5),
  };
}
