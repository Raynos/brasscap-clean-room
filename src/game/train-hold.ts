// Who has the regulator. A set piece holds the train at a speed under its own
// name, and only that name lets it go: the Queen's hunt, done with her, gave
// the train back in the middle of the ending, which was holding it at the
// Halt. The last to take hold has it; when they let go, whoever still holds
// has it again. No three.js, no DOM.

export class Holds {
  private readonly by = new Map<string, number>();

  /** `who` holds the train at `speed`, m/s (again and again as it likes: it keeps its place), or lets go with null. */
  set(who: string, speed: number | null): void {
    if (speed === null) this.by.delete(who);
    else this.by.set(who, speed);
  }

  /** The speed it is held at, or null: nobody holds it. */
  get speed(): number | null {
    let v: number | null = null;
    // (a map keeps the order in which they first took hold)
    for (const s of this.by.values()) v = s;
    return v;
  }

  has(who: string): boolean {
    return this.by.has(who);
  }
}

/**
 * How far somebody in the air (dx, dz) from the middle of a car goes round with it as it turns by `dyaw`. The car's
 * own speed alone put a drifter who had jumped one of Bess's barrels on a bend down over the side of the roof.
 */
export function aloft(dx: number, dz: number, dyaw: number): { x: number; z: number } {
  const c = Math.cos(dyaw);
  const s = Math.sin(dyaw);
  return { x: dx * c + dz * s - dx, z: -dx * s + dz * c - dz };
}

/** Over a deck this wide, a jump may come down no nearer its edge than this. */
export const LIP = 0.3;
export function overDeck(x: number, d: { minX: number; maxX: number }): number {
  return Math.max(d.minX + LIP, Math.min(d.maxX - LIP, x));
}

/** How far out boots on a deck this wide may stand: its edge, and there they are held. */
export const edgeOf = (x: number, d: { minX: number; maxX: number }): number => Math.max(d.minX, Math.min(d.maxX, x));

/** Held at the end of a deck he still goes along it: to its edge, or to where he stood if that was further out. */
export function heldAcross(x: number, stood: number, d: { minX: number; maxX: number } | undefined): number {
  return Math.max(Math.min(stood, d?.minX ?? stood), Math.min(Math.max(stood, d?.maxX ?? stood), x));
}
