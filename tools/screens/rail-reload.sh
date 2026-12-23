#!/usr/bin/env bash
# Vite on 5313 after bake, isolated browser profile. No peace/gear/lvl.
set -euo pipefail
export AGENT_BROWSER_SESSION="$(agent-browser session id --scope worktree --prefix railway)"
export AGENT_BROWSER_ARGS=--mute-audio
browser() { agent-browser "$@"; }
trap 'browser close >/dev/null' EXIT
ready() {
  for n in 1 2 3 4; do
    if browser wait --fn 'window.__bc?.game.frames > 20'; then return; fi
  done
  browser errors
  exit 1
}
browser set viewport 402 874 3
browser open 'http://127.0.0.1:5313/?new&opening=none&poi=east_portal&touch&tier=phone'
ready
browser eval --stdin <<'JS'
(async () => {
  const {RAIL_SITES} = await import('/src/game/extras/rail-sites.ts');
  const {SPAWNS} = await import('/src/game/data/spawns.ts');
  const g = __bc.game;
  // Enable the story's existing protection gate at the Halt, as mq06 does.
  g.state.setFlag('lift_long_drop', 1);
  for (const site of RAIL_SITES) {
    const roster = SPAWNS.filter(s => s.camp === site.camp);
    g.player.teleport(site.x, g.terrain.heightAt(site.x, site.z)+0.5, site.z, 0);
    g.mobs.scan();
    const guards = g.mobs.list.filter(m => m.camp === site.camp);
    if (guards.length !== roster.length || guards.some(m => m.dead)) throw Error('missing guards '+site.poi);
    const start = g.time;
    while (guards.some(m => m.invulnerable) && g.time - start < 3)
      await new Promise(requestAnimationFrame);
    for (const m of guards) g.mobs.damage(m, 1e6, {dir:g.player.pos.clone().set(1,0,0), flat:true, kind:'bullet'});
    if (!guards.every(m => m.dead) || !g.state.getFlag('rail:open:'+site.poi)) throw Error('kill did not count '+site.poi);
  }
  const warning = g.rpg.saveNow();
  if (warning) throw Error(warning);
  history.replaceState(null, '', location.pathname + location.search.replace('new&', ''));
  return g.extras.railway.stops.map(s=>s.site.poi);
})()
JS
browser reload
ready
browser eval --stdin <<'JS'
(async () => {
  const {RAIL_SITES:sites} = await import('/src/game/extras/rail-sites.ts');
  const {SPAWNS:sp} = await import('/src/game/data/spawns.ts');
  const g = __bc.game, rr = g.extras.railway;
  const before=rr.stops.length, p=g.rpg.panels;
  if(before!==6) throw Error('stops '+before);
  p.syncMarks();
  for(const s of sites){
    const m=sp.filter(x=>x.camp===s.camp);
    g.player.teleport(s.x,g.terrain.heightAt(s.x,s.z)+.2,s.z,0);
    g.mobs.scan();
    if (g.mobs.list.some(x=>x.camp===s.camp&&!x.dead) || !m.every(x=>g.state.getFlag(x.unlessFlag)) ||
      !p.marks.find(x=>x.id===s.poi)?.reopened || !rr.stops.some(x=>x.site===s)) throw Error(s.poi);
  }
  return [before,p.marks.filter(m=>m.reopened).length,Object.keys(g.state.save.flags).filter(k=>k.startsWith('rail:guard:')).length];
})()
JS
