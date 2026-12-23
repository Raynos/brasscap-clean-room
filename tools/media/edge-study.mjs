import {browserUrlAsync,connect,closeSession} from './cdp.mjs'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
mkdirSync('.shots',{recursive:true})
// Keep the comparison in the live renderer with the previous geometry.
const oldSource=execFileSync('git',['show','4d4d284:src/chars/weapons.ts'],{encoding:'utf8'})
writeFileSync('.shots/prior-weapons.ts',oldSource.replaceAll("from '../","from '../src/").replaceAll("from './","from '../src/chars/"))
const session='edge-'+process.pid
process.env.AGENT_BROWSER_IDLE_TIMEOUT='1800000'
process.env.AGENT_BROWSER_ARGS='--mute-audio,--enable-unsafe-webgpu'
const p=await connect(await browserUrlAsync(session))
p.on(m=>{if(m.method==='Runtime.exceptionThrown') console.log(m.params.exceptionDetails.exception?.description?.slice(0,450))})
const [step,study='navy',format='phone',drifter=0]=process.argv.slice(2)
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
g.hud.reset();g.combat.setStance('melee');H.freeze()
return [g.gfx.tier.name,innerWidth,innerHeight,devicePixelRatio,g.player.human.file?.info.name,g.paused]
})()`))
await p.eval('advance(35)',110000)

await p.eval(`(async()=>{
 const T=__bc.THREE;
 const {buildWeapon}=await import('/src/chars/weapons.ts');
 const prior=await import('/.shots/prior-weapons.ts');
 const {WEAPONS}=await import('/src/game/data/weapons.ts');
 const hero=G.player.human;
 G.combat.putAway();G.combat.update=()=>{};
 document.getElementById('ui').style.display='none';
 let live;
 window.edge=(cls,old)=>{
   if(live)live.mesh.removeFromParent();
   const heavy=cls==='maul'||cls==='pick', tool=cls==='dynamite'||cls==='lariat';
   const item=WEAPONS.find(w=>w.cls===cls&&(cls!=='pick'||w.id==='pick_silvertooth'));
   live=(old?prior.buildWeapon:buildWeapon)(cls,undefined,0,item);
   hero.sockets.handR.add(live.mesh);
   G.player.anim.weapon=live;G.player.anim.carry=heavy?'heavy':'blade';
   G.titleCam=(_,c)=>{
    const mesh=live.mesh;
    const q=mesh.getWorldQuaternion(new T.Quaternion());
    const top=live.tip.clone().normalize();
    const len=live.tip.length();
    const at=cls==='lariat'?new T.Vector3(0,-.155,0):top.clone().multiplyScalar(tool?0:heavy?len*.34:len*.41);
    mesh.localToWorld(at);
    const side=new T.Vector3(-1,.05,.07).applyQuaternion(q);
    if(side.dot(hero.root.getWorldPosition(new T.Vector3()).sub(at))>0)side.negate();
    c.position.copy(at).addScaledVector(side,heavy?1.33:cls==='sabre'?1.08:cls==='lariat'?.86:cls==='dynamite'?.46:.6);
    c.up.copy(cls==='lariat'?new T.Vector3(0,1,0):top).applyQuaternion(q);
    c.lookAt(at);c.fov=66;c.updateProjectionMatrix();
    return at;
   };
   return live.near??live.mesh.geometry.index.count/3;
 };
 return true;
})()`)
for(const cls of ['knife','sabre','pick','maul','hatchet','lariat','dynamite']){
 for(const old of [true,false]){
  console.log(cls,old,await p.eval('edge("'+cls+'",'+old+')'));
  await p.eval('advance('+(old?18:4)+')',90000);
  writeFileSync('.shots/'+step+'-'+cls+'-'+(old?'before':'after')+'.jpg',await p.shot(width,height,phone?.62:1,92));
 }
}
}finally{p.close();await closeSession(session)}
