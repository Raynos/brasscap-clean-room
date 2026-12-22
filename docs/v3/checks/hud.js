// What is on the glass now: every visible piece of the HUD with its box, and what a thumb can press.
(() => {
  const W = innerWidth, H = innerHeight;
  const vis = (e) => {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) return null;
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.06) return null;
    }
    return r;
  };
  const out = { press: [], show: [] };
  const box = (r) => [r.left, r.top, r.width, r.height].map((v) => Math.round(v));
  const add = (k, name, e) => { const r = vis(e); if (r) out[k].push({ n: name, b: box(r) }); };
  document.querySelectorAll('.actions .btn').forEach((e) => add('press', [...e.classList].filter((c) => c.startsWith('b-')).join('.'), e));
  document.querySelectorAll('.menu .mb').forEach((e) => add('press', 'menu:' + [...e.classList].find((c) => c.startsWith('m-')), e));
  add('press', 'minimap', document.querySelector('.mini'));
  add('press', 'prompt', document.querySelector('.prompt'));
  add('show', 'stick-ring', document.querySelector('.stick-ring'));
  for (const c of ['.lvl', '.bar-hp', '.pips', '.money']) { const e = document.querySelector('#ui > .plate ' + c); if (e) add('show', 'plate ' + c, e); }
  for (const c of ['region', 'tracker', 'target', 'feed .t', 'banner.on .bn-in', 'cross', 'ammo', 'xp', 'bossbar', 'danger', 'coach', 'hint', 'ex-card', 'card']) document.querySelectorAll('#ui > .' + c).forEach((e) => add('show', c, e));
  document.querySelectorAll('.plates > .plate').forEach((e) => add('show', 'foe plate', e));
  document.querySelectorAll('#ui > *').forEach((e) => { const n = e.className; if (typeof n === 'string' && !/plate|mini|menu|tracker|actions|zone|nums|region|target|feed|banner|cross|ammo|xp|bossbar|danger|stick|prompt|panels|look/.test(n)) { const r = vis(e); if (r) out.show.push({ n: 'other: ' + n, b: box(r) }); } });
  const over = [];
  const all = [...out.press, ...out.show.filter((s) => /ammo|target|bossbar|tracker|region/.test(s.n))];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i].b, b = all[j].b;
    const x = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), y = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
    if (x > 2 && y > 2) over.push(all[i].n + ' x ' + all[j].n + ' ' + Math.round(x) + 'x' + Math.round(y));
  }
  const mid = out.press.filter((p) => { const b = p.b; return b[0] < W * 0.7 && b[0] + b[2] > W * 0.3 && b[1] < H * 0.75 && b[1] + b[3] > H * 0.22; }).map((p) => p.n);
  return JSON.stringify({ W, H, thumb: out.press.filter((p) => !/menu|minimap/.test(p.n)).length, all: out.press.length, press: out.press.map((p) => p.n + '@' + p.b.join(',')), show: out.show.map((p) => p.n + '@' + p.b.join(',')), over, inMiddle: mid });
})()
