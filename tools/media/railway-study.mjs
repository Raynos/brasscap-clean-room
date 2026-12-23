import {browserUrlAsync,connect,closeSession} from './cdp.mjs'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
mkdirSync('.shots',{recursive:true})
const session='siding-'+process.pid
process.env.AGENT_BROWSER_ARGS='--mute-audio,--enable-unsafe-webgpu'
const p=await connect(await browserUrlAsync(session))
p.on(m=>{if(m.method==='Runtime.exceptionThrown') console.log(m.params.exceptionDetails.exception?.description?.slice(0,450))})
const [step,format='phone',...shots]=process.argv.slice(2)
const phone=format==='phone',width=phone?402:1440,height=phone?874:900
try{
await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:phone?3:1,mobile:phone})
await p.initScript('window.__MEDIA_OPTS={fresh:true,touch:'+phone+'};'+readFileSync('tools/media/init.js','utf8'))
await p.open('http://127.0.0.1:5315/?media&new&opening=none&train='+(shots.includes('wheel')?112:512)+'&trainv=0&drifter=2&'+(phone?'touch&tier=phone':'tier=desktop'))
for(let attempt=0;attempt<3;attempt++){
  try {
    await p.eval(`new Promise((ok,fail)=>{let n=0; const t=setInterval(()=>{if(window.__bc?.game?.frames>4){clearInterval(t);ok(true)}else if(++n>450){clearInterval(t);fail(document.body.innerText.slice(-500))}},300)})`,150000)
    break
  } catch(err){if(attempt===2 || !String(err).includes('navigated'))throw err;await new Promise(ok=>setTimeout(ok,1000))}
}
console.log(await p.eval(`(()=>{
const g=__bc.game,T=__bc.THREE,H=__media;
window.G=g; window.H=H; window.S=g.train.rolling.siding;
const f=S.frame;
window.w=([x,y,z])=>new T.Vector3(f.x+x*f.tz+z*f.tx,f.y+y,f.z-x*f.tx+z*f.tz)
window.view=(eye,at,fov)=>{
g.titleCam=(_,c)=>{c.position.copy(w(eye));c.lookAt(w(at));c.fov=fov;c.updateProjectionMatrix();return w(at)}
};
window.advance=n=>new Promise(resolve=>{H.post=()=>{if(--n<=0){H.post=null;H.freeze();resolve(true)}};H.thaw()})
const a=w([-9,1.2,3])
g.player.placeUnchecked(a.x,a.y,a.z);g.player.grounded=true;
document.getElementById('ui').style.display='none'
H.freeze()
return [g.gfx.tier.name,innerWidth,innerHeight,devicePixelRatio,f,g.paused]
})()`))
const views={
  outside:[[-10,3.45,-1.8],[0,2,0],phone?116:55],
  far:[[-67,34,22],[0,2,0],phone?27:10],
  across:[[13,5,-11],[0,1.9,0],phone?91:37],
  inside:[[0,2.7,-4.93],[0,2,0],phone?91:68],
  back:[[0,2.7,4.93],[0,1.98,0],phone?91:68],
  tools:[[-1.07,2.48,3.17],[1.16,2.174,3.277],phone?112:61],
  porch:[[-2.2,2.75,-10.5],[0,2,-5.1],phone?96:60],
}
if (shots.includes('far')) {
  const eye = await p.eval(`(()=>{
    const ph=G.physics, eyes=[];
    for(let deg=-85;deg<=85;deg+=5)for(let tilt=10;tilt<=70;tilt+=4){
      const a=deg*Math.PI/180, b=tilt*Math.PI/180;
      const eye=[-77*Math.cos(a)*Math.cos(b),2+77*Math.sin(b),77*Math.sin(a)*Math.cos(b)];
      const v=w(eye);
      if([-6,-3,0,3,6].every(z=>[.65,3.65].every(y=>ph.lineOfSight(w([-1.9,y,z]),v))))
        eyes.push(eye);
    }
    return eyes.sort((a,b)=>a[0]-b[0])[0];
  })()`);
  if(eye)views.far[0]=eye;
  console.log('Far eye',views.far[0]);
}
if(shots.includes('walk')){
  await p.eval(`(async()=>{
    const {footRunner}=await import('/src/game/footrunner.node.ts');
    const f=S.frame, r=footRunner(G.physics,G.player);
    G.titleCam=null;
    document.getElementById('ui').style.display='';
    window.walk=(stage,part)=>{
      G.state.setFlag('rail:car',stage);
      S.update();
      G.physics.step();
      const yaw=f.yaw;
      const local=p=>[(p.x-f.x)*f.tz-(p.z-f.z)*f.tx,p.y-f.y,(p.x-f.x)*f.tx+(p.z-f.z)*f.tz];
      const start=w([0,0,-9.57]);
      if(!part){
        G.cam.director.cutTo(yaw);
        G.cam.yaw=yaw;
        G.cam.pitch=-.106;
        if(!r.place(start.x,G.terrain.heightAt(start.x,start.z),start.z,yaw))throw Error('cannot stand on approach');
      }
      const go=(a,move)=>{
        G.cam.yaw=a;
        r.frame(1/60,a,move);
        G.cam.update(1/60,G.player);
      };
      const goal=[-5.7,1.65,1.65,-9.6][part];
      if(part===2)for(let i=1;i<=32;i++)go(yaw+Math.PI*i/32,false);
      let n=0;
      if(part!==2)for(;n<240;n++){
        const dz=goal-local(r.pos)[2];
        if(part===3?dz>=0:dz<=0)break;
        go(yaw+(part===3?Math.PI:0),true);
      }
      go(G.cam.yaw,false);
      return {steps:n,feet:local(r.pos),eye:local(G.gfx.camera.position),light:S.lamp?.intensity};
    };
    return true;
  })()`);
  for(let i=0;i<5;i++)for(let j=0;j<4;j++){
    const res=await p.eval('walk('+i+','+j+')',90000);
    console.log('walk',i,j,JSON.stringify(res));
    if(res.steps>=240||j<3&&Math.abs(res.feet[1]-1.19)>.12||j===1&&(Math.abs(res.eye[0])>1.33||Math.abs(res.eye[2])>5.1||res.eye[1]>3.43))throw Error('Walk or camera left the aisle');
    await p.eval('advance(2)',60000);
    if(j===1||i===4)writeFileSync('.shots/'+step+'-'+format+'-walk'+i+'-'+j+'.jpg',await p.shot(width,height,phone?.6:1,90))
  }
}
await p.eval("document.getElementById('ui').style.display='none';true")
if(shots.includes('wheel')){
  for (const i of [3,5]) for(const a of [0,1.57]){
    console.log('Brake',i,a,await p.eval(`(()=>{
      const t=G.train, v=t.vehicles[${i}], wheel=v.model.brakeWheel;
      const w=(x,y,z)=>t.toWorld(v,wheel.position.clone().add(new __bc.THREE.Vector3(x,y,z)),new __bc.THREE.Vector3());
      G.titleCam=(_,c)=>{c.position.copy(w(${i===3?0.62:-0.62},.71,${i===3?-.55:.55}));c.lookAt(w(0,-.06,0));c.fov=78;c.updateProjectionMatrix();return w(0,0,0)};
      wheel.rotation.y=${a};
      return wheel.grip_r.getWorldPosition(new __bc.THREE.Vector3()).toArray();
    })()`));
    await p.eval('advance(5)');
    writeFileSync('.shots/'+step+'-'+format+'-'+i+'-'+a+'.jpg',await p.shot(width,height,phone?.6:1,90));
  }
}
if(shots.includes('exchange')){
  await p.eval(`(()=>{
    const t=G.train, c=t.vehicles[5], T=__bc.THREE;
    G.state.setFlag('rail:car',4);
    G.state.setFlag('train_owned',1);
    if(G.state.save.quests.mq01)G.state.save.quests.mq01.state='done';
    t.jump(t.haltS+112);
    window.plain=c.model.mesh.geometry;
    window.hidePass=(distance)=>{
      const a=w([0,2,distance]);
      G.player.placeUnchecked(a.x,a.y,a.z);
      view([0,8,distance],[0,8,distance+60],71);
      G.titleCam(0,G.gfx.camera);
      G.gfx.camera.updateMatrixWorld();
    };
    window.seeCar=()=>{
      const at=p=>t.toWorld(c,new T.Vector3(...p),new T.Vector3());
      G.titleCam=(_,cam)=>{cam.position.copy(at([-11.8,3.9,-1.8]));cam.lookAt(at([0,2,0]));cam.fov=innerWidth<500?102:43;cam.updateProjectionMatrix();return at([0,2,0])};
    };
    window.report=()=>[t.vehicles.length,t.rolling.exchange.stage,S.car?.mesh.visible,c.model.mesh.geometry===plain,c.model.mesh.geometry.index.count/3,t.rolling.distant.mesh.geometry.index.count/3];
    seeCar();
    return true;
  })()`);
  for(const [name,cmd] of [
    ['plain','seeCar()'],['out','hidePass(182);G.train.jump(G.train.haltS+G.train.vehicles[5].off)'],['road','G.train.jump(G.train.haltS+112);seeCar()'],
    ['away','G.train.jump(G.train.haltS+116);view(...'+JSON.stringify(views.outside)+')'],
    ['home','hidePass(42);G.train.jump(G.train.haltS+G.train.vehicles[5].off)'],
    ['back','G.train.jump(G.train.haltS+112);view(...'+JSON.stringify(views.outside)+')']
  ]){
    await p.eval(cmd+';true');
    await p.eval('advance(6)',60000);
    const state=await p.eval('report()');
    console.log(name,state);
    if(name==='road'&&(state[0]!==8||state[1]!==4||state[2]||state[3]))throw Error('did not leave the siding');
    if(name==='back'&&(state[1]!==-1||!state[2]||!state[3]))throw Error('did not return');
    if(!['out','home'].includes(name))writeFileSync('.shots/'+step+'-'+format+'-'+name+'.jpg',await p.shot(width,height,phone?.6:1,90));
  }
}
for(const name of shots.filter(n=>n!=='walk'&&n!=='exchange'&&n!=='wheel')){
for(const i of name==='outside'?[-1,0,1,2,3,4]:['across','porch','tools'].includes(name)?[4]:[0,1,2,3,4]){
  await p.eval('G.state.setFlag("rail:car",'+i+');view(...'+JSON.stringify(views[name])+');true')
  await p.eval('advance('+(i<=0?10:4)+')',90000)
  console.log(name,i,await p.eval('[S.car?.mesh.visible,S.car?.far.visible,G.gfx.camera.position.toArray()]'))
  writeFileSync('.shots/'+step+'-'+format+'-'+name+i+'.jpg',await p.shot(width,height,phone?.6:1,90))
}
}
}finally{p.close();await closeSession(session)}
