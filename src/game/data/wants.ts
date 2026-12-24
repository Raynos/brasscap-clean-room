// The twenty things a drifter's money is for: a ladder from the first quest to after the last, priced so that the next
// one is about one job beside the road away (data/purse.ts measures it, wants.test.ts holds it). None is a gun, none is
// worn into a fight, no quest asks for one, and each is there to see the moment it is paid.
//
// Pure. What stands in the world for each is in extras/wants.ts; the Journal's list and the shops' rows are ui/wants-panel.ts.
import { CAR_STAGES, railwayCarStage } from '../extras/car';
import type { PlayerState } from '../rules/player-state';
import { atFitchs, nextBag } from './counter';
import { getDef, getWeapon } from './index';

export interface Want {
  id: string;
  name: string;
  price: number;
  /** On show once this main quest is handed in. */
  after: string;
  /** Shown from then on, but not sold until this one is. */
  from?: string;
  /** Another want that comes first (the bed goes in the room). */
  needs?: string;
  /** Something else that must have happened (a flag of the save). */
  flag?: string;
  /** Over whose counter: it stands at the head of this shop's list. */
  shop?: string;
  /** Posted on the railway board, beside the car. */
  board?: true;
  /** Who has it and where, for somebody who is saving. */
  at: string;
  /** What it is, in a line. */
  note: string;
  /** Said when it is paid. */
  got: string;
  icon: string;
  /** Not in the world yet: on nobody's shelf. */
  soon?: true;
}

const w = (id: string, price: number, after: string, name: string, icon: string, at: string, note: string, got: string, more: Partial<Want> = {}): Want => ({ id, price, after, name, icon, at, note, got, ...more });

const SALOON = { shop: 'shop_saloon' };
const GUNS = { shop: 'shop_gunsmith' };
const LIVERY = { shop: 'shop_stable' };
const MAGS = 'Mags, the Brass Bell';
const REED = 'Tobias, Reed Livery';
const HOUSE = 'The Mesa House';

/** In the order they are priced to be bought. */
export const WANTS: readonly Want[] = [
  w('cup', 15, 'mq01', 'A cup of your own', 'mug', MAGS, 'Blue enamel, one chip. It stays on the bar and nobody else drinks from it.', 'Your cup is on the bar.', SALOON),
  w('bell', 90, 'mq01', 'A bell for the mare', 'horseshoe', REED, 'Brass, on her breast strap. You will hear her before you see her.', 'She has a bell on. Ride her.', { ...LIVERY, from: 'mq03' }),
  w('photo', 130, 'mq03', 'Your photograph, framed', 'eye', MAGS, 'One plate, one minute, no blinking. It hangs behind the bar.', 'You are on the wall.', SALOON),
  w('marker', 65, 'mq04', 'A marker for Dandy Jim', 'cross', 'Boot Hill, by the undertaker', 'Nobody paid for him. A pine board and his name.', 'His name is on the hill.'),
  w('bench', 200, 'mq04', 'A bench on the rim', 'peak', 'The rim, north of the Long Drop', 'Where Amos sat with the pot beside him. Cedar, and his name on the back.', 'The bench is up. Sit a while.'),
  w('gun', 350, 'mq03', 'A name on your gun', 'fire', "Fitch, Fitch's Guns", 'A silver plate let into the gun, with a name of your choosing. It shoots no straighter.', 'Fitch has cut the name.', GUNS),
  w('longcoat', 470, 'mq02', 'A long coat, made to measure', 'coat', 'Odalys, Quint Mercantile', 'Oxblood broadcloth to the boot. It goes over whatever you have on, and stops no lead.', 'It fits. It ought to.', { shop: 'shop_general' }),
  w('pup', 480, 'mq04', 'A pup from the Lazy K', 'star', 'June, the Lazy K', 'The last of the litter. Follows whoever feeds it.', 'The pup is yours.'),
  w('piano', 390, 'mq05', 'The piano, mended', 'star', MAGS, 'New strings from the railhead and a plate over the holes. Then it plays.', 'The piano plays.', SALOON),
  w('trough', 360, 'mq06', 'A pump and a stone trough', 'horseshoe', 'The stakes on Main Street, south end', 'Sweet water for anything with four legs. Your name on the board.', 'There is water on Main Street.'),
  w('count', 450, 'mq06', 'The town board', 'town', 'The stakes on Main Street, by the depot', 'How many live here, painted fresh each time it changes. Everybody counts.', 'The count is up.'),
  w('room', 900, 'mq07', 'Room nine', 'key', HOUSE, 'A door that locks and a window on the street. Yours for good.', 'Room nine is yours.', { from: 'mq08' }),
  w('bed', 520, 'mq08', 'A brass bed and a trunk', 'tent', HOUSE, 'A quilt on the one and a good lock on the other. What goes in the trunk stays in it.', 'The bed is made, and the trunk is at its foot.', { needs: 'room' }),
  w('wall', 1050, 'mq08', 'A wall for your trophies', 'skull', HOUSE, 'Walnut boards for what you took off the wanted, and a deep shelf for the trunk to grow into.', 'The wall is up.', { needs: 'bed' }),
  w('tune', 700, 'mq13', 'A tune of your own', 'star', 'The fiddler, Main Street', 'Slow, in three, and nobody else has it. You hear it whenever you come by.', 'The fiddler has your tune.'),
  w('clock', 1600, 'mq07', 'The town clock', 'watch', 'The stake on Main Street, by the well', 'Two dials with a lamp behind them. It keeps your time, and strikes the hours.', 'The clock is running.'),
  w('horse', 1850, 'mq03', 'Major, the tall black', 'mount', REED, 'White blaze, Company brand. He threw the officer who had him, and is not sure of you.', 'He is yours. He does not know it yet.', LIVERY),
  w('stake', 6000, 'mq08', 'A stake in the bank', 'coin', 'The bank', 'A tenth of the bank. It pays you back a little at a time.', 'Your name is on the glass.'),
  w('whistle', 2700, 'mq12', 'The whistle, cut to your tune', 'train', 'The railway board', 'Four new pipes. The whole Mesa hears who is home.', 'Listen for her at the bend.', { flag: 'train_owned', board: true }),
  w('fireworks', 1500, 'mq13', 'A sky full of fireworks', 'flag', 'Odalys, Quint Mercantile', 'A crate of rockets, set down by the town board. Light it when you like.', 'The crate is by the town board.', { shop: 'shop_general' }),
];

