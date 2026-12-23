#!/usr/bin/env bash
# After bake, Vite on 5313. Stage story turns, then use only the public buttons.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { nice -n 15 agent-browser "$@"; }
trap 'browser close >/dev/null' EXIT
browser set viewport 402 874 3
browser open 'http://127.0.0.1:5313/?new&opening=none&lvl=12&gear&peace&poi=brasscap&touch&tier=phone'
for n in 1 2 3 4; do if browser wait --fn 'window.__bc?.game.frames > 15';then break;fi;browser errors|head -3;browser console|tail -3;done
browser eval --stdin < tools/bots/thumbs.js >/dev/null

browser eval --stdin <<'JS'
(async()=>{
 window.g=__bc.game;window.s=g.state;window.p=g.rpg.panels;window.n=g.extras.bugle;
 window.ev=(await import('/src/core/events.ts')).bus;window.bot=__thumbs(g,__bc.input);window.tap=q=>bot.click(document.querySelector(q));
 window.turn=i=>{const questId='mq'+String(i).padStart(2,'0');s.save.quests[questId]={state:'done',objective:10,count:1};ev.emit('quest:completed',{questId});return [n.latest,n.pending,g.player.pos.toArray()]};
 document.querySelector('.bugle-turn')?.click();return turn(5)
})()
JS
browser wait --fn 'document.querySelector(".bugle-turn img")?.naturalWidth>0'
browser eval 'let b=document.querySelector(".bugle-turn");let result=[b?.innerText,g.paused,n.until-performance.now()];b?.click();[result,g.paused,__bc.input.enabled,n.wall]'
browser wait 450
browser eval 'g.rpg.interact.get("bugle:stand").use();[p.current,p.edition,document.querySelector(".bugle-page")?.innerText]'
browser wait 600
browser eval 'if(p.edition!==2)throw Error("Stand did not offer the current issue");p.close();turn(13)'
browser wait --fn '!!document.querySelector(".bugle-turn")'
browser eval 'window.until=n.until;true'
browser wait --fn '!document.querySelector(".bugle-turn")'
browser eval 'if(g.paused || performance.now()<until || performance.now()-until>1800) throw Error("Card did not release game on time");performance.now()-until'
browser eval '[g.paused,n.until-performance.now(),n.wall,document.querySelector(".bugle-turn")?.innerText,__bc.input.enabled]'
browser eval 'p.open("quests");true'
browser wait 550
browser eval 'tap(".bugle-link");[p.edition,bot.miss,document.querySelector(".bugle-page")?.innerText]'
browser wait 450
browser eval 'tap("[data-act=bugle][data-arg=\"7\"]");[p.edition,bot.miss,document.querySelector(".bugle-page")?.innerText]'
browser wait 400
browser eval 'if(p.edition!==7 || Object.keys(bot.miss).length) throw Error("Missing back page");p.close();[document.querySelectorAll(".bugle-page img").length,g.frames]'
browser errors |head -4
