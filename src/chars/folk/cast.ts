// Which of the people of the mesa have a body of V3 yet, and the one way to ask for it. Everyone else, `?oldbody`, and
// anybody whose files will not come keep the body of V2.
import type { Folk } from './folk';
import type { Humanoid, HumanLook } from '../humanoid';
import { steadily } from '../../core/steady';

/** NpcDef.look to the name of the files in public/people */
const BODIES: Record<string, string> = {
  amos: 'amos-h',
  fitch: 'fitch-h',
  doc: 'doc-h',
  rosa: 'rosa-h',
  odalys: 'odalys-h',
  pim: 'pim-h',
  deacon: 'deacon-h',
  hobb: 'hobb-h',
  sam: 'sam-h',
  wen: 'wen-h',
  larkin: 'larkin-h',
  bess: 'bess-h',
  sato: 'sato-h',
  sato_bank: 'sato-h',
  jim: 'jim-h',
  wicks: 'wicks-h',
  mags: 'mags-h',
  pruitt: 'pruitt-h',
  kessler: 'kessler-h',
  june: 'june-h',
  ignacio: 'ignacio-h',
  tobias: 'tobias-h',
  agnes: 'agnes-h',
  jubal: 'jubal-h',
  // (whoever sits with their back to the street at the card table: nobody anybody knows)
  third: 'stranger-h',
};

/** the files of somebody's new body, or null */
export const bodyOf = (look: string): string | null => (new URLSearchParams(globalThis.location?.search ?? '').has('oldbody') ? null : (BODIES[look] ?? null));

type Gfx = { tier: { name: string }; renderer: unknown };
type Make = (o: { tier: string; look: HumanLook; seed: number }) => Folk;
/** Whose bodies can be made in the frame that asks: their files are here, and read. */
const held = new Map<string, { make: Make | null; coming: Promise<void> | null; again: number; failed: number }>();
/** a file that would not come is asked for again after this, ms */
const AGAIN = 2000;

/**
 * Somebody comes on before long: have all that they are made of here by then. (Met cold on the bank, Sato stood there in
 * his old body for ten seconds, and a minute later was another man at the Halt.) Done when it is, or will not come this time.
 * `light`: their two pictures as WebP, a tenth of the bytes and 1 MB more on the card: for the first ride, on any line.
 */
export function comesOn(who: string, gfx: Pick<Gfx, 'renderer'>, light = false): Promise<void> {
  const id = bodyOf(who);
  if (!id) return Promise.resolve();
  let h = held.get(id);
  if (!h) held.set(id, (h = { make: null, coming: null, again: 0, failed: 0 }));
  if (h.make || h.coming) return h.coming ?? Promise.resolve();
  if (performance.now() < h.again) return Promise.resolve();
  const mine = h;
  const astc = !light && ((gfx.renderer as { hasFeature?(name: string): boolean } | undefined)?.hasFeature?.('texture-compression-astc') ?? false);
  return (h.coming = import('./folk').then((f) => f.folkMaker(id, astc)).then((make) => void (mine.make = make), (e) => {
    console.warn(`${id} could not be loaded`, e);
    mine.again = performance.now() + AGAIN;
    mine.failed++;
  }).finally(() => (mine.coming = null)));
}
/** they can be made now (or have no body but the plain one) */
export const isHere = (who: string): boolean => !bodyOf(who) || !!held.get(bodyOf(who)!)?.make;
/** their files were asked for twice, and did not come: not to be waited for */
export const isLost = (who: string): boolean => (held.get(bodyOf(who) ?? '')?.failed ?? 0) > 1;
/** nobody but these is wanted for a while: the others' files need not be kept */
export function letOthersGo(keep: readonly string[]): void {
  const ids = new Set(keep.map(bodyOf));
  for (const [id, h] of held) if (h.make && !ids.has(id)) held.delete(id);
}

/** their body at once, if all that it is made of is here */
export function bodyNow(who: string, look: HumanLook, seed: number, gfx: Gfx): Folk | null {
  const id = bodyOf(who), make = id ? held.get(id)?.make : null;
  if (!make) return null;
  const f = make({ tier: gfx.tier.name, look, seed });
  f.who = who;
  f.root.scale.setScalar(look.height ?? 1);
  return f;
}

/** a new body for a speaker of the script, as tall as they always were; null if there is none, or it cannot be had */
export async function newBody(who: string, look: HumanLook, seed: number, gfx: Gfx): Promise<Folk | null> {
  const id = bodyOf(who);
  if (!id) return null;
  try {
    const now = bodyNow(who, look, seed, gfx);
    if (now) return now;
    const f = await (await steadily(() => import('./folk'))).makeFolk(id, { tier: gfx.tier.name, look, seed, renderer: gfx.renderer as { hasFeature(name: string): boolean } });
    f.who = who;
    f.root.scale.setScalar(look.height ?? 1);
    return f;
  } catch (e) {
    console.warn(`${id} could not be loaded; the old body stands in`, e);
    return null;
  }
}

/** What a scene or a fight hung on the old body (a card, a cup, a blade) goes over to the new one: in the same hand, the same way round. */
export function handOver(old: Humanoid, h: Humanoid): void {
  for (const k of Object.keys(old.sockets) as (keyof Humanoid['sockets'])[]) for (const c of [...(old.sockets[k]?.children ?? [])]) h.sockets[k]?.add(c);
}
