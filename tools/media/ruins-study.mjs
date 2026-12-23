// Reproduce the kit studies on the same late save, in the actual game.
// node tools/media/ruins-study.mjs perdition before phone [view ...]
import { browserUrlAsync, connect, closeSession } from './cdp.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [site, tag, tier = 'phone', ...wanted] = process.argv.slice(2);
const phone = tier === 'phone';
const w = phone ? 402 : 1440,
  h = phone ? 874 : 900;
const session = 'ruins-' + process.pid;
const source = (name) => readFileSync('tools/media/' + name + '.js', 'utf8');
process.env.AGENT_BROWSER_IDLE_TIMEOUT = '1800000';
process.env.AGENT_BROWSER_ARGS = '--mute-audio,--enable-unsafe-webgpu';
mkdirSync('.shots', { recursive: true });
// Local to Brasscap Halt, +z along the track, floor at 1.15.
const halt = (x, y, z) => [266.70278 + 0.718947*x - 0.695065*z, 20.6 + y, 208.81824 + 0.695065*x + 0.718947*z];
const lenses = {
  halt: [
    ['painting', halt(11.6, 2.58, 13.4), halt(-6.6, 2.32, 0), halt(-3.3, 1.25, -5.9), 75, 39],
    ['bank', halt(15.6, 2.65, 13.6), halt(-6.3, 2.49, 0), halt(-3.3, 1.25, -5.9), 72, 41],
    ['cross', halt(10.75, 2.52, 11), halt(-7.0, 2.76, -0.6), halt(-3.3, 1.25, -5.9), 68, 41],
    ['steps', halt(6.8, 2.4, 9.2), halt(-7, 2.63, -0.7), halt(-3.3, 1.25, -5.9), 78, 48],
    ['platform', halt(-2.36, 2.76, 5.3), halt(-7.3, 2.95, -0.8), halt(-3.3, 1.25, -5.9), 76, 54],
    ['porch', halt(-2.25, 2.76, 1.2), halt(-8, 2.95, -0.8), halt(-3.3, 1.25, -5.9), 89, 67],
    ['ticket', halt(-3.4, 2.76, -7.7), halt(-6.85, 2.95, -0.9), halt(-2.8, 1.25, 5.9), 78, 61],
    ['hollow', halt(5.1, 1.28, 9.1), halt(2.8, -0.14, 7.24), halt(-3.3, 1.25, -5.9), 76, 54],
    ['grade', halt(4.0, 1.34, 11.1), halt(2.6, 0.36, 4.1), halt(-3.3, 1.25, -5.9), 80, 59],
    ['bench', halt(-3.05, 2.76, 4.15), halt(-6.31, 3.12, 2.81), halt(-5.5, 1.25, -1.75), 82, 60],
    ['turn', halt(-4.18, 2.76, -1.05), halt(-5.68, 3.13, -8.1), halt(-4.1, 1.25, 4.7), 75, 53],
    ['gable', halt(-5.36, 2.76, -7.67), halt(-13.85, 2.62, -7.61), halt(-4.1, 1.25, 4.7), 74, 54],
    ['landing', halt(-13.45, 2.76, -7.75), [258, 23.74, 188.9], halt(-4.1, 1.25, 4.7), 78, 55],
    ['stairs', halt(-15.91, 2.63, -6.2), [258, 23.74, 188.9], halt(-4.1, 1.25, 4.7), 76, 54],
    ['cart', [258.68, 22.25, 217.31], [256.02, 22.32, 215.43], [261, 22, 210], 85, 45],
    ['tyres', [257.38, 21.91, 217.5], [256.02, 22.05, 215.43], [261, 22, 210], 92, 52],
    ['wheels', [253.55, 22.18, 214.04], [256.02, 22.15, 215.43], [261, 22, 210], 108, 56],
  ],
  perdition: [
    ['street', [197, 128, 279], [165, 125, 282], [185, 122.8, 279], 67, 55],
    ['pier', [188, 130, 283.4], [172.5, 128, 294], [172, 124, 282.6], 84, 50],
    ['bell', [178.7, 128.8, 287.3], [172.5, 130.2, 291.1], [172, 124, 282.6], 80, 61],
    ['deck', [173.6, 128.5, 288.1], [172.5, 126, 294], [172, 124, 282.6], 78, 59],
    ['jail', [181.6, 125.6, 282.1], [185, 124.6, 275.4], [181.8, 123, 279], 91, 56],
    ['chapel', [173.2, 127.2, 279.4], [160.8, 129.2, 276.3], [175, 123, 280], 81, 63],
    ['well', [191.5, 124.6, 281.9], [188.6, 123, 279.5], [183, 123, 279], 86, 53],
    ['rim', [189.75, 124.53, 283.95], [188.6, 123.86, 279.5], [192, 123, 283], 74, 49],
    ['keys', [166.5, 123.72, 288.4], [167.2, 122.96, 290.9], [164, 124, 283], 84, 55],
    ['shacks', [171.7, 126, 281], [168.6, 126, 274.2], [178, 123, 280], 87, 56],
  ],
  'mother-lode': [
    ['entrance', [398, 10, 408], [388, 12, 450], [394, 7.7, 417], 66, 55],
    ['drill', [399, 10.1, 426], [407.3, 11, 435.2], [395, 7.2, 420], 75, 52],
    ['seam', [402.03, 10.4, 427.6], [404.8, 10.9, 433.2], [395, 7.2, 420], 82, 58],
    ['bit', [400.7, 9.9, 432], [404.85, 10, 433.6], [395, 7.2, 420], 86, 62],
    ['approach', [401.32, 8.57, 427.6], [402.87, 8.58, 431.82], [395, 7.2, 420], 79, 54],
    ['steel', [400.88, 8.79, 432.34], [402.97, 8.34, 431.83], [395, 7.2, 420], 69, 49],
    ['bank', [399.27, 12.25, 429.4], [403.4, 9.32, 432.7], [395, 7.2, 420], 91, 57],
    ['assay', [405.9, 9.58, 427.42], [407.18, 8.02, 425.59], [399, 7.2, 421], 91, 57],
    ['samples', [406.23, 8.82, 425.28], [406.99, 8.095, 425.27], [399, 7.2, 421], 74, 52],
    ['spoil', [400.58, 7.43, 430.35], [401.44, 6.83, 431.85], [395, 7.2, 420], 79, 58],
    ['points', [391.42, 8.4, 411.14], [392.23, 7.98, 408.42], [393, 7.2, 421], 67, 53],
    ['bristles', [406.1, 12.15, 430.13], [408.21, 11.93, 431.74], [395, 7.2, 420], 78, 57],
    ['fan', [381.74, 7.87, 416.02], [380.06, 7.45, 415.74], [393, 7.2, 421], 65, 50],
    ['spear', [380.56, 7.24, 420.53], [378.66, 6.66, 420.04], [393, 7.2, 421], 66, 52],
    ['sprout', [403.06, 6.74, 428.4], [404.37, 6.28, 428.53], [395, 7.2, 420], 64, 49],
    ['bars', [383.89, 8.42, 430.19], [382.9, 8, 431.7], [393, 7.2, 421], 66, 50],
    ['table', [405.9, 9.21, 426.5], [407.2, 8.12, 425.65], [399, 7.2, 421], 68, 55],
    ['stands', [386, 9.1, 417], [379.2, 10.5, 414.4], [393, 7.2, 421], 75, 57],
    ['back', [385.2, 9.7, 429], [382.6, 8.25, 431.8], [393, 7.2, 421], 76, 55],
  ],
};
if (!lenses[site]) throw Error('Use halt, perdition or mother-lode');
const p = await connect(await browserUrlAsync(session));
try {
  p.on(({ method, params }) => {
    if (method === 'Runtime.exceptionThrown') console.error('Page exception', params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    if (method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(params.type))
      console.error(params.type, ...params.args.map(a => a.value ?? a.description));
  });
  await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: phone ? 3 : 1, mobile: phone });
  await p.initScript('window.__MEDIA_OPTS={touch:' + phone + ',virtualNow:true};' + source('init'));
  await p.open('http://127.0.0.1:5315/?media&opening=none&tier=' + tier + (phone ? '&touch' : ''));
  await p.eval(source('runner') + '\n' + source('adapter') + '\n(()=>{' + source('shots') + '\nMEDIA.shots=MEDIA_SHOTS;})()');
  // The director resolves a legacy cine request on the next frame.
  // Submit the whole pose at once, before it reads that request.
  await p.eval(`MEDIA.A.applyHold = function() {
    if (!this._hold?.pos || !this.g) return
    const {pos,at,fov} = this._hold, V = this.THREE.Vector3
    this.g.cam.cine = {from:new V(...pos), at:new V(...at), fov, cut:true}
  }; true`);
  const shot = (site === 'halt' ? 'zone/' : 'golden/') + site;
  const status = await p.eval('MEDIA.start("' + shot + '","' + (phone ? 'p' : 'd') + '",{fast:true,real:3}); MEDIA.done', 240000);
  if (status !== 'done') throw Error(await p.eval('MEDIA.error'));
  console.log(await p.eval('[innerWidth,innerHeight,devicePixelRatio,MEDIA.A.g.gfx.tier.name]'));
  // Let the Halt's chapter card clear before looking under the cart.
  if (site === 'halt') await p.eval('MEDIA.A.trailer.hud(false); MEDIA.step(218)', 90000);
  for (const [name, eye, at, park, narrow, wide] of lenses[site]) {
    if (wanted.length && !wanted.includes(name)) continue;
    // At arm's length keep the sight line but focus just short of the object.
    // A focus behind the face asks the lens to cut a hole through it.
    const focus = ['bit', 'bank', 'approach', 'steel', 'samples', 'spoil', 'bars', 'cart', 'tyres', 'wheels'].includes(name) ? at.map((a, i) => eye[i] + 0.52 * (a - eye[i])) : at;
    const view = [eye, focus, park, phone ? narrow : wide];
    console.log(name, await p.eval('(' + take.toString() + ')(' + JSON.stringify(view) + ')', 90000));
    writeFileSync('.shots/' + [site, tag, tier, name].join('-') + '.jpg', await p.shot(w, h, phone ? 0.75 : 1, 94));
  }
} finally {
  p.close();
  await closeSession(session);
}

async function take([eye, aim, [x, y, z], fov]) {
  const A = MEDIA.A,
    g = A.g,
    V = A.THREE.Vector3;
  const from = new V(...eye),
    at = new V(...aim);
  A.god(true);
  A.clear();
  A.marks(false);
  A.place(x, z, Math.atan2(at.x - x, at.z - z), y);
  MEDIA.cam({ pos: eye, at: aim, fov });
  g.titleCam = (_, c) => {
    c.position.copy(from);
    c.lookAt(at);
    c.fov = fov;
    c.updateProjectionMatrix();
    return at;
  };
  await MEDIA.step(36);
  if (g.gfx.camera.position.distanceTo(from) > 0.01) throw Error('lens moved');
  const { drawCalls, triangles } = g.gfx.renderer.info.render;
  const packs = g.world.dresser.packs;
  const levels = packs.placed.filter((p) => ['perdition', 'silver', 'halt'].includes(p.def.pack) && p.lod >= 0).map((p) => p.name + '/' + p.lod);
  return { drawCalls, triangles, packs: packs.stat, levels };
}
