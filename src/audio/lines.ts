// The recorded lines at hand: fetched when somebody is about to speak, decoded at the rate they were made at (not the
// device's, half as much again), and let go oldest first. A minute of speech is 8 MB; without a limit it is a script.
import { decoder } from './decode';
const RATE = 32000;
export const KEEP_SECS = 60;
/** Of what common foes call out: all of two voices, 3 MB. They have a store of their own, and push no line of the story out. */
export const KEEP_CALLS = 24;
/** Of small talk, the one being said and the one before it. */
export const KEEP_REMARKS = 10;

export class Lines {
  private readonly at = new Map<string, { buf: Promise<AudioBuffer | null>; secs: number }>();
  /** Decoded, in bytes. */
  bytes = 0;

  /** `read`: the file, decoded at `rate`; the tests have one of their own. */
  constructor(private readonly read: (url: string, rate: number) => Promise<AudioBuffer> = fetched, private readonly keep = KEEP_SECS) {}

  get(url: string): Promise<AudioBuffer | null> {
    const had = this.at.get(url);
    if (had) {
      // (wanted again: the newest now)
      this.at.delete(url);
      this.at.set(url, had);
      return had.buf;
    }
    const e = { buf: Promise.resolve<AudioBuffer | null>(null), secs: 0 };
    e.buf = this.read(url, RATE).then(
      (b) => {
        e.secs = b.duration;
        this.tidy();
        return b;
      },
      () => {
        // (the line is not said this time; the next time it is asked for, it is tried again)
        if (this.at.get(url) === e) this.at.delete(url);
        return null;
      },
    );
    this.at.set(url, e);
    return e.buf;
  }

  private tidy(): void {
    let secs = 0;
    for (const e of this.at.values()) secs += e.secs;
    for (const [url, e] of this.at) {
      if (secs <= this.keep) break;
      if (!e.secs) continue;
      secs -= e.secs;
      this.at.delete(url);
    }
    this.bytes = Math.round(secs * RATE * 4);
  }
}

async function fetched(url: string, rate: number): Promise<AudioBuffer> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return decoder(1, rate).decodeAudioData(await r.arrayBuffer());
}
