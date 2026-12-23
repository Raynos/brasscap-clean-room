// Put in front of the page: notes how long each worker thread takes to answer, and
// with window.__hold = { k, took } hands its last answer over `k` times later than it
// took. Chrome's slowing of the CPU stops at the page's own thread (a busy loop on the
// page went from 2.3 to 10.9 s at 4x, the same loop in a worker stayed at 5.1), so a start
// that leans on workers looks faster on the simulated phone than a slow phone would be.
// `took` is milliseconds by worker, learnt at full speed, where the page is not itself late
// in hearing the answer; a worker not in it is taken as it comes.
// It is a stand-in, not a slow thread: the whole time from asking to answering is stretched,
// so the worker's own starting up and the copying of what is sent are stretched with the
// work, and a worker asked many small things would pay on each. The game's three answer
// once each. `../workers-proof.mjs` shows what it does to a busy loop and to a quick reply.
(() => {
  const W = window.Worker;
  if (!W) return;
  const log = (window.__workers = []);
  window.Worker = class extends W {
    constructor(url, o) {
      super(url, o);
      this.at = performance.now();
      log.push((this.row = { name: String(url).split('/').pop().replace(/-[\w-]{8}\.js$/, ''), made: Math.round(this.at) }));
    }
    postMessage(...a) {
      this.at = performance.now();
      this.row.asked = Math.round(this.at);
      super.postMessage(...a);
    }
    set onmessage(f) {
      super.onmessage = (e) => {
        // (a bare number is how far it has got, not the answer)
        if (typeof e.data === 'number') return f.call(this, e);
        const { k = 1, took = {} } = window.__hold ?? {}, now = performance.now(), row = this.row;
        row.took = Math.round(now - this.at);
        const wait = k > 1 ? this.at + k * (took[row.name] ?? now - this.at) - now : 0;
        row.held = Math.max(0, Math.round(wait));
        if (wait > 1) setTimeout(() => f.call(this, e), wait); else f.call(this, e);
      };
    }
  };
})();
