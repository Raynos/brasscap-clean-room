#!/usr/bin/env bash
# Vite on 5313. Stage a bay and a chase hint. Drag the wheel from the actual button to the horse.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { nice -n 15 agent-browser --idle-timeout 30m "$@"; }
trap 'browser close >/dev/null' EXIT
mkdir -p .shots
browser set viewport 402 874 3
browser open 'http://127.0.0.1:5313/?new&opening=none&lvl=12&gear&horse&peace&poi=lazy_k&touch&tier=phone'
for n in 1 2 3 4; do if browser wait --fn 'window.__bc?.game.frames > 15';then break;fi;browser errors|head -3;browser console|tail -3;done
browser eval --stdin < tools/bots/thumbs.js >/dev/null
browser eval --stdin <<'JS'
window.g=__bc.game;window.h=g.horse;window.p=g.rpg.panels;window.ui=g.hud.root;window.b=__thumbs(g,__bc.input);
window.q=sel=>ui.querySelector(sel);
window.mid=el=>{let r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]};
window.point=(type,t)=>{const w=q(".actions .b-wheel"),[clientX,clientY]=mid(t);w.dispatchEvent(new PointerEvent(type,{clientX,clientY,pointerId:13,pointerType:"touch",bubbles:true,cancelable:true}))};
window.hit=()=>q(".prompt.on .tx")?.innerText;
window.bay=()=>{g.player.teleport(428,g.terrain.heightAt(428,242)+.1,242,0);h.warp(429.7,g.terrain.heightAt(429.7,242),242,0);h.state="idle";g.hud.reset()};
bay();true
JS
browser wait 1300
browser eval 'g.story.page.hint("Ride him down",g.story.keyName("mount"),4,null,"mount");[hit(),h.state,h.pos,g.player.pos]'
browser wait 400
snap() { browser screenshot --screenshot-format jpeg "$PWD/.shots/$1.jpg" >/dev/null; }
snap mount
browser eval 'point("pointerdown",q(".actions .b-wheel"));true'
browser wait 300
browser eval 'point("pointermove",q(".actions .b-mount"));if(!q(".b-mount.at"))throw Error("wrong wheel picture");[q(".wheel-word").textContent,q(".wi.at")?.className]'
snap wheel
browser eval 'point("pointerup",q(".actions .b-mount"));true'
browser wait --fn 'h.mounted && hit()==="Dismount"'
browser wait 550
browser eval 'if(q(".hint.on")?.textContent.includes("Tap Mount"))throw Error("stale mount hint");true'
snap ride
browser eval 'b.tap("interact");true'
browser wait --fn '!h.mounted'
browser wait 900
browser eval '[h.state,hit(),b.miss]'
browser eval 'window.quest=g.rpg.quests.view("mq03");p.openDialogue({npc:quest.turnIn||quest.giver,turnIns:[quest],lines:[],offers:[]},()=>{});true'
browser wait 500
browser eval 'window.collect=()=>{let e=q("[data-act=collect]");return [e.innerText,e.disabled,getComputedStyle(e).background]};if(!collect()[1])throw Error("choice missing");collect()'
snap unchosen
browser eval 'b.click(q("[data-act=choose]"));true'
browser wait 450
browser eval 'if(collect()[1]||Object.keys(b.miss).length)throw Error("missed choice");[collect(),b.miss]'
snap chosen
browser errors
