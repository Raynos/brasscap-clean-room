// Shared bits of the extras systems: where the ground is, paying a reward,
// a region's band, nudging the autosave, hearing the player's shots.
import * as THREE from 'three';
import { bus } from '../../core/events';
import { makeLit } from '../../render/lit';
import type { Reward } from '../data/collectibles';
import { chestTableFor } from '../data/loot';
import { SPAWN_REGIONS } from '../data/spawns';
import type { LevelBand } from '../defs';
import type { Game } from '../game';
import { grantLoot } from '../payout';
import { questXp } from '../rules/leveling';
import { rollLoot } from '../rules/loot-roll';
import { earlyMoney, mathRandom, scaledMoney, type P3 } from './logic';

/** One lit material for every extras model (vertex colours, glow over 1). */
let litMat: THREE.ShaderMaterial | null = null;
export function extrasMaterial(): THREE.ShaderMaterial {
  return (litMat ??= makeLit({ rim: 0.45 }));
}

/**
 * The floor at (x, z): the physics ground under a hint height (a cave or a
 * canyon floor under an overhang), else the baked heightfield.
 */
export function groundAt(g: Game, x: number, z: number, yHint?: number): number {
  const top = yHint ?? g.terrain.heightAt(x, z);
  const y = g.physics.groundY(x, top + 1.5, z, 6);
  return y > -Infinity ? y : top;
}

const BAND_OF = new Map<string, LevelBand>(SPAWN_REGIONS.map((r) => [r.id, r.band]));
BAND_OF.set('brasscap', '1-3');

export function regionBand(region: string): LevelBand {
  return BAND_OF.get(region) ?? '1-3';
}

/** Ask the RPG layer's autosave for a save soon (it does not listen for our events). */
export function requestSave(g: Game): void {
  // rpg.autosave is private; bracket access is TypeScript's sanctioned way past that
  const a = g.rpg?.['autosave'] as { request(): void } | null | undefined;
  a?.request();
}

/**
 * Only repeatable world events may scatter loot. Their region selects the
 * chest table for `table: 'band'`. Returns a short summary ("$40, 120 XP").
 */
export function payReward(g: Game, r: Reward, at: THREE.Vector3, repeatable?: { region: string }): string {
  const st = g.state;
  const parts: string[] = [];
  const drops: { id: string; count: number }[] = [];
  if (r.money) {
    const early = st.save.quests.mq03?.state !== 'done';
    const m = early ? earlyMoney(r.money) : scaledMoney(r.money, st.level);
    if (early) for (const id of ['tonic_small', 'coffee']) drops.push({ id, count: r.money >= 20 ? 2 : 1 });
    drops.push({ id: '$', count: m });
    parts.push(`$${m}`);
  }
  for (const it of r.items ?? []) drops.push({ id: it.id, count: it.count });
  if (r.table) {
    const table = r.table === 'band' ? chestTableFor(regionBand(repeatable?.region ?? '')) : r.table;
    for (const d of rollLoot(table, st.level, mathRandom)) drops.push(d);
  }
  if (repeatable) g.pickups.drop(at, drops);
  else grantLoot(g, at, drops);
  if (r.xp) {
    const xp = questXp(st.level, r.xp);
    st.gainXp(xp);
    g.hud.number(at, `+${xp} XP`, 'xp');
    parts.push(`${xp} XP`);
  }
  return parts.join(', ');
}

export interface ShotRay {
  o: P3;
  d: P3;
  /** Distance to the first wall, or the shot's reach. */
  far: number;
}

/**
 * Calls `fn` with the eye ray of each of the player's shots (Combat emits
 * `sfx shot_<class>` with no position right after it fires). Returns the
 * unsubscriber. The ray objects are reused: copy what you keep.
 */
export function onPlayerShot(g: Game, fn: (ray: ShotRay) => void): () => void {
  const dir = new THREE.Vector3();
  const ray: ShotRay = { o: { x: 0, y: 0, z: 0 }, d: dir, far: 0 };
  return bus.on('sfx', (e) => {
    if (e.pos || !e.name.startsWith('shot_')) return;
    const cam = g.gfx.camera;
    cam.getWorldDirection(dir);
    ray.o.x = cam.position.x;
    ray.o.y = cam.position.y;
    ray.o.z = cam.position.z;
    const wall = g.physics.raycast(cam.position, dir, 120);
    ray.far = wall ? wall.dist + 0.3 : 120;
    fn(ray);
  });
}

/** Calls `fn` for each explosion (anyone's dynamite) with its position. */
export function onExplosion(fn: (p: P3) => void): () => void {
  return bus.on('sfx', (e) => {
    if (e.name === 'explosion' && e.pos) fn(e.pos);
  });
}
