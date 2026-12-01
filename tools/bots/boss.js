(()=>{const g=__bc.game, inp=__bc.input, T=__bc.THREE; inp._device='touch'; const Q=window.__bf={log:[],t0:performance.now(),minHp:99999,rolls:0,deaths:0,shots:0,taken:0,last:g.state.hp};
 const BOSS='__BOSS__';
 const el=()=>((performance.now()-Q.t0)/1000).toFixed(0)+'s';
 __bc.bus.on('toast',(e)=>{ if(!/Discovered|Hitching/.test(e.text)) Q.log.push('T@'+el()+':'+e.text)}); __bc.bus.on('banner',(e)=>Q.log.push('B@'+el()+':'+e.title)); __bc.bus.on('enemy:killed',(e)=>Q.log.push('killed '+e.defId+' @'+el()));
 __bc.bus.on('player:died',()=>{Q.deaths++; Q.log.push('DIED @'+el())});
 const c=new T.Vector3();
 window.__ti&&clearInterval(window.__ti);
 window.__ti=setInterval(()=>{ const hp=g.state.hp; if(hp<Q.last) Q.taken+=Q.last-hp; Q.last=hp; Q.minHp=Math.min(Q.minHp,hp); if(g.state.dead){ inp.inject.move(0,0); return }
   if(g.combat.stance!=='gun') g.combat.setStance('gun');
   const boss=g.mobs.list.find(m=>m.def.id===BOSS&&!m.dead);
   let m=null, md=1e9; for(const x of g.mobs.list){ if(x.dead||x.burrowed) continue; if(!x.aggro && x!==boss) continue; const d=x.wpos.distanceTo(g.player.pos); if(d>45) continue; const s=d+(x===boss?6:0); if(s<md){md=s;m=x} }
   const y=g.cam.yaw; const fx=Math.sin(y), fz=Math.cos(y), rx=Math.cos(y), rz=-Math.sin(y);
   if(g.mobs.underBlow){ const a=y+(Q.flip?1.57:-1.57); const wx=Math.sin(a), wz=Math.cos(a); inp.inject.move(-(wx*rx+wz*rz), wx*fx+wz*fz); if(Math.random()<0.5){ inp.inject.tap('dodge'); Q.rolls++; Q.flip=Math.random()<0.5 } return }
   if(hp<g.state.maxHp*0.45) inp.inject.tap('heal');
   if(!m){ inp.inject.move(0,0); return }
   const d=m.wpos.distanceTo(g.player.pos);
   m.center(c); const e=g.gfx.camera.position; const ax=c.x-e.x, ay=c.y-e.y, az=c.z-e.z; g.cam.yaw=Math.atan2(ax,az); g.cam.pitch=Math.atan2(ay,Math.hypot(ax,az));
   inp.inject.move(Q.flip?0.5:-0.5, d<6?-1:d>20?1:0); if(Math.random()<0.03) Q.flip=!Q.flip;
   inp.inject.tap('attack'); Q.shots++ },110);
 window.__bs=()=>{const p=g.player.pos; const b=g.mobs.list.find(m=>m.def.id===BOSS); return el()+' L'+g.state.level+' pl '+p.x.toFixed(0)+','+p.y.toFixed(1)+','+p.z.toFixed(0)+' hp '+g.state.hp+'/'+g.state.maxHp+' min '+Q.minHp+' taken '+Q.taken+' rolls '+Q.rolls+' shots '+Q.shots+' deaths '+Q.deaths+' boss '+(b?(b.dead?'DEAD':Math.round(b.hp)+'/'+b.maxHp+' L'+b.level+(b.aggro?' aggro':' idle')+(b.invulnerable?' inv':'')+' d '+b.wpos.distanceTo(p).toFixed(0)):'none')+' adds '+g.mobs.list.filter(m=>m.aggro&&!m.dead&&m.def.id!==BOSS).length+' gun '+((g.state.weapon('ranged')||{}).id)+' tonics '+(g.state.inv.count(g.state.bestTonic()||'x'))+' | '+Q.log.splice(0).join(' | ')};
 return window.__bs()})()
