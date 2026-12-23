// The honest bot's thumbs, for a phone: the same five things as its desktop
// hands (player.js), done by pointer events on the page's own stick, look zone
// and drawn buttons, wherever they are. A button something else covers cannot
// be pressed, and is counted. (The way of it is fight.js's.)
window.__thumbs = (g, input) => {
  const miss = {};
  const pe = (el, type, x, y, id) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 11, clientX: x, clientY: y }));
  const under = (x, y) => document.elementFromPoint(x, y) || document.body;
  let next = 20;
  let run = false;
  const L = { on: false, x: 0, y: 0, el: null };
  const stick = (sx, sy) => {
    const m = Math.hypot(sx, sy);
    if (m < 0.1) {
      if (L.on) pe(L.el, 'pointerup', L.x, L.y, 11);
      L.on = false;
      return;
    }
    if (!L.on) {
      // A button (the tonic in portrait) can cover part of the floating stick.
      // Try the middle first, then clear patches around it. Retry after a modal.
      const zone = document.querySelector('.stick-zone');
      const r = zone?.getBoundingClientRect();
      if (!r?.width || !r.height) return;
      L.el = null;
      for (const y of [0.5, 0.32, 0.68]) {
        for (const x of [0.5, 0.3, 0.7]) {
          L.x = r.left + x * r.width;
          L.y = r.top + y * r.height;
          if (under(L.x, L.y) === zone) {
            L.el = zone;
            break;
          }
        }
        if (L.el) break;
      }
      if (!L.el) {
        miss['stick covered'] = (miss['stick covered'] ?? 0) + 1;
        return;
      }
      pe(L.el, 'pointerdown', L.x, L.y, 11);
      L.on = true;
    }
    // running is the stick at its rim, and walking is short of it
    const R = input.settings.stickRadius * (run ? 1.05 : Math.min(m, input.settings.stickSprintAt * 0.9)) / m;
    pe(L.el, 'pointermove', L.x + sx * R, L.y - sy * R, 11);
  };
  const D = { on: false, x: 0, y: 0, el: null, t: 0 };
  const lift = () => {
    if (D.on) pe(D.el, 'pointerup', D.x, D.y, 12);
    D.on = false;
  };
  const look = (dx, dy) => {
    const [px, py] = [dx * 75, -dy * 75];
    if (Math.abs(px) + Math.abs(py) < 0.4) return;
    if (D.on && (D.x < 90 || D.x > innerWidth - 60 || D.y < 200 || D.y > innerHeight - 380)) lift();
    if (!D.on) {
      D.x = innerWidth * 0.55;
      D.y = innerHeight * 0.36;
      D.el = under(D.x, D.y);
      pe(D.el, 'pointerdown', D.x, D.y, 12);
      D.on = true;
    }
    D.x += px;
    D.y += py;
    pe(D.el, 'pointermove', D.x, D.y, 12);
    clearTimeout(D.t);
    D.t = setTimeout(lift, 400);
  };
  /** A thumb on it, if it is there to be pressed. */
  const press = (el, ms = 60) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width < 8 || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.1) return false;
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    const top = under(x, y);
    if (top !== el && !el.contains(top)) {
      const k = `${el.className.toString().split(' ').slice(0, 2).join('.')} under ${top.className?.toString().split(' ').slice(0, 2).join('.') || top.tagName}`;
      miss[k] = (miss[k] ?? 0) + 1;
      return false;
    }
    const id = next++;
    pe(top, 'pointerdown', x, y, id);
    setTimeout(() => pe(top, 'pointerup', x, y, id), ms);
    return true;
  };
  const q = (s) => document.querySelector(s);
  const wheel = (cls) => {
    if (press(q(`.actions .b-${cls}`))) return;
    if (press(q('.actions .b-wheel'))) setTimeout(() => press(q(`.actions .b-${cls}`)), 220);
  };
  const tap = (a) => {
    switch (a) {
      case 'attack':
        return void (press(q('.actions .b-fire')) || press([...document.querySelectorAll('.actions .b-attack')].find((e) => !e.classList.contains('b-fire'))));
      case 'jump':
      case 'dodge':
        return void press(q('.actions .b-dodge'));
      case 'heal':
        return void press(q('.actions .b-heal'));
      case 'interact':
        return void press(q('.prompt.on .k'));
      case 'ranged':
        return void press(q('.actions .b-draw'));
      case 'melee':
        return wheel('holster');
      case 'mount':
        if (g.rpg.prompted?.id === 'horse:mount' && press(q('.prompt.on .k'))) return;
        return wheel(a);
      case 'lariat':
        return wheel(a);
      case 'pause':
        // The phone has no Escape button. The rider's page carries the tabs.
        if (!g.rpg.panels.isOpen) press(q('#ui > .plate'));
        setTimeout(() => {
          const tab = q('.pn .nv-pause');
          if (press(tab)) tab.click();
        }, 350);
        return;
      case 'bags':
        press(q('.plate'));
        setTimeout(() => press(q('[data-act="tab"][data-arg="bags"]')), 350);
        return;
    }
    miss[`no button: ${a}`] = (miss[`no button: ${a}`] ?? 0) + 1;
  };
  return {
    stick,
    look,
    tap,
    hold: (a, on) => a === 'sprint' && (run = on),
    // a button on a page: brought into view by a finger, then tapped
    click: (el) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: 'center' });
      if (press(el)) el.click();
    },
    miss,
  };
};
