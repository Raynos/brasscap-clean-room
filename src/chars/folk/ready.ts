// Who a scene needs, by name (story/ahead.ts `castOf`), and whether all of them could be made this instant. No scene begins until
// they can: the old faceted bodies are for whoever walks about the country before the files are in, never for a lens at one metre.
import { bodyOf, comesOn, isHere } from './cast';
import { foeReady, GANG_OF, loadGang } from './foe';
import { bringTown, TOWN, townHere } from './town';

/** the plain people of a scene: any of them, out of the town's wardrobe */
export { TOWN };
const FOES: Readonly<Record<string, string>> = { crowe: 'boss_crowe' };

/** true for somebody there is a new body for */
export const isKnown = (who: string): boolean => who === TOWN || !!FOES[who] || !!bodyOf(who);

const asked = new Map<string, number>();
/** a wardrobe that would not come is asked for again after this, ms */
const AGAIN = 2000;

function send(who: string, gfx: { renderer: unknown }, light?: boolean): Promise<unknown> {
  if (who !== TOWN && !FOES[who]) return comesOn(who, gfx, light);
  if (performance.now() - (asked.get(who) ?? -Infinity) < AGAIN) return Promise.resolve();
  asked.set(who, performance.now());
  return who === TOWN ? bringTown() : loadGang(GANG_OF[FOES[who]!]!).catch(() => {});
}
const here = (who: string): boolean => (who === TOWN ? townHere() : FOES[who] ? foeReady(FOES[who]!) : isHere(who));

/** Send for all that these are made of. `light`: see `comesOn`. Done when each is in, or has failed once. */
export const sendFor = (who: readonly string[], gfx: { renderer: unknown }, light?: boolean): Promise<unknown> => Promise.all(who.filter((w) => !here(w)).map((w) => send(w, gfx, light)));

/** Can every one of these be made now? Whoever cannot is sent for, again if need be. */
export function allHere(who: readonly string[], gfx: { renderer: unknown }): boolean {
  if (new URLSearchParams(globalThis.location?.search ?? '').has('oldbody')) return true;
  const not = who.filter((w) => !here(w));
  for (const w of not) void send(w, gfx);
  return !not.length;
}
