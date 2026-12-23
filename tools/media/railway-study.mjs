import {browserUrlAsync,connect,closeSession} from './cdp.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
const session='siding-'+process.pid
process.env.AGENT_BROWSER_ARGS='--mute-audio,--enable-unsafe-webgpu'
const p=await connect(await browserUrlAsync(session))
p.on(m=>{if(m.method==='Runtime.exceptionThrown') console.log(m.params.exceptionDetails.exception?.description?.slice(0,450))})
const [step,format='phone',...shots]=process.argv.slice(2)
const phone=format==='phone',width=phone?402:1440,height=phone?874:900
try{
await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:phone?3:1,mobile:phone})
await p.initScript('window.__MEDIA_OPTS={fresh:true,touch:'+phone+'};'+readFileSync('tools/media/init.js','utf8'))
await p.open('http://127.0.0.1:5315/?media&new&opening=none&train=112&trainv=0&drifter=2&'+(phone?'touch&tier=phone':'tier=desktop'))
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
  vista:[[16,22,-78],[0,2,0],phone?25:12],
  high:[[-52,61,0],[0,2,0],phone?27:10],
  across:[[13,5,-11],[0,1.9,0],phone?91:37],
  inside:[[0,2.7,-4.93],[0,2,0],phone?91:68],
  back:[[0,2.7,4.93],[0,1.98,0],phone?91:68],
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
for(const name of shots){
for(const i of name==='outside'?[-1,0,1,2,3,4]:['across','porch','vista','high'].includes(name)?[4]:[0,1,2,3,4]){
  await p.eval('G.state.setFlag("rail:car",'+i+');view(...'+JSON.stringify(views[name])+');true')
  await p.eval('advance('+(i<=0?10:4)+')',90000)
  console.log(name,i,await p.eval('[S.car?.mesh.visible,S.car?.far.visible,G.gfx.camera.position.toArray()]'))
  writeFileSync('.shots/'+step+'-'+format+'-'+name+i+'.jpg',await p.shot(width,height,phone?.6:1,90))
}
}
}finally{p.close();await closeSession(session)}
