// With Vite on 5313 and one muted agent-browser session. The isolated
// title harness never installs the render base or opens a real save.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { browserUrl, connect } from '../media/cdp.mjs';

const p = await connect(browserUrl(process.env.AGENT_BROWSER_SESSION));
const base = 'http://127.0.0.1:5313/tools/scenes/title.html?';
const views = [
  ['phone',402,874,3], ['side',874,402,3], ['desk',1440,900,1],
  ['short',375,553,3], ['narrow',667,375,3],
];
const prints = "performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname).filter(n=>n.startsWith('/title/'))";
const press = async selector => p.eval(`document.querySelector('${selector}').click();1`);
const ready = `(async()=>{
  await document.fonts.ready;
  await Promise.all([...document.querySelectorAll('.title-screen img')].map(i=>i.decode()));
  return [...document.querySelectorAll('[data-drifter] img')].map(i=>[i.naturalWidth,i.naturalHeight]);
})()`;
const layout = `(()=>{
  const boxes = [...document.querySelectorAll('.title-screen h2,.ts-who button,.ts-back')];
  const issues = [];
  for (const [i,node] of boxes.entries()) {
    const a = node.getBoundingClientRect();
    if (a.left < 0 || a.top < 0 || a.bottom > innerHeight || a.right > innerWidth || !a.width) issues.push([i,'bounds',a.toJSON()]);
    if (node.tagName === 'BUTTON' && (a.width<48 || a.height<48)) issues.push([i,'small']);
    for (const other of boxes.slice(i+1)) {
      const b = other.getBoundingClientRect();
      if (b.left<a.right && b.right>a.left && b.top<a.bottom && b.bottom>a.top) issues.push([i,'overlap']);
    }
    for (const text of node.querySelectorAll('.ts-caption b,.ts-caption span')) {
      const range = document.createRange();
      range.selectNodeContents(text);
      const r = range.getBoundingClientRect();
      if (r.left<a.left || r.top<a.top || r.right>a.right || r.bottom>a.bottom || parseFloat(getComputedStyle(text).fontSize)<15)
        issues.push([i,'type',r.toJSON()]);
    }
  }
  return issues;
})()`;

mkdirSync('.shots',{recursive:true});
try {
  for (const style of ['cabinet','tintype','cameo']) {
    for (const [view,w,h,d] of views) {
      const label = style+'-'+view;
      await p.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:d,mobile:d>1});
      await p.open(base + 'cards=' + style + (d>1 ? '&touch' : ''));
      assert.deepEqual(await p.eval(prints), [], label);
      await press('[data-front=new]');
      assert.deepEqual(await p.eval(ready),Array(3).fill([480,600]),label);
      assert.equal(await p.eval("document.activeElement.dataset.drifter"), '0');
      assert.deepEqual(await p.eval(layout),[],label);
      if (!['short','narrow'].includes(view)) {
        writeFileSync('.shots/choose-'+label+'.jpg',await p.shot(w,h,d>1?2/d:1,90));
      }
      await press('[data-front=back]');
      assert.deepEqual(await p.eval('window.said'),['who','title']);
      await press('[data-front=new]');
      assert.equal((await p.eval(prints)).length,3,label);
      const id = ['cabinet','tintype','cameo'].indexOf(style);
      if (view==='desk') {
        await p.send('Input.dispatchKeyEvent',{type:'keyDown',code:'Digit'+(id+1),key:String(id+1)});
        await p.send('Input.dispatchKeyEvent',{type:'keyUp',code:'Digit'+(id+1),key:String(id+1)});
      } else await press('[data-drifter="'+id+'"] img');
      assert.deepEqual(await p.eval('window.said.at(-1)'),{what:'new',drifter:id},label);
      console.log(label,'ok');
    }
  }
  await p.open(base + 'save');
  await press('[data-front=continue]');
  assert.deepEqual(await p.eval(prints),[]);
  assert.deepEqual(await p.eval('window.said.at(-1)'),{what:'continue'});
  assert.deepEqual(await p.eval("performance.getEntriesByType('resource').filter(r=>/three|rapier|\\/src\\/(game|story|world|render|physics|chars)/.test(r.name)).map(r=>r.name)"),[]);
} finally { p.close(); }
