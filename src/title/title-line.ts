// How far the game's own code has come, for the bar, before any of the game is there to say so. No imports: it is in the
// first small file.

/** All that is on the line till the code is in, bytes as they travel: the title, the three prints, the first music, the code
 *  (docs/v3/checks/opening-bytes.mjs prints them). */
export const BEFORE_THE_GAME = 1_600_000;

/** 0 to 1. `got`: the files that are here, each its bytes and when the last came. What is still on its way is not told to a page, so
 *  between two files it is taken to come as fast as those before it did. It never says that all is here. */
export function lineShare(got: readonly { bytes: number; end: number }[], start: number, now: number, all = BEFORE_THE_GAME): number {
  let sum = 0;
  let last = start;
  for (const f of got) {
    sum += f.bytes;
    last = Math.max(last, f.end);
  }
  const speed = last > start ? sum / (last - start) : 0;
  return Math.min(0.97, (sum + speed * Math.max(0, now - last)) / all);
}

/** Tell `say` how much of the code is here, a few times a second, till the returned is called. */
export function watchLine(say: (share: number) => void): () => void {
  const look = (): void => {
    const got = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).map((r) => ({ bytes: r.encodedBodySize, end: r.responseEnd }));
    say(lineShare(got, 0, performance.now()));
  };
  const timer = setInterval(look, 250);
  look();
  return () => clearInterval(timer);
}
