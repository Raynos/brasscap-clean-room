// Recorded sounds. Each pack (guns, steps, the train...) is one small file holding many short clips, fetched when it is
// first wanted, decoded once at the pack's own low rate, and let go when it has not been used for a while. Until a pack
// is here, and wherever there is none, the sound written in code plays.
//
// tools/audio/pack.py makes the files and bank.json. Each file begins with one tick: where the decoder puts that tick
// says how much silence it added in front, which every browser does a little differently.
import { decoder } from './decode';
import INDEX from './bank.json';

export interface Clip {
  /** Seconds from the file's tick. */
  at: number;
  len: number;
}
interface PackInfo {
  file: string;
  /** Rate it is decoded to, Hz. */
  rate: number;
  ch: number;
  secs: number;
  clips: Record<string, [number, number][]>;
}
export type PackName = keyof typeof INDEX.packs;

const PACKS = INDEX.packs as unknown as Record<string, PackInfo>;
/** Which pack a clip lives in. */
const HOME = new Map<string, string>();
for (const [p, i] of Object.entries(PACKS)) for (const c of Object.keys(i.clips)) HOME.set(c, p);

/** The tick stands this far into the file. */
const TICK = 0.05;

interface Held {
  buf: AudioBuffer;
  /** Where the tick came out. */
  tick: number;
  used: number;
  bytes: number;
}

export type Fetch = (url: string) => Promise<ArrayBuffer>;
const web: Fetch = (url) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${url}: ${r.status}`))));

/** Decode a file to a rate of our choosing: a third of the memory of the phone's own 48,000 a second. */
export async function decodeAt(ctx: BaseAudioContext, bytes: ArrayBuffer, rate: number): Promise<AudioBuffer> {
  try {
    return await decoder(1, rate).decodeAudioData(bytes.slice(0));
  } catch {
    return ctx.decodeAudioData(bytes);
  }
}

/** Where the tick is in a decoded pack, seconds. */
export function findTick(d: Float32Array, rate: number): number {
  const n = Math.min(d.length, Math.floor(rate * (TICK * 2 + 0.08)));
  let best = 0;
  let at = Math.floor(TICK * rate);
  for (let i = 0; i < n; i++) {
    const v = Math.abs(d[i]!);
    if (v > best) {
      best = v;
      at = i;
    }
  }
  return best > 0.05 ? at / rate : TICK;
}

export class Bank {
  private readonly held = new Map<string, Held>();
  private readonly coming = new Map<string, Promise<void>>();
  private readonly retry = new Map<string, number>();
  /** The order the takes of a clip are played in: each once, in a shuffled round, never the same twice running. */
  private readonly bags = new Map<string, { order: number[]; last: number }>();
  /** Bytes fetched so far. */
  fetched = 0;

  constructor(
    private readonly ctx: BaseAudioContext,
    /** Decoded bytes to stay under: packs not used lately go first. */
    public cap = 22e6,
    private readonly get: Fetch = web,
    private readonly base = `${import.meta.env?.BASE_URL ?? '/'}audio/`,
  ) {}

  /** Fetch and decode a pack ahead of need. */
  want(pack: string, now = this.ctx.currentTime): Promise<void> {
    const h = this.held.get(pack);
    if (h) {
      h.used = now;
      return Promise.resolve();
    }
    const info = PACKS[pack];
    if (!info || (this.retry.get(pack) ?? 0) > now) return Promise.resolve();
    let p = this.coming.get(pack);
    if (!p) {
      p = this.load(pack, info).finally(() => this.coming.delete(pack));
      this.coming.set(pack, p);
    }
    return p;
  }

  private async load(pack: string, info: PackInfo): Promise<void> {
    try {
      const bytes = await this.get(this.base + info.file);
      this.fetched += bytes.byteLength;
      const buf = await decodeAt(this.ctx, bytes, info.rate);
      const now = this.ctx.currentTime;
      this.held.set(pack, { buf, tick: findTick(buf.getChannelData(0), buf.sampleRate), used: now, bytes: buf.length * buf.numberOfChannels * 4 });
      this.trim(now);
    } catch {
      // the line was down, or the browser cannot read it: the code-made sound goes on, and it is asked for again later
      this.retry.set(pack, this.ctx.currentTime + 30);
    }
  }

  /** Is anything of ours for this clip? (Asks for its pack if it is not here yet.) */
  has(clip: string): boolean {
    const pack = HOME.get(clip);
    if (!pack) return false;
    const h = this.held.get(pack);
    if (h) return true;
    void this.want(pack);
    return false;
  }

  /** The next take of a clip: its buffer and where in it. Null until it is here. */
  take(clip: string, which?: number): { buf: AudioBuffer; at: number; len: number; n: number } | null {
    const pack = HOME.get(clip);
    if (!pack || !this.has(clip)) return null;
    const h = this.held.get(pack)!;
    h.used = this.ctx.currentTime;
    const all = PACKS[pack]!.clips[clip]!;
    const i = which === undefined ? this.next(clip, all.length) : which % all.length;
    const [at, len] = all[i]!;
    return { buf: h.buf, at: h.tick + at, len, n: i };
  }

  private next(clip: string, n: number): number {
    if (n < 2) return 0;
    let b = this.bags.get(clip);
    if (!b) this.bags.set(clip, (b = { order: [], last: -1 }));
    if (!b.order.length) {
      b.order = [...Array(n).keys()];
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [b.order[i], b.order[j]] = [b.order[j]!, b.order[i]!];
      }
      if (b.order[b.order.length - 1] === b.last) b.order.reverse();
    }
    b.last = b.order.pop()!;
    return b.last;
  }

  /** Over the cap: the packs left alone longest go. What was used in the last few seconds is still sounding. */
  private trim(now: number): void {
    let sum = this.bytes;
    const old = [...this.held].sort((a, b) => a[1].used - b[1].used);
    for (const [k, h] of old) {
      if (sum <= this.cap) break;
      if (now - h.used < 12) continue;
      this.held.delete(k);
      sum -= h.bytes;
    }
  }

  /** Let go of packs nobody has used for `secs`. */
  tidy(now: number, secs = 120): void {
    for (const [k, h] of this.held) if (now - h.used > secs) this.held.delete(k);
    this.trim(now);
  }

  /** Decoded bytes held now. */
  get bytes(): number {
    let n = 0;
    for (const h of this.held.values()) n += h.bytes;
    return n;
  }
  get packs(): string[] {
    return [...this.held.keys()];
  }
  /** All that was asked for has come (the offline bench waits on this). */
  async settled(): Promise<void> {
    while (this.coming.size) await Promise.all(this.coming.values());
  }
}

export const CLIPS: readonly string[] = [...HOME.keys()];
export const packInfo = PACKS;
