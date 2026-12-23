#!/usr/bin/env bash
# Observe a fresh title choice, its progress and the first real frame.
# Run in the isolated screens session on Vite port 5313.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { nice -n 15 agent-browser --idle-timeout 30m "$@"; }
trap 'browser close >/dev/null' EXIT
mkdir -p .shots
snap() { browser screenshot --screenshot-format jpeg "$PWD/.shots/ride-$size-$1.jpg" >/dev/null; }
for size in ${SIZES:-portrait landscape desktop}; do
  case $size in
    portrait) browser set viewport 402 874 3; opts='?title&touch&tier=phone' ;;
    landscape) browser set viewport 874 402 3; opts='?title&touch&tier=phone&opening=none' ;;
    desktop) browser set viewport 1440 900 1; opts='' ;;
  esac
  browser open "http://127.0.0.1:5313/$opts"
  browser wait --fn 'document.querySelector(".ts-still img")?.naturalWidth>0'
  browser eval --stdin <<'JS'
window.q=sel=>document.querySelector(sel);
window.check=(v,msg)=>{if(!v)throw Error(msg)};
window.steps=[];
window.firstCard=new MutationObserver(()=>{
  const card=q('#ui.bn > .banner.on:not(.held)');
  if(!card)return;
  window.firstLight={black:+getComputedStyle(q('#story .black')).opacity,
    covered:!!q('#story .hint.on, #story .sub.on'),title:card.querySelector('h2').innerText};
  firstCard.disconnect();
});
firstCard.observe(q('#ui'),{subtree:true,attributes:true,attributeFilter:['class']});
window.readTicket=()=>{
  const cards=[...document.querySelectorAll('.boarding')].filter(el=>el.checkVisibility({visibilityProperty:true}));
  if(cards.length!==1)return;
  const el=cards[0],msg=el.querySelector('.msg'),bar=el.querySelector('.bar'),n=+bar.getAttribute('aria-valuenow');
  if(n===100) {
    const shade=q('#story .black');
    const dark=shade && +getComputedStyle(shade).opacity>0;
    const town=q('.journey') && getComputedStyle(q('.journey')).backgroundImage.includes('loading-');
    window.covered=window.covered!==false && (!dark || !!town);
  }
  if(steps.at(-1)?.[0]!==n)steps.push([n,msg.textContent,window.__bc?.game.frames??0,bar.querySelector('i').style.width===msg.dataset.percent]);
};
window.logTicket=new MutationObserver(readTicket);
logTicket.observe(q('#ui'),{subtree:true,attributes:true,attributeFilter:['aria-valuenow','class']});
!q('[data-front=continue]')
JS
  if browser eval '!!q("[data-front=continue]")' | grep -q true; then
    browser click '[data-front=continue]'
  else
    browser click '[data-front=new]'
    browser click '[data-drifter="0"]'
  fi
  browser wait --fn 'q(".title-screen.answered.waiting") && steps.length'
  snap start
  browser wait --fn 'steps.at(-1)[0]>=6'
  snap wait
  # Capture on the next paint. A second CLI round trip can miss the fade.
  nice -n 15 node --input-type=module - "$size" <<'JS'
import { writeFileSync } from 'node:fs';
import { browserUrl, connect } from './tools/media/cdp.mjs';
const page=await connect(browserUrl(process.env.AGENT_BROWSER_SESSION));
try {
  await page.eval('new Promise(ok=>{function tick(){if(window.__bc?.game.frames>0)ok(true);else requestAnimationFrame(tick)}tick()})',120000);
  const {data}=await page.send('Page.captureScreenshot',{format:'jpeg',quality:87});
  writeFileSync('.shots/ride-'+process.argv[2]+'-arrive.jpg',Buffer.from(data,'base64'));
} finally { page.close(); }
JS
  browser eval --stdin <<'JS'
logTicket.disconnect();
check(steps.length>1 && steps.at(-1)[0]===100 && steps.at(-1)[2]>=1,JSON.stringify(steps));
check(steps.every(([pct,,frames,match],i)=>match && (!i||pct>steps[i-1][0]) && (pct<100||frames>0)),'bad progress');
check(!q('.title-screen') && performance.getEntriesByName('boot:frame').length,'handoff');
check(window.covered!==false,'ticket left on black');
[innerWidth,innerHeight,devicePixelRatio,steps]
JS
  browser wait --fn '!q(".journey") && __bc.game.frames>12'
  # Catch the lookout's actual line after the train fades into view.
  if [ "$size" = portrait ] && browser eval '__bc.game.story.opening.on' | grep -q true; then
    browser wait --fn 'q("#story .sub.on") && +getComputedStyle(q("#story .sub")).opacity>.95'
    browser eval --stdin <<'JS'
const words=q('#story .sub').getBoundingClientRect(), hint=q('#story .hint.on')?.getBoundingClientRect();
check(window.covered===true,'neither a lit roof nor Main Street under the ticket');
check(!window.firstLight,'the quest card flashed before the first instruction or lookout finished');
check(words.top>(hint?.bottom??0) && words.bottom<innerHeight*.43,'speech crosses the rider or goal');
[hint?.bottom,words.top,words.bottom,innerHeight]
JS
    snap lookout
    browser wait --fn '!!window.firstLight' || {
      browser eval '(()=>{const g=__bc.game,m=g.hud.messages;return [g.story.page.coversBanner,g.mobs.inCombat,m.now,m.bq,m.banners,m.bannersHeld,q(".banner")?.outerHTML,q("#ui").className]})()'
      exit 1
    }
    browser eval 'check(firstLight.black===0 && !firstLight.covered && /end of the line/i.test(firstLight.title),JSON.stringify(firstLight));firstLight'
    browser wait 500
    snap quest
  fi
  snap playing
  browser errors
done
