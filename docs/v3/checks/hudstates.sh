source /private/tmp/claude-501/s/092779336201/scratchpad/bcm/ab.sh
H=/private/tmp/claude-501/s/092779336201/scratchpad/bcm/hud.js
T="$1"
ev 'const g=__bc.game; window.G=g; setInterval(()=>{ if(g.state.save.hp<g.state.maxHp*0.6) g.state.save.hp=Math.round(g.state.maxHp*0.6); },100); 1' >/dev/null
echo "== rest"; evf $H; shot $T-rest
ev 'const n=G.rpg.npcs.get("larkin"); G.player.teleport(n.pos.x+1.6,n.pos.y+0.1,n.pos.z,-1.57); G.cam.yaw=-1.57; 1' >/dev/null; w 2500
echo "== by a person"; evf $H; shot $T-npc
ev 'G.player.teleport(300,G.terrain.heightAt(300,60)+0.2,60,0); G.cam.yaw=0; 1' >/dev/null; w 2500
ev 'window.F=[]; for(let i=0;i<4;i++){const a=i*0.7-1; const x=300+Math.sin(a)*6,z=60+Math.cos(a)*6; const m=G.mobs.spawn(i%2?"tin_gunhand":"tin_cutthroat",x,G.terrain.heightAt(x,z),z,3.1,{camp:"t",level:10,rare:false}); m.hp=m.maxHp=99999; m.setAggro(true); m.alerted=true; F.push(m);} __bc.input.inject.tap("melee"); 1' >/dev/null; w 3000
echo "== fight, blade"; evf $H; shot $T-fight
ev '__bc.input.inject.tap("ranged"); 1' >/dev/null; w 2500
echo "== fight, guns"; evf $H; shot $T-guns
ev 'F.forEach(m=>G.mobs.despawn(m)); __bc.input.inject.tap("holster"); 1' >/dev/null; w 5500
ev 'G.state.giveItem("dynamite",3); G.horse.call(); 1' >/dev/null; for i in 1 2 3 4 5 6 7 8; do ev 'if(!G.horse.mounted){const h=G.horse; const p=G.player.pos; if(h.pos.distanceTo(p)>4) G.player.teleport(h.pos.x+1.4,h.pos.y+0.1,h.pos.z,0); h.mount();} 1' >/dev/null; w 1200; done
echo "== horse $(ev 'G.horse.mounted+" "+G.horse.present+" "+G.horse.owned')"; evf $H; shot $T-horse
ev '__bc.input.inject.tap("ranged"); 1' >/dev/null; w 2500
echo "== horse, guns"; evf $H; shot $T-horseguns
ev '__bc.input.inject.tap("holster"); G.horse.dismount(); 1' >/dev/null; w 2500
ev 'const p=G.player.pos; const m=G.mobs.spawn("boss_hanged_judge",p.x,p.y,p.z+8,3.1,{camp:"b",level:12})||G.mobs.spawn("boss_deacon",p.x,p.y,p.z+8,3.1,{camp:"b",level:12}); m.hp=m.maxHp=1e6; m.setAggro(true); m.alerted=true; __bc.input.inject.tap("ranged"); m.def.id' ; w 3500
echo "== boss, guns"; evf $H; shot $T-boss
echo "heap $(ev 'performance.memory&&Math.round(performance.memory.usedJSHeapSize/1e6)')"
