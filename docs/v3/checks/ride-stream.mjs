// Production build, JUDGE_URL set to the lane's own unused port. Exercise
// real train motion and scene state with individual responses held back.
// The simulated clock is for the late-delivery check, never for timings.
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { BASE, launch, sleep } from './lib/chrome.mjs';

function delay() {
  const fetchNow = window.fetch.bind(window);
  const gates = {};
  const requested = [];
  window.delivery = { gates, requested };
  window.fetch = async (...args) => {
    const path = String(args[0]).split('/').pop();
    requested.push(path);
    if (['track.bin.gz.bin', 'country.bin.gz.bin', 'locks.detail.bin', 'drifter-h-color.detail.bin', 'drifter-h-detail.detail.bin', 'tin-hand.detail.gang'].includes(path)) {
      await new Promise(resolve => { gates[path.split('.')[0]] = resolve; });
    }
    return fetchNow(...args);
  };
}

const url = new URL(BASE);
const server = await preview({ preview: { host: url.hostname, port: Number(url.port), strictPort: true } });
let browser;
try {
  browser = await launch();
  const p = await browser.page({ screen: 'phone', before: '(' + delay + ')()' });
  await p.nav('');
  await p.press("document.querySelector('[data-front=new]')", 'New game');
  await sleep(250);
  await p.press("document.querySelector('[data-drifter=\"0\"]')", 'the drifter');
  await p.ready();
  const inspect = (doFirst = '') => p.eval(`(() => {
    const g = __bc.game, s = g.story, d = delivery;
    ${doFirst}
    return {
      foes: Object.keys(s.opening.fighters[0]?.body.human.gang?.info.foes ?? {}),
      pictures: [g.player.human.file.color, g.player.human.file.detail, g.player.human.file.locks].map(t => t.image.width),
      hair: g.player.human.file.locks.image.width,
      material: g.player.human.mats.hair.locks.value.image.width,
      train: g.train.s, length: g.train.path.length, speed: g.train.speed,
      roof: s.opening.on, scene: s.director.scene?.id, paused: g.paused,
      cut: document.querySelector('#story .black').style.opacity,
      bank: !!g.state.getFlag('opening:bank'), chunks: g.terrain.chunks.length,
      total: g.terrain.manifest.chunks.length, corridor: g.terrain.manifest.stream.first.length,
      track: !!g.terrain.finishTrack, country: !!g.terrain.finishGround,
      gates: Object.keys(d.gates), detail: d.requested.some(x => x.endsWith('.detail.pack')),
      ride: d.requested.some(x => x.endsWith('.ride.pack')), errors: __jc.errors,
    };
  })()`);
  async function until(ready) {
    for (let i = 0; i < 300; i++) {
      const r = await inspect();
      if (ready(r)) return r;
      await p.step(3, 3);
      await sleep(30);
    }
    throw Error('Delivery stalled: ' + JSON.stringify(await inspect()) + p.lines.slice(-4));
  }
  const first = await inspect();
  assert.ok(first.roof && first.track && first.country && first.ride);
  assert.ok(!first.detail && first.chunks < first.corridor);
  assert.deepEqual(first.gates.sort(), ['drifter-h-color', 'drifter-h-detail', 'locks', 'tin-hand', 'track']);
  assert.deepEqual(first.pictures, [258, 258, 258]);
  assert.deepEqual(first.foes, ['tin_cutthroat']);
  assert.equal(first.hair, first.material);
  await inspect("d.gates.locks(); d.gates['drifter-h-color'](); d.gates['drifter-h-detail'](); d.gates['tin-hand']()");
  const restored = await until(r => r.pictures.every(n => n > 258) && r.foes.includes('tin_gunhand'));
  assert.equal(restored.material, restored.hair);
  assert.deepEqual(restored.pictures, [510, 510, 1020]);
  await p.step(730, 120);
  const waiting = await inspect();
  const metres = (waiting.train - first.train + first.length) % first.length;
  assert.ok(metres > 60 && metres < 130 && waiting.speed > 0 && waiting.speed < first.speed);
  assert.ok(!waiting.paused && !waiting.detail);
  await inspect('d.gates.track()');
  const track = await until(r => !r.track && r.gates.includes('country'));
  assert.ok(track.chunks === first.corridor && track.country && track.detail);
  await p.step(510, 120);
  const back = await inspect();
  assert.ok(back.speed > 12.9 && !back.paused);
  // Exercise the real scene call and skip while the bank is missing.
  assert.equal((await inspect('s.opening.hand()')).scene, 'hand');
  await inspect('s.director.hold(true, 1)');
  await p.step(4, 4);
  const dark = await inspect();
  assert.ok(dark.bank && dark.paused && dark.country && dark.cut === '1');
  await inspect('d.gates.country()');
  const full = await until(r => !r.country && !r.paused);
  assert.equal(full.chunks, full.total);
  await p.step(195, 60);
  const arrived = await inspect();
  assert.equal(arrived.scene, 'river');
  assert.deepEqual(arrived.errors, []);
  assert.deepEqual(p.lines.filter(l => /^(error|thrown|PAGE CRASHED)/.test(l)), []);
  console.log('Simulated phone, 1× CPU, controlled clock', {
    chunks: [first.chunks, track.chunks, full.chunks], metres, speeds: [first.speed, waiting.speed, back.speed],
    heldUnderBlack: dark.cut, scene: arrived.scene, hair: [first.hair, restored.hair], foes: [first.foes.length, restored.foes.length],
  });
} finally {
  await browser?.close();
  await server.close();
}
