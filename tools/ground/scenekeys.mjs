// In the middle of a held scene, can any key, pad button or button on the
// screen open a panel, stop the scene for good, or hand play back early?
//
//   node tools/ground/scenekeys.mjs [desktop|phone] [folder for pictures]
//
// The Count is started, and every panel action is asked for in each way a
// player has: its keys (real key events), the pad's buttons (a pad put in the
// page), the HUD's own buttons, and a call from code. None may open anything
// or stop the clock. Then the scene's own pause: Escape and START open the
// menu, it can be seen, the scene waits; closed, the scene goes on and play is
// still the scene's. Last the skip, after which play is the player's again.
// Ends 1 if any of it fails.
import { mkdirSync } from 'node:fs';
import { open, sleep } from './page.mjs';

const screen = process.argv[2] ?? 'desktop';
const out = process.argv[3];
if (out) mkdirSync(out, { recursive: true });
const PAD = `(() => { const b = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })); window.__pad = { id: 'check', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: b }; navigator.getGamepads = () => [window.__pad]; })()`;
const p = await open({ screen, query: 'play&opening=none', init: PAD });
const bad = [];
const say = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) bad.push(text);
};
const state = async () => JSON.parse(await p.eval(`JSON.stringify((() => { const g = __bc.game, r = document.querySelector('#ui > .pn'); const s = r && getComputedStyle(r); return { panel: g.rpg.panels.current, open: g.rpg.panels.isOpen, paused: g.paused, scene: g.story.director.scene?.id ?? null, t: g.story.director.t, play: __bc.input.enabled, seen: !!r && r.classList.contains('open') && +s.opacity > 0.9 && s.visibility !== 'hidden' && +s.zIndex > +getComputedStyle(document.getElementById('story')).zIndex, nav: getComputedStyle(document.querySelector('.pn-nav')).display !== 'none' }; })())`));
const VK = { KeyM: 77, KeyB: 66, KeyI: 73, KeyJ: 74, KeyK: 75, KeyL: 76, Escape: 27, Space: 32, Enter: 13 };
const down = (code) => p.P.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key: code === 'Space' ? ' ' : code.replace('Key', '').toLowerCase(), windowsVirtualKeyCode: VK[code] });
const up = (code) => p.P.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code === 'Space' ? ' ' : code.replace('Key', '').toLowerCase(), windowsVirtualKeyCode: VK[code] });
const key = async (code) => { await down(code); await sleep(120); await up(code); await sleep(250); };
const pad = async (i) => { await p.eval(`(() => { const b = __pad.buttons[${i}]; b.pressed = true; b.value = 1; })()`); await sleep(160); await p.eval(`(() => { const b = __pad.buttons[${i}]; b.pressed = false; b.value = 0; })()`); await sleep(250); };

await p.wait(2500);
// (in play, first: each of them does open its panel, or this check checks nothing)
for (const [code, name] of [['KeyM', 'map'], ['KeyB', 'bags'], ['KeyI', 'bags'], ['KeyJ', 'quests'], ['KeyK', 'character'], ['KeyL', 'chat'], ['Escape', 'pause']]) {
  await key(code);
  const s = await state();
  say(s.panel === name && s.paused, `in play, ${code} opens the ${name}`);
  await key('Escape');
  const c = await state();
  say(!c.open && !c.paused && c.play, `in play, Escape closes it and play goes on`);
}

const began = await p.eval(`__bc.game.story.play('count')`);
await p.wait(900);
let was = await state();
say(began && was.scene === 'count' && !was.play && !was.paused, 'the Count is on and holds the input');
const quiet = async (how) => {
  const s = await state();
  say(!s.open && !s.paused && !s.play && s.scene === 'count' && s.t > was.t, `${how}: nothing opens, the scene goes on (${s.t.toFixed(1)} s${s.panel ? `, ${s.panel} is up` : ''})`);
  was = s;
  if (s.open) await p.eval('__bc.game.rpg.panels.close()');
};
for (const code of ['KeyM', 'KeyB', 'KeyI', 'KeyJ', 'KeyK', 'KeyL']) { await key(code); await quiet(`key ${code}`); }
await pad(8);
await quiet('pad SELECT');
for (const a of ['map', 'bags', 'quests', 'character', 'chat']) {
  await p.eval(`__bc.input.inject.tap('${a}')`);
  await sleep(250);
  await quiet(`a button bound to ${a}`);
  await p.eval(`__bc.game.rpg.panels.open('${a}')`);
  await sleep(200);
  await quiet(`a call for ${a}`);
}
// (every button the HUD has, by a real pointer event on it, though the scene hides them)
await p.eval(`(() => { for (const e of document.querySelectorAll('#ui .menu .btn, #ui .menu button, #ui .mini, #ui .actions .btn, #ui .plate')) for (const t of ['pointerdown', 'pointerup']) e.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', isPrimary: true })); })()`);
await sleep(400);
{
  // (one of them is the pause button, and may pause)
  const s = await state();
  say(s.panel === null || s.panel === 'pause', `every button of the HUD at once: ${s.panel ?? 'nothing'} opens`);
  if (s.open) await key('Escape');
  await sleep(200);
  was = await state();
}

for (const [how, press] of [['Escape', () => key('Escape')], ['pad START', () => pad(9)]]) {
  await press();
  const s = await state();
  if (out) await p.save(`${out}/scene-pause-${how.replace(' ', '-')}.jpg`);
  say(s.panel === 'pause' && s.paused && s.seen, `${how}: the pause menu, and it can be seen`);
  say(!s.nav, `${how}: with no way from it to the other panels`);
  for (const code of ['KeyM', 'KeyJ']) {
    await key(code);
    say((await state()).panel === 'pause', `${how}, then ${code}: still the pause menu`);
  }
  await sleep(700);
  const w = await state();
  say(Math.abs(w.t - s.t) < 1e-6, `${how}: the scene waits`);
  await press();
  await sleep(300);
  const b = await state();
  say(!b.open && !b.paused && !b.play && b.scene === 'count' && b.t > w.t, `${how} again: the scene goes on, and play is still the scene's`);
}

// the skip: to the one tap, the tap, and out
await down('Space');
await sleep(1500);
await up('Space');
await sleep(300);
const w = await state();
await key('Space');
let end = await state();
// (the tap is his "Here.", and the scene has three seconds yet)
for (let i = 0; i < 40 && (end.scene || !end.play); i++) { await sleep(300); end = await state(); }
say(w.scene === 'count' && !end.scene && end.play && !end.paused, `held Space skips to the tap (${w.t.toFixed(1)} s), the tap ends it, and play is his again${end.play ? '' : ': ' + JSON.stringify(end)}`);
for (const l of new Set(p.lines)) console.log(`  console: ${l.split('\n')[0].slice(0, 160)}`);
await p.close();
console.log(bad.length ? `${bad.length} failed` : 'all well');
process.exit(bad.length ? 1 : 0);
