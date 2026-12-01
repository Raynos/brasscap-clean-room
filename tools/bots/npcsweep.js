(()=>{const g=__bc.game; const out=window.__sw=[]; const ns=g.rpg.npcs.list.filter(n=>n.pos && Math.hypot(n.pos.x-226,n.pos.z-70)>60); let i=-1;
 const step=()=>{ if(i>=0){ const n=ns[i]; out.push(n.def.id+' hp '+g.state.hp+'/'+g.state.maxHp+' sh '+(g.mobs.sense.sheltered?1:0)+' ['+g.mobs.list.filter(c=>c.aggro&&!c.dead).map(c=>c.def.id.replace('tin_','')+'@'+c.wpos.distanceTo(g.player.pos).toFixed(0)).join(',')+']') }
   i++; if(i>=ns.length){ window.__swDone=true; return } const n=ns[i]; g.mobs.calm(); g.state.hp=g.state.maxHp; g.player.teleport(n.pos.x+1.6,n.pos.y+0.4,n.pos.z+1.2,0); setTimeout(step,8000) };
 step(); return 'npcs '+ns.length+': '+ns.map(n=>n.def.id).join(',')})()
