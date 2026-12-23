#!/usr/bin/env bash
# Real HUD, scripted fight and dialogue. Vite on 5313.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { nice -n 15 agent-browser --idle-timeout 30m "$@"; }
trap 'browser close >/dev/null' EXIT
mkdir -p .shots
snap() {
  browser wait 450 >/dev/null
  browser screenshot --screenshot-format jpeg "$PWD/.shots/desk-$1.jpg" >/dev/null
}
browser set viewport 1440 900 1
browser open 'http://127.0.0.1:5313/?new&opening=none&lvl=12&gear&peace&poi=brasscap'
for n in 1 2 3 4; do if browser wait --fn 'window.__bc?.game.frames > 15'; then break; fi; done
browser eval --stdin <<'JS'
window.g=__bc.game;window.p=g.rpg.panels;window.h=g.hud;window.ui=h.root;
window.check=(v,msg)=>{if(!v)throw Error(msg)};
window.q=sel=>ui.querySelector(sel);
window.visible=el=>el?.checkVisibility({checkVisibilityCSS:true,checkOpacity:true});
window.checkRack=()=>{
  const actions=[...ui.querySelectorAll('.actions .btn')].filter(visible);
  check(actions.length && actions.every(b=>b.querySelector('.key').textContent && b.title),'missing action key');
  check(!visible(q('.b-draw'))&&!visible(q('.b-wheel')),'thumbs');
  const a=q('.actions').getBoundingClientRect(),m=q('.menu').getBoundingClientRect();
  check(a.right<=m.left || a.top>=m.bottom,'overlap');
  return actions.map(b=>b.querySelector('.key').textContent);
};
h.reset();true
JS
browser wait --fn 'ui.classList.contains("bar-idle")'
snap idle
browser eval 'check(!visible(q(".actions"))&&!visible(q(".menu")),"idle");true'
browser mouse move 310 366
browser wait --fn '!ui.classList.contains("bar-idle")'
snap keys
browser eval 'checkRack()'
browser eval --stdin <<'JS'
const a=g.player.pos;
window.m=g.mobs.spawn('tin_cutthroat',a.x+3,a.y,a.z+6,3.14,{camp:'proof',level:9,rare:false});
m.cut(1,25);m.sunder(.5,.4,25);g.mobs.focus=m;g.mobs.focusT=20;
g.state.addBuff('power',.12,30,'proof');g.state.addBuff('armor',25,30,'proof2');true
JS
browser wait --fn 'q(".rider-fx").innerText.includes("+12%") && q(".foe-fx").innerText.includes("Bleeding")'
snap effects
browser eval --stdin <<'JS'
g.mobs.despawn(m);h.reset();
window.fitch=g.rpg.npcs.get('fitch');
g.player.teleport(fitch.pos.x+1.7,fitch.pos.y,fitch.pos.z,-Math.PI/2);
g.cam.director.cutTo(-Math.PI/2);true
JS
browser wait 800
browser eval 'g.rpg.talkTo(fitch);p.tickTalk(10);true'
browser wait 1200
snap talk
browser eval 'check(q(".dl-more kbd")?.textContent==="Enter" && !visible(q(".actions")),"desktop dialogue");true'
browser press Enter
browser wait --fn '!p.isOpen'
browser errors
