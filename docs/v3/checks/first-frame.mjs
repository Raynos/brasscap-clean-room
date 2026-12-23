// Serve the production build with lib/serve.mjs. JUDGE_URL points at the server.
// Inspect the pipelines actually bound on the first phone MSAA colour pass.
// This measures reuse, independently of the number of materials in the scene.
// --choice15 starts its own Vite preview on JUDGE_URL for compressed delivery
// at 1.6 Mbit/s. Choose 15 seconds from navigation. Use an unoccupied port.
import { BASE, launch, load, sleep } from './lib/chrome.mjs';

function observe() {
  const prepared = new WeakSet(), targets = new WeakSet();
  function watch(proto, name, after) {
    const original = proto[name];
    proto[name] = function (...args) {
      const result = original.apply(this, args);
      after(this, args, result);
      return result;
    };
  }
  watch(GPUDevice.prototype, 'createRenderPipelineAsync', (_, args, promise) => {
    promise.then(p => prepared.add(p), () => {});
  });
  watch(GPUTexture.prototype, 'createView', (texture, _, view) => {
    if (texture.label === 'output-msaa' && texture.sampleCount > 1) targets.add(view);
  });
  let scene;
  const used = new Set();
  watch(GPUCommandEncoder.prototype, 'beginRenderPass', (_, [d], pass) => {
    if (!scene && targets.has(d.colorAttachments[0]?.view)) scene = pass;
  });
  watch(GPURenderPassEncoder.prototype, 'setPipeline', (pass, [pipeline]) => {
    if (scene === pass) used.add(pipeline);
  });
  let last = 0, gap = 0, picked = 0;
  function tick() {
    if (picked) return;
    const now = performance.now();
    if (last) gap = Math.max(gap, now - last);
    last = now;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  addEventListener('click', e => {
    if (!e.target.closest('[data-drifter]')) return;
    picked = performance.now();
    if (last) gap = Math.max(gap, picked - last);
  }, true);
  window.firstFrame = () => ({
    pickMs: Math.round(picked),
    longestInteractiveGapMs: Math.round(gap),
    // A response finishing after GPU readiness never counts as a whole file.
    // Includes worker scripts, which CDP reports on separate targets.
    encodedCompleted: performance.getEntries().filter(e =>
      ['resource', 'navigation'].includes(e.entryType) && e.responseEnd <= performance.getEntriesByName('boot:frame')[0].startTime
    ).reduce((sum, e) => sum + e.encodedBodySize, 0),
    used: used.size,
    misses: [...used].filter(p => !prepared.has(p)).map(p => p.label),
    marks: Object.fromEntries(performance.getEntriesByType('mark').filter(m => m.name.startsWith('boot:'))
      .map(m => [m.name.slice(5), Math.round(m.startTime)])),
    tier: __bc.game.gfx.tier.name,
    roof: __bc.game.story.opening.on,
  });
}

const slow = process.argv.includes('--choice15');
const url = new URL(BASE);
const server = slow && await (await import('vite')).preview({
  preview: { host: url.hostname, port: Number(url.port), strictPort: true },
});
let b;
try {
  b = await launch();
  const p = await b.page({ screen: 'phone', clock: false, slow: 4, before: '(' + observe + ')()' });
  await p.send('Network.enable');
  await p.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (slow) await p.send('Network.emulateNetworkConditions', {
    offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 125000,
  });
  await p.nav('');
  await p.press("document.querySelector('[data-front=new]')", 'New game');
  await sleep(slow ? Math.max(0, 15000 - await p.eval('performance.now()')) : 250);
  const start = Date.now();
  await p.press(`document.querySelector('[data-drifter="0"]')`, 'the drifter');
  while (!await p.eval('!!window.__bc?.game?.frames')) {
    if (Date.now() - start > 180000) throw Error('No first frame. ' + p.lines.slice(-6).join(' '));
    await sleep(20);
  }
  const wait = Date.now() - start;
  const r = await p.eval('firstFrame()');
  console.log('Simulated phone, 4× CPU', slow ? '1.6 Mbit/s' : 'unlimited line',
    { load: load(), pollWaitMs: wait, choiceToFrameMs: r.marks.frame - r.pickMs, ...r });
  if (r.tier !== 'phone' || !r.roof || !r.used) throw Error('Missing train colour pass');
  if (r.misses.length) throw Error('Cold pipelines on first draw: ' + r.misses.join(', '));
  if (!(r.marks['gpu ready'] >= r.marks.submitted && r.marks.frame >= r.marks['gpu ready']))
    throw Error('First frame counted before GPU completion');
  const errors = p.lines.filter(l => /^(error|thrown|PAGE CRASHED)/.test(l));
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await b?.close();
  if (server) await server.close();
}
