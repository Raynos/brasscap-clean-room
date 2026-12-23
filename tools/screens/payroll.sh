#!/usr/bin/env bash
# Stage a late drifter and passing train, then board, climb and fight by touch.
# Vite on 5313 after bake. Also test the words over the hand on a live prompt.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { nice -n 15 agent-browser "$@"; }
trap 'browser close >/dev/null' EXIT
mkdir -p .shots
browser set viewport 402 874 3
browser open 'http://127.0.0.1:5313/?new&opening=none&lvl=12&gear&peace&poi=brasscap&touch&tier=phone'
for n in 1 2 3 4; do if browser wait --fn 'window.__bc?.game.frames > 15';then break;fi;browser errors|head -3;browser console|tail -3;done
browser eval --stdin < tools/bots/thumbs.js >/dev/null
browser eval --stdin <<'JS'
window.g = __bc.game;
window.uses = 0;
g.rpg.interact.add({id:'probe',label:'Talk to Kenji Sato',pos:g.player.pos,radius:4,priority:100,
  claim:()=>3, enabled:()=>!uses, use:()=>{uses++}});
true
JS
browser wait --fn 'g.rpg.prompted?.id==="probe"'
browser wait 350
browser eval --stdin <<'JS'
(async () => {
 const words=document.querySelector('.prompt.on .tx'), r=words.getBoundingClientRect();
 const x=r.left+r.width/2,y=r.top+r.height/2, el=document.elementFromPoint(x,y);
 if(el!==words) throw Error('Prompt covered');
 const send=(type,dx=0)=>el.dispatchEvent(new PointerEvent('pointer'+type,
   {bubbles:true,cancelable:true,pointerId:31,pointerType:'touch',clientX:x+dx,clientY:y}));
 const settle=async()=>{const f=g.frames;while(g.frames<f+4)await new Promise(requestAnimationFrame)};
 const yaw=g.cam.yaw;
 send('down');send('move',-16);send('move',-99);send('up',-99);await settle();
 if(uses || Math.abs(g.cam.yaw-yaw)<.05) throw Error('Drag lost or interacted');
 send('down');await settle();
 if(uses) throw Error('Fired on down');
 send('up');await settle();
 if(uses!==1) throw Error('Tap count '+uses);
 return {uses,turn:g.cam.yaw-yaw};
})()
JS
browser eval 'window.g=__bc.game; window.bot=__thumbs(g,__bc.input);window.p=g.extras.payroll; window.tr=g.train;g.state.setFlag("train_owned",1); g.rpg.readBoard();window.tap=s=>bot.click(document.querySelector(s));[g.state.level,g.state.save.money,g.state.weapon("melee")?.name,g.gfx.tier.name,tr.vehicles.length,tr.s,tr.haltS]'
browser wait 600
browser eval 'tap("[data-act=run-list]");[...document.querySelectorAll("[data-act=run-take]")].map(e=>e.innerText)'
browser wait 350
browser screenshot --screenshot-format jpeg "$PWD/.shots/payroll.jpg" >/dev/null

browser eval 'window.money=g.state.save.money;tap("[data-act=run-take]");[p.active,bot.miss]'
browser wait 1250
browser eval '[p.busy,p.run?.phase,p.run?.guards.map(m=>[m.def.id,m.hp,m.blind]),tr.speed,bot.miss,g.frames]'
browser errors | head -3
browser wait --fn 'p.run?.phase==="board"'
browser eval --stdin <<'JS'
(async () => {
 const {trackFrame}=await import('/src/world/rail.ts');const f=trackFrame(tr.haltS);
 const v=tr.vehicles.at(-1);const pt=g.player.pos.clone().set(f.x-3.35*Math.cos(f.yaw),f.y+1.26,f.z+3.35*Math.sin(f.yaw));
 g.player.teleport(pt.x,pt.y,pt.z,f.yaw);g.cam.director.cutTo(f.yaw);
 tr.jump(tr.haltS+v.off-34); window.bot=__thumbs(g,__bc.input);clearInterval(window.hand);
 window.foe=p.run.guards[0];window.trial={start:g.time,hp:g.state.hp,log:[],n:0};
 let last=-1;
 window.hand=setInterval(()=>{
  const phase=p.run?.phase, on=tr.riding===v, it=g.rpg.prompted;
  const pos=tr.toLocal(v,g.player.pos,pt);
  const key=[phase,it?.label,on].join('/');
  if(trial.key!==key){trial.log.push([key,+g.time.toFixed(2),g.state.hp,foe.hp,+pt.z.toFixed(1),+pt.y.toFixed(1)]);trial.key=key}
  if(!phase||g.state.dead||g.time-trial.start>22){clearInterval(hand);bot.stick(0,0);return;}
  if(it?.id==='train:7' && g.time-last>.32 && (on || pt.z < -1.15)) {bot.tap('interact');last=g.time}
  if(phase==='fight' && on && g.time-last>.14){bot.tap('attack');trial.n++;last=g.time}
 },65);
 return [tr.s,tr.haltS,v.off,foe.hp];
})()
JS
browser wait --fn 'p.run?.phase==="warning" || !p.active || g.time-trial.start>10'
browser screenshot --screenshot-format jpeg "$PWD/.shots/boarded.jpg" >/dev/null
browser wait --fn '!p.active || g.time-trial.start>12'
browser eval '[trial,foe.dead,p.wait,g.state.save.money-money,bot.miss,g.player.mode]'
browser screenshot --screenshot-format jpeg "$PWD/.shots/finish.jpg" >/dev/null
browser errors|head -3
browser eval 'if (!foe.dead || g.state.save.money-money < 125 || Object.keys(bot.miss).length || !trial.n) throw Error("Payroll lost or touches blocked")'
