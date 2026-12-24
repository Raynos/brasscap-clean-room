// What each kind of man does that no other does: how he comes, what he does between his blows, and what
// he does when he has had enough. One habit a kind, plain enough to be known by from across a street
// (they had one way of fighting with a blade and one with a gun, and only the hat told them apart).
//
// Numbers only: brains.ts acts on them. The blows themselves, their damage and how often they may fall
// are the weapon's and the fair rules', not the habit's.
import type { EnemyDef } from '../defs';

export interface Habit {
  /**
   * With a blade, between blows:
   *  dart     in, one cut, and straight out again to circle at a run
   *  prowl    walks a slow ring a lunge away with his point on them, then lunges
   *  creep    stands stock still while he is looked at, and comes quickly when he is not
   *  rush     straight at them, never a step back
   *  plod     walks; left too far behind he puts his head down and runs
   *  feint    steps in, stops short, steps back, and then comes
   *  march    halt, step, halt: straight on in time, and never a step back
   * With a gun, after a shot:
   *  scatter  runs for it sideways
   *  advance  walks on toward them, slowly, and stops only to fire
   *  plant    stands where he is, and falls back if they come near
   *  press    comes up close to fire, and backs off to load
   *  shift    goes to another post
   *  hold     does not leave his spot
   * With powder:
   *  lob      throws, and runs from whoever comes near
   *  mine     leaves a stick where he stood when he runs
   */
  way: 'dart' | 'prowl' | 'creep' | 'rush' | 'plod' | 'feint' | 'march' | 'scatter' | 'advance' | 'plant' | 'press' | 'shift' | 'hold' | 'lob' | 'mine';
  /** Under this share of his health he turns and runs, once, for ROUT seconds. */
  breaks?: number;
  /** Under this share he comes on faster instead. */
  raves?: number;
}

/** Seconds a man who has had enough runs before he turns again. */
export const ROUT = 2.6;
/** How much faster one comes on who has lost all care. */
export const RAVES = 1.3;
/** A creeper is looked at when he is within this of the middle of their view, radians. */
export const LOOKED_AT = 0.6;
/** Halt, step, halt: seconds of each, and how much quicker the step is than his usual pace, so that he gets there no later. */
export const MARCH = { step: 0.8, halt: 0.6, pace: 1.6 } as const;
/** A plodder runs once he has been this far behind for this long. */
export const PLOD = { far: 7, after: 1.6, walk: 0.8, run: 1.65 } as const;
/** The stick a sapper leaves: seconds to get off it, how wide, and how often he has one ready. */
export const MINE = { delay: 1.3, radius: 3, every: 7 } as const;

const HABITS: Record<string, Habit> = {
  rustler: { way: 'dart', breaks: 0.3 },
  tin_cutthroat: { way: 'prowl' },
  grave_robber: { way: 'creep', breaks: 0.3 },
  acolyte: { way: 'rush', raves: 0.45 },
  tin_bruiser: { way: 'plod' },
  claim_jumper: { way: 'feint', breaks: 0.35 },
  tinplate_guard: { way: 'march' },
  rustler_gun: { way: 'scatter', breaks: 0.35 },
  tin_gunhand: { way: 'advance' },
  tin_rifleman: { way: 'plant', breaks: 0.25 },
  tin_shotgunner: { way: 'press' },
  tin_lookout: { way: 'shift' },
  tinplate_marksman: { way: 'hold' },
  tin_dynamiter: { way: 'lob' },
  blast_sapper: { way: 'mine' },
};

/** A rare has the habit of his kind, but does not run; a named man's fight is his own. */
export function habitOf(d: EnemyDef): Habit | null {
  if (d.boss || d.elite) return null;
  const h = HABITS[d.rareOf ?? d.id];
  return h ? (d.rareOf ? { way: h.way, raves: h.raves } : h) : null;
}

/** Is somebody at (x, z) looked at by eyes at (px, pz) that face `facing`? */
export function lookedAt(x: number, z: number, px: number, pz: number, facing: number): boolean {
  const a = Math.atan2(x - px, z - pz) - facing;
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < LOOKED_AT;
}
