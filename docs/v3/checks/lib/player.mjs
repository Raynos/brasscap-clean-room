// A player's hands on a page of lib/chrome.mjs, on the frame clock: keys, mouse
// and thumbs as the browser itself would deliver them. Nothing here touches the
// game's own objects.
const KEYS = { Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], ShiftLeft: ['Shift', 16], AltLeft: ['Alt', 18], Tab: ['Tab', 9] };
const keyOf = (code) => KEYS[code] ?? (code.startsWith('Key') ? [code[3].toLowerCase(), code.charCodeAt(3)] : code.startsWith('Digit') ? [code[5], code.charCodeAt(5)] : [code, 0]);

export function hands(P, o = {}) {
  const st = { x: P.w / 2, y: P.h / 2, touches: new Map(), draw: o.draw ?? 2, secs: 0 };
  const s = P.send;
  const H = {
    st,
    /** game seconds go by */
    async run(secs) { await P.step(Math.max(1, Math.round(secs * 60)), st.draw); st.secs += secs; },
    // ---- keyboard and mouse
    async down(code) { const [key, vk] = keyOf(code); await s('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key, windowsVirtualKeyCode: vk }); },
    async up(code) { const [key, vk] = keyOf(code); await s('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk }); },
    async key(code, secs = 0.08) { await H.down(code); await H.run(secs); await H.up(code); await H.run(1 / 60); },
    /** the mouse, moved by pixels over a time, as a hand does it */
    async mouse(dx, dy, secs = 0.3) {
      const n = Math.max(1, Math.round(secs * 60));
      for (let i = 0; i < n; i++) {
        st.x += dx / n; st.y += dy / n;
        await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x: st.x, y: st.y, button: 'none', pointerType: 'mouse' });
        await P.step(1, st.draw);
      }
      st.secs += n / 60;
    },
    async press(button = 'left', secs = 0.08) {
      await s('Input.dispatchMouseEvent', { type: 'mousePressed', x: st.x, y: st.y, button, clickCount: 1 });
      await H.run(secs);
      await s('Input.dispatchMouseEvent', { type: 'mouseReleased', x: st.x, y: st.y, button, clickCount: 1 });
      await H.run(1 / 60);
    },
    async click(x, y) {
      st.x = x; st.y = y;
      await s('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
      await H.press('left', 0.05);
    },
    // ---- thumbs
    async touch(type) { await s('Input.dispatchTouchEvent', { type, touchPoints: [...st.touches].map(([id, p]) => ({ id, x: p.x, y: p.y, radiusX: 12, radiusY: 12, force: 0.6 })) }); },
    async put(id, x, y) { const was = st.touches.has(id); st.touches.set(id, { x, y }); await H.touch(was ? 'touchMove' : 'touchStart'); },
    async lift(id) { if (!st.touches.has(id)) return; st.touches.delete(id); await H.touch(st.touches.size ? 'touchMove' : 'touchEnd'); },
    /** the left thumb: x right, y forward, -1..1; (0, 0) lifts it */
    async stick(x, y, R = 62) {
      const bx = P.w * 0.2, by = P.h * (P.h > P.w ? 0.76 : 0.68);
      if (!x && !y) return H.lift(1);
      if (!st.touches.has(1)) { await H.put(1, bx, by); await P.step(1, st.draw); }
      await H.put(1, bx + x * R, by - y * R);
    },
    /** the right thumb drags the view by pixels */
    async look(dx, dy, secs = 0.35) {
      let x = P.w * 0.66, y = P.h * 0.42;
      const n = Math.max(2, Math.round(secs * 60));
      await H.put(2, x, y);
      for (let i = 0; i < n; i++) { x += dx / n; y += dy / n; await H.put(2, x, y); await P.step(1, st.draw); }
      await H.lift(2);
      st.secs += n / 60;
    },
    async tap(x, y, secs = 0.07) { await H.put(3, x, y); await H.run(secs); await H.lift(3); await H.run(1 / 60); },
    /** what is on the glass that can be read or pressed, with where it is: for somebody who cannot see the picture well enough to aim */
    glass: () => P.eval(`(() => { const out = []; const W = innerWidth, H = innerHeight; for (const e of document.querySelectorAll('#ui *, body > *')) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) continue; const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(' '); const act = e.matches('button, .btn, .mb, [data-act], [role=button], input, .prompt'); if (!own && !act) continue; if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; let op = 1; for (let p = e; p; p = p.parentElement) op *= +getComputedStyle(p).opacity; if (op < 0.1) continue; out.push((act ? '*' : ' ') + (own || e.getAttribute('aria-label') || e.className).slice(0, 90) + ' @' + Math.round(r.left + r.width / 2) + ',' + Math.round(r.top + r.height / 2)); } return out.join('\\n'); })()`),
  };
  return H;
}
