// Run "node tools/look/firstTen.mjs <take> [--ladder]" from the repo root.
// Simulated phone, fresh slot, media clock. The straight run takes the high gap
// automatically. --ladder also retraces the coach end via its Climb up prompt.
import {appendFileSync, mkdirSync, openSync, readFileSync, writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {browserUrl,closeSession,connect} from '../media/cdp.mjs';

const name=process.argv[2];
if(!name||!/^\w[\w-]*$/.test(name))throw Error('Give the recording a name');
const dir='.shots/motion/first-'+name, session='motion-first-5311';
mkdirSync(dir,{recursive:true});
const fd=openSync(dir+'/vite.log','w'), log=dir+'/log.jsonl';
writeFileSync(log,'');
const base='http://127.0.0.1:5311/';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5311','--strictPort'],{stdio:['ignore',fd,fd]});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const read=file=>readFileSync('tools/'+file,'utf8');
let page;
async function route(ladder) {
  const {game:g,THREE}=window.__bc, {hands,foes,picked,scenes,push,turn,still}=__pl;
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const a=g.player.anim;
  window.report=()=>{
    const v=g.train.riding, l=g.player.pos, vec=new THREE.Vector3();
    const local=p=>(v?g.train.toLocal(v,p,vec):p).toArray().map(x=>+x.toFixed(3));
    return {n:__media.frame,frame:g.frames,car:g.train.vehicles.indexOf(v),pos:local(l),mode:g.player.mode,ground:g.player.grounded,
      speed:a.speed, yaw:g.player.yaw,cam:g.cam.yaw, clips:a.playing.map(p=>[p.name,+p.time.toFixed(3),+p.weight.toFixed(2)]),
      seat:!!a.seat,scene:g.story.director.scene?.id,step:__pl.step,err:__pl.err,done:__pl.done,prompt:__pl.picked()?.label,stick:window.__bc.input.moveY,
      bones:[0,2,4,7,10,12,13,15,16].map(i=>local(a.rig.bones[i].getWorldPosition(new THREE.Vector3())))};
  };
  __pl.step='roof';
  await wait(2300);
  let last=-10,was=0,stuck=0;
  for(let i=0;i<1150&&g.story.opening.on&&!g.story.opening.wet;i++){
    if(g.story.director.scene){await scenes();await wait(70);continue}
    const p=g.player,v=g.train.riding??g.train.airborneFrom;
    if(!v){await wait(65);continue}
    const l=g.train.toLocal(v,p.pos,new THREE.Vector3()), car=g.train.vehicles.indexOf(v);
    const target=foes(6).find(m=>Math.abs(m.wpos.y-p.pos.y)<.85);
    const d=target?.wpos.distanceTo(p.pos)??99;
    if(ladder&&car===3&&p.mode==='move'&&p.grounded&&l.z< -2.9&&picked()?.label==='Climb up'){
      ladder=false;
      still();
      __pl.step='ladder';
      for(let j=0;j<9;j++){turn(v.yaw+Math.PI,-.16,.46);await wait(60)}
      if(picked()?.label==='Climb up'){hands.tap('interact');await wait(1100)}
      __pl.step='roof';
      continue;
    }
    const approach=car===3&&l.z>1.3&&p.grounded;
    hands.hold('sprint',!target&&!approach);
    const s=Math.max(-.38,Math.min(.38,-l.x*.65));
    const yaw=target?Math.atan2(target.wpos.x-p.pos.x,target.wpos.z-p.pos.z):v.yaw+s;
    turn(target?yaw:v.yaw,-.13,.34);
    if(d<1.75)still();else push(Math.sin(yaw),Math.cos(yaw),approach ? .52 : 1);
    stuck=p.grounded&&Math.abs(l.z-was)<.055?stuck+1:0;
    was=l.z;
    const jump=document.querySelector('.actions .b-dodge')?.getAttribute('aria-label')==='Jump';
    if(d<2.55&&p.grounded)hands.tap('attack');
    else if(p.grounded&&i-last>7&&p.mode==='move'){
      if(picked()?.label==='Climb up'&&l.z>1.3){still();hands.tap('interact');last=i;__pl.step='ladder'}
      else if(jump&&(stuck>=2||v.model.kind==='flatcar'&&l.z<1||car===4&&l.z>3)){
        hands.tap('jump');last=i;
      }else if(stuck>10){hands.tap('dodge');last=i}
    }
    await wait(65);
  }
  hands.hold('sprint',false);
  if(g.story.opening.on&&!g.story.opening.wet)throw Error('Roof timeout');
  still();
  __pl.step='river';
  for(let i=0;i<500&&!a.seat;i++){await scenes();await wait(120)}
  if(!a.seat) throw Error('No bench');
  __pl.step='bench';
  await scenes();
  await wait(6600);
  const yaw=g.player.yaw;
  __pl.step='porch';
  for(let i=0;i<105;i++){
    const angle=i<11?yaw:yaw+Math.PI/2;
    turn(yaw+Math.PI/2,-.16,.19);
    if(i===5&&a.seat)still();
    push(Math.sin(angle),Math.cos(angle),.53);
    await wait(65);
  }
  still();
  await wait(650);
  __pl.done=true;
}
try{
  for(let i=0;i<60;i++){if(await fetch(base).then(()=>true,()=>false))break;await sleep(150)}
  page=await connect(browserUrl(session));
  const p=page;
  await p.viewport(402,874,3);
  await p.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await p.initScript('window.__MEDIA_OPTS={fresh:true,touch:true,virtualNow:true,seed:373};'+read('media/init.js'));
  await p.open(base+'?new&media&touch&tier=phone&opening=roof',{poll:true});
  await p.eval('window.__media.post=()=>{if(window.__bc?.game.frames>=8)__media.freeze()};void 0');
  for(let i=0;!await p.eval('__media.frozen');i++){
    if(i>=240)throw Error(await p.eval('document.body.innerText.slice(-1000)'));
    await sleep(250);
  }
  await p.eval(read('bots/thumbs.js').replace("press(q('.actions .b-dodge'))","press(q('.actions .b-dodge'),300)")+'\n;void 0');
  const bot=read('bots/player.js').split('  P.start(window.__plo)')[0]+'Object.assign(P,{foes,picked,scenes,hands,still,turn,push});})();';
  await p.eval(bot);
  await p.eval('__media.fast=true;__media.pre=()=>{__media.pre=null;('+route.toString()+')('+process.argv.includes('--ladder')+').catch(e=>__pl.err=e.stack)};void 0');
  let last='';
  for(let i=0;i<1900;i++){
    const r=await p.eval('new Promise((res,rej)=>{let n=0;__media.post=()=>{if(++n===6){__media.freeze();try{res(report())}catch(e){rej(e)}}};__media.thaw()})',30000);
    const id=[r.step,r.car,r.mode,r.scene,r.clips.map(c=>c[0]).join(',')].join(' ');
    if(i%40===0||id!==last)console.log(i,id,r.pos);
    last=id;
    writeFileSync(dir+'/'+String(i).padStart(5,'0')+'.jpg',await p.shot(402,874,1/3,82));
    appendFileSync(log,JSON.stringify(r)+'\n');
    if(r.err)throw Error(r.err);
    if(r.done){if(r.seat||r.step!=='porch')throw Error('Did not walk away');break;}
  }
}finally{
  server.kill('SIGTERM');
  page?.close();
  await closeSession(session);
}
