// Production build, a fresh simulated phone. Hold a real touch over the ledger.
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { BASE, launch } from './lib/chrome.mjs';

const server = await preview({ preview: { host: '127.0.0.1', port: Number(new URL(BASE).port), strictPort: true } });
try {
  const browser = await launch();
  try {
    const page = await browser.page({ screen: 'phone' });
    await page.open('play&opening=none&tier=phone&peace');
    const started = await page.eval(`(() => {
      const g = __bc.game;
      g.state.setFlag('name', 'Robin');
      if (!g.story.play('ledger')) return false;
      g.story.director.update(3, g.gfx.camera.aspect);
      return true;
    })()`);
    assert.ok(started);
    await page.step(240, 240);
    await page.shot('.shots/checks/ledger-skip.jpg', { px: 1 });
    const [x, y, hit, name] = await page.eval(`(() => {
      const b = document.querySelector('#story .skip'), r = b.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      return [x, y, b.contains(document.elementFromPoint(x, y)), document.querySelector('.sold em')?.textContent];
    })()`);
    assert.equal(name, 'Robin');
    assert.ok(hit, 'the page covers Hold to skip');
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await page.step(52, 52);
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const after = await page.eval(`(() => {
      const s = __bc.game.story;
      return [s.name, s.director.last?.why, s.seen('ledger'), s.page.sheetUp, __bc.input.heldBy('scene')];
    })()`);
    assert.deepEqual(after, ['Robin', 'skip', true, false, false]);
    assert.equal(await page.eval(`(__bc.game.rpg.saveNow(), JSON.parse(localStorage.getItem('brasscap.save.v2')).flags.name)`), 'Robin');
    console.log('simulated phone, 1x CPU, ledger', after);
  } finally { await browser.close(); }
} finally { await server.close(); }
