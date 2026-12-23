// Native game camera on the simulated phone. Run against Vite on port 5315.
// node tools/media/roof-study.mjs before roof   (or before bess)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { browserUrlAsync, connect, closeSession } from './cdp.mjs';

const [label = 'today', scene = 'roof'] = process.argv.slice(2);
if (!['roof', 'bess'].includes(scene)) throw Error('Expected roof or bess');
const session = 'roof-study-' + process.pid;
const src = name => readFileSync('tools/media/' + name + '.js', 'utf8');
process.env.AGENT_BROWSER_ARGS = '--mute-audio,--enable-unsafe-webgpu';
mkdirSync('.shots', { recursive: true });
const p = await connect(await browserUrlAsync(session));
const errors = [];
p.on(m => {
  if (m.method === 'Runtime.exceptionThrown') {
    const detail = m.params.exceptionDetails;
    errors.push(detail.exception?.description ?? detail.text);
  }
});
try {
  await p.send('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: 3, mobile: true });
  await p.initScript('window.__MEDIA_OPTS={fresh:true,touch:true,virtualNow:true};' + src('init') + ';__media.step=1000/24;');
  const opening = scene === 'roof' ? 'roof' : 'none';
  await p.open('http://127.0.0.1:5315/?media&new&drifter=2&opening=' + opening + '&touch&tier=phone');
  for (let attempt = 0; ; attempt++) {
    try {
      await p.eval(`new Promise((ok,fail)=>{
        let tries=0;
        const timer=setInterval(()=>{
          if(window.__bc?.game?.frames > 4) { clearInterval(timer); ok(true); }
          else if(++tries > 1800) { clearInterval(timer); fail(document.body.innerText.slice(-500)); }
        },300);
      })`, 600000);
      break;
    } catch (err) {
      if (attempt === 2 || !String(err).includes('navigated')) throw err;
    }
  }
  await p.eval(src('adapter') + ';true');
  const setup = await p.eval('(' + ride.toString() + ')(' + JSON.stringify(scene) + ')');
  console.log(setup);
  if (setup[0] !== 'phone' || setup[1] !== 402 || setup[2] !== 874) throw Error('Wrong device');
  // Five-second contact sheets include every frame of play without the
  // DOM. Larger stills also show prompts, combat labels and touch controls.
  let fought = false;
  for (let second = 1; second <= 150; second++) {
    const info = await p.eval('sampleSecond()', 240000);
    const path = '.shots/' + label + '-' + scene + '-' + String(second).padStart(3, '0');
    console.log(second, JSON.stringify(info));
    if (errors.length) throw Error(errors.join('\n'));
    if (info[3] > 0 && info[4] === 3) fought = true;
    if (second % 5 === 0) {
      const jpg = await p.eval("film.toDataURL('image/jpeg',.86).split(',')[1]", 60000);
      writeFileSync(path + '-frames.jpg', Buffer.from(jpg, 'base64'));
    }
    if (second <= 5 || scene === 'bess' || second % 3 === 0 || second % 16 === 2 || [62, 86, 103].includes(second))
      writeFileSync(path + '.jpg', await p.shot(402, 874, 0.67, 88));
    if (scene === 'bess' && second === 15) {
      if (!fought) throw Error('Bess never entered the fight');
      break;
    }
    // Hit stop can shorten the time actually spent on the roof.
    if (scene === 'roof' && second % 5 === 0 && info[0] - setup[7] >= 120) break;
    if (second === 150) throw Error('Opening did not reach two minutes');
  }
} finally {
  p.close();
  await closeSession(session);
}

// Place the rider at fixed marks, then let the simulation run. These are
// repeatable views of a moving train. The real crossings are in gaps.test.ts.
function ride(scene) {
  const A = window.MEDIA_ADAPTER, g = A.g, train = g.train, opening = g.story.opening, clock = window.__media;
  clock.freeze();
  clock.fast = true;
  const film = window.film = document.createElement('canvas');
  film.width = 15 * 76;
  film.height = 8 * 165;
  const ctx = film.getContext('2d'), screen = g.gfx.renderer.domElement;
  const roof = scene === 'roof';
  if (roof && !opening.on) throw Error('Opening not running');
  if (!roof) {
    A.story('mq08', 11, { take: true });
    const Q = g.rpg.quests;
    for (let i = 0; i < 3 && Q.objectiveIndex('mq08') < 3; i++) Q.advance('mq08');
    A.trainAt(60);
  }
  function mark(car, z, x = 0, turn = 0, pitch = -0.19) {
    const v = train.vehicles[car];
    opening.put(v, new A.THREE.Vector3(x, v.model.decks[0].y + 0.06, z));
    g.player.yaw = v.yaw;
    g.cam.yaw = v.yaw + turn;
    g.cam.pitch = pitch;
  }
  const marks = roof ? {
    12: [6, -4.5], 22: [6, -0.7], 28: [5, -3.7], 37: [5, 2.3],
    46: [4, -4.7], 56: [4, -1.6], 66: [4, 3.4], 74: [3, -4.6],
    84: [3, -0.1], 94: [2, -4], 104: [2, 1.2], 114: [2, 3.9],
  } : {
    0: [2, 3.5, 0, 0, -0.28], 2: [1, -2.3, -0.15, 0, -0.22],
    6: [1, -1.85, 0.45, -0.23, -0.23], 10: [1, -1.48, -0.73, 0.35, -0.17],
    13: [1, -2.4, 0.75, -0.35, -0.24],
  };
  let f = 0;
  clock.pre = () => {
    const s = f / 24;
    if (marks[s]) mark(...marks[s]);
    if (!roof) {
      g.state.save.hp = g.state.maxHp;
      if (f === 3) g.combat.setStance('melee');
      if (f > 64 && f % 24 === 15) A.tap('attack');
    } else if (f % 36 === 16 && s > 10) A.tap('attack');
  };
  window.sampleSecond = () => new Promise((resolve, reject) => {
    clock.post = () => {
      try {
        const i = f % 120;
        ctx.drawImage(screen, (i % 15) * 76, Math.floor(i / 15) * 165, 76, 165);
        f++;
        if (f % 24 === 0) {
          clock.freeze();
          resolve([opening.t.toFixed(2), train.vehicles.indexOf(train.riding), Math.round(train.s),
            g.trainFight.bess?.hp, g.rpg.quests.objectiveIndex('mq08'), g.paused]);
        }
      } catch (e) {
        clock.freeze();
        reject(String(e));
      }
    };
    clock.thaw();
  });
  return [g.gfx.tier.name, innerWidth, innerHeight, devicePixelRatio, screen.width, screen.height, opening.on, opening.t];
}
