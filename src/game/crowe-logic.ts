// Tinplate Crowe shuts his plate and blows his boiler: the lamps go out, no
// shot is worth much, and he comes at the drifter blind, by his own furnace
// light. What opens him again is one of the timber lamp posts of his own hall,
// if he can be got to run into it. Where they stand, and what counts. Pure.
// (The fight: mobs/brains.ts `croweShut`. The posts: crowe-room.ts.)

export const HALL = { x: 393, z: 422, y: 6, r: 30 };

/** The lamp posts: a ring about the middle of the floor, clear of the doors, the dais and the silver. */
export const POSTS: readonly { x: number; z: number }[] = [0.35, 1.6, 2.86, 4.12, 5.37].map((a) => ({ x: HALL.x + Math.sin(a) * 7.2, z: HALL.z + Math.cos(a) * 7.2 }));

/** What gets through the shut plate from in front. (Wen: "See the pipes on his back? Aim there.") */
export const SHUT = 0.35;
/** Is a blow travelling along (dx, dz) into the back of somebody facing `yaw`? */
export const behind = (dx: number, dz: number, yaw: number): boolean => dx * Math.sin(yaw) + dz * Math.cos(yaw) > 0.35 * (Math.hypot(dx, dz) || 1);
/** This near a post he sets it creaking and shedding dust, m. */
export const CREAKS = 3.6;
/** How long a post coming down on him leaves him open: with more to come, and the last, s. */
export const OPENED = { more: 3.6, last: 5.5 };
/**
 * His fight goes by steps, and each asks for something else: his hammer; shut with the lamps out, till a post is
 * down on him; his men about him, and he behind his plate till they are dealt with; shut again; his boiler
 * running over and nothing to be done but get round to the pipes on his back; and the last of him. The shares of
 * his health at which one gives way to the next. He keeps the end of each till it has been played (`keepsAt`): a
 * drifter of 20 shot him down in 50 s, when one of 16 took three minutes over the same fight.
 */
export const STEPS = [0.78, 0.6, 0.44, 0.28, 0.14] as const;
export const STEP = { shut: 2, men: 3, dark: 4, pipes: 5, last: 6 } as const;
/**
 * Come to a step sooner than this, s after the fight began, and there is more in it: a post more, more men, more
 * pipes, more runs. Whoever is slower over him gets the plain one. (So both are at it for three to four minutes.)
 */
export const PAR: readonly number[] = [0, 0, 20, 52, 100, 140, 180];
/** Posts he must be run into each time he shuts, by the step he shuts in. */
export const NEED: Record<number, { plain: number; more: number }> = { 2: { plain: 1, more: 2 }, 4: { plain: 2, more: 3 } };
/** And how long before the boiler blows itself out, by how many it is. */
// (played: at 24 s a bot with a person's hands stood the whole of it out and nothing came off him)
export const LASTS: readonly number[] = [0, 14, 21, 28];

/** His men: how many times the shift whistle goes, who comes at it and by which doors; and how long he waits behind them, s. */
export const MEN = {
  who: ['tinplate_guard', 'tinplate_marksman'],
  doors: [{ x: 395.4, z: 409.6 }, { x: 380.6, z: 431.4 }],
  // (the plain way it is the one guard; the other way both of them, three times)
  times: { plain: 1, more: 3 },
  each: { plain: 1, more: 2 },
  least: 3,
  most: 34,
} as const;

/**
 * Whoever fell to him finds him as they left him, near enough: a step back from the furthest they had him, and never
 * further on than behind his men. `reached` is that step; it gives the share of his health he starts with, and the step before the one it starts at. (With the gear
 * of four levels under, a person's hands had him down to 43 in the 100 in 150 s, fell, and had all of it to do again, three times over.)
 * Whoever has fallen to him twice and more finds him at that step itself.
 */
export function limps(reached: number, falls = 1): { hp: number; from: number } | null {
  if (reached < STEP.men) return null;
  const at = falls > 1 ? Math.min(STEP.dark, reached) : Math.min(STEP.men, reached - 1);
  return { hp: STEPS[at - 2]! - 0.005, from: at - 1 };
}

/** The pipes: how many, blows from behind to burst one (none counts within `gap` s of the last), how fast he can turn after somebody, rad/s, how long it can go on, and how long it leaves him open, s. */
export const PIPES = { n: { plain: 3, more: 5 }, blows: 3, gap: 0.3, turn: 0.75, most: 26, open: 5.5 } as const;

/** The last of him: the boiler splits and he cannot stop. So many runs, each from where the last one left him, and then he is spent for so long, s. */
export const LAST = { runs: 3, spent: 4.5, rounds: { plain: 3, most: 7 }, till: 196, each: 9 } as const;
/**
 * How many rounds of it: by the clock, not by how hard they hit. Whoever has him here `at` s after it began, when
 * others are still among the pipes, has more of them to see, so that it ends no sooner than `till` (about).
 * (The strongest gear had him down in 150 s; and since no click of a gun is lost any more, the right one of 20 in 160 s.)
 */
