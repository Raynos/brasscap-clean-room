// Run against a production build. Only the temporary Chrome profile gets a save.
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { BASE, launch, sleep } from './lib/chrome.mjs';

const server = await preview({ preview: { host: '127.0.0.1', port: Number(new URL(BASE).port), strictPort: true } });
try {
  const browser = await launch();
  try {
    for (const mode of ['held', 'touch', 'mouse', 'deliberate']) {
      const page = await browser.page({
        screen: mode === 'touch' ? 'phone' : 'desktop', clock: false,
        before: `localStorage.setItem('brasscap.save.v2', JSON.stringify({v:3,world:'old',level:6,money:137,equipped:{},bags:[],flags:{},quests:{}}))`,
      });
      const fresh = "document.querySelector('[data-front=new]')";
      const state = () => page.eval(`document.querySelector('.picked') ? 'answered'
        : document.querySelector('.title-screen')?.dataset.page === 'who' ? 'who'
        : document.querySelector('[data-front=new]').textContent.includes('old save') ? 'warning' : 'title'`);
      const key = (type, repeat = false, space = false) => page.send('Input.dispatchKeyEvent', {
        type, key: space ? ' ' : 'Enter', code: space ? 'Space' : 'Enter',
        windowsVirtualKeyCode: space ? 32 : 13, autoRepeat: repeat,
        text: type === 'keyUp' ? '' : space ? ' ' : '\r',
      });
      const enter = async () => { await key('keyDown'); await key('keyUp'); };
      await page.nav();
      for (let n = 0; n < 300; n++) {
        await sleep(50);
        try { if (await page.eval("!!document.querySelector('[data-front=continue]')")) break; } catch { /* navigating */ }
      }
      assert.ok(await page.eval("!!document.querySelector('[data-front=continue]')"), 'existing save');
      await page.eval(fresh + '.focus()');
      if (mode === 'held') {
        await key('keyDown');
        assert.equal(await state(), 'warning');
        await sleep(550);
        await key('keyDown', true);
        await sleep(50);
        await key('keyDown', true);
        await key('keyUp');
        assert.equal(await state(), 'warning', 'held Enter');
        await key('keyDown', true, true);
        await key('keyUp', false, true);
        assert.equal(await state(), 'warning', 'repeated Space');
      } else if (mode === 'deliberate') {
        await enter();
        assert.equal(await state(), 'warning');
        await sleep(600);
        await enter();
        assert.equal(await state(), 'who');
        await enter();
        assert.equal(await state(), 'answered');
      } else {
        await page.press(fresh, mode);
        await sleep(80);
        assert.equal(await page.eval(`getComputedStyle(${fresh}).opacity`), '1');
        await page.press(fresh, mode, 3000);
        assert.equal(await state(), 'warning', mode + ' double tap');
        if (mode === 'mouse') {
          const point = await page.eval(`(() => { const {x,y,width,height} = ${fresh}.getBoundingClientRect();
            return { x:x+width/2, y:y+height/2, button:'left', clickCount:1 }; })()`);
          await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point });
          await sleep(500);
          await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point });
          assert.equal(await state(), 'warning', 'press began too early');
        } else await sleep(500);
        await page.press(fresh, mode, 3000);
        assert.equal(await state(), 'who');
      }
      await page.close();
      console.log(mode, 'passed');
    }
  } finally { await browser.close(); }
} finally { await server.close(); }
