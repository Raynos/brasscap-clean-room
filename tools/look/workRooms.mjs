// Six live workers. Vite on 5311, muted headless WebGPU MEDIA_SESSION.
import { readFileSync, writeFileSync } from 'node:fs';
import { browserUrl, connect } from '../media/cdp.mjs';

const marks = [
  // id, caption, offset of lens from floor mark and its aim height
  ['saloon-bar', 'Saloon • wipe', -2.1,1.62,-1.12,1.21],
  ['saloon-cards', 'Saloon • deal', -2.17,1.02,-.46,.96],
  ['sheriff-floor', 'Sheriff • sweep', 1.54,1.58,-2.58,.93],
  ['guns-bench', 'Gunsmith • hammer', .18,1.52,-2.36,1.1],
  ['store-stock', 'Store • carry', -2.15,1.51,1.13,1.12],
  ['telegraph-bench', 'Telegraph • read', 1.98,1.37,1.62,.84],
];
const kit = name => readFileSync('tools/media/' + name + '.js', 'utf8');
const P = await connect(browserUrl(process.env.MEDIA_SESSION));
try {
  await P.viewport(402,874,3);
  await P.initScript('window.__MEDIA_OPTS={touch:true,virtualNow:true};\n'+kit('init'));
  await P.open('http://127.0.0.1:5311/?media&tier=phone&opening=none',{poll:true});
  await P.eval([kit('runner'),kit('adapter'),kit('shots'),kit('clips'),readFileSync('tools/look/strips.js','utf8'),
    "MEDIA.shots=MEDIA_SHOTS;MEDIA.clips=LOOK_STRIPS;window.ST=ST;MEDIA.start('strip/revolver-draw','p',{fast:true});void 0"].join('\n'));
  if(await P.eval('MEDIA.done',120000)!=='done') throw Error(await P.eval('MEDIA.error'));
  await P.eval(`(async()=>{
    const M=MEDIA,A=M.A,g=A.g;
    A.third(true);A.emptyStreet();A.marks(false);M.camFree();
    window.sheet=document.createElement('canvas');sheet.width=1206;sheet.height=1036;
    window.ctx=sheet.getContext('2d');
    const marks=Object.values((await import('/src/world/places/spots.ts')).WORK_SPOTS).flat();
    window.frame=async ([id,label,x,y,z,up])=>{
      const s=marks.find(m=>m.id===id),v=s.position,p=g.player;
      A.place(228,v.z,0,250.4);
      await M.step(13);
      const worker=g.rpg.town.workers.staff.get(s);
      if(!worker?.root.visible)throw Error('Missing live worker '+id);
      const subject=p.pos.clone().copy(v);
      subject.y+=up;
      subject.x+=Math.sin(s.facing)*(id==='telegraph-bench'?-.32:.16);
      subject.z+=Math.cos(s.facing)*(id==='telegraph-bench'?-.32:.16);
      const from=p.pos.clone().copy(v);from.x+=x;from.y+=y;from.z+=z;
      g.cam.director.ask('study',{rank:'scene',from,subject,fov:71,fovTall:71,fixed:true,blend:0});
      await M.step(6);
      if(id==='guns-bench'||id==='saloon-cards'){
        const w=worker.anim.work;
        const want=id==='guns-bench'?.5:.54;
        for(let i=0;i<100&&Math.abs(w.phase-want)>.021;i++)await M.step(1);
      }
      return [id,worker.anim.work.phase,s.facing];
    };
  })()`);
  for (const [i,m] of marks.entries()) {
    console.log(await P.eval('frame('+JSON.stringify(m)+')',60000));
    const jpeg=(await P.shot(402,874,.7,93)).toString('base64');
    await P.eval(`(async()=>{
      const img=new Image();img.src='data:image/jpeg;base64,${jpeg}';await img.decode();
      const w=402,h=480,x=${i%3*402},y=${Math.floor(i/3)*518},sh=img.width*h/w;
      ctx.fillStyle='#201c1b';ctx.fillRect(x,y,w,h+38);ctx.drawImage(img,0,(img.height-sh)/2,img.width,sh,x+1,y+38,w-2,h);
      ctx.fillStyle='#ffe4af';ctx.font='bold 21px system-ui';ctx.fillText('${m[1]}',x+12,y+27);
    })()`);
  }
  const data=await P.eval("sheet.toDataURL('image/jpeg',.83).split(',')[1]");
  const file='docs/v3/build/choices/motion/rooms-simulated.jpg';
  writeFileSync(file, Buffer.from(data,'base64'));
  console.log(file, Buffer.byteLength(data,'base64'));
}finally{P.close()}
