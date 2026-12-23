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
window.readTicket=()=>{
  const cards=[...document.querySelectorAll('.boarding')].filter(el=>el.checkVisibility({visibilityProperty:true}));
  if(cards.length!==1)return;
  const el=cards[0],msg=el.querySelector('.msg'),bar=el.querySelector('.bar'),n=+bar.getAttribute('aria-valuenow');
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
  for n in 1 2 3 4; do if browser wait --fn 'window.__bc?.game.frames>0'; then break; fi; done
  snap arrive
  browser eval --stdin <<'JS'
logTicket.disconnect();
check(steps.length>1 && steps.at(-1)[0]===100 && steps.at(-1)[2]>=1,JSON.stringify(steps));
check(steps.every(([pct,,frames,match],i)=>match && (!i||pct>steps[i-1][0]) && (pct<100||frames>0)),'bad progress');
check(!q('.title-screen') && performance.getEntriesByName('boot:frame').length,'handoff');
[innerWidth,innerHeight,devicePixelRatio,steps]
JS
  browser wait --fn '!q(".journey") && __bc.game.frames>12'
  # The train scene begins under its own black fade after GPU completion.
  browser wait --fn '!__bc.game.story.opening?.on || __bc.game.story.opening.t>4.1'
  snap playing
  browser errors
done
