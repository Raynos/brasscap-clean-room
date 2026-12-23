#!/usr/bin/env node
// Counts the frames in which something flashes. A flash that comes one frame
// in a hundred is in no still picture, or in one by bad luck, and a clean
// picture after a change proves nothing: so the hero idles on a simulated
// phone and every frame is read off the canvas.
//
//   node tools/people/flash.mjs [--url http://127.0.0.1:5303] [--frames 500]
//     [--at x,y,z,yaw] [--box x,y,w,h] [--red 205] [--rest 105] [--out worst.png]
//
//   --box  where to look, in points of a 402x874 screen
//   a point glows when its red is over --red and its green under --rest
//   a frame counts when more than 12 points glow; the worst one is kept
//
// At n frames without one, a flash of one in a hundred has escaped by luck
// with a chance of 0.99^n: 500 frames 0.7%, 1,500 frames 3 in ten million.
import { writeFileSync } from 'node:fs';
import { browserUrl, closeSession, connect } from '../media/cdp.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const url = opt('url', 'http://127.0.0.1:5303').replace(/\/$/, '');
const frames = Number(opt('frames', 500));
const [x, y, z, yaw] = opt('at', '228,250.4,50,0').split(',').map(Number);
const box = opt('box', '127,460,113,80').split(',').map((v) => Math.round(Number(v) * 1.5));
const session = `flash-${process.pid}`;
process.env.AGENT_BROWSER_ARGS ??= '--mute-audio,--password-store=basic,--use-mock-keychain,--headless=new,--enable-gpu,--use-angle=metal,--ignore-gpu-blocklist,--enable-unsafe-webgpu';

const P = await connect(browserUrl(session));
try {
  await P.viewport(402, 874, 2);
  await P.open(`${url}/?new&peace&touch&tier=phone&at=${x},${y},${z},${yaw}`);
  for (let i = 0; !(await P.eval('!!(window.__bc && __bc.game && __bc.game.frames > 30)').catch(() => false)); i++) {
    if (i > 480) throw new Error('the game never started');
    await new Promise((r) => setTimeout(r, 250));
  }
  await P.eval(`(async () => {
    const g = __bc.game, op = g.story?.opening;
    if (op && !op.on) { if (op.rain) op.storm(false); op.update = () => {}; }
    g.player.teleport(${x}, ${y}, ${z}, ${yaw}); g.fly = null; g.cam.yaw = ${yaw};
    // (the resolution governor must not judge a shared browser)
    for (const s of g.systems) if ('warm' in s && 'phone' in s && 'span' in s) s.update = () => {};
    g.gfx.resScale = 1; g.gfx.resize();
    window.__frame = () => new Promise((r) => requestAnimationFrame(r));
    for (let i = 0; i < 20; i++) await __frame();
    window.__eye = new OffscreenCanvas(603, 1311);
    window.__pen = __eye.getContext('2d', { willReadFrequently: true });
    window.__big = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
    window.__seen = { frames: 0, dark: 0, glow: 0, most: 0, at: [] };
  })()`);
  // (a hundred at a time: no one call outlives the wire)
  for (let done = 0; done < frames; done += 100) {
    await P.eval(`(async () => {
      const s = __seen;
      for (let i = 0; i < ${Math.min(100, frames - done)}; i++) {
        await __frame();
        __pen.drawImage(__big, 0, 0, 603, 1311);
        const d = __pen.getImageData(${box.join(',')}).data;
        let k = 0, sum = 0;
        for (let j = 0; j < d.length; j += 4) { sum += d[j]; if (d[j] > ${Number(opt('red', 205))} && d[j + 1] < ${Number(opt('rest', 105))}) k++; }
        if (!sum) s.dark++;
        if (k > 12) { s.glow++; s.at.push(s.frames); }
        if (k > s.most) {
          s.most = k;
          const b = new Uint8Array(await (await __eye.convertToBlob({ type: 'image/png' })).arrayBuffer());
          let t = ''; for (const c of b) t += String.fromCharCode(c);
          window.__worst = btoa(t);
        }
        s.frames++;
      }
    })()`);
  }
  const s = JSON.parse(await P.eval('JSON.stringify(__seen)'));
  if (s.dark) throw new Error(`${s.dark} frames could not be read`);
  console.log(`${s.glow} of ${s.frames} frames glow${s.glow ? `, at ${s.at.slice(0, 40).join(' ')}; at most ${s.most} points` : ''}`);
  if (s.most && opt('out')) writeFileSync(opt('out'), Buffer.from(await P.eval('__worst'), 'base64'));
} finally {
  closeSession(session);
}
