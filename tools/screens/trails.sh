#!/usr/bin/env bash
# Vite on 5313. Stage the quest turns, move between sites and set the
# gallery camera. The well, both lookouts and the grey use the touch HUD.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { nice -n 15 agent-browser --idle-timeout 30m "$@"; }
trap 'browser close >/dev/null' EXIT
mkdir -p .shots
browser set viewport 402 874 3
browser open 'http://127.0.0.1:5313/?new&opening=none&lvl=12&gear&peace&poi=brasscap&touch&tier=phone'
for n in 1 2 3 4; do if browser wait --fn 'window.__bc?.game.frames > 15';then break;fi;browser errors|head -3;browser console|tail -3;done
browser eval --stdin < tools/bots/thumbs.js >/dev/null
browser eval --stdin <<'JS'
(async()=>{
window.g=__bc.game;window.p=g.rpg.panels;window.s=g.state;window.ui=g.hud.root;window.b=__thumbs(g,__bc.input);
window.go=(x,z,yaw=0)=>g.player.teleport(x,g.terrain.heightAt(x,z)+.25,z,yaw);
window.it=id=>g.rpg.interact.get(id);
window.pose=(x,y,z,tx,ty,tz)=>{g.gfx.render=(...args)=>{cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);cam.updateMatrixWorld();orig(...args)}};
window.cam=g.gfx.camera;window.orig=g.gfx.render.bind(g.gfx);
s.save.quests.mq01={state:'done',objective:4,count:0};g.rpg.quests.bump();g.hud.reset();
window.tr=g.train;
window.rim=(i)=>{const a=g.extras.lookouts.banks[i],v=a.local(1.26,2.27,2.15);pose(v.x,v.y,v.z,a.at.x,a.at.y+1,a.at.z)}
go(228,85.7);return it('trail:well').enabled()})()
JS
browser wait 800
browser eval '[g.player.pos,ui.querySelector(".prompt")?.innerText,it("trail:well").pos]'
browser eval 'window.clickOn=q=>b.click(document.querySelector(q));window.inter=()=>b.tap("interact");inter()'
browser wait 500
browser eval '[p.dlgEl.innerText,s.getFlag("trail:mirrors"),b.miss]'
browser screenshot --screenshot-format jpeg "$PWD/.shots/well.jpg" >/dev/null
browser eval 'p.close();true'
browser wait 350
browser eval 'inter()'
browser wait 500
browser eval '[p.dlgEl.innerText,s.getFlag("trail:grey"),b.miss]'
browser eval 'p.close();go(387.6,76);rim(0);true'
browser wait 1000
browser eval '[g.player.pos,ui.querySelector(".prompt").innerText,g.extras.lookouts.banks[0].at];'
browser screenshot --screenshot-format jpeg "$PWD/.shots/north0.jpg" >/dev/null
browser eval 'inter()'
browser wait 450
browser eval 'p.dlgEl.innerText'
browser screenshot --screenshot-format jpeg "$PWD/.shots/north.jpg" >/dev/null
browser errors |head -3
browser eval 'clickOn(".dl-more")'
browser wait 320
browser eval 'clickOn("[data-act=aside]")'
browser wait 450
browser eval '[s.getFlag("trail:mirrors"),b.miss]'
browser eval 'go(435.4,227.8);rim(1);true'
browser wait 850
browser eval '[g.player.pos,ui.querySelector(".prompt").innerText,g.extras.lookouts.banks[1].at]'
browser eval 'inter()'
browser wait 350
browser eval 'clickOn(".dl-more")'
browser wait 400
browser eval 'p.dlgEl.innerText'
browser screenshot --screenshot-format jpeg "$PWD/.shots/south.jpg" >/dev/null
browser eval 'clickOn("[data-act=aside]")'
browser wait 400
browser eval '[s.getFlag("trail:mirrors"),b.miss]'
browser eval 'go(425.6,242);pose(429.8,252.2,246.7,428,251.55,242);true'
browser wait 950
browser eval '[ui.querySelector(".prompt").innerText,g.extras.grey.body?.root.position]'
browser eval 'inter()'
browser wait 450
browser eval 'p.dlgEl.innerText'
browser screenshot --screenshot-format jpeg "$PWD/.shots/grey.jpg" >/dev/null
if [[ ${1:-tame} == free ]]; then
  browser eval 'b.click(document.querySelectorAll("[data-act=aside]")[1])'
else
  browser eval 'clickOn("[data-act=aside]")'
fi
browser wait 1800
browser eval 'if(s.getFlag("trail:mirrors")!=="both"||Object.keys(b.miss).length)throw Error("missed a choice");true'
browser eval "if(s.getFlag('trail:grey')!=='${1:-tame}')throw Error('missed mare');true"
browser eval '[s.getFlag("trail:grey"),g.extras.grey.body.root.position,b.miss]'
browser eval --stdin <<'JS'
p.close();window.gre=g.extras.grey;
s.save.quests.mq13={state:'done',objective:6,count:0};g.rpg.quests.bump();
go(258,205);tr.hold("probe",0);tr.speed=0;tr.jump(tr.haltS+tr.vehicles[4].off);ui.style.visibility="hidden";
window.film=(side=6.2,lead=3.6,up=1.7)=>{g.gfx.render=(...args)=>{let v=gre.body.root.position,a=gre.body.root.rotation.y;cam.position.set(v.x+side*Math.cos(a)+lead*Math.sin(a),v.y+up,v.z-side*Math.sin(a)+lead*Math.cos(a));cam.lookAt(v.x,v.y+1.35,v.z);cam.updateMatrixWorld();orig(...args)}};
film();true
JS
browser wait 1200
browser eval '[b.miss,gre.body.root.visible,gre.body.root.position,tr.vehicles[4].pos,tr.speed,g.player.pos]'
browser screenshot --screenshot-format jpeg "$PWD/.shots/grey-wait.jpg" >/dev/null
browser eval 'tr.hold("probe",10);tr.speed=10;true'
browser wait 1700
browser eval '[gre.body.root.visible,gre.body.root.position,tr.vehicles[4].pos,tr.speed,gre.body.speed]'
browser screenshot --screenshot-format jpeg "$PWD/.shots/grey-run.jpg" >/dev/null
browser eval 'film(5,2.1,1.2);true'
browser wait 1100
browser screenshot --screenshot-format jpeg "$PWD/.shots/grey-run2.jpg" >/dev/null
browser eval 'if(!gre.body.root.visible||gre.body.speed!==10||gre.body.spec.tack)throw Error("grey did not keep pace");true'
browser errors|head -4