export const roundsAt = (at: number): number => Math.max(LAST.rounds.plain, Math.min(LAST.rounds.most, Math.round((LAST.till - at) / LAST.each)));

/**
 * The share of his health he cannot be brought under now. `busy`: he is shut, or behind his men, and not open. In
 * the last of him it goes by rounds (`round` of `rounds`): so much while he runs, and the rest of it once he is spent.
 */
export function keepsAt(step: number, busy: boolean, round: number, rounds: number): number {
  if (step >= STEP.last) return Math.max(0, STEPS[4] * (1 - (round + (busy ? 0.4 : 1)) / rounds));
  const next = STEPS[Math.max(1, step) - 1]!;
  // (a hair under it: it is by being under it that he comes to the next)
  return busy ? (STEPS[step - 2]! + next) / 2 : next - 0.002;
}

/** A body of this half width running along (dx, dz) from (x, z): the post it is into now, or -1. */
export function rammed(x: number, z: number, dx: number, dz: number, half: number, posts: readonly { x: number; z: number; down: boolean }[]): number {
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i]!;
    if (p.down) continue;
    const rx = p.x - x;
    const rz = p.z - z;
    const ahead = rx * dx + rz * dz;
    const side = Math.abs(rx * dz - rz * dx);
    if (ahead > -0.2 && ahead < half + 0.75 && side < half + 0.45) return i;
  }
  return -1;
}

/**
 * His boiler with the valve shut (crowe-boil.ts). The turn lasts `turn` s: the silver beats at `beats`, his maul
 * comes down at `maul`, and each spear of silver takes `fall` s. The drifter `stands` so far off for it, m; then
 * he has `pipes` s of it. `last`: the share of him the last blow takes. `bells`: when his plates ring down, s
 * after it, by the piece they are rung on (audio/stings.ts crowe_finish).
 */
export const BOIL = { turn: 5.4, beats: [1.2, 2.2], maul: 3, fall: 0.5, stands: 8.6, pipes: 30, last: 0.02, bells: [1.2, 1.55, 1.95, 2.25, 2.6] } as const;

/**
 * And then he has them (crowe-boil.ts): he plants himself in the middle and it beats out of him, `n` times, each `every` s, the
 * first after `first`; each time a wall of it goes out over the floor at `speed` m/s as far as `far`. Nothing stops
 * it but the silver: whoever has one of the spears between them and him is out of it, and that spear is gone, so
 * they run for the next with fewer left each time. (There are five, and one over for him to run into.) `mult` is what
 * it takes off whoever is in the open: two of them can be stood, four cannot. A roll through it is as good. Then he is spent.
 */
export const HEART = { n: 4, first: 3.4, every: 3.3, speed: 20, far: 15, mult: 1.7, wide: 0.95, over: 4.5 } as const;

/** Which of the spears is between (cx, cz) and somebody at (px, pz), or -1. */
export function sheltered(cx: number, cz: number, px: number, pz: number, spears: readonly { x: number; z: number; down: boolean }[]): number {
  const d = Math.hypot(px - cx, pz - cz);
  if (d < 0.1) return -1;
  const [ux, uz] = [(px - cx) / d, (pz - cz) / d];
  let [best, at] = [-1, -Infinity];
  spears.forEach((s, i) => {
    if (s.down) return;
    const along = (s.x - cx) * ux + (s.z - cz) * uz;
    if (along < 0.5 || along > d + 0.25 || along <= at) return;
    if (Math.abs((s.x - cx) * uz - (s.z - cz) * ux) > HEART.wide) return;
    [best, at] = [i, along];
  });
  return best;
}

/** One beat of a heart, `t` seconds after it began and every second after: up at once, a second lesser one, and down. */
export function beat(t: number): number {
  const u = ((t % 1) + 1) % 1;
  return Math.exp(-u * 6) + (u > 0.22 ? 0.55 * Math.exp(-(u - 0.22) * 7) : 0);
}

/** Where the five spears stand: between the posts, none on the line from a post to the middle, near and far by turns. */
export const SPEARS: readonly { x: number; z: number; tall: number; lean: number }[] = ([[0.97, 6.4, 4.2, 0.1], [2.23, 8.8, 5.2, -0.08], [3.49, 6.2, 3.8, 0.12], [4.74, 8.6, 5.6, -0.1], [5.98, 6.6, 4.4, 0.07]] as const).map(([a, r, tall, lean]) => ({ x: HALL.x + Math.sin(a) * r, z: HALL.z + Math.cos(a) * r, tall, lean }));
