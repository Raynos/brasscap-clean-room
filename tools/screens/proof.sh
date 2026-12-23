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
  if [ "$(wc -c < "$file")" -ge 399000 ]; then
    nice -n 15 magick "$file" -define jpeg:extent=375KB "$file"
  fi
  echo "$file"
}
for size in ${SIZES:-desktop portrait landscape}; do
  case $size in
    desktop) browser set viewport 1440 900 1; query='' ;;
    portrait) browser set viewport 402 874 3; query='&touch&tier=phone' ;;
    landscape) browser set viewport 874 402 3; query='&touch&tier=phone' ;;
  esac
  browser open "http://127.0.0.1:5313/?new&opening=none&peace&poi=brasscap&lvl=9&gear$query${EXTRA:-}"
  if [[ " $* " = *" loading "* ]]; then
    browser wait --fn "document.querySelector('.boot .bar i')?.style.width && !window.__bc" >/dev/null
    shot loading 40
  fi
  browser wait --fn 'window.__bc?.game.frames > 20' >/dev/null
  browser eval 'window.g=__bc.game;window.p=g.rpg.panels; window.h=g.hud; window.r=g.rpg; h.reset(); g.state.giveItem("rev_navy",1); g.state.giveItem("hat_campaign",1); [innerWidth, innerHeight, devicePixelRatio, h.layoutKind, g.gfx.tier.name, g.gfx.renderer.info.render.triangles, g.gfx.renderer.info.render.drawCalls]'
  for screen in "${@:2}"; do
    case $screen in
      loading) continue ;;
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
    case $screen in talk|death|prompt|character) delay=1100 ;; esac
    shot "$screen" "$delay"
  done
  browser errors | head -10
done
