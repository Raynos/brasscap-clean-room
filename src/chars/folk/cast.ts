// Which of the people of the mesa have a body of V3 yet, and the one way to ask for it. Everyone else, `?oldbody`, and
// anybody whose files will not come keep the body of V2.
import type { Folk } from './folk';
import type { HumanLook } from '../humanoid';

/** NpcDef.look to the name of the files in public/people */
const BODIES: Record<string, string> = {
  amos: 'amos-h',
  sam: 'sam-h',
  wen: 'wen-h',
  larkin: 'larkin-h',
  bess: 'bess-h',
  sato: 'sato-h',
  sato_bank: 'sato-h',
};

/** the files of somebody's new body, or null */
export const bodyOf = (look: string): string | null => (new URLSearchParams(globalThis.location?.search ?? '').has('oldbody') ? null : (BODIES[look] ?? null));

/** a new body for a speaker of the script, as tall as they always were; null if there is none, or it cannot be had */
export async function newBody(who: string, look: HumanLook, seed: number, gfx: { tier: { name: string }; renderer: unknown }): Promise<Folk | null> {
  const id = bodyOf(who);
  if (!id) return null;
  try {
    const f = await (await import('./folk')).makeFolk(id, { tier: gfx.tier.name, look, seed, renderer: gfx.renderer as { hasFeature(name: string): boolean } });
    f.who = who;
    f.root.scale.setScalar(look.height ?? 1);
    return f;
  } catch (e) {
    console.warn(`${id} could not be loaded; the old body stands in`, e);
    return null;
  }
}
