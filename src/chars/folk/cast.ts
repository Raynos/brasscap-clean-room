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

/**
 * Somebody comes on before long: have their files here by then. (Met cold on the bank, Sato stood there in his old
 * body for ten seconds, and a minute later was another man at the Halt.)
 */
export function comesOn(who: string, gfx: { renderer: unknown }): void {
  const id = bodyOf(who);
  if (!id) return;
  const astc = (gfx.renderer as { hasFeature(name: string): boolean } | undefined)?.hasFeature('texture-compression-astc') ?? false;
  void import('./file').then((f) => f.loadFolk(id, astc)).then((f) => {
    for (const t of [f.color, f.detail, f.locks]) t.dispose();
  }).catch(() => {});
}

/** a new body for a speaker of the script, as tall as they always were; null if there is none, or it cannot be had */
export async function newBody(who: string, look: HumanLook, seed: number, gfx: { tier: { name: string }; renderer: unknown }): Promise<Folk | null> {
  const id = bodyOf(who);
  if (!id) return null;
  try {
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
