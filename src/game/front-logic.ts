// The front door: the logic half. Where the game is between the page opening
// and the drifter having the reins (loading -> title -> continue | new game ->
// `ridein`, the reload -> play, and back to the title from Save & Quit), and how far
// the load has really got. front.ts shows it; game.ts feeds the load.

export type FrontState = 'loading' | 'title' | 'ridein' | 'play';
export type FrontEvent = 'loaded' | 'continue' | 'new' | 'skip' | 'arrived' | 'quit';

export interface FrontFacts {
  /** A save exists to continue. */
  hasSave: boolean;
  /** The page asked to go straight in (test URLs: new, at, poi, lvl, fly ...). */
  direct: boolean;
}

/**
 * The next state. Loading ends at the title, or straight in play for a test
 * URL. Continue needs a save; a new game rides in first; the ride in ends when
 * it arrives or is skipped; quitting returns to the title.
 */
export function frontNext(s: FrontState, e: FrontEvent, f: FrontFacts): FrontState {
  switch (s) {
    case 'loading':
      return e === 'loaded' ? (f.direct ? 'play' : 'title') : s;
    case 'title':
      if (e === 'continue') return f.hasSave ? 'play' : s;
      if (e === 'new') return 'ridein';
      return s;
    case 'ridein':
      return e === 'skip' || e === 'arrived' ? 'play' : s;
    case 'play':
      return e === 'quit' ? 'title' : s;
  }
}

/**
 * Does the page go straight into play? A bare address (what a player opens) gets
 * the front door; any query at all is a tool or a test (new, touch, lvl, fly,
 * at ...) and goes straight in, unless it asks for the title with `title`.
 */
export function isDirect(search: string): boolean {
  const q = new URLSearchParams(search);
  if (q.has('title')) return false;
  return [...q.keys()].length > 0;
}

// ------------------------------------------------------------------ loading

export type LoadStage = 'code' | 'fetch' | 'terrain' | 'world' | 'physics' | 'systems' | 'warmup';

/** The load in order, each with its share of the bar (measured on a slow line, docs/v3/build/opening-load.md) and its words. `beside`:
 *  it comes whenever it comes, and those after it do not tell that it has. */
export const LOAD_STAGES: { id: LoadStage; weight: number; label: string; beside?: true }[] = [
  { id: 'code', weight: 0.4, label: 'Saddling up' },
  { id: 'fetch', weight: 0.16, label: 'Riding in the maps' },
  { id: 'terrain', weight: 0.06, label: 'Raising the mesa' },
  { id: 'world', weight: 0.16, label: 'Raising Brasscap' },
  { id: 'physics', weight: 0.06, label: 'Coupling the cars', beside: true },
  { id: 'systems', weight: 0.06, label: 'Laying track' },
  { id: 'warmup', weight: 0.1, label: 'Lighting the lamps' },
];

/**
 * How far the load has got: each stage reports its own 0..1, the bar is the
 * weighted sum and never goes backwards, and the words are the stage under way.
 */
export class LoadProgress {
  private readonly f = new Map<LoadStage, number>();
  private shown = 0;

  set(stage: LoadStage, f: number): void {
    const was = this.f.get(stage) ?? 0;
    this.f.set(stage, Math.max(was, Math.min(1, Math.max(0, f))));
    // a stage reporting means every one before it is done
    for (const s of LOAD_STAGES) {
      if (s.id === stage) break;
      if (!s.beside) this.f.set(s.id, 1);
    }
  }

  done(stage: LoadStage): void {
    this.set(stage, 1);
  }

  get fraction(): number {
    let t = 0;
    for (const s of LOAD_STAGES) t += s.weight * (this.f.get(s.id) ?? 0);
    this.shown = Math.max(this.shown, Math.min(1, t));
    return this.shown;
  }

  /** The words for the stage under way (the first not finished). */
  get label(): string {
    for (const s of LOAD_STAGES) if ((this.f.get(s.id) ?? 0) < 1) return s.label;
    return 'Ride out';
  }
}

/**
 * Where a page starts once loaded: a new game from the title reloads with
 * `ride` and rides in; a bare address gets the title; a tool's query plays.
 */
export function bootState(search: string): FrontState {
  if (new URLSearchParams(search).has('ride')) return 'ridein';
  return isDirect(search) ? 'play' : 'title';
}
