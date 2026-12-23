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
  function wire() {
    const frame = performance.getEntriesByName('boot:frame')[0].startTime;
    const completed = performance.getEntries().filter(e => ['resource', 'navigation'].includes(e.entryType)
      && e.encodedBodySize && e.responseEnd <= frame).sort((a, b) => a.startTime - b.startTime);
    let network = 0, end = 0, encodedCompleted = 0;
    for (const e of completed) {
      network += Math.max(0, e.responseEnd - Math.max(end, e.startTime));
      end = Math.max(end, e.responseEnd);
      encodedCompleted += e.encodedBodySize;
    }
    const files = completed.map(e => ({ name: new URL(e.name).pathname.split('/').pop(), bytes: e.encodedBodySize }));
    return { encodedCompleted, networkMs: Math.round(network), files };
  }
  // Read the actual first pose synchronously, before a second draw can
  // replace the far train or a timer can uncover an initially black frame.
  let pose;
  Object.defineProperty(window, '__bc', { configurable: true, set(value) {
    Object.defineProperty(window, '__bc', { configurable: true, writable: true, value });
    const g = value.game;
    const fighters = g.story.opening.fighters;
    pose = { lookouts: fighters.length, dressed: fighters.filter(m => m.body.human.gang?.info.foes.tin_cutthroat).length,
      frame: g.frames, curtain: getComputedStyle(document.querySelector('#story .black')).opacity,
      detailed: g.train.vehicles.every(v => v.model.mesh.visible), boom: g.cam.boomNow };
  } });
  window.firstFrame = () => ({
    pose,
    pickMs: Math.round(picked),
    longestInteractiveGapMs: Math.round(gap),
    // A response finishing after GPU readiness never counts as a whole file.
    // Includes worker scripts, which CDP reports on separate targets.
    ...wire(),
    shadersMs: Math.round(performance.getEntriesByName('startup:shaders')[0].duration),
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
  await p.send('Performance.enable', { timeDomain: 'threadTicks' });
  const thread = async () => (await p.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value;
  const baseline = await thread();
  const loadBefore = load();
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
  const mainThreadMs = Math.round(1000 * ((await thread()) - baseline));
  const r = await p.eval('firstFrame()');
  const sample = {
    device: 'Simulated phone, 4× CPU', line: slow ? '1.6 Mbit/s' : 'unlimited',
    loadBefore, loadAfter: load(), pollWaitMs: wait, choiceToFrameMs: r.marks.frame - r.pickMs, mainThreadMs, ...r,
  };
  console.log(process.argv.includes('--json') ? JSON.stringify(sample) : sample);
  if (r.tier !== 'phone' || !r.roof || !r.used) throw Error('Missing train colour pass');
  if (r.files.some(f => f.name.endsWith('.ride.gang')) && (!r.pose.lookouts || r.pose.dressed !== r.pose.lookouts))
    throw Error('Opening lookout missing from first picture: ' + JSON.stringify(r.pose));
  if (r.pose.frame !== 1 || Number(r.pose.curtain) || !r.pose.detailed || r.pose.boom > 3)
    throw Error('First pose hidden or distant: ' + JSON.stringify(r.pose));
  if (!(r.marks['worker started'] <= r.marks.fields && r.marks.survey >= r.marks.fields && r.marks['worker ready'])
    || r.files.some(f => /^world-[^/]+\.js$/.test(f.name))) throw Error('Placement ran late or downloaded the fallback builders');
  if (r.misses.length) throw Error('Cold pipelines on first draw: ' + r.misses.join(', '));
  if (!(r.marks['gpu ready'] >= r.marks.submitted && r.marks.frame >= r.marks['gpu ready']))
    throw Error('First frame counted before GPU completion');
  const errors = p.lines.filter(l => /^(error|thrown|PAGE CRASHED)/.test(l));
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await b?.close();
  if (server) await server.close();
}
