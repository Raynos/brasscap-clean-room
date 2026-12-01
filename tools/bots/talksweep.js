(()=>{const g=__bc.game; const out=window.__tw=[]; const ns=g.rpg.npcs.list.filter(n=>n.pos); let i=-1;
 const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
 (async()=>{ for(const a of ns){ const yaw=a.yaw??0; const fx=Math.sin(yaw), fz=Math.cos(yaw);
   let best='none';
   for(const d of [1.9,2.6]){ g.player.teleport(a.pos.x+fx*d, a.pos.y+0.3, a.pos.z+fz*d, yaw+Math.PI); await sleep(900);
     const dy=(g.player.pos.y-a.pos.y).toFixed(1); const dd=Math.hypot(g.player.pos.x-a.pos.x,g.player.pos.z-a.pos.z).toFixed(1);
     g.rpg.talkTo(a); await sleep(500); const cine=!!g.cam.cine; g.rpg.panels.close(); await sleep(300);
     best=d+':'+(cine?'cine':'NOCINE')+' d'+dd+' dy'+dy; if(cine) break }
   out.push(a.def.id+' '+best) }
  window.__twDone=true })();
 return 'npcs '+ns.length})()
