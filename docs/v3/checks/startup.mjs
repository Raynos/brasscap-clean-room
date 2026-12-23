// Build first. JUDGE_URL=http://127.0.0.1:5314/ node docs/v3/checks/startup.mjs [--ride]
// Fresh profiles, real time and a simulated phone. Count encoded bodies, not
// Content-Length (chunked responses) or transferSize (which includes headers).
import { preview } from 'vite';
import { BASE, launch, sleep } from './lib/chrome.mjs';

const ride = process.argv.includes('--ride');
const slowdown = process.argv.includes('--normal') ? 1 : 4;
const url = new URL(BASE);
const server = await preview({ preview: { host: url.hostname, port: Number(url.port), strictPort: true } });
const before = `
  const title = () => {
    const b = document.querySelector('[data-front="new"]');
    const r = b?.getBoundingClientRect();
    if (!r?.width || b.disabled || !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))) {
      requestAnimationFrame(title);
      return;
    }
    window.press = { ms: performance.now(), epoch: performance.timeOrigin + performance.now(), x:r.x+r.width/2, y:r.y+r.height/2 };
  };
  requestAnimationFrame(title);`;

async function run(mbps, limit, full) {
  const browser = await launch();
  try {
    const page = await browser.page({ screen: 'phone', clock: false, before });
    const requests = new Map();
    page.hear(({ method, params: p }) => {
      if (method === 'Network.requestWillBeSent') requests.set(p.requestId, { start: p.wallTime * 1000, bytes: 0 });
      const r = requests.get(p.requestId);
      if (r && method === 'Network.dataReceived') r.bytes += p.encodedDataLength;
    });
    await page.send('Network.enable');
    await page.send('Network.setCacheDisabled', { cacheDisabled: true });
    await page.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: mbps * 125000, uploadThroughput: 93750 });
    await page.nav('');
    const start = Date.now();
    let ready;
    while (!ready) {
      if (Date.now() - start > limit + 10000) throw Error('No working New game button. ' + page.lines.slice(-3));
      try { ready = await page.eval('window.press'); } catch { /* navigating */ }
      if (!ready) await sleep(25);
    }
    const tap = async (x, y) => {
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await tap(ready.x, ready.y);
    await sleep(300);
    const who = await page.eval(`(() => {
      const b = document.querySelector('[data-drifter="0"]'), r = b?.getBoundingClientRect();
      return r?.width && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) ? [r.x+r.width/2,r.y+r.height/2] : null;
    })()`);
    if (!who) throw Error('New game did not open a usable drifter choice');
    // Charge the entire title picture, even if the button worked before
    // the picture finished. Exclude the game download that began afterwards.
    await page.eval("document.querySelector('.ts-still img')?.decode().catch(()=>{})");
    const streamed = [...requests.values()].filter(r => r.start <= ready.epoch).reduce((n, r) => n + r.bytes, 0);
    const complete = await page.eval(`performance.getEntries().filter(e=>['resource','navigation'].includes(e.entryType) && e.startTime <= press.ms).reduce((n,e)=>n+e.encodedBodySize,0)`);
    const encoded = Math.max(streamed, complete);
    console.log('simulated phone', { mbps, ms: Math.round(ready.ms), encoded });
    if (encoded >= 10_000_000 || ready.ms > limit) throw Error('New game exceeded the download or time budget');
    if (!full) return;
    await page.slow(slowdown);
    await tap(...who);
    await page.ready();
    const status = () => page.eval(`(() => {
      const g = __bc.game, slices = performance.getEntriesByName('terrain:decode').map(e=>e.duration);
      return { ms: Math.round(performance.now()), tier: g.gfx.tier.name, roof: g.story.opening.on, chunks:g.terrain.chunks.length,
        total:g.terrain.manifest.chunks.length, pending:!!g.terrain.finishGround, slices:slices.length,
        bytes:performance.getEntries().filter(e=>['resource','navigation'].includes(e.entryType)).reduce((n,e)=>n+e.encodedBodySize,0),
        decode:Math.round(slices.reduce((a,b)=>a+b,0)), longest:Math.max(...slices,0) };
    })()`);
    const first = await status();
    console.log('simulated phone on the train', slowdown, first);
    if (!first.roof || !first.pending || first.tier !== 'phone') throw Error('Did not start on the streamed train');
    if (slowdown === 1 && first.ms > 60_000) throw Error('The opening ride took longer than 60 seconds');
    let last = first;
    while (last.pending && Date.now() - start < 300000) {
      await sleep(500);
      last = await status();
    }
    console.log('simulated phone after delivery', slowdown, last);
    if (!last.slices || last.longest > 50 || last.pending || last.chunks !== last.total) throw Error('Ground failed its delivery or decode budget');
    const errors = page.lines.filter(l => /^(error|thrown|PAGE CRASHED)/.test(l));
    if (errors.length) throw Error(errors.join('\n'));
  } finally { await browser.close(); }
}

try {
  await run(10, 12000, false);
  await run(1.6, 60000, ride);
} finally { await server.close(); }
