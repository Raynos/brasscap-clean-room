// The first tap. The title is on the screen before anything of the game is here, and the tap on it is the only leave a
// browser gives a page to sound (Safari takes no other): so the sound is started inside that tap, by this small file, and
// handed to the engine when it comes (index.ts). Until then sixteen bars of the main theme go round, looped by the browser
// itself, so that building the world cannot make them stumble. Nothing is fetched before the tap.
//
// Chrome holds the page still while it finds a loudspeaker for a new sound context: 0.3 to 0.7 s on a slowed-down phone,
// with the player's finger on the button. So there the context is made while the title stands and nobody has touched it,
// and the tap has only to wake it (which is what Chrome asks of a page). Safari is left as it was: made inside the tap.

/** The file has a little of its end before its beginning, and the other way round: seconds to the loop, and round it. */
const LEAD = 0.1;
export const DOOR_LOOP = 26.3447;
const EVENTS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let src: AudioBufferSourceNode | null = null;
let shut = false;

/** What the player last set under Settings (ui/panels.ts), and as loud as the engine will play it. */
function loudness(): number {
  const p = { master: 0.8, music: 0.6 };
  try {
    Object.assign(p, JSON.parse(localStorage.getItem('brasscap.prefs') ?? '{}'));
  } catch {
    /* a private window */
  }
  return Math.min(1, Math.max(0, p.master) * Math.max(0, p.music) * 2.1);
}

/**
 * When the title stands: its picture is here (the page's load event) and has been drawn, and the page has a moment to
 * itself, or in any case before long. The page is held still for half a second then, with nothing on it moving.
 */
function soon(fn: () => void): void {
  const idle = window.requestIdleCallback as typeof window.requestIdleCallback | undefined;
  const stands = (): void => void setTimeout(() => (idle ? idle.call(window, fn, { timeout: 1500 }) : fn()), 250);
  if (typeof document === 'undefined' || document.readyState === 'complete') stands();
  else window.addEventListener('load', stands, { once: true });
}

async function tune(c: AudioContext, url: string): Promise<void> {
  const vol = loudness();
  if (!(vol > 0)) return;
  const r = await fetch(url);
  if (!r.ok || shut) return;
  const buf = await c.decodeAudioData(await r.arrayBuffer());
  if (shut) return;
  out = c.createGain();
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.linearRampToValueAtTime(vol, c.currentTime + 0.6);
  out.connect(c.destination);
  src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.loopStart = LEAD;
  src.loopEnd = LEAD + DOOR_LOOP;
  src.connect(out);
  src.start(0, LEAD);
}

/**
 * Wait for the first tap or key. `now`: the player has just tapped on the page before this one (a new game begun from a
 * running one loads the page again), and some browsers count that: try at once, and wait for a tap if it is not enough.
 */
export function openDoor(url: string, now = false): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const C = w.AudioContext ?? w.webkitAudioContext;
  if (!C) return;
  let playing = false;
  const play = (c: AudioContext): void => {
    if (playing) return;
    playing = true;
    void tune(c, url).catch(() => undefined);
  };
  const tap = (): void => {
    if (shut) return;
    try {
      const c = (ctx ??= new C({ latencyHint: 'interactive' }));
      // (inside the event, every time until it takes: Safari counts a finger lifted, not one put down)
      if (c.state !== 'running') {
        void c.resume().catch(() => undefined);
        const s = c.createBufferSource();
        s.buffer = c.createBuffer(1, 1, c.sampleRate);
        s.connect(c.destination);
        s.start(0);
      }
      if (playing) return;
      // a game, not a noise a page makes: the ring switch leaves it alone (iOS 16.4 on)
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
      play(c);
    } catch {
      /* no sound here: the engine will find that out for itself */
    }
  };
  for (const e of EVENTS) window.addEventListener(e, tap, { capture: true, passive: true });
  if (!now && !/Apple/.test(navigator.vendor ?? '')) {
    soon(() => {
      if (ctx || shut) return;
      try {
        ctx = new C({ latencyHint: 'interactive' });
      } catch {
        ctx = null;
      }
    });
  }
  if (now) {
    try {
      const c = (ctx = new C({ latencyHint: 'interactive' }));
      const go = (): void => void (c.state === 'running' && !shut && play(c));
      c.addEventListener('statechange', go);
      go();
    } catch {
      ctx = null;
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      // (one that no tap has woken yet is asleep already)
      if (!shut && ctx && playing) void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => undefined);
    });
  }
}

/** The context the first tap started, for the engine to go on with; null when there was no title, or no tap. */
export const doorContext = (): AudioContext | null => ctx;

/** The game has music of its own now. */
export function shutDoor(secs = 1.5): void {
  if (shut) return;
  shut = true;
  if (!ctx || !out || !src) return;
  const [s, g] = [src, out];
  out.gain.cancelScheduledValues(ctx.currentTime);
  out.gain.setTargetAtTime(0, ctx.currentTime, secs / 4);
  s.onended = () => {
    s.disconnect();
    g.disconnect();
  };
  s.stop(ctx.currentTime + secs * 1.5);
  src = out = null;
}
