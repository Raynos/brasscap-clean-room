#!/usr/bin/env bash
# With Vite on 5313, exercise the real CSS hit tree in a simulated phone.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS="--mute-audio"
browser() { nice -n 15 agent-browser "$@"; }
trap 'browser close >/dev/null' EXIT
browser set viewport 402 874 3
browser open 'http://127.0.0.1:5313/panels-test.html?panel=map&touch&tier=phone&safe=1'
browser wait --fn 'window.panels?.isOpen'
browser eval --stdin <<'JS'
(async () => {
  const settle = () => new Promise(resolve => setTimeout(resolve, 350));
  const failures = [];
  async function check(...selectors) {
    await settle();
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (!el?.checkVisibility({visibilityProperty:true}) || !el.offsetHeight)
        throw Error('Fixture did not open ' + selector);
    }
    window.panels.close();
    await settle();
    // The sheet stays mounted for reuse. Neither it nor any descendant
    // may steal a look gesture, even if it has its own visibility rule.
    const hit = new Set();
    for (let y = 6; y < innerHeight; y += 12)
      for (let x = 6; x < innerWidth; x += 12)
        for (const el of document.elementsFromPoint(x, y))
          if (el.closest('.pn')) hit.add(el.closest('.mp-leg, .pn-detail, .pn-modal, .pn-dlg, .pn-dlg-catch')?.className || el.localName);
    if (hit.size) failures.push(selectors.join(' ') + ' still blocks ' + [...hit].join(', '));
  }
  const p = window.panels;
  await settle();
  document.querySelector('.mp-legbtn').click();
  await check('.mp-view.leg .mp-leg', '.pn-scrim', '.pn-sheet');
  p.open('bags');
  p.select('0');
  await check('.pn-split.sel .pn-detail');
  p.open('pause');
  p.confirm('Leave?', 'Test', 'Leave', () => {});
  await check('.pn-modal.on');
  p.openDialogue({npc:'fitch', lines:[{who:'fitch',text:'Morning.'}], offers:[], turnIns:[]}, () => {});
  await check('.pn-dlg.on', '.pn-dlg-catch.on');
  if (failures.length) throw Error(failures.join('\n'));
  return 'Closed panels release every sampled point';
})()
JS
