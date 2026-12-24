// Foes who are somebody: they fight in the same body they speak in (cast.ts). Their files are big, so they are fetched when
// the camera comes near, and until then the old body stands in (game/mobs/body.ts swaps it while nothing is going on).
import type * as THREE from 'three';
import type { HumanLook } from '../humanoid';
import { bodyNow, bodyOf, newBody } from './cast';
import type { Folk } from './folk';

/** an enemy's id to their name in cast.ts */
export const LEADERS: Record<string, string> = {
  boss_bess: 'bess',
  elite_dandy_jim: 'jim',
  boss_deacon: 'deacon',
  boss_ma_hobb: 'hobb',
};

/** metres from the camera at which a leader's own body is sent for: well before anyone could tell one from the other */
export const SENT_FOR = 70;

interface Seen {
  tier: { name: string };
  renderer: unknown;
  camera: THREE.Camera;
}
let seen: Seen | null = null;

/** the game says once who draws, and through which camera */
export const bringLeaders = (gfx: Seen): void => void (seen = gfx);

/** the camera the leaders are seen through */
export const lens = (): THREE.Camera | null => seen?.camera ?? null;

/** whether this enemy has a body of their own to come */
export const leads = (id: string): boolean => !!seen && !!LEADERS[id] && !!bodyOf(LEADERS[id]!);

/** their own body at once, if what it is made of is here */
export const leaderNow = (id: string, look: HumanLook, seed: number): Folk | null => (seen && leads(id) ? bodyNow(LEADERS[id]!, look, seed, seen) : null);

/** their own body; null if it cannot be had */
export const leaderFor = (id: string, look: HumanLook, seed: number): Promise<Folk | null> => (seen && leads(id) ? newBody(LEADERS[id]!, look, seed, seen) : Promise.resolve(null));
