import type * as THREE from 'three';
import { ROLE } from '../render/key';

/**
 * Who has the bright edge (render/key.ts): the drifter, the horse under him, and the one foe that
 * matters now. The rest of a fight has half, and the street a trace, so the eye goes to two figures.
 */
interface Foe {
  readonly aggro: boolean;
  readonly dead: boolean;
  readonly dist: number;
  readonly def: { boss?: unknown };
  readonly body: { readonly materials: readonly THREE.Material[] };
}

const give = (m: THREE.Material | undefined, role: number): void => {
  const h = (m as THREE.ShaderMaterial | undefined)?.uniforms?.uRole;
  if (h) h.value = role;
};

/** The foe that matters: the one he is aiming at or last struck if it is up in arms, else the nearest that is. */
export function threat<F extends Foe>(list: readonly F[], focus: F | null): F | null {
  if (focus && focus.aggro && !focus.dead) return focus;
  let best: F | null = null;
  for (const m of list) if (m.aggro && !m.dead && (!best || m.dist < best.dist)) best = m;
  return best;
}

export function giveRoles(hero: THREE.Material, horse: THREE.Material | undefined, mounted: boolean, list: readonly Foe[], focus: Foe | null): void {
  give(hero, ROLE.hero);
  give(horse, mounted ? ROLE.hero : ROLE.other);
  const first = threat(list, focus);
  for (const m of list) {
    const role = m === first || (m.aggro && !m.dead && m.def.boss) ? ROLE.foe : m.aggro && !m.dead ? ROLE.fray : ROLE.other;
    for (const mat of m.body.materials) give(mat, role);
  }
}
