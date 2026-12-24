// Work that can stop anywhere it says `yield`, so that the same code builds the world at one go behind the title (and in
// a test), or a few milliseconds at a time under a train that is already rolling.

export type Slices<T> = Generator<void, T>;

/** All of it, now. */
export function atOnce<T>(work: Slices<T>): T {
  for (;;) {
    const r = work.next();
    if (r.done) return r.value;
  }
}

/** So many `ms` of it, then whatever else the page has to do, and so on to the end. A step longer than 8 ms is marked, for the checks. */
export async function inSlices<T>(work: Slices<T>, ms: () => number, name = 'slices'): Promise<T> {
  let start = performance.now();
  let last = start;
  for (;;) {
    const r = work.next();
    if (r.done) return r.value;
    const now = performance.now();
    if (now - last > 8) performance.measure(`long:${name}`, { start: last, end: now });
    last = now;
    if (now - start < ms()) continue;
    await new Promise<void>((go) => setTimeout(go));
    start = last = performance.now();
  }
}