const BY_ID = new Map(WANTS.map((x) => [x.id, x]));
export const getWant = (id: string): Want | undefined => BY_ID.get(id);

/** The flag that a want is bought (for the gun, the name cut in it; for the rest a 1). */
export const wantFlag = (id: string): string => `want:${id}`;
/** What the player is saving for: the id of a rung. */
export const SAVING = 'want-saving';

type Holder = Pick<PlayerState, 'save'>;
const done = (st: Holder, quest: string): boolean => st.save.quests[quest]?.state === 'done';

export const hasWant = (st: Holder, id: string): boolean => !!st.save.flags[wantFlag(id)];

/** Is it on somebody's shelf, bought or not? */
export function shown(st: Holder, x: Want): boolean {
  return !x.soon && done(st, x.after) && (!x.flag || !!st.save.flags[x.flag]) && (!x.needs || hasWant(st, x.needs));
}

/** Why it cannot be paid for now, or ''. */
export function whyNot(st: Holder, x: Want): string {
  if (hasWant(st, x.id)) return 'Yours';
  if (!shown(st, x)) return 'Not for sale yet';
  if (x.from && !done(st, x.from)) return x.id === 'bell' ? 'First get a horse' : x.id === 'room' ? 'The paint is wet' : 'Not for sale yet';
  if (st.save.money < x.price) return `$${x.price - st.save.money} short`;
  return '';
}

/** Pay for it. `value` is kept in its flag (the gun's name). */
export function buyWant(st: PlayerState, id: string, value: number | string = 1): boolean {
  const x = BY_ID.get(id);
  if (!x || !value || whyNot(st, x) || !st.addMoney(-x.price)) return false;
  st.setFlag(wantFlag(id), value);
  if (id === 'stake') st.setFlag(STAKE_PAID, Math.max(1, Math.floor(st.save.playSeconds)));
  if (st.save.flags[SAVING] === id) delete st.save.flags[SAVING];
  return true;
}

// ------------------------------------------------------------------ the tenth of the bank

/** When the bank last paid the drifter, in seconds played. */
export const STAKE_PAID = 'want-stake-paid';
/** Dollars for an hour in the saddle, and for how many hours it is kept for one who does not come. */
const [AN_HOUR, KEPT] = [90, 4];
export function stakeDue(st: Holder): number {
  if (!hasWant(st, 'stake')) return 0;
  const since = st.save.playSeconds - (Number(st.save.flags[STAKE_PAID]) || 0);
  return Math.floor((Math.max(0, Math.min(KEPT, since / 3600)) * AN_HOUR) / 5) * 5;
}
export function drawStake(st: PlayerState): number {
  const n = stakeDue(st);
  if (n > 0 && st.addMoney(n)) st.setFlag(STAKE_PAID, Math.max(1, Math.floor(st.save.playSeconds)));
  return n;
}

