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
