#!/usr/bin/env bash
# Use the real panel and dispatch a pair of touch pointers at the glass.
# The overview and the six flags are staged on a new save in this browser.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { nice -n 15 agent-browser --idle-timeout 30m "$@"; }
trap 'browser close >/dev/null' EXIT
mkdir -p .shots
snap() { browser wait 500 >/dev/null; browser screenshot --screenshot-format jpeg "$PWD/.shots/survey-$1.jpg" >/dev/null; }
ride() {
  browser open "http://127.0.0.1:5313/?new&opening=none&lvl=12&gear&peace&poi=brasscap$1"
  for n in 1 2 3 4; do if browser wait --fn 'window.__bc?.game.frames > 15'; then break; fi; done
  browser eval --stdin <<'JS'
window.g=__bc.game;window.p=g.rpg.panels;window.s=g.state.save;
window.q=sel=>document.querySelector(sel);
window.openMap=()=>{if(p.mode)p.close();g.hud.reset();p.open('map')};
window.check=(v,msg)=>{if(!v)throw Error(msg)};
window.found=async()=>{
  const {RAIL_SITES,openFlag}=await import('/src/game/extras/rail-sites.ts');
  for(const site of RAIL_SITES)s.flags[openFlag(site)]=1;
  for(const id of ['pruitt_homestead','lazy_k','needles','mission','hollis_homestead','anvil_butte',...RAIL_SITES.map(r=>r.poi)]){
    if(!s.discovered.includes(id))s.discovered.push(id);
    p.map.survey.found(id);
  }
  openMap();
  check(p.railOpen===63,'Not all six sites reopened');
};
openMap();true
JS
  browser wait --fn 'p.view.route && p.map.survey.prints && p.map.survey.page'
}
browser set viewport 402 874 3
ride '&touch&tier=phone'
snap upright
nice -n 15 node --input-type=module <<'JS'
import { browserUrl, connect } from './tools/media/cdp.mjs';
const page=await connect(browserUrl(process.env.AGENT_BROWSER_SESSION));
try {
  await page.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  const [left,top,scale]=await page.eval('(()=>{const b=p.mapCanvas.getBoundingClientRect();return [b.left,b.top,p.view.scale]})()');
  const finger=(type,...pts)=>page.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:pts.map(([x,y],id)=>({id,x:x+left,y:y+top}))});
  await finger('Start',[130,330],[270,330]);
  await finger('Move',[60,330],[340,330]);
  await finger('End');
  await page.eval('check(p.view.scale>'+scale*1.95+'&&!p.selPoi,"pinch");window.before=[p.view.cx,p.view.cz]');
  await finger('Start',[90,250]);await finger('Move',[130,300]);await finger('End');
  await page.eval('check(p.view.cx<before[0]&&p.view.cz<before[1]&&!p.selPoi,"drag");openMap()');
  await new Promise(r=>setTimeout(r,500));
  const point=await page.eval('(()=>{const m=p.marks.find(m=>m.id==="lazy_k"),v={};p.map.toScreen(p.view,p.mapW,p.mapH,m.x,m.z,v);return [v.x,v.y]})()');
  await finger('Start',point);await finger('End');
  await new Promise(r=>setTimeout(r,350));
  console.log(await page.eval('check(p.selPoi==="lazy_k"&&p.view.route&&q(".poi").innerText.includes("on foot"),"ranch or path missing");q(".poi").innerText'));
} finally { page.close(); }
JS
snap tap
browser eval 'found()'
browser wait 850
snap freed
browser eval 'q("[data-arg=Below]").click();true'
browser wait --fn 'p.view.layer==="Below" && p.view.pois.length===7'
snap below
browser eval 'q("[data-arg=All]").click();q("[data-act=recenter]").click();true'
snap doors
browser set viewport 874 402 3
browser wait 500
browser eval 'openMap();p.select("lazy_k");[p.mapW,p.mapH,p.view.route?.walk]'
snap side
browser errors
browser set viewport 1440 900 1
ride ''
browser eval 'found()'
browser wait 850
snap desk
browser eval 'p.select("high_rim");check(q(".poi").innerText.includes("lookout")&&p.view.route,"summit");q(".poi").innerText'
snap lookout
browser errors
