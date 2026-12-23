// Who of a fight is drawn how well. All foes in the picture share one purse of triangles, bodies and weapons together: the
// nearest are served first, and whoever fills the lens is always whole.

/** least, far, half, whole: the levels of a foe (foe.ts) */
export type Rank = 0 | 1 | 2 | 3;

/** triangles for every foe in the picture together, with what they carry */
export const FIGHT = 30000;
/** metres past which nobody is more than the plain body */
export const FOE_STEP = 9;
/** metres past which the plainest body does */
export const FOE_LEAST = 16;
/** how much better a rank has to be than the one held, so that two who stand level do not swap about */
const SLACK = 0.92;
/** seconds a better level must have been due before it is given; a plainer one is taken at once, since the purse is one */
export const PATIENCE = 0.7;

export interface Seat {
  /** metres from the lens */
  d: number;
  /** he takes up most of the picture's height */
  fills: boolean;
  /** what he is now */
  level: Rank;
  /** triangles of body and weapon at each rank */
  cost: [number, number, number, number];
  /** what he is given */
  to: Rank;
}

const nearness = (s: Seat): number => s.d * (s.level === 3 ? SLACK : s.level === 2 ? (1 + SLACK) / 2 : 1);

/** Give each seat its level. Sorts the list, the nearest first; returns what the picture then costs. */
export function share(seats: Seat[], purse = FIGHT): number {
  seats.sort((a, b) => nearness(a) - nearness(b));
  let spent = 0;
  for (const s of seats) {
    s.to = s.fills ? 3 : s.d > FOE_LEAST * (s.level === 0 ? SLACK : 1) ? 0 : 1;
    spent += s.cost[s.to];
  }
  const give = (s: Seat, to: Rank): boolean => {
    const more = s.cost[to] - s.cost[s.to];
    if (spent + more > purse) return false;
    spent += more;
    s.to = to;
    return true;
  };
  /** the furthest who is past the step gives up the plain body for the plainest */
  const spare = (): boolean => {
    for (let i = seats.length - 1; i >= 0; i--) {
      const s = seats[i]!;
      if (s.to !== 1 || s.d <= FOE_STEP) continue;
      spent += s.cost[0] - s.cost[1];
      s.to = 0;
      return true;
    }
    return false;
  };
  // (even with nobody near, a crowd far off keeps to the purse)
  while (spent > purse && spare());
  for (let i = 0; i < Math.min(4, seats.length); i++) {
    const s = seats[i]!;
    if (s.fills || nearness(s) > FOE_STEP) continue;
    // three may be whole, the next is half; the first two are worth a plainer body at the back
    if (i < 3) {
      let whole = give(s, 3);
      while (!whole && i < 2 && spare()) whole = give(s, 3);
      if (whole) continue;
    }
    give(s, 2);
  }
  return spent;
}
