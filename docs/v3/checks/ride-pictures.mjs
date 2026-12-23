// Use a production build with JUDGE_URL pointing to an unused local port.
// Controlled-clock simulated phone. Both profiles take the same route.
// The reference forces the production fallback to the original KTX files.
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { BASE, launch, sleep } from './lib/chrome.mjs';

function holdPictures(full) {
  const original = window.fetch.bind(window);
  const ready = new Promise(resolve => { window.deliverPictures = resolve; });
  window.fetch = async (...args) => {
    const path = String(args[0]).split('/').pop();
    if (/^(locks|drifter-h-(color|detail))\.(ride|detail)\.bin$/.test(path)) {
      if (full) throw Error('Use the original KTX');
      if (path.endsWith('.detail.bin')) await ready;
    }
    return original(...args);
  };
  Object.defineProperty(window, '__bc', { configurable: true, set(value) {
    Object.defineProperty(window, '__bc', { value, writable: true });
    __jc.hold();
  } });
}

function state() {
  const g = __bc.game, h = g.player.human, f = h.mats.flesh;
  const width = t => t?.image?.width;
  return {
    frames: g.frames, scene: g.story.director.scene?.id, t: g.story.director.t,
    pending: Object.keys(h.file.upgrades ?? {}),
    file: [h.file.color, h.file.detail, h.file.locks].map(width),
    bound: [f.face.value, f.lines.value, h.mats.hair.locks.value].map(width),
    steps: h.pictureSteps?.map(s => s.value), errors: __jc.errors,
    worker: performance.getEntriesByName('boot:worker ready').length,
    fallback: performance.getEntriesByType('resource').some(f => f.name.includes('/assets/world-')),
  };
}

async function compare(mode) {
  const b = await launch();
  try {
    const p = await b.page({ screen: 'phone', before: '(' + holdPictures + ')(' + (mode === 'full') + ')' });
    const shot = name => p.shot('.shots/checks/ride-pictures/' + name + '-' + mode + '.jpg', { px: 2, quality: 96 });
    const read = () => p.eval('(' + state + ')()');
    await p.front({ hold: true, at: async name => {
      if (name !== 'title') return;
      await sleep(600);
      const portraits = await p.eval(`Promise.all([...document.querySelectorAll('[data-drifter] img')].map(async img => {
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      }))`);
      assert.deepEqual(portraits, [[480, 600], [480, 600], [480, 600]]);
      await shot('choice');
    } });
    const first = await read();
    await shot('first');
    assert.equal(first.frames, 1);
    assert.equal(first.worker, 1);
    assert.equal(first.fallback, false);
    const normal = [510, 510, 1020];
    assert.deepEqual(first.bound, mode === 'full' ? normal : [258, 258, 258]);
    await p.eval('deliverPictures(), 1');
    for (let i = 0; i < 160 && (await read()).pending.length; i++) await sleep(100);
    assert.deepEqual((await read()).file, normal);
    await p.step(1);
    await shot('swap');
    await p.step(26, 5);
    assert.deepEqual((await read()).bound, normal);
    assert.equal((await read()).steps, undefined);
    // Ask the real director for its first close shot, without waiting for combat.
    await p.eval('__bc.game.story.opening.hand(), 1');
    for (let i = 0; i < 24; i++) {
      const { t } = await read();
      if (t >= 3.35) break;
      await p.step(Math.min(15, Math.max(1, Math.round((3.36 - (t || 0)) * 60))), 5);
    }
    // The close pair arrives independently. Keep the pose while the network catches up.
    for (let i = 0; i < 100 && (await read()).bound[0] !== 1024; i++) await sleep(100);
    await p.step(2);
    const close = await read();
    await shot('close');
    console.log(mode, { first, close });
    assert.equal(close.scene, 'hand');
    assert.ok(close.t >= 2.9 && close.t < 4.1);
    assert.deepEqual(close.bound, [1024, 1024, 1020]);
    assert.deepEqual(close.errors, []);
    assert.deepEqual(p.lines.filter(l => /^(error|thrown|PAGE CRASHED)/.test(l)), []);
  } finally {
    await b.close();
  }
}

const url = new URL(BASE);
const server = await preview({
  build: { outDir: process.argv[2] ?? 'dist' },
  preview: { host: url.hostname, port: Number(url.port), strictPort: true },
});
try {
  const failures = [];
  for (const mode of ['staged', 'full']) {
    try { await compare(mode); }
    catch (error) { failures.push(error); }
  }
  if (failures.length) throw new AggregateError(failures, 'Rider picture check failed');
} finally {
  await server.close();
}
