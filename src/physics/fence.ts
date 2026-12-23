// What a bullet meets of a fence. To a body a fence is one solid box, a little
// taller than it is drawn, so nobody walks through it or stands on its rail.
// A bullet flies between the rails and over the top one: it stops only where
// wood is drawn. Plain numbers, so a builder can hand it over from anywhere.

export interface Fence {
  /** The line it stands on, from the foot of one end to the foot of the other (world). */
  a: readonly [number, number, number];
  b: readonly [number, number, number];
  /** Each rail: its middle over the foot at `a`, the same at `b`, and half its thickness (m). */
  rails: readonly (readonly [number, number, number])[];
  /** Each post or stake: metres along from `a`, half its width, its top over the foot. */
  stakes: readonly (readonly [number, number, number])[];
}

interface P3 {
  x: number;
  y: number;
  z: number;
}

/** How far along a ray it strikes a rail or a stake, or -1 if it goes through, over or by. */
export function strikesFence(f: Fence, o: P3, d: P3): number {
  const dx = f.b[0] - f.a[0];
  const dz = f.b[2] - f.a[2];
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return -1;
  // the upright plane the fence stands in
  const into = (d.x * dz - d.z * dx) / len;
  if (Math.abs(into) < 1e-6) return -1;
  const t = ((f.a[0] - o.x) * dz - (f.a[2] - o.z) * dx) / len / into;
  if (t < 0) return -1;
  const s = ((o.x + d.x * t - f.a[0]) * dx + (o.z + d.z * t - f.a[2]) * dz) / len;
  const u = s / len;
  const y = o.y + d.y * t - (f.a[1] + (f.b[1] - f.a[1]) * u);
  // (a rail runs on a hand past the posts at its ends)
  if (s > -0.1 && s < len + 0.1) for (const [ya, yb, half] of f.rails) if (Math.abs(y - ya - (yb - ya) * u) < half) return t;
  for (const [at, half, top] of f.stakes) if (y < top && Math.abs(s - at) < half) return t;
  return -1;
}
