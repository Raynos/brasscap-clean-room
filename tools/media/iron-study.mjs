import {browserUrlAsync,connect,closeSession} from './cdp.mjs'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
mkdirSync('.shots',{recursive:true})
const session='iron-'+process.pid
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
g.hud.reset();g.combat.setStance('gun');H.freeze()
return [g.gfx.tier.name,innerWidth,innerHeight,devicePixelRatio,g.player.human.file?.info.name,g.paused]
})()`))
await p.eval('advance(35)',110000)
await p.eval(`(async()=>{
const {planReload}=await import('/src/game/hands-logic.ts')
const {buildWeapon}=await import('/src/chars/weapons.ts')
const {GunCycle}=await import('/src/game/gun-cycle.ts')
const v=G.combat.vm, update=v.update.bind(v), effects=G.vfx.update.bind(G.vfx);
window.pose=(cls,action,iron)=>{
  const url=new URL(location.href);
  url.searchParams.set('iron',iron);
  history.replaceState(null,'',url);
  v.set(null);
  v.set(cls,0,iron==='rare'?{id:cls==='revolvers'?'rev_psalm_and_verse':'display',rarity:'rare'}:undefined);
  v.draw(); v.side=0;v.kick.fill(0);v.kickV.fill(0);v.bob=0;v.leverT=-1;
  const ads=action==='aim'?1:0;
  const cam=G.gfx.camera;
  G.vfx.update=effects;
  effects(4,cam,innerHeight);
  const opts={on:true,seen:true,ads,speed:0,lookX:0,lookY:0,sprint:false,air:false,tanY:Math.tan(cam.fov*Math.PI/360),aspect:cam.aspect,far:30};
  for(let i=0;i<55;i++)update(1/60,opts);
  if(action==='fire'){v.fire(1.17,false);for(let i=0;i<5;i++)update(1/60,opts)}
  if(action==='work'){
    const held=buildWeapon(cls);
    const cycle=new GunCycle();
    cycle.equip(held);
    for(let j=0;j<3;j++){
      v.fire(1.17,false);cycle.fire(held,v.side===0);
      for(let i=0;i<(j<2?25:cls==='lever'?16:cls==='revolvers'?4:7);i++){
        update(1/60,opts);cam.updateMatrixWorld(true);
        cycle.update(1/60,v,G.vfx,cam,false,0,null,null);
        G.vfx.update(1/60,cam,innerHeight)
      }
    }
    G.vfx.update=()=>{};
    held.mesh.geometry.dispose();
  }
  if(action==='load'){
    const n={revolvers:12,lever:10,coachgun:2,buffalo:1}[cls];
    const plan=planReload(cls,n,n,2.4);
    v.reload(plan);v.reloadT=plan.open+plan.each*.54;update(0,opts);
  }
  // A separate inspection angle shows the cheek and the maker's cut.
  if(action==='turn'){
    v.left.visible=false;
    v.right.position.set(.072,-.104,-.52);
    v.right.rotation.set(.22,.85,.07);
    v.update=()=>{};
  }else v.update=()=>update(0,opts);
  let tris=0,draws=0,arms=0;
  v.root.traverseVisible(m=>{
    if(!m.isMesh)return;
    const n=Math.min(m.geometry.drawRange.count,m.geometry.index?.count??m.geometry.attributes.position.count)/3;
    draws++;tris+=n;
    if(['grip','support','feed','sleeve'].includes(m.name))arms+=n;
  });
  if(arms>=7000 || draws>6 || !G.cam.heroHidden || G.combat.held?.mesh.layers.mask!==8 || v.gunR.mesh.layers.mask!==1 || v.gunR.fittings!==0)throw Error('viewmodel budget, layers or fittings');
  return {tris,draws,arms,iron:v.gunR.near??v.gunR.mesh.geometry.index.count/3};
};
return true;
})()`)

const capture=async (name,n=3)=>{
  await p.eval('advance('+n+')',90000);
  writeFileSync('.shots/'+step+'-'+name+'.jpg',await p.shot(width,height,phone?.72:1,93));
}
for(const iron of study==='navy'?['a','b','c']:[study]){
  for(const cls of study==='navy'?['revolvers']:['revolvers','lever','coachgun','buffalo']){
    for(const action of study==='navy'?['rest','aim','turn']:(study==='motion'?['rest','aim','work','load']:['rest','aim','load'])){
      console.log(iron,cls,action,await p.eval('pose("'+cls+'","'+action+'","'+iron+'")'));
      await capture(iron+'-'+cls+'-'+action);
    }
  }
}
if(study!=='navy'){
  console.log(await p.eval(`(()=>{
    const v=G.combat.vm,T=__bc.THREE;
    v.update=()=>{};v.root.visible=false;
    G.hud.reset(); document.getElementById('ui').style.display='none';
    const floor=G.physics.groundY(211.8, G.player.pos.y+1.7, 90.1,12);
    G.player.placeUnchecked(211.8,floor,90.1);
    window.wall=(dx,z=90.15)=>{
      G.titleCam=(_,c)=>{
        c.position.set(208.61+dx,floor+1.8,z);
        const target=new T.Vector3(208.61,floor+1.8,z);
        c.lookAt(target);c.fov=69;c.updateProjectionMatrix();return target;
      };
    };
    wall(4.1);return [floor,G.player.pos.y];
  })()`))
  await capture('wall',20);
  await p.eval('wall(2.25,89.7);true');
  await capture('detail',5);
}
}finally{p.close();await closeSession(session)}
