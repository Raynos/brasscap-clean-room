// Foes who are somebody: they fight in the same body they speak in (cast.ts). Their files are big, so they are fetched when
// the camera comes near, and nobody who has a name stands there before them (`awaited`). Whoever was put there all the same (a
// line that brought nothing in PATIENCE) has the old body until his own is in (game/mobs/body.ts).
import type * as THREE from 'three';
import type { HumanLook } from '../humanoid';
import { bodyNow, bodyOf, comesOn, isHere, isLost } from './cast';
import { foeReady, GANG_OF, loadGang } from './foe';
import type { Folk } from './folk';

/** an enemy's id to their name in cast.ts */
export const LEADERS: Record<string, string> = {
  boss_bess: 'bess',
  elite_dandy_jim: 'jim',
  boss_deacon: 'deacon',
  boss_ma_hobb: 'hobb',
};

/** metres from the camera at which a leader's own body is sent for: well before anyone could tell one from the other */
export const SENT_FOR = 150;
/** seconds a leader is waited for before he comes in the old body: a fight that never begins is worse */
export const PATIENCE = 20;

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
export async function leaderFor(id: string, look: HumanLook, seed: number): Promise<Folk | null> {
  if (!seen || !leads(id)) return null;
  await comesOn(LEADERS[id]!, seen);
  return leaderNow(id, look, seed);
}

const since = new Map<string, number>();
/** a gang's file: on its way, and how often it did not come */
const fetched = new Map<string, { on: boolean; failed: number }>();
/**
 * A boss, or one of the named, is about to be put somewhere: is the body he belongs in still on its way? It is sent for, and
 * nobody is to put him there yet. (The Deacon met whoever climbed up to him as a doll, and stayed one: his body changes only
 * while nobody looks, and in a fight somebody always does.) False when it is here, when there is none, when it was
 * asked for twice in vain, and after PATIENCE.
 */
export function awaited({ id, boss, elite }: { id: string; boss?: boolean; elite?: boolean }, now = performance.now()): boolean {
  if (!seen || !(boss || elite) || new URLSearchParams(globalThis.location?.search ?? '').has('oldbody')) return false;
  const gang = GANG_OF[id];
  if (gang ? foeReady(id) : !leads(id) || isHere(LEADERS[id]!)) return since.delete(id), false;
  if (!since.has(id)) since.set(id, now);
  if (gang) {
    let f = fetched.get(gang);
    if (!f) fetched.set(gang, (f = { on: false, failed: 0 }));
    const mine = f;
    if (!f.on && f.failed < 2) {
      f.on = true;
      void loadGang(gang).catch(() => void mine.failed++).finally(() => (mine.on = false));
    }
    if (f.failed > 1) return false;
  } else {
    void comesOn(LEADERS[id]!, seen);
    if (isLost(LEADERS[id]!)) return false;
  }
  return now - since.get(id)! < PATIENCE * 1000;
}
