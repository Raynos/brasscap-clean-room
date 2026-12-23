// A foe under the ledge he stands on, where no lens sees him: where the mark
// for him goes, and what it says. No three.js, no DOM (ui/lip.ts draws it).

export const LIP = {
  /** Less than this over or under him, metres, and it is no ledge: a boulder, which he walks round. */
  least: 1.5,
  /** The ground gives way where it is this much lower than under his boots, metres; looked for in steps of `step`. */
  drop: 1,
  step: 0.3,
} as const;

export interface LipSpot {
  x: number;
  y: number;
  z: number;
}

/**
 * The last ground at his own level on the way to the foe: the lip. `ground` is
 * the solid ground at a spot, from over his head down; `out` is written and
 * given back. Null: the foe is not under a ledge.
 */
export function lipOf(ground: (x: number, z: number) => number, him: LipSpot, foe: LipSpot, out: LipSpot): LipSpot | null {
  if (him.y - foe.y < LIP.least) return null;
  const dx = foe.x - him.x;
  const dz = foe.z - him.z;
  const d = Math.hypot(dx, dz);
  out.x = him.x;
  out.y = him.y;
  out.z = him.z;
  for (let s = LIP.step; s < d; s += LIP.step) {
    const x = him.x + (dx / d) * s;
    const z = him.z + (dz / d) * s;
    const y = ground(x, z);
    if (!(y > him.y - LIP.drop)) return out;
    out.x = x;
    out.y = y;
    out.z = z;
  }
  return out;
}

/** What it says: how far down he is, in whole metres. */
export const lipText = (him: LipSpot, foe: LipSpot): string => `${Math.max(1, Math.round(him.y - foe.y))} m down`;
