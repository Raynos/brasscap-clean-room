// For a browser nobody here can drive: says every two seconds how the game is
// doing, and, with ?probe=tour, walks Main Street and the road east by itself.
(() => {
  const t0 = performance.now();
  const say = (o) => { try { fetch('/__log', { method: 'POST', body: JSON.stringify({ t: +((performance.now() - t0) / 1000).toFixed(1), ...o }) }); } catch { /* going away */ } };
  addEventListener('error', (e) => say({ error: String(e.message), at: `${e.filename}:${e.lineno}` }));
  addEventListener('unhandledrejection', (e) => say({ rejected: String(e.reason && (e.reason.stack || e.reason)).slice(0, 600) }));
  for (const k of ['error', 'warn']) { const was = console[k].bind(console); console[k] = (...a) => { say({ [k]: a.map((x) => String(x && (x.stack || x))).join(' ').slice(0, 500) }); was(...a); }; }
  say({ hello: navigator.userAgent, gpu: !!navigator.gpu, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, touch: navigator.maxTouchPoints });
  if (navigator.gpu) navigator.gpu.requestAdapter().then((a) => say({ adapter: a ? { vendor: a.info?.vendor, arch: a.info?.architecture, limits: { tex: a.limits.maxTextureDimension2D, buf: a.limits.maxBufferSize } } : null }));
  const raf = requestAnimationFrame.bind(window);
  let last = 0;
  const gaps = [], js = [];
  window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); const b = performance.now(); if (b - a > 0.3) { if (last) gaps.push(t - last); last = t; js.push(b - a); } });
  let told = false;
  const P = [[228, 52], [228, 124], [228, 88], [258, 88], [286, 80], [330, 62], [380, 50]];
  let i = 0;
  setInterval(() => {
    const g = window.__bc && window.__bc.game;
    if (!g) return;
    if (!told) { told = true; say({ ready: +((performance.now() - t0) / 1000).toFixed(1), backend: g.gfx.stat.backend, tier: g.gfx.tier.name }); }
    const s = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? +b[Math.floor(p * (b.length - 1))].toFixed(1) : null; };
    if (gaps.length) say({ fps: +((gaps.length / gaps.reduce((a, b) => a + b, 0)) * 1000).toFixed(1), p50: s(gaps, 0.5), p95: s(gaps, 0.95), js50: s(js, 0.5), draws: g.gfx.stat.draws, tris: g.gfx.stat.tris, res: g.gfx.resScale, chip: Math.round((__m.buf + __m.tex) / 1048576), lost: __m.lost, at: g.player.pos.toArray().map(Math.round) });
    gaps.length = js.length = 0;
  }, 2000);
  if (new URLSearchParams(location.search).get('probe') === 'tour') setInterval(() => {
    const g = window.__bc && window.__bc.game;
    if (!g || g.frames < 60) return;
    const p = g.player.pos, t = P[i % P.length];
    if (!g.__at) { g.__at = 1; g.player.teleport(228, g.terrain.heightAt(228, 52) + 0.2, 52, 0, true); }
    const dx = t[0] - p.x, dz = t[1] - p.z;
    if (Math.hypot(dx, dz) < 3) { i++; return; }
    const off = Math.atan2(Math.sin(Math.atan2(dx, dz) - g.cam.yaw), Math.cos(Math.atan2(dx, dz) - g.cam.yaw));
    __bc.input.inject.look(-Math.max(-0.07, Math.min(0.07, off)), 0);
    __bc.input.inject.move(-Math.sin(off), Math.cos(off));
  }, 50);
})();
