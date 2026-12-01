(()=>{const g=__bc.game, inp=__bc.input, T=__bc.THREE; inp._device='touch'; const Q=window.__qf={log:[],t0:performance.now(),minHp:99999,rolls:0,deaths:0,shots:0};
 const el=()=>((performance.now()-Q.t0)/1000).toFixed(0)+'s';
 __bc.bus.on('toast',(e)=>Q.log.push('T@'+el()+':'+e.text)); __bc.bus.on('banner',(e)=>Q.log.push('B@'+el()+':'+e.title)); __bc.bus.on('enemy:killed',(e)=>Q.log.push('killed '+e.defId+' @'+el()));
 __bc.bus.on('player:died',()=>{Q.deaths++; Q.log.push('DIED @'+el())});
 const vs=g.train.vehicles; const v=vs[Math.max(1,vs.length-3)]; g.player.teleport(v.pos.x, v.pos.y+4.6, v.pos.z, v.yaw);
 if(g.combat.stance!=='gun') g.combat.setStance('gun');
 const c=new T.Vector3();
 window.__ti&&clearInterval(window.__ti);
 window.__ti=setInterval(()=>{ Q.minHp=Math.min(Q.minHp,g.state.hp); if(g.state.dead){ inp.inject.move(0,0); return }
   for(const m of g.mobs.list) if(!m.dead && m.camp==='train') g.mobs.despawn(m);
   const q=g.queen.mob; const y=g.cam.yaw; const fx=Math.sin(y), fz=Math.cos(y), rx=Math.cos(y), rz=-Math.sin(y);
   const rd=g.train.riding;
   { const P=g.player; const r0=rd||Q.lastRd; let loc='-'; if(r0){ const v3=new T.Vector3(); g.train.toLocal(r0,P.pos,v3); loc=v3.x.toFixed(1)+','+v3.y.toFixed(1)+','+v3.z.toFixed(1) } (Q.tr=Q.tr||[]).push((rd?vs.indexOf(rd):'-')+' '+P.mode+' g'+(P.grounded?1:0)+' vy'+P.vel.y.toFixed(1)+' L'+loc+' spd'+g.train.speed.toFixed(0)); if(Q.tr.length>14) Q.tr.shift(); if(rd) Q.lastRd=rd }
   if(!rd){ Q.offT=(Q.offT||0)+1; if(Q.offT===4) Q.trFall=Q.tr.join(' > '); if(Q.offT>12){ Q.falls=(Q.falls||0)+1; Q.log.push('FELL @'+el()+' hp '+g.state.hp+' y '+g.player.pos.y.toFixed(0)+' TRACE '+Q.trFall); const w=vs[Math.max(1,vs.length-3)]; g.player.teleport(w.pos.x, w.pos.y+4.6, w.pos.z, w.yaw); Q.offT=0 } } else Q.offT=0;
   if(g.mobs.underBlow && rd && !window.__noroll){ const ra=rd.yaw+(Q.side?1.57:0); const wx=Math.sin(ra)*(Q.flip?1:-1), wz=Math.cos(ra)*(Q.flip?1:-1); inp.inject.move(-(wx*rx+wz*rz), wx*fx+wz*fz); if(Math.random()<0.5){ inp.inject.tap('dodge'); Q.rolls++; Q.flip=Math.random()<0.5; Q.side=Math.random()<0.6 } return }
   inp.inject.move(0,0);
   if(g.combat.stance!=='gun') g.combat.setStance('gun');
   if(g.state.hp<g.state.maxHp*0.45) inp.inject.tap('heal');
   if(q && !q.dead && !q.burrowed){ q.center(c); const e=g.gfx.camera.position; const ax=c.x-e.x, ay=c.y-e.y, az=c.z-e.z; g.cam.yaw=Math.atan2(ax,az); g.cam.pitch=Math.atan2(ay,Math.hypot(ax,az)); inp.inject.tap('attack'); Q.shots++ } },110);
 window.__qs=()=>{const p=g.player.pos; const q=g.queen.mob; return el()+' pl '+p.x.toFixed(0)+','+p.y.toFixed(1)+','+p.z.toFixed(0)+' riding '+(g.train.riding?vs.indexOf(g.train.riding):'-')+' spd '+g.train.speed.toFixed(1)+' hp '+g.state.hp+'/'+g.state.maxHp+' min '+Q.minHp+' rolls '+Q.rolls+' shots '+Q.shots+' deaths '+Q.deaths+' falls '+(Q.falls||0)+' queen '+(q?(q.dead?'DEAD':Math.round(q.hp)+'/'+q.maxHp+(q.burrowed?' under':' up')+(q.invulnerable?' inv':'')+' d '+q.wpos.distanceTo(p).toFixed(0)):'none')+' gun '+((g.state.weapon('ranged')||{}).id)+' | '+Q.log.splice(0).join(' | ')};
 return 'vehicles '+vs.length+' '+window.__qs()})()
