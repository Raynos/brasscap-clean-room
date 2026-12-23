// Keeping the sound alive on a phone. Three things go wrong there, all in Safari:
//
//  - nothing plays until a finger has been lifted, and a call or another app can take the sound away again at any time;
//  - the ring switch silences a page's sound, unless the page says it is playing something (iOS 16.4 on), or, before
//    that, plays a silent file as if it were a song;
//  - a context can say it is running and be stuck: its clock does not move.
//
// And everywhere: a tab that is put away goes quiet, softly, gives the phone's speaker back, and comes back the same way.

interface Session {
  type: string;
}
const session = (): Session | undefined => (typeof navigator === 'undefined' ? undefined : (navigator as unknown as { audioSession?: Session }).audioSession);

/** A quarter of a second of nothing, as a file. */
export function silentWav(): string {
  const n = 2000;
  const b = new Uint8Array(44 + n);
  const v = new DataView(b.buffer);
  const put = (at: number, s: string) => [...s].forEach((c, i) => (b[at + i] = c.charCodeAt(0)));
  put(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  put(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  put(36, 'data');
  v.setUint32(40, n, true);
  b.fill(128, 44);
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...b))}`;
}

/** An iPhone or iPad (an iPad says it is a Mac, but has fingers). */
export function isApplePhone(nav: { userAgent: string; platform?: string; maxTouchPoints?: number }): boolean {
  return /iP(hone|ad|od)/.test(nav.userAgent) || (/Mac/.test(nav.platform ?? '') && (nav.maxTouchPoints ?? 0) > 1);
}

const ms = (): number => (typeof performance === 'undefined' ? Date.now() : performance.now());

export class Waker {
  private hidden = false;
  private song: HTMLAudioElement | null = null;
  private triedAt = 0;
  private clock = -1;
  private movedAt = 0;
  private kicks = 0;
  private sleepT = 0;

  constructor(private readonly ctx: AudioContext, private readonly curtain: (up: boolean, secs: number) => void) {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => (document.hidden ? this.sleep() : this.wake()));
    window.addEventListener('pagehide', () => this.sleep());
    window.addEventListener('pageshow', () => this.wake());
    ctx.addEventListener?.('statechange', () => {
      // taken away while we were in front (a call, Siri): it is asked for back in tick()
      this.triedAt = 0;
    });
  }

  /** Inside a tap or a key: the only time Safari lets a page start to sound. */
  gesture(): void {
    this.claim(true);
    const c = this.ctx;
    if (c.state !== 'running') void c.resume().catch(() => undefined);
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, c.sampleRate);
    s.connect(c.destination);
    s.onended = () => s.disconnect();
    s.start(0);
  }

  /** Tell the phone that this is something being played, not a noise a page makes; or give it back. */
  private claim(on: boolean): void {
    const a = session();
    try {
      if (a) a.type = on ? 'playback' : 'auto';
      else if (on && typeof navigator !== 'undefined' && isApplePhone(navigator)) {
        if (!this.song) {
          this.song = document.createElement('audio');
          this.song.src = silentWav();
          this.song.loop = true;
          this.song.setAttribute('playsinline', '');
          this.song.setAttribute('x-webkit-airplay', 'deny');
        }
        void this.song.play().catch(() => undefined);
      } else this.song?.pause();
    } catch {
      /* an older phone: the switch stays in charge */
    }
  }

  private sleep(): void {
    if (this.hidden) return;
    this.hidden = true;
    this.curtain(false, 0.12);
    clearTimeout(this.sleepT);
    this.sleepT = setTimeout(() => {
      if (!this.hidden) return;
      void this.ctx.suspend().catch(() => undefined);
      this.claim(false);
    }, 180) as unknown as number;
  }

  private wake(): void {
    if (!this.hidden) return;
    this.hidden = false;
    clearTimeout(this.sleepT);
    this.claim(true);
    this.clock = -1;
    void this.ctx.resume().catch(() => undefined);
    this.curtain(true, 0.5);
  }

  /** Every frame. */
  tick(): void {
    if (this.hidden) return;
    const t = ms();
    const c = this.ctx;
    if (c.state !== 'running') {
      if (t - this.triedAt > 2000) {
        this.triedAt = t;
        void c.resume().catch(() => undefined);
      }
      return;
    }
    if (c.currentTime !== this.clock) {
      this.clock = c.currentTime;
      this.movedAt = t;
      this.kicks = 0;
    } else if (t - this.movedAt > 1500 && this.kicks < 5) {
      // running, it says, and stands still: off and on again
      this.movedAt = t;
      this.kicks++;
      void c.suspend().then(() => c.resume()).catch(() => undefined);
    }
  }
}
