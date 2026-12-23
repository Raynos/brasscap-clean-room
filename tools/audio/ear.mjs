// Listening to the running game on the sound thread, every 11 ms, for hear.mjs and fight.mjs: the level of all that leaves
// the desk, and of each of the three buses between 400 and 4000 Hz, where words are. INIT goes in before the page's own
// code; what is heard is in __h (level, bus), each reading as time and dB.
const EAR = `registerProcessor('ear', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.s = 0; this.n = 0; this.out = []; }
  process(i) { const c = i[0]; for (const x of c) for (const v of x) this.s += v * v; this.n += 128;
    if (this.n >= 512) { this.out.push(Math.round(100 * (currentTime + 128 / sampleRate)) / 100, Math.round(100 * Math.log10(this.s / this.n / Math.max(1, c.length) + 1e-12)) / 10); this.s = this.n = 0;
      if (this.out.length > 40) { this.port.postMessage(this.out); this.out = []; } }
    return true; } });`;
export const INIT = `window.__h = { level: [], rows: [], asked: [], bus: { sfx: [], music: [], voice: [] } };
{ const f = AudioNode.prototype.connect; const done = new WeakSet();
  const names = ['sfx', 'music', 'voice'];
  AudioNode.prototype.connect = function (to, ...r) { const out = f.call(this, to, ...r);
    // (the three that meet at the desk's way out, in the order mixer.ts connects them)
    if (to instanceof DynamicsCompressorNode && to.threshold.value === -14 && names.length) { const name = names.shift(), c = this.context;
      const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400; lp.type = 'lowpass'; lp.frequency.value = 4000;
      c.audioWorklet.addModule(URL.createObjectURL(new Blob([${JSON.stringify(EAR.replace("'ear'", "'ear-' + NAME").replace('registerProcessor', 'const NAME = "@"; registerProcessor'))}.replace('@', name)], { type: 'text/javascript' }))).then(() => {
        const e = new AudioWorkletNode(c, 'ear-' + name, { numberOfOutputs: 0 }); e.port.onmessage = (m) => __h.bus[name].push(...m.data); f.call(this, hp); f.call(hp, lp); f.call(lp, e); }); }
    if (to === this.context.destination && !(this instanceof AudioBufferSourceNode) && !done.has(this)) { done.add(this);
      const c = this.context; c.audioWorklet.addModule(URL.createObjectURL(new Blob([${JSON.stringify(EAR)}], { type: 'text/javascript' }))).then(() => {
        const e = new AudioWorkletNode(c, 'ear', { numberOfOutputs: 0 }); e.port.onmessage = (m) => __h.level.push(...m.data); f.call(this, e); __h.ctx = c; }); }
    return out; }; }`;

export const mean = (v) => (v.length ? 10 * Math.log10(v.reduce((n, x) => n + 10 ** (x / 10), 0) / v.length) : -120);
export const pairs = (v) => { const o = []; for (let i = 0; i < v.length; i += 2) o.push([v[i], v[i + 1]]); return o; };

/** A line said between `a` and `b` on the sound's clock, against all else, a tenth of a second at a time. */
export function weigh(bus, a, b) {
  const [V, S, M] = [bus.voice, bus.sfx, bus.music].map((v) => pairs(v).filter((l) => l[0] >= a - 0.2 && l[0] < b + 0.2));
  const at10 = (v, t) => mean(v.filter((l) => l[0] >= t && l[0] < t + 0.1).map((l) => l[1]));
  const slots = [];
  for (let t = a; t < b; t += 0.1) slots.push([t, at10(V, t), 10 * Math.log10(10 ** (at10(S, t) / 10) + 10 ** (at10(M, t) / 10))]);
  const peak = Math.max(...slots.map((x) => x[1]));
  const said = slots.filter((x) => x[1] > peak - 18);
  const over = said.filter((x) => x[2] > x[1]);
  let run = 0, worst = 0;
  for (const x of said) { run = x[2] > x[1] ? run + 1 : 0; worst = Math.max(worst, run); }
  return { voice: mean(said.map((x) => x[1])), rest: mean(said.map((x) => x[2])), said: said.length, over, worst: worst / 10, covered: worst > 3 || (over.length > 1 && over.length > said.length / 6) };
}
