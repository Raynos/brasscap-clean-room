#!/usr/bin/env bash
# The front edge of flatcar 3 offers Jump and Climb up to boxcar 2 at once.
# Use a stationary consist so a normal jump lands back at the same edge.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { nice -n 15 agent-browser --idle-timeout 30m "$@"; }
trap 'browser close >/dev/null' EXIT
mkdir -p .shots
browser set viewport 402 874 3
browser open "http://127.0.0.1:5313/?new&opening=none&touch&tier=phone&poi=brasscap_halt&train=34&trainv=0&peace&lvl=12&gear&hud=${HUD:-1}"
browser wait --fn 'window.__bc?.game.frames>15'
browser eval --stdin < tools/bots/thumbs.js >/dev/null
browser eval --stdin <<'JS'
window.g=__bc.game; window.tr=g.train; window.pl=g.player;
window.bot=__thumbs(g,__bc.input); window.q=s=>document.querySelector(s);
window.check=(ok,msg)=>{if(!ok) throw Error(msg)};
window.flat=tr.vehicles[3]; window.roof=tr.vehicles[2];
g.state.setFlag('train_owned',1);
window.overlap=false;
window.cards=[];
window.watchCards=()=>{
  if(q('#story .sub.on') && q('#ui.bn') && !g.state.dead) overlap=true;
  const m=g.hud.messages;
  const state=[q('#story .sub.on b')?.textContent,m.now?.kind,m.bannersHeld,m.waiting,q('#ui').classList.contains('bn')].join('/');
  if(cards.at(-1)?.[0]!==state) cards.push([state,m.left,q('.banner h2').textContent,getComputedStyle(q('.banner')).opacity]);
  requestAnimationFrame(watchCards);
};
watchCards();
window.jumps=[];
__bc.bus.on('player:jump',()=>jumps.push(pl.mode));
const w=tr.toWorld(flat,new __bc.THREE.Vector3(-.92,flat.model.decks[0].y+.1,4.7),new __bc.THREE.Vector3());
pl.teleport(w.x,w.y,w.z,flat.yaw-.7);
g.cam.director.cutTo(flat.yaw-.7,-.18);
true
JS
# BESS=1 follows the first exchange instead of taking the jump.
if [ "${BESS:-0}" = 1 ]; then
  browser wait --fn 'q("#story .sub.on b")?.textContent==="Boiler Bess" && +getComputedStyle(q("#story .sub")).opacity>.95'
  browser eval 'check(!q("#ui.bn") && getComputedStyle(q(".banner")).visibility==="hidden","card during speech"); q("#story .sub").textContent'
  browser screenshot --screenshot-format jpeg "$PWD/.shots/bess-line.jpg" >/dev/null
  browser wait --fn 'q("#ui.bn .banner.on") && +getComputedStyle(q(".banner")).opacity>.6' || {
    browser eval '[cards,g.hud.said.slice(-6),g.state.dead,pl.mode]'
    exit 1
  }
  browser eval 'check(!overlap && !q("#story .sub.on") && +getComputedStyle(q("#story .sub")).opacity===0,"banner too soon"); q(".banner").innerText'
  browser screenshot --screenshot-format jpeg "$PWD/.shots/bess-card.jpg" >/dev/null
  browser errors
  exit 0
fi
for size in upright side; do
  if [ "$size" = side ]; then browser set viewport 874 402 3; fi
  browser wait --fn 'tr.riding===flat && q(".prompt.on.climb") && q(".b-dodge").dataset.does==="jump"' || {
    browser eval '[tr.vehicles.indexOf(tr.riding),pl.mode,pl.grounded,g.rpg.prompted?.label,q(".prompt .tx").innerText,q(".b-dodge").dataset.does,jumps,g.state.hp]'
    exit 1
  }
  browser wait 400
  browser eval --stdin <<'JS'
(()=>{
  const k=q('.prompt.on .k'), tx=q('.prompt.on .tx'), j=q('.b-dodge');
  check(tx.innerText==='Climb up' && j.getAttribute('aria-label')==='Jump','wrong actions');
  check(k.querySelector('svg').innerHTML!==j.querySelector('svg').innerHTML,'same picture');
  const box=e=>{
    const r=e.getBoundingClientRect();
    check(r.width>=48 && r.height>=48 && r.x>=0 && r.y>=0 && r.right<=innerWidth && r.bottom<=innerHeight,'bad hit area');
    check(e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),'covered hit');
    return r;
  };
  const a=box(k), b=box(j), c=box(tx);
  check(a.bottom+48<=b.top && c.bottom+48<=b.top,'climb beside jump');
  check(!overlap,'quest during speech');
  for(const e of document.querySelectorAll('.actions .btn')){
    const r=e.getBoundingClientRect();
    if(r.width>0) check([a,c].every(t=>t.bottom<=r.top || t.right<=r.left || t.left>=r.right || t.top>=r.bottom),'over '+e.className);
  }
  return [innerWidth,innerHeight,a.x,a.y,b.x,b.y];
})()
JS
  browser screenshot --screenshot-format jpeg "$PWD/.shots/climb-${HUD:-1}-$size.jpg" >/dev/null
  if [ "$size" = upright ]; then
    browser eval 'bot.tap("jump")'
    browser wait --fn 'jumps.length && pl.grounded && tr.riding===flat'
    browser eval 'check(jumps[0]==="move","Jump climbed instead")'
  fi
done
browser eval 'bot.tap("interact")'
browser wait --fn 'pl.grounded && tr.riding===roof'
browser eval 'check(jumps[1]==="leap" && !Object.keys(bot.miss).length && !q(".prompt.on.climb"),"missed climb");jumps'
browser errors
