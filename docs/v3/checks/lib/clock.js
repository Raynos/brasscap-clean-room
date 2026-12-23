// Put in the page before any of its code. Until `__jc.hold()` everything runs
// on the wall clock, as for a player. From then on the page stands still, and
// `await __jc.step(n)` plays n frames of exactly 1/60 s: requestAnimationFrame,
// performance.now, Date.now, event.timeStamp, delayed timers and the page's CSS
// animations all follow that clock. So a number counted in frames does not
// depend on how busy the machine is.
(() => {
  if (window.__jc) return;
  const raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window);
  const pnow = performance.now.bind(performance), dnow = Date.now.bind(Date);
  const N = { st: setTimeout.bind(window), ct: clearTimeout.bind(window), si: setInterval.bind(window), ci: clearInterval.bind(window) };
  const J = (window.__jc = { held: false, t: 0, frame: 0, errors: [], pnow });
  const d0 = dnow() - pnow();
  let off = 0; // virtual minus wall, once let go again
  let q = [];
  let id = 1e9;
  const timers = new Map();
  const now = () => (J.held ? J.t : pnow() + off);
  performance.now = now;
  Date.now = () => Math.round(d0 + now());
  try {
    const get = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp').get;
    Object.defineProperty(Event.prototype, 'timeStamp', { configurable: true, get() { return J.held ? J.t : get.call(this) + off; } });
  } catch { /* the browser keeps it to itself */ }
  const flush = (ts) => { const was = q; q = []; for (const [, f] of was) { try { f(ts); } catch (e) { J.errors.push(String(e && e.stack || e)); console.error(e); } } };
  const live = new Map();
  window.requestAnimationFrame = (f) => {
    const me = ++id;
    if (J.held) { q.push([me, f]); return me; }
    live.set(me, raf((ts) => { live.delete(me); if (J.held) q.push([me, f]); else f(ts + off); }));
    return me;
  };
  window.cancelAnimationFrame = (i) => { if (live.has(i)) { caf(live.get(i)); live.delete(i); } q = q.filter(([k]) => k !== i); };
  const later = (every) => (f, ms = 0, ...a) => {
    if (!J.held || !(ms > 0)) return (every ? N.si : N.st)(f, ms, ...a);
    timers.set(++id, { f, a, due: J.t + ms, every: every ? ms : 0 });
    return id;
  };
  window.setTimeout = later(false);
  window.setInterval = later(true);
  window.clearTimeout = (i) => { if (!timers.delete(i)) N.ct(i); };
  window.clearInterval = (i) => { if (!timers.delete(i)) N.ci(i); };
  const seen = new WeakMap();
  /** CSS animations and transitions, moved by hand to where the clock is. */
  const css = () => {
    for (const a of document.getAnimations()) {
      try {
        if (!seen.has(a)) { a.pause(); seen.set(a, J.t - (a.currentTime ?? 0)); }
        const end = a.effect?.getComputedTiming().endTime ?? Infinity;
        const at = J.t - seen.get(a);
        if (at >= end) a.finish(); else a.currentTime = at;
      } catch { /* gone */ }
    }
  };
  J.hold = () => { if (J.held) return; J.t = pnow() + off; J.held = true; };
  J.go = () => {
    if (!J.held) return;
    J.held = false;
    off = J.t - pnow();
    for (const [, f] of q.splice(0)) window.requestAnimationFrame(f);
    for (const [i, t] of [...timers]) { timers.delete(i); (t.every ? N.si : N.st)(t.f, t.every || Math.max(0, t.due - J.t), ...t.a); }
  };
  // A page asked to stand still from its first frame does so by itself, after any reload too:
  // the front page reloads when a drifter is chosen, and a hold made before that is gone.
  const watch = N.si(() => {
    const n = window.__bc?.game?.frames ?? 0;
    if (window.__jcAuto && !J.held && n > 0) { J.hold(); N.ci(watch); }
  }, 4);
  const breathe = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  /** n frames; `each(i)` after each one (false stops); `draw`: 1 in how many is really drawn, the rest only think. */
  J.step = async (n = 1, o = {}) => {
    if (!J.held) throw new Error('the page is not held, so a count of frames would mean nothing: call P.ready() first');
    const g = window.__bc?.game;
    const every = o.draw ?? 1;
    for (let i = 0; i < n; i++) {
      J.t += 1000 / 60;
      J.frame++;
      for (const [k, t] of [...timers].filter(([, t]) => t.due <= J.t).sort((a, b) => a[1].due - b[1].due)) {
        if (!timers.has(k)) continue;
        if (t.every) t.due += t.every; else timers.delete(k);
        try { t.f(...t.a); } catch (e) { J.errors.push(String(e && e.stack || e)); }
      }
      const p = g?.gfx?.pipeline;
      const skip = p && every > 1 && i !== n - 1 && J.frame % every !== 0;
      if (skip) p.render = () => {};
      try { flush(J.t); } finally { if (skip) delete p.render; }
      css();
      if (o.each && o.each(i) === false) return i + 1;
      // let promises, messages and the graphics queue have their turn
      await breathe();
      if (i % 4 === 3 || i === n - 1) { const dev = g?.gfx?.renderer?.backend?.device; if (dev?.queue) await dev.queue.onSubmittedWorkDone(); }
    }
    return n;
  };
})();
