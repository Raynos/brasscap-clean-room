// What a boot or a hoof comes down on, for the ear. Pure: the bridge asks the
// physics what is under it and passes the answer in.

export type Ground = 'sand' | 'rock' | 'wood' | 'metal' | 'water';

export interface Under {
  /** What the ray down met: the baked rock, a car of the train, another moving thing, something built, or nothing. */
  on: 'land' | 'train' | 'platform' | 'built' | 'none';
  /** The car, and how high on it the feet are, m over the rail. */
  car?: string;
  deck?: number;
  /** Upward part of the surface's normal, 1 = flat. */
  up: number;
  /** Rock overhead. */
  under: boolean;
  /** Height of the feet, and of the river. */
  y: number;
  water: number;
  /** Close to the mission: what is built there is stone. */
  stone?: boolean;
}

export function groundOf(u: Under): Ground {
  // (the deep workings lie lower than the river, and are dry)
  if (!u.under && u.y < u.water - 0.06) return 'water';
  if (u.on === 'train') {
    // iron on the engine and the tender, tin roofs on the cars, boards on the flats and inside
    if (u.car === 'loco' || u.car === 'tender') return 'metal';
    return u.car !== 'flatcar' && (u.deck ?? 0) > 3 ? 'metal' : 'wood';
  }
  if (u.on === 'platform') return 'wood';
  if (u.on === 'built') return u.stone ? 'rock' : 'wood';
  // bare rock on the slopes, down the mines, and nowhere else: the flats are dirt
  return u.under || u.up < 0.82 ? 'rock' : 'sand';
}
