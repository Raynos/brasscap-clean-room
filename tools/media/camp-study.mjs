// Same late save, fixed sunset and lens as the Narrows paint-over.
import { browserUrlAsync, connect, closeSession } from './cdp.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const session = 'camp-' + process.pid;
process.env.AGENT_BROWSER_IDLE_TIMEOUT = '1800000';
process.env.AGENT_BROWSER_ARGS = '--mute-audio,--enable-unsafe-webgpu';
const p = await connect(await browserUrlAsync(session));
const source = (file) => readFileSync('tools/media/' + file + '.js', 'utf8');
const tag = process.argv[2] ?? 'camp';
mkdirSync('.shots', { recursive: true });
try {
  await p.viewport(402, 874, 3);
  await p.initScript('window.__MEDIA_OPTS={touch:true,virtualNow:true};' + source('init'));
  await p.open('http://127.0.0.1:5315/?media&opening=none&tier=phone&touch');
  await p.eval(source('runner') + '\n' + source('adapter') + '\n(()=>{' + source('shots') + '\nMEDIA.shots=MEDIA_SHOTS;})()');
  // The director resolves a legacy cine request on the next frame.
  // Submit the whole pose at once, before it reads that request.
  await p.eval(`MEDIA.A.applyHold = function() {
    if (!this._hold?.pos || !this.g) return
    const {pos,at,fov} = this._hold, V = this.THREE.Vector3
    this.g.cam.cine = {from:new V(...pos), at:new V(...at), fov, cut:true}
  }; true`);
  const status = await p.eval('MEDIA.start("golden/camp","p",{fast:true,real:3}); MEDIA.done', 240000);
  if (status !== 'done') throw Error(await p.eval('MEDIA.error'));
  console.log(await p.eval('[innerWidth,innerHeight,devicePixelRatio,MEDIA.A.g.gfx.tier.name]'));
  const shot = async (name) => writeFileSync('.shots/' + tag + '-' + name + '.jpg', await p.shot(402, 874, 0.75, 94));
  await shot('narrows');
  for (const [name, pos, at, park] of [
    ['narrows-far', [353, 26, 206], [387, 21, 191], [376, 18, 196]],
    ['bend', [257, 21, 246], [267, 19, 270], [261, 18, 254]],
    ['bend-far', [248, 25, 231], [265, 19, 269], [261, 18, 254]],
    ['rock', [130, 23, 355], [131, 20, 378], [133, 19, 364]],
    ['rock-far', [124, 27, 335], [131, 20, 378], [133, 19, 364]],
    ['path', [372.5, 19.8, 194], [379, 18.8, 192], [376, 18, 196]],
  ]) {
    await p.eval(
      `(async()=>{
      const [x,y,z]=${JSON.stringify(park)}, at=${JSON.stringify(at)}
      MEDIA.A.place(x,z,Math.atan2(at[0]-x,at[2]-z),y)
      MEDIA.cam({pos:${JSON.stringify(pos)},at,fov:55})
      await MEDIA.step(16)
      return true
    })()`,
      90000,
    );
    await shot(name);
  }
} finally {
  p.close();
  await closeSession(session);
}
