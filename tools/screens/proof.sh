#!/usr/bin/env bash
# Run from the repo root, after bake, with Vite on 5313. Staged states in the real game.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix screens)"
export AGENT_BROWSER_ARGS="--mute-audio"
out="docs/v3/build/choices/screens/$1"
mkdir -p "$out" .shots
browser() { nice -n 15 agent-browser "$@"; }
trap 'browser close >/dev/null' EXIT
shot() {
  local file="$out/$size-$1.jpg"
  browser wait "${2:-350}" >/dev/null
  browser screenshot --screenshot-format jpeg --screenshot-quality 80 "$PWD/$file" >/dev/null
  nice -n 15 magick "$file" -resize '1120x1050>' -define jpeg:extent=55KB "$file"
  echo "$file"
}
for size in ${SIZES:-desktop portrait landscape}; do
  case $size in
    desktop) browser set viewport 1440 900 1; query='' ;;
    portrait) browser set viewport 402 874 3; query='&touch&tier=phone' ;;
    landscape) browser set viewport 874 402 3; query='&touch&tier=phone' ;;
  esac
  if [ "$2" = roof ]; then
    browser open "http://127.0.0.1:5313/?new&opening=roof$query"
    browser wait --fn 'window.__bc?.game.story.opening.t > 4.1 && document.querySelector("#story .hint.on") !== null'
    shot roof 70
    continue
  fi
  browser open "http://127.0.0.1:5313/?new&opening=none&peace&poi=brasscap&lvl=9&gear$query${EXTRA:-}"
  if [[ " $* " = *" loading "* ]]; then
    browser wait --fn "document.querySelector('.boot .bar i')?.style.width && !window.__bc" >/dev/null
    shot loading 40
    if [[ " $* " = *" arrival "* ]]; then
      browser wait --fn 'document.querySelector(".journey.arrived") && window.__bc?.game.frames > 0' >/dev/null
      # Hold the actual first-frame card still for the camera on slow runners.
      browser eval 'const card=__bc.game.hud.boot.cloneNode(true);card.id="capture-arrival";card.classList.remove("gone");__bc.game.hud.root.append(card)' >/dev/null
      shot arrival 10
      browser eval 'document.querySelector("#capture-arrival").remove()' >/dev/null
    fi
  fi
  browser wait --fn 'window.__bc?.game.frames > 20' >/dev/null
  browser eval 'window.g=__bc.game;window.p=g.rpg.panels; window.h=g.hud; window.r=g.rpg; h.reset(); g.state.giveItem("rev_navy",1); g.state.giveItem("hat_campaign",1); [innerWidth, innerHeight, devicePixelRatio, h.layoutKind, g.gfx.tier.name, g.gfx.renderer.info.render.triangles, g.gfx.renderer.info.render.drawCalls]'
  for screen in "${@:2}"; do
    case $screen in
      loading|arrival) continue ;;
      opening) js='h.showBanner("End of the Line", "Main quest accepted", true);g.story.page.hint("Go on","Along the roofs, to the engine",3.5)' ;;
      idle) js='h.reset()' ;;
      effects) js='const a=g.player.pos;const m=g.mobs.spawn("tin_cutthroat",a.x,a.y,a.z+5,3.14,{camp:"proof",level:9,rare:false});m.cut(1,10);m.sunder(0.5,0.4,10);g.mobs.focus=m;g.mobs.focusT=8;g.state.addBuff("power",0.2,30,"proof");h.reset()' ;;
      play) js='h.reset(); h.toast("Saved", "info"); window.dispatchEvent(new MouseEvent("pointermove"))' ;;
      prompt) js='const a=r.npcs.get("fitch").pos;g.player.teleport(a.x+1.55,a.y,a.z,-Math.PI/2);g.cam.director.cutTo(-Math.PI/2)' ;;
      talk) js='r.talkTo(r.npcs.get("fitch"));p.tickTalk(10)' ;;
      board) js='r.readBoard();p.tickTalk(10)' ;;
      offer|reward) js="const q=r.quests.list('available')[0] ?? r.quests.tracked()[0]; p.openDialogue({npc:'larkin',lines:[],turnIns:'$screen'==='reward'?[q]:[],offers:'$screen'==='offer'?[q]:[]},()=>{})" ;;
      shop) js='p.openShop("shop_gunsmith","fitch"); p.select("rev_navy")' ;;
      sell) js='p.openShop("shop_gunsmith","fitch");p.setTab("sell"); p.select(String(g.state.save.bags.findIndex(b=>b.id==="tonic_small")))' ;;
      bags) js='p.open("bags"); p.select(String(g.state.save.bags.findIndex(b=>b.id==="rev_navy")))' ;;
      skills) js='p.open("character");if(p.tabs.querySelector("[data-arg=skills]"))p.setTab("skills");else p.select("ranged")' ;;
      records) js='p.open("character");p.setTab("records")' ;;
      settings|controls) js="p.open('pause');p.select('$screen')" ;;
      death) js='h.reset();g.state.damage(100000,"fall")' ;;
      quests) js='p.open("quests");if(!r.quests.tracked().length || !r.quests.list("active").length)p.setTab("available")' ;;
      *) js="p.open('$screen')" ;;
    esac
    browser eval "(()=>{p.close();$js;return p.current ?? p.talk?.steps[p.talk.i]?.k ?? g.player.mode})()"
    delay=380
    if [ "$screen" = idle ]; then delay=4600; fi
    case $screen in talk|prompt|character) delay=1100 ;; death) browser wait --fn 'document.querySelector("#ui.fallen .banner.on") !== null' >/dev/null ;; esac
    shot "$screen" "$delay"
  done
  browser errors | head -10
done
