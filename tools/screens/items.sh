#!/usr/bin/env bash
# Vite on 5313. Stage inventory and a quest payout to check the lazy sheet.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { nice -n 15 agent-browser --idle-timeout 30m "$@"; }
trap 'browser close >/dev/null' EXIT
mkdir -p .shots
browser set viewport 402 874 3
browser open 'http://127.0.0.1:5313/?new&opening=none&lvl=12&gear&peace&poi=brasscap&touch&tier=phone'
for n in 1 2 3 4; do if browser wait --fn 'window.__bc?.game.frames > 15';then break;fi;browser errors|head -3;browser console|tail -3;done
browser eval --stdin <<'JS'
performance.setResourceTimingBufferSize(4096);
window.g=__bc.game;window.s=g.state;window.p=g.rpg.panels;window.ui=g.hud.root;
window.countArt=()=>performance.getEntriesByType('resource').filter(e=>e.name.endsWith('/items.webp')).length;
if (ui.dataset.items || countArt()) throw Error('Early download');
for(const id of ['silver_ore','pocket_watch','beans','coat_brocade_vest','hat_vaquero','lift_key','dynamite_stick','boots_vaquera','maul_spike','saddlebag_pouch'])s.giveItem(id);
g.hud.reset();p.open('bags');true
JS
browser wait --fn 'ui.dataset.items==="ready"'
snap() {
  browser wait 550
  browser eval 'var n=[...ui.querySelectorAll(".painting")].filter(el=>el.offsetWidth).length; if(!n||countArt()!==1)throw Error([n,countArt()]);[n,countArt()]'
  browser screenshot --screenshot-format jpeg "$PWD/.shots/$1.jpg" >/dev/null
}
snap items
browser eval 'p.close();p.openShop("shop_gunsmith","fitch");true'
snap trade
browser eval 'p.close();for(const text of ["Healing Tonic ×4","Tin of Beans","Silver Nugget","Stopped Pocket Watch"])g.rpg.chat.add({who:"",text,channel:"loot",forYou:false});s.addMoney(8);p.chatTab="ledger";p.open("chat");true'
snap receipt
browser eval 'p.close();window.q=g.rpg.quests.view("mq12");p.openDialogue({npc:q.turnIn||q.giver,turnIns:[q],lines:[],offers:[]},()=>{});true'
snap payout
browser errors
