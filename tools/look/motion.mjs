// Run with a muted headless WebGPU MEDIA_SESSION, Vite on 5311 and the world baked.
// node tools/look/motion.mjs walk|stand|hit|work [before-ref]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { browserUrl, connect } from '../media/cdp.mjs';

const [kind, ref = 'HEAD'] = process.argv.slice(2);
const moments = {
  walk: ['push', 'walk', 'pass', 'jog', 'run', 'flight', 'turn', 'brake'],
  stand: ['0.5 s', '2 s', '4 s', '6 s', '8 s', '10 s', '12 s', '14 s'],
  hit: ['front', 'back', 'left', 'right', 'fold', 'fall', 'down', 'rise'],
  work: ['sweep', 'hammer', 'saw', 'crate', 'pump', 'smoke', 'cards', 'wipe', 'paper', 'horse'],
}[kind];
if (!moments || !process.env.MEDIA_SESSION) throw Error('Expected motion kind and MEDIA_SESSION');
const out = 'docs/v3/build/choices/motion';
mkdirSync(out, { recursive: true });
mkdirSync('.shots/motion', { recursive: true });
for (const name of ['humanAnim', 'stride', 'hitClips']) {
  const ts = execFileSync('git', ['show', ref + ':src/chars/' + name + '.ts'], { encoding: 'utf8' });
  writeFileSync('.shots/motion/' + name + '.ts', ts.replace(/from '\.\/(?!humanAnim|stride|hitClips)/g, "from '/src/chars/"));
}
const kit = name => readFileSync('tools/media/' + name + '.js', 'utf8');
const P = await connect(browserUrl(process.env.MEDIA_SESSION));
try {
  await P.viewport(402, 874, 3);
  await P.initScript('window.__MEDIA_OPTS={touch:true,virtualNow:true};\n' + kit('init'));
  await P.open('http://127.0.0.1:5311/?media&tier=phone&opening=none');
  await P.eval([kit('runner'), kit('adapter'), kit('shots'), kit('clips'), readFileSync('tools/look/strips.js', 'utf8'),
    "MEDIA.shots=MEDIA_SHOTS;MEDIA.clips=LOOK_STRIPS;window.ST=ST;MEDIA.start('strip/revolver-draw','p',{fast:true});void 0"].join('\n'));
  const status = await P.eval('MEDIA.done', 120000);
  if (status !== 'done') throw Error(await P.eval('MEDIA.error') || status);
  // Drive the shared animator on the actual player body, just before camera placement.
  // Render only the sampled frames, keeping all intermediate simulation ticks.
  await P.eval(`(async()=>{
    const M=MEDIA,A=M.A,g=A.g,p=g.player,h=p.human;
    A.third(true); A.emptyStreet(); A.marks(false);
    const before=await import('/.shots/motion/humanAnim.ts');
    const after=await import('/src/chars/humanAnim.ts');
    const tick=g.cam.update.bind(g.cam);
    let pose=()=>{};
    g.cam.update=(dt,pl)=>{
      if(g.combat.held)g.combat.held.mesh.visible=false;
      pose();tick(dt,pl);
    };
    window.take=async (old,i,kind,job)=>{
      const a=new (old?before:after).HumanAnim(h);
      a.seed=0;a.loose=1;
      const clips=['flinch','flinch_back','flinch_side','stagger_side','death_crumple','death_side','death_back','rise_back'];
      if(kind==='hit')a.play(clips[i],{mirror:i===3});
      if(kind==='work'){
        if(a.setJob)a.setJob(job);
        else a.play('work');
      }
      const count=kind==='walk'?[7,40,53,94,134,141,162,181][i]:
        kind==='stand'?[30,120,240,360,480,600,720,840][i]:
        kind==='hit'?[3,4,4,9,32,27,66,31][i]:[30,35,40,50,60,84,45,42,52,42][i];
      pose=()=>{
        h.root.rotation.y=0;
        h.root.position.copy(p.pos);
        for(let j=1;j<=count;j++){
          if(kind==='walk'){
            a.speed=j<63?1.55:j<110?3.3:j<174?5.6:0;
            if(j>146&&j<=168)h.root.rotation.y+=.045;
            h.root.position.z+=Math.cos(h.root.rotation.y)*a.speed/60;
            h.root.position.x+=Math.sin(h.root.rotation.y)*a.speed/60;
          }
          a.update(1/60);
        }
        h.root.position.copy(p.pos);
        h.root.updateMatrixWorld(true);
      };
      await M.step(1);
      window.clean=()=>a.setJob?.(null);
    };
    window.view=async phone=>{
      if(phone)M.cam({yaw:kind==='work'?2.35:.72,pitch:-.12});
      else {
        M.camFree();
        const at=p.pos.clone();at.y+=.96;at.z+=kind==='work'?.35:0;
        const from=at.clone();from.x-=(kind==='hit'?4.85:kind==='work'?3.85:3.35)/(2*Math.tan(Math.PI*33/360));
        g.cam.director.ask('study',{rank:'scene',from,subject:at,fov:33,fovTall:33,fixed:true,blend:0});
      }
      await M.step(5);
    };
  })()`.replace('const M=MEDIA', 'const kind='+JSON.stringify(kind)+',M=MEDIA'));
  for (const phone of [true,false]) {
    await P.eval('view('+phone+')');
    const w=kind==='work'?184:210, h=phone?Math.round(w*874/402):kind==='hit'?224:kind==='work'?232:302;
    await P.eval(`window.sheet=document.createElement('canvas');sheet.width=${w*moments.length};sheet.height=${(h+32)*2};window.ctx=sheet.getContext('2d');void 0`);
    for(const old of [true,false]) for(const [i,label] of moments.entries()){
      await P.eval('take('+[old,i,JSON.stringify(kind),JSON.stringify(label)]+')');
      const b64=(await P.shot(402,874,.6,92)).toString('base64');
      await P.eval(`(async()=>{
        const img=new Image();img.src='data:image/jpeg;base64,${b64}';await img.decode();
        const w=${w},h=${h},x=${i}*w,y=${old?0:1}*(h+32);
        const sh=img.width*h/w;
        ctx.fillStyle='#211b1b';ctx.fillRect(x,y,w,h+32);
        ctx.drawImage(img,0,(img.height-sh)/2,img.width,sh,x+1,y+32,w-2,h);
        ctx.fillStyle='#f5d6a1';ctx.font='bold 15px system-ui';
        ctx.fillText('${old?'Before':'After'}   /   ${label}',x+9,y+21);clean();
      })()`);
    }
    const jpg=await P.eval("sheet.toDataURL('image/jpeg',.77).split(',')[1]");
    const file=out+'/'+kind+(phone?'-simulated':'-side')+'.jpg';
    writeFileSync(file,Buffer.from(jpg,'base64'));
    console.log(file,Buffer.byteLength(jpg,'base64'));
  }
}finally{P.close()}
