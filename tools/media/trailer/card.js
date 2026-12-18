// The trailer's title card, in the page (after trailer/capture.js): the
// game's name over a slow camera move the adapter stages
// (adapter.trailer.cardScene). The logo is page markup, so the card is
// recorded as screenshots, one per frame: its CSS animations are paused and
// set by hand every frame, so the motion stays at 30 fps at any speed.
// Restyle .tcard here to match the game's own title screen.
//
//   CARD.setup()   stage the scene and the logo; CARD.status: running, ready, error
//                  (a promise, resolved when it is ready or failed)
//   CARD.step(i)   advance to frame i (two 60 Hz steps a frame) and pose the
//                  logo; CARD.status: stepping, ready (a promise of it)
(() => {
  const H = window.__media, M = window.MEDIA, A = window.MEDIA_ADAPTER, T = window.TRAILER;
  const W = (A.trailer && A.trailer.card) || { title: 'THE GAME', sub: '', end: '' };
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  const C = (window.CARD = {
    status: 'idle', error: '', frame: 0, anims: [],
    /** resolves when the card is ready (or failed); CARD.status says which */
    async setup() {
      C.status = 'running';
      try {
        await T.boot({ card: true });
        if (A.trailer.hud) A.trailer.hud(false);
        await A.trailer.cardScene(M, A);
        const css = document.createElement('style');
        // the game's own title type and colours (src/ui/hud.css: .boot h1, --brass-hi, --cream), no flash:
        // the name in Copperplate brass with "Mesa" spaced small under it, inside a centred safe area
        css.textContent = '.tcard{position:fixed;inset:0;z-index:99999;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 12vw;box-sizing:border-box;gap:1.6vh;text-align:center;color:#f6e8cb;'
          + 'font-family:Copperplate,"Copperplate Gothic Bold",Rockwell,"Hoefler Text",Georgia,serif;background:radial-gradient(ellipse 62% 46% at 50% 47%,rgba(18,10,14,.42),rgba(18,10,14,0) 72%)}'
          + ' .tcard .tc-title{font-size:min(9.6vw,15vh);font-weight:700;letter-spacing:.16em;margin-right:-.16em;line-height:1;color:#f8e2a6;text-shadow:0 .03em 0 #5a3a12,0 .06em .25em rgba(20,8,10,.75),0 .1em .5em rgba(255,150,40,.5);animation:tc-in .9s cubic-bezier(.2,.9,.3,1) both}'
          + ' .tcard .tc-small{font-size:min(3.3vw,5.2vh);font-weight:700;letter-spacing:.5em;margin-right:-.5em;color:#f6e8cb;opacity:.9;text-shadow:0 2px 10px rgba(20,8,10,.8);animation:tc-fade .8s .25s both}'
          + ' .tcard .tc-sub{margin-top:2.4vh;font-family:"Avenir Next Condensed","Avenir Next","Helvetica Neue",sans-serif;font-size:min(2.9vw,4.8vh);font-weight:700;letter-spacing:.16em;text-transform:uppercase;text-shadow:0 2px 3px rgba(10,4,6,.95),0 0 22px rgba(20,8,10,.9),0 0 46px rgba(20,8,10,.7);animation:tc-fade .8s .55s both}'
          + ' .tcard .tc-end{font-family:"Avenir Next Condensed","Avenir Next","Helvetica Neue",sans-serif;font-size:min(2.3vw,3.8vh);font-weight:700;letter-spacing:.24em;text-transform:uppercase;color:#f8e2a6;margin-top:1.2vh;text-shadow:0 2px 3px rgba(10,4,6,.95),0 0 22px rgba(20,8,10,.9),0 0 46px rgba(20,8,10,.7);animation:tc-fade .8s .85s both}'
          + ' @keyframes tc-in{0%{transform:scale(1.12);opacity:0;letter-spacing:.3em}100%{transform:scale(1);opacity:1;letter-spacing:.16em}}'
          + ' @keyframes tc-fade{0%{opacity:0;transform:translateY(.4em)}100%{opacity:.95;transform:none}}';
        document.head.appendChild(css);
        const root = document.createElement('div'); root.className = 'tcard';
        root.innerHTML = `<div class="tc-title">${esc(W.title)}</div>${W.small ? `<div class="tc-small">${esc(W.small)}</div>` : ''}<div class="tc-sub">${esc(W.sub)}</div><div class="tc-end">${esc(W.end)}</div>`;
        document.body.appendChild(root);
        await M.secs(0.5);
        H.freeze();
        C.anims = document.getAnimations().filter((a) => root.contains(a.effect && a.effect.target));
        for (const a of C.anims) a.pause();
        C.frame = 0; C.pose(0);
        C.status = 'ready';
      } catch (e) { C.status = 'error'; C.error = String((e && e.stack) || e); }
    },
    /** every logo animation at time t (ms) */
    pose(f) { const t = (f / 30) * 1000; for (const a of C.anims) a.currentTime = t; },
    /** resolves when frame i is posed (CARD.status back to ready) */
    step(i) {
      C.status = 'stepping';
      const target = H.frame + 2 * Math.max(0, i - C.frame);
      C.frame = i;
      return new Promise((resolve) => {
        // requestAnimationFrame is the frozen pump here: wait for the style change on a timer
        const done = () => { C.pose(i); setTimeout(() => { C.status = 'ready'; resolve(i); }, 40); };
        if (H.frame >= target) { done(); return; }
        H.post = ((post) => (f) => { post(f); if (H.frame >= target) { H.freeze(); H.post = post; done(); } })(H.post);
        H.thaw();
      });
    },
  });
})();
