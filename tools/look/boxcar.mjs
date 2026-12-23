// Run from the motion worktree with a browser seat. Real train, fixed
// 60 Hz game clock, every second frame encoded once at 30 fps.
// Release the seat when capture ends. Run again with --encode offline.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { browserUrlAsync, closeSession, connect } from '../media/cdp.mjs';

const dir='.shots/motion/boxcar', session='motion-boxcar-5311';
const proof='docs/v3/build/choices/motion/boxcar-';
const url='http://127.0.0.1:5311/';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
mkdirSync(dir,{recursive:true});

// Change the lens, never the time step. Look along the bars from the
// ladder side. Follow a fraction of the rise so the end stays in frame.
function prepare(){
  const {game:g,THREE:T,input}=window.__bc;
  const H=window.__media, tr=g.train, pl=g.player, flat=tr.vehicles[3], box=tr.vehicles[2];
  H.freeze();H.fast=true;
  tr.scripted=true;tr.speed=13;tr.hold('story',13);
  document.querySelector('#ui').style.display='none';
  const label=document.createElement('div');
  label.style.cssText='position:fixed;left:0;top:0;right:0;padding:11px;background:#211913e8;color:#ffe3ae;font:bold 14px system-ui;z-index:1000000';
  document.body.append(label);
  const at=new T.Vector3(), eye=new T.Vector3(), local=new T.Vector3();
  g.titleCam=(_,c)=>{
    tr.toLocal(box,pl.pos,local);
    at.set(local.x,3.36+(local.y-2.9)*.43,-5.26+(local.z+5.26)*.67);
    eye.copy(at);eye.x-=5.1;eye.z-=.54;eye.y+=.22;
    c.position.copy(box.node.localToWorld(eye));
    c.lookAt(box.node.localToWorld(at));
    c.fov=55;c.updateProjectionMatrix();
    return at;
  };
  const launch=pl.launch.bind(pl);
  let bars,old,frame,first,landed,air;
  pl.launch=(x,y,z,seconds,path)=>{
    if(!path)throw Error('The crossing did not select the end climb');
    first=frame;
    // Replay the previous horizontal velocity and four-bar push on
    // exactly the same stretch of track. The other takes use the live path.
    if(old && pl.anim.trainClimb) {
      const clip=pl.anim.trainClimb;
      clip.bar={...clip.bar,push:4*.36};
    }
    return launch(x,y,z,seconds,old?undefined:path);
  };
  H.pre=()=>{
    ++frame;
    g.cam.yaw=flat.yaw;
    input.inject.move(0,bars&&frame>=0?1:0);
    if(!bars&&frame===14)tr.climb(box);
  };
  window.advance=n=>new Promise(resolve=>{
    H.post=()=>{
      air ||= !pl.grounded && pl.mode==='leap';
      landed ||= air && pl.grounded && tr.riding===box;
      if(--n<=0){
        H.freeze();
        resolve({frame,first,landed,car:tr.vehicles.indexOf(tr.riding),speed:tr.speed,xyz:tr.toLocal(box,pl.pos,local).toArray()});
      }
    };
    H.thaw();
  });
  window.take=async (byLadder,before)=>{
    bars=byLadder;old=before;frame=-31;first=-1;air=landed=false;
    label.textContent=(before?'BEFORE':'AFTER')+'   /   '+(bars?'LADDER':'CLIMB UP')+'   /   1×   ·   SIMULATED PHONE';
    tr.riding=null;tr.airborneFrom=null;tr.hopT=0;
    tr.jump(300);
    g.story.opening.put(flat,new T.Vector3(bars?-.97:0,1.25,bars?3.7:5.24));
    pl.yaw=g.cam.yaw=flat.yaw;
    return advance(30);
  };
  return [g.gfx.tier.name,innerWidth,innerHeight,devicePixelRatio];
}

const takes=['wall-before','wall-after','bars-before','bars-after'];
async function record(){
  const fd=openSync(dir+'/vite.log','w');
  const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5311','--strictPort'],{stdio:['ignore',fd,fd]});
  let page;
  try {
    for(let i=0;i<120;i++){
      if(await fetch(url).then(r=>r.ok,()=>false))break;
      await sleep(200);
    }
    const p=page=await connect(await browserUrlAsync(session));
    await p.viewport(402,874,3);
    await p.initScript('window.__MEDIA_OPTS={fresh:true,touch:true,virtualNow:true,seed:373};'+readFileSync('tools/media/init.js','utf8'));
    await p.open(url+'?new&media&touch&tier=phone&opening=none',{poll:true});
    await p.eval('window.__media.post=()=>{if(window.__bc?.game.frames>=12)__media.freeze()};void 0');
    for(let i=0;!await p.eval('__media.frozen');i++){
      if(i>=600)throw Error(await p.eval('document.body.innerText.slice(-1000)'));
      await sleep(250);
    }
    console.log(await p.eval('('+prepare.toString()+')()'));
    for(const name of takes){
      const frames=[];
      await p.eval('take('+name.startsWith('bars')+','+name.endsWith('before')+')',60000);
      for(let i=0;i<48;i++){
        const f=await p.eval('advance(2)',30000);
        frames.push(f);
        writeFileSync(dir+'/'+name+'-'+String(i).padStart(3,'0')+'.jpg',await p.shot(402,874,1/3,90));
      }
      writeFileSync(dir+'/'+name+'.json',JSON.stringify(frames));
      const last=frames.at(-1);
      console.log(name,last);
      if(last.first<0 || !last.landed || last.frame!==95 || Math.abs(last.speed-13)>.01)throw Error('Missed crossing '+name);
    }
  } finally {
    server.kill('SIGTERM');page?.close();await closeSession(session);
  }
}
if(!process.argv.includes('--encode')){
  await record();
  process.exit(0);
}
const images=[];
for(const name of takes){
  const frames=JSON.parse(readFileSync(dir+'/'+name+'.json','utf8'));
  const first=frames.at(-1).first;
  const landing=frames.find(f=>f.landed).frame;
  for(const dt of [-4,3,6,9,12,17,22,landing-first+2]){
    const i=frames.findIndex(f=>f.frame>=first+dt);
    images.push(dir+'/'+name+'-'+String(i).padStart(3,'0')+'.jpg');
  }
}
for(const [i,kind] of ['wall','ladder'].entries()){
  execFileSync('magick',['montage',...images.slice(i*16,i*16+16),'-geometry','216x+1+1','-tile','8x',
    '-background','#211913','-quality','80',proof+kind+'-side-simulated.jpg'],{env:{...process.env,MAGICK_THREAD_LIMIT:'1'}});
}
// End the running take on the first step before the courier exits the shot.
execFileSync('ffmpeg',['-loglevel','error','-y',...takes.flatMap(name=>['-framerate','30','-i',dir+'/'+name+'-%03d.jpg']),
  '-filter_complex','[0:v][1:v]hstack=inputs=2[a];[2:v][3:v]hstack=inputs=2,trim=end_frame=33[b];[a][b]concat=n=2:v=1:a=0,format=yuv420p[out]',
  '-map','[out]','-c:v','libx264','-threads','2','-preset','fast','-crf','21','-movflags','+faststart',dir+'/side.mp4']);
