import {browserUrlAsync,connect,closeSession} from './cdp.mjs'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
mkdirSync('.shots',{recursive:true})
const session='arms-'+process.pid
process.env.AGENT_BROWSER_IDLE_TIMEOUT='1800000'
process.env.AGENT_BROWSER_ARGS='--mute-audio,--enable-unsafe-webgpu'
const p=await connect(await browserUrlAsync(session))
p.on(m=>{if(m.method==='Runtime.exceptionThrown') console.log(m.params.exceptionDetails.exception?.description?.slice(0,450))})
const [step,format='phone',drifter=0]=process.argv.slice(2)
const phone=format==='phone',width=phone?402:1440,height=phone?874:900
try{
await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:phone?3:1,mobile:phone})
await p.initScript('window.__MEDIA_OPTS={fresh:true,touch:'+phone+'};'+readFileSync('tools/media/init.js','utf8'))
await p.open('http://127.0.0.1:5315/?media&new&opening=none&lvl=12&gear&peace&poi=brasscap&drifter='+drifter+'&'+(phone?'touch&tier=phone':'tier=desktop'))
for(let attempt=0;attempt<3;attempt++){
  try {
    await p.eval(`new Promise((ok,fail)=>{let n=0; const t=setInterval(()=>{if(window.__bc?.game?.frames>4){clearInterval(t);ok(true)}else if(++n>450){clearInterval(t);fail(document.body.innerText.slice(-500))}},300)})`,150000)
    break
  } catch(err){if(attempt===2 || !String(err).includes('navigated'))throw err;await new Promise(ok=>setTimeout(ok,1000))}
}
console.log(await p.eval(`(()=>{
const g=__bc.game,H=__media;
window.G=g;window.H=H;
window.advance=n=>new Promise(resolve=>{H.post=()=>{if(--n<=0){H.post=null;H.freeze();resolve(true)}};H.thaw()})
g.hud.reset();g.combat.setStance('gun');H.freeze()
return [g.gfx.tier.name,innerWidth,innerHeight,devicePixelRatio,g.player.human.file?.info.name,g.paused]
})()`))
await p.eval('advance(35)',110000)
await p.eval(`(async()=>{
const {planReload}=await import('/src/game/hands-logic.ts')
const v=G.combat.vm, update=v.update.bind(v);
window.pose=(cls,action)=>{
  v.set(cls,7);
  v.draw(); v.side=0;v.kick.fill(0);v.kickV.fill(0);v.bob=0;v.leverT=-1;
  const ads=action==='aim'?1:0;
  const cam=G.gfx.camera;
  const opts={on:true,seen:true,ads,speed:0,lookX:0,lookY:0,sprint:false,air:false,tanY:Math.tan(cam.fov*Math.PI/360),aspect:cam.aspect,far:30};
  for(let i=0;i<55;i++)update(1/60,opts);
  if(action==='fire'){v.fire(1.17,false);for(let i=0;i<5;i++)update(1/60,opts)}
  if(action==='load'){
    const n={revolvers:12,lever:10,coachgun:2,buffalo:1}[cls];
    const plan=planReload(cls,n,n,2.4);
    v.reload(plan);v.reloadT=plan.open+plan.each*.54;update(0,opts);
  }
  v.update=()=>update(0,opts);
  let tris=0,draws=0,arms=0;
  v.root.traverseVisible(m=>{
    if(!m.isMesh)return;
    const n=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;
    draws++;tris+=n;
    if(['grip','support','feed','sleeve'].includes(m.name))arms+=n;
  });
  if(arms>=7000 || draws>6 || !G.cam.heroHidden || G.combat.held?.mesh.layers.mask!==8 || v.gunR.mesh.layers.mask!==1 || v.gunR.fittings!==7)throw Error('viewmodel budget, layers or fittings');
  return {tris,draws,arms};
};
return true;
})()`)
for(const cls of ['revolvers','lever','coachgun','buffalo']){
  for(const action of ['rest','aim','fire','load']){
    console.log(cls,action,await p.eval('pose("'+cls+'","'+action+'")'));
    await p.eval('advance(3)',90000);
    writeFileSync('.shots/'+step+'-'+cls+'-'+action+'.jpg',await p.shot(width,height,phone?.62:1,91))
  }
}
}finally{p.close();await closeSession(session)}
