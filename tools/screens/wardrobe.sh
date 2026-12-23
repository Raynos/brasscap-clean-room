#!/usr/bin/env bash
# Staged items in a new save, real panel actions. Vite must be on port 5313.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { nice -n 15 agent-browser --idle-timeout 30m "$@"; }
trap 'browser close >/dev/null' EXIT
mkdir -p .shots
snap() {
  browser wait 550 >/dev/null
  browser screenshot --screenshot-format jpeg "$PWD/.shots/kit-$size-$1.jpg" >/dev/null
}
for size in ${SIZES:-portrait landscape desktop}; do
  case $size in
    portrait) browser set viewport 402 874 3; opts='&touch&tier=phone' ;;
    landscape) browser set viewport 874 402 3; opts='&touch&tier=phone' ;;
    desktop) browser set viewport 1440 900 1; opts='' ;;
  esac
  browser open "http://127.0.0.1:5313/?new&opening=none&lvl=12&peace&poi=brasscap$opts${EXTRA:-}"
  for n in 1 2 3 4; do if browser wait --fn 'window.__bc?.game.frames > 15'; then break; fi; done
  browser eval --stdin <<'JS'
window.g=__bc.game;window.p=g.rpg.panels;window.s=g.state.save;window.ui=g.hud.root;
window.check=(x,msg)=>{if(!x)throw Error(msg)};
window.q=selector=>ui.querySelector(selector);
window.by=(act,id)=>q('[data-act="'+act+'"][data-arg="'+id+'"]');
window.kit=()=>JSON.stringify([s.bags,s.equipped,g.state.armor,g.state.maxHp]);
for(const id of ['coat_serape','hat_vaquero','hat_silverbelly','boots_jinglebob','rev_navy','charm_wyrm_tooth','silver_ore'])g.state.giveItem(id);
window.initial=kit();g.hud.reset();p.open('character');true
JS
  browser wait --fn 'p.riderCanvas && g.hud.portrait?.sized && ui.dataset.items==="ready"'
  snap rider
  browser click '[data-act=slot][data-arg=hat]'
  browser click '[data-act=try][data-arg=hat_silverbelly]'
  browser eval 'check(q(".trying [data-act=equip]").disabled && initial===kit(),"locked hat");true'
  browser click '.trying .pn-dfoot [data-act=deselect]'
  browser click '[data-act=try][data-arg=hat_vaquero]'
  browser wait --fn 'g.hud.portrait?.sized && g.hud.portrait.canvas===p.riderCanvas'
  snap hat
  if [ "$size" = portrait ]; then
    nice -n 15 node --input-type=module <<'JS'
import { browserUrl, connect } from './tools/media/cdp.mjs';
const page=await connect(browserUrl(process.env.AGENT_BROWSER_SESSION));
try {
  await page.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  const [x,y,t]=await page.eval('(()=>{const r=p.riderCanvas.getBoundingClientRect();return [r.left+60,r.top+70,g.hud.portrait.turn]})()');
  for(let i=0;i<=6;i++) await page.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{id:1,x:x+18*i,y}]});
  await page.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  if(Math.abs(await page.eval('g.hud.portrait.turn')-t)<1)throw Error('The preview did not turn');
} finally { page.close(); }
JS
    snap turned
  fi
  browser eval 'check(initial===kit(),"preview changed inventory");p.setTab("gear");true'
  browser click '[data-act=slot][data-arg=ranged]'
  browser click '[data-act=try][data-arg=rev_navy]'
  browser click '.trying [data-act=compare][data-arg=ranged2]'
  browser eval 'check(q(".trying [data-act=equip]").dataset.arg==="rev_navy|ranged2" && initial===kit(),"wrong ranged slot");p.body.querySelector("[data-scroll=detail]").scrollTop=0;true'
  snap guns
  browser eval 'p.setTab("gear");true'
  browser click '[data-act=slot][data-arg=coat]'
  browser click '[data-act=try][data-arg=coat_serape]'
  snap coat
  browser eval 'check(initial===kit(),"coat changed before Wear");true'
  browser click '.trying [data-act=equip]'
  browser eval 'check(s.equipped.coat==="coat_serape" && !s.bags.some(b=>b.id==="coat_serape") && s.bags.some(b=>b.id==="coat_homespun_vest"),"exchange");true'
  snap worn
  browser eval 'p.close();p.open("bags");true'
  browser click '[data-act=pick][data-arg="0"]'
  browser wait 350
  browser eval 'check(q(".bags [data-act=use]") && q(".bags [data-act=drop]"),"missing actions");true'
  browser click '[data-act=pick][data-arg="2"]'
  browser eval 'check(p.selBag===2,"covered pocket");[g.hud.layoutKind,s.bags[2].id,s.equipped.coat]'
  snap bag
  browser errors
done
