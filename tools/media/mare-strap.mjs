// Run with Vite on 5312. Usage: nice -n 15 node tools/media/mare-strap.mjs [proof.jpg]
// Replays the walk that flashed on the courier's satchel strap, including
// a paused render of frame 96. The peak is the least of R,G,B, so neither
// the red cloth nor a gold highlight alone counts as a white flash.
import { writeFileSync } from 'node:fs';
import { browserUrlAsync, closeSession, connect } from './cdp.mjs';

async function ride() {
  const frame = () => new Promise(requestAnimationFrame);
  while (!(window.__bc?.game?.frames > 22)) await frame();
  const g = window.__bc.game,
    h = g.horse,
    p = g.player,
    s = h.body;
  const game = document.querySelector('#game');
  if (innerWidth !== 402 || innerHeight !== 874 || devicePixelRatio !== 3 || g.gfx.stat.tier !== 'phone')
    throw Error('Expected a simulated 402 × 874 phone at 3×');
  h.warp(p.pos.x, p.pos.y, p.pos.z + 1.6, -0.37);
  h.sit();
  const update = s.update.bind(s);
  let phase = 0;
  s.update = (dt) => {
    s.speed = 1.9;
    s.stride = phase - (dt * 1.9) / 1.75;
    update(dt);
  };
  for (let n = 0; n < 45; n++) {
    g.cam.yaw = h.yaw;
    g.cam.pitch = -0.12;
    await frame();
  }
  const wear = [];
  p.human.root.traverseVisible((o) => {
    if (o.isMesh && o.name.includes('wear')) wear.push(o.name);
  });
  if (!wear.length || !h.mounted) throw Error('No mounted courier with a visible coat');
  const crop = document.createElement('canvas'),
    film = document.createElement('canvas');
  crop.width = crop.height = 100;
  film.width = 900;
  film.height = 300;
  const c = crop.getContext('2d', { willReadFrequently: true }),
    proof = film.getContext('2d');
  const render = g.gfx.render.bind(g.gfx);
  let n = 0,
    peak = -1,
    worst = -1,
    walk,
    paused;
  g.gfx.render = (dt, now) => {
    render(dt, now);
    const w = game.width,
      h = game.height;
    // Same crop and sampling as the original triangle bisection.
    c.drawImage(game, w * 0.34, h * 0.486, w * 0.22, w * 0.22, 0, 0, 100, 100);
    const a = c.getImageData(0, 0, 100, 100).data;
    let white = 0;
    for (let j = 2701 * 4; j < 6900 * 4; j += 4) white = Math.max(white, Math.min(a[j], a[j + 1], a[j + 2]));
    const save = (x) => proof.drawImage(game, w * 0.34, h * 0.486, w * 0.22, w * 0.22, x, 0, 300, 300);
    if (white > peak) {
      peak = white;
      worst = n;
      save(600);
    }
    if (n === 96) {
      walk = { white, phase, yaw: g.cam.yaw };
      save(0);
      g.paused = true;
    } else if (n === 97) {
      paused = { white, phase, yaw: g.cam.yaw };
      save(300);
      g.paused = false;
    }
    n++;
  };
  for (let k = 0; k < 520; k++) {
    if (!g.paused) {
      phase = 0.875 + 0.14 * Math.sin(0.17 * k);
      g.cam.yaw = h.yaw + 0.076 * Math.sin(0.077 * k);
    }
    await frame();
  }
  return { wear, n, peak, worst, walk, paused, jpg: film.toDataURL('image/jpeg', 0.94).split(',')[1] };
}

const session = 'mare-strap-' + process.pid;
Object.assign(process.env, {
  AGENT_BROWSER_HEADED: 'false',
  AGENT_BROWSER_ARGS: '--mute-audio',
  AGENT_BROWSER_IDLE_TIMEOUT_MS: '1800000',
});
let page;
try {
  page = await connect(await browserUrlAsync(session));
  await page.viewport(402, 874, 3);
  await page.open('http://127.0.0.1:5312/?horse&peace&tier=phone&touch&poi=north_trailhead&rear');
  const { jpg, ...result } = await page.eval('(' + ride.toString() + ')()');
  if (process.argv[2]) writeFileSync(process.argv[2], Buffer.from(jpg, 'base64'));
  console.log('Simulated rear walk', result);
  if (result.n !== 520 || !result.paused || Math.abs(result.walk.phase - 0.79456500562) > 1e-6) throw Error('Incomplete replay of the walk');
  if (result.peak > 225) throw Error('White flash in the strap crop');
} finally {
  page?.close();
  await closeSession(session);
}