// ------------------------------------------------------------------ what one may be saving for

/** A line of the "Saving for" list: one of the twenty, or something dear that somebody else sells. */
export interface Rung {
  id: string;
  name: string;
  price: number;
  at: string;
  note: string;
  icon: string;
  /** Not sold to a drifter below it. */
  level?: number;
}

/** A thing out of a shop's own stock, as a line of the list. */
const ITEM = 'item:';
function gunRung(id: string, level: number): Rung[] {
  const d = getDef(id);
  return d ? [{ id: ITEM + id, name: d.name, price: d.price, at: "Under the glass, Fitch's Guns", note: d.desc, icon: 'fire', level }] : [];
}

/** Everything on show and not yet paid, the cheapest first. */
export function rungs(st: Holder): Rung[] {
  const out: Rung[] = WANTS.filter((x) => shown(st, x) && !hasWant(st, x.id));
  const car = st.save.flags.train_owned ? CAR_STAGES[railwayCarStage(st.save) + 1] : undefined;
  if (car) out.push({ id: 'car', name: `Railway car: ${car.name}`, price: car.price, at: 'The railway board', note: car.note, icon: 'train' });
  const bag = nextBag(st);
  if (bag) out.push({ id: ITEM + bag.id, name: bag.name, price: bag.price, at: REED, note: `${bag.slots} more slots in the saddlebags, from the hour they are paid.`, icon: 'bags', level: bag.level });
  for (const l of atFitchs(st)) out.push(...gunRung(l.id, l.level));
  // (one that is saved for stays on the list when it can be paid, until it is bought)
  const id = String(st.save.flags[SAVING] ?? '');
  const gun = id.startsWith(ITEM) && !out.some((r) => r.id === id) ? getWeapon(id.slice(ITEM.length)) : undefined;
  if (gun && !Object.values(st.save.equipped).includes(gun.id) && !st.save.bags.some((b) => b.id === gun.id)) out.push(...gunRung(gun.id, gun.reqLevel));
  return out.sort((a, b) => a.price - b.price);
}

/** What the player picked, while it is still to be had. */
export function saving(st: Holder): Rung | undefined {
  const id = st.save.flags[SAVING];
  return id ? rungs(st).find((r) => r.id === id) : undefined;
}

/** Save for this one; or, asked again or with null, for nothing. */
export function saveFor(st: PlayerState, id: string | null): void {
  if (id === null || st.save.flags[SAVING] === id) delete st.save.flags[SAVING];
  else if (rungs(st).some((r) => r.id === id)) st.setFlag(SAVING, id);
}

// ------------------------------------------------------------------ the name on the gun, and the coat over all

/** What Fitch will cut: short enough to be read along a barrel. */
export const GUN_NAMES = ['Patience', 'Last Word', 'Old Debt', 'Sunday', 'Kindly'] as const;

/** The gun that has a name, and the name. */
export function gunName(flags: Holder['save']['flags']): { gun: string; name: string } | null {
  const v = flags[wantFlag('gun')];
  if (typeof v !== 'string') return null;
  const at = v.lastIndexOf(':');
  const name = GUN_NAMES[Number(v.slice(at + 1))];
  return at > 0 && name ? { gun: v.slice(0, at), name } : null;
}

/** The made-to-measure coat, as the wardrobe knows it (chars/folk/gear.ts). It is no item: it goes over whatever is worn, and off again. */
export const LONG_COAT = 'coat_measured';
/** Bought and on is 1, bought and hung up is 2. */
export const coatOn = (flags: Holder['save']['flags']): boolean => flags[wantFlag('longcoat')] === 1;
export function hangCoat(st: PlayerState): void {
  if (hasWant(st, 'longcoat')) st.setFlag(wantFlag('longcoat'), coatOn(st.save.flags) ? 2 : 1);
}
/** What is seen on the player: what is equipped, and the long coat over it. */
export function seenOn(save: Holder['save']): Holder['save']['equipped'] {
  return coatOn(save.flags) ? { ...save.equipped, coat: LONG_COAT } : save.equipped;
}
