// Production build served by lib/serve.mjs. JUDGE_URL points at that server.
// Count the source bytes of every GPUQueue.writeBuffer on Main Street.
import { launch } from './lib/chrome.mjs';

const meter = `
window.sent = {vertex:0,index:0,other:0,calls:0};
const write = GPUQueue.prototype.writeBuffer;
GPUQueue.prototype.writeBuffer = function(...args) {
  const [buffer, , data, start = 0, size] = args;
  const stride = data.BYTES_PER_ELEMENT || 1;
  const bytes = size === undefined ? data.byteLength - start * stride : size * stride;
  const key = buffer.usage & GPUBufferUsage.INDEX ? 'index' : buffer.usage & GPUBufferUsage.VERTEX ? 'vertex' : 'other';
  sent[key] += bytes;
  sent.calls++;
  return write.apply(this,args);
};`;
const b = await launch();
try {
  const page = await b.page({ screen: 'phone', slow: 1, before: meter });
  await page.nav('new&tier=phone&at=228,252,46,0');
  await page.ready();
  const result = await page.eval(`(async () => {
    const g = __bc.game;
    if (!g.gfx.renderer.backend.isWebGPUBackend || g.gfx.tier.name !== 'phone') throw Error('Requires WebGPU and phone tier');
    g.player.teleport(228,g.terrain.heightAt(228,46)+0.2,46,0,true);
    g.cam.director.cutTo(0);
    await __jc.step(60);
    const rows = [];
    const start = g.frames;
    const reset = () => { sent.index = sent.vertex = sent.other = sent.calls = 0; };
    reset();
    await __jc.step(60, { each() {
      rows.push({ ...sent, total: sent.index + sent.vertex + sent.other });
      reset();
    } });
    // After sampling, check the real rope and both shadow slots. Move away
    // from the crowd and back to exercise empty and refilled instance lists.
    const rope = g.lariat.mesh.geometry.attributes.position;
    const version = rope.version;
    g.lariat.draw();
    if (rope.version !== version+1 || rope.updateRanges[0]?.count !== rope.array.length) throw Error('stale lariat');
    const cam = g.gfx.camera.position, saved = cam.clone();
    cam.set(0, 10000, 0);
    g.gfx.placeFeet();
    if (g.gfx.feet.count || g.gfx.lee.count) throw Error('stale shadow');
    cam.copy(saved);
    g.gfx.placeFeet();
    for (const m of [g.gfx.feet, g.gfx.lee]) {
      if (!m.count || m.instanceMatrix.updateRanges[0]?.count !== 16*m.count ||
          m.geometry.attributes.k.updateRanges[0]?.count !== m.count) throw Error('stale feet');
    }
    return { rows, drawn: g.frames-start, position:g.player.pos.toArray(), errors: __jc.errors };
  })()`);
  if (result.drawn !== 60 || result.errors.length || !result.rows[0].total) throw Error(JSON.stringify(result.errors));
  const stats = {};
  for (const key of Object.keys(result.rows[0])) {
    const data = result.rows.map(r => r[key]).sort((a,b) => a-b);
    stats[key] = { median: (data[29] + data[30]) / 2, mean: Math.round(data.reduce((a,b) => a+b,0) / data.length) };
  }
  console.log('Main Street, simulated phone, 1× CPU, 60 stationary frames', result.position, stats);
} finally {
  await b.close();
}
