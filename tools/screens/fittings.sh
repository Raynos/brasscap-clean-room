#!/usr/bin/env bash
# Vite on 5313. Fit a drawn pair, then scroll a board poster into view.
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
browser eval 'window.g=__bc.game;window.p=g.rpg.panels;window.s=g.state;window.bot=__thumbs(g,__bc.input);window.tap=q=>bot.click(document.querySelector(q));s.setFlag("train_owned",1);s.save.money=5000;g.hud.reset();g.combat.setStance("gun");true'
browser wait 2800
browser screenshot --screenshot-format jpeg "$PWD/.shots/plain.jpg" >/dev/null
browser eval 'p.openShop("shop_gunsmith","fitch");p.setTab("fit");true'
browser wait 450
browser screenshot --screenshot-format jpeg "$PWD/.shots/fitch.jpg" >/dev/null
for f in 1 2 4; do
 browser eval 'tap("[data-act=fit]:enabled");p.modal.innerText';browser wait 350
 browser eval 'tap("[data-act=mok]");[s.money,bot.miss]';browser wait 450
done
browser eval 'p.close();g.rpg.readBoard();p.tickTalk(10);true'
browser wait 500
browser eval 'document.querySelector("[data-act=buy-car]").scrollIntoView({block:"center"});p.close();true'
browser wait 1700
browser eval --stdin <<'JS'
const c=g.combat, v=c.vm, ui=document.querySelector('#ui');
if(ui.scrollTop || ui.scrollLeft)throw Error('HUD scrolled');
if(!g.cam.heroHidden || c.held.mesh.layers.test(g.gfx.camera.layers))throw Error('Extra body gun');
if(v.gunR.fittings!==7 || v.gunL.fittings!==7 || !v.root.visible || s.money!==4620 || Object.keys(bot.miss).length)throw Error('Fit missed');
[ui.scrollTop,c.held.mesh.layers.mask,v.gunR.mesh.layers.mask,v.gunL.mesh.layers.mask,s.money]
JS
browser screenshot --screenshot-format jpeg "$PWD/.shots/fitted.jpg" >/dev/null
browser errors|head -3
