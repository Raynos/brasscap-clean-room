// Run with a muted headless WebGPU MEDIA_SESSION, Vite on 5311 and the world baked.
// node tools/look/motion.mjs walk|stand|hit|rest|work|tall [before-ref]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { browserUrl, connect } from '../media/cdp.mjs';

const [series, ref = 'HEAD'] = process.argv.slice(2);
const kind = series === 'tall' ? 'work' : series;
const moments = {
  walk: ['push', 'walk', 'pass', 'jog', 'run', 'flight', 'turn', 'brake'],
  stand: ['0.5 s', '2 s', '4 s', '6 s', '8 s', '10 s', '12 s', '14 s'],
  hit: ['front', 'back', 'left', 'right', 'fold', 'fall', 'down', 'rise'],
  rest: ['back roll', 'back', 'brace', 'front', 'side roll', 'side', 'kneel', 'folded'],
  work: ['sweep', 'hammer', 'saw', 'crate', 'pump', 'smoke', 'cards', 'wipe', 'paper', 'horse'],
}[kind];
if (!moments || !process.env.MEDIA_SESSION) throw Error('Expected motion kind and MEDIA_SESSION');
const out = 'docs/v3/build/choices/motion';
mkdirSync(out, { recursive: true });
mkdirSync('.shots/motion', { recursive: true });
const snapshots = ['humanAnim', 'stride', 'hitClips'];
if (series === 'tall') snapshots.push('workTools', 'townWork');
for (const name of snapshots) {
  const ts = execFileSync('git', ['show', ref + ':src/chars/' + name + '.ts'], { encoding: 'utf8' });
  // Rewriting the same comparison source can trigger a Vite reload mid-shot.
  const file = '.shots/motion/' + name + '.ts';
  const source = ts.replace(/from '\.\/(\w+)/g, (s, mod) => snapshots.includes(mod) ? s : "from '/src/chars/" + mod)
    .replaceAll("from '../render/", "from '/src/render/");
  if (!existsSync(file) || readFileSync(file, 'utf8') !== source) writeFileSync(file, source);
}
const kit = name => readFileSync('tools/media/' + name + '.js', 'utf8');
const P = await connect(browserUrl(process.env.MEDIA_SESSION));
try {
  await P.viewport(402, 874, 3);
  await P.initScript('window.__MEDIA_OPTS={touch:true,virtualNow:true};\n' + kit('init'));
  await P.open('http://127.0.0.1:5311/?media&tier=phone&opening=none', {poll:true});
  await P.eval([kit('runner'), kit('adapter'), kit('shots'), kit('clips'), readFileSync('tools/look/strips.js', 'utf8'),
    "MEDIA.shots=MEDIA_SHOTS;MEDIA.clips=LOOK_STRIPS;window.ST=ST;MEDIA.start('strip/revolver-draw','p',{fast:true});void 0"].join('\n'));
  const status = await P.eval('MEDIA.done', 120000);
  if (status !== 'done') throw Error(await P.eval('MEDIA.error') || status);
  if (kind==='work') console.log('Live stops',await P.eval(`MEDIA.A.g.rpg.npcs.list
    .filter(a=>['larkin','fitch','mags','odalys','tobias','wicks','doc'].includes(a.def.id))
    .map(a=>[a.def.id,a.round.map(s=>s.label),a.doing])`));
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
      if(kind==='hit'){
        if(i===7){a.play('death_side');for(let j=0;j<75;j++)a.update(1/60)}
        a.play(clips[i],{mirror:i===3});
      }
      if(kind==='rest'){
        a.play(['death_back','death_fwd','death_side','death_crumple'][i>>1]);
        if(!window.phone){
          const at=p.pos.clone();at.y+=.48;
          if(i<4)at.z+=i<2?-.76:.84;
          else at.x+=i<6?-.58:.49;
          const from=at.clone();from.y+=4;
          if(i<4)from.x-=7.8;else from.z-=7.8;
          g.cam.director.ask('study',{rank:'scene',from,subject:at,fov:33,fovTall:33,fixed:true,blend:0});
        }
      }
      if(kind==='work'){
        if(window.phone)M.cam({yaw:job==='horse'?-.65:2.35,pitch:job==='horse'?-.26:-.12});
        if(a.setJob)a.setJob(job);
        else a.play('work');
      }
      const count=kind==='walk'?[7,40,53,94,134,141,162,181][i]:
        kind==='stand'?[30,120,240,360,480,600,720,840][i]:
        kind==='rest'?[47,73,40,61,33,66,33,87][i]:
        kind==='hit'?[4,4,4,9,28,24,66,27][i]:[30,26,40,50,60,84,49,42,52,42][i];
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
      window.phone=phone;
      if(phone)M.cam({yaw:kind==='rest'?.72:kind==='work'?2.35:kind==='hit'?.36:.72,pitch:kind==='rest'?-.46:-.12});
      else {
        M.camFree();
        const at=p.pos.clone();at.y+=.96;at.z+=kind==='work'?.35:kind==='hit'?-.57:0;
        const from=at.clone();from.x-=(kind==='hit'?5.8:kind==='work'?4.3:3.35)/(2*Math.tan(Math.PI*33/360));
        g.cam.director.ask('study',{rank:'scene',from,subject:at,fov:33,fovTall:33,fixed:true,blend:0});
      }
      await M.step(5);
    };
  })()`.replace('const M=MEDIA', 'const kind='+JSON.stringify(kind)+',M=MEDIA'));
  if (kind==='walk') await P.eval(`(()=>{
    // Orthographic side contours of the posed, skinned triangles in root metres.
    const h=MEDIA.A.g.player.human,T=MEDIA.A.THREE;
    window.trace=document.createElement('canvas');trace.width=1680;trace.height=336;
    const c=trace.getContext('2d');c.fillStyle='#151d23';c.fillRect(0,0,1680,336);
    const mask=document.createElement('canvas');mask.width=210;mask.height=296;
    const m=mask.getContext('2d',{willReadFrequently:true}),v=new T.Vector3();
    window.outline=(old,i,label)=>{
      m.clearRect(0,0,210,296);m.lineWidth=1;
      h.root.traverseVisible(o=>{
        if(!o.isSkinnedMesh||o.name.startsWith('far'))return;
        const g=o.geometry,ix=g.index.array,xy=[];
        for(let j=0;j<g.attributes.position.count;j++){
          o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld).sub(h.root.position);
          xy.push([105+v.z*134,284-v.y*134]);
        }
        for(let k=0;k<ix.length;k+=3){
          m.beginPath();m.moveTo(...xy[ix[k]]);m.lineTo(...xy[ix[k+1]]);m.lineTo(...xy[ix[k+2]]);
          m.closePath();m.fill();m.stroke();
        }
      });
      const d=m.getImageData(0,0,210,296).data;
      c.fillStyle=old?'#ffae65':'#66ece3';c.font='bold 14px system-ui';
      c.fillText(old?'Before':'After   /   '+label,210*i+(old?8:69),24);
      for(let j=210;j<210*295;j++)if(d[j*4+3]>127&&[1,-1,210,-210].some(k=>d[(j+k)*4+3]<=127))
        c.fillRect(i*210+j%210,36+Math.floor(j/210),old?2:1.5,old?2:1.5);
    };
  })()`);
  for (const view of (kind==='walk'?['simulated','rear','side']:['simulated','side'])) {
    const phone=view!=='side';
    if(view==='rear')await P.eval("MEDIA.cam({yaw:0,pitch:-.08});MEDIA.step(5)");
    else await P.eval('view('+phone+')');
    const w=kind==='work'?184:210, h=phone?Math.round(w*874/402):kind==='rest'?190:kind==='hit'?224:kind==='work'?232:302;
    await P.eval(`window.sheet=document.createElement('canvas');sheet.width=${w*moments.length};sheet.height=${(h+32)*2};window.ctx=sheet.getContext('2d');void 0`);
    for(const old of [true,false]) for(const [i,label] of moments.entries()){
      await P.eval('take('+[old,i,JSON.stringify(kind),JSON.stringify(label)]+')');
      if(!phone&&kind==='walk')await P.eval('outline('+[old,i,JSON.stringify(label)]+')');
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
    const file=out+'/'+series+'-'+view+'.jpg';
    if(!phone&&kind==='walk')writeFileSync(out+'/walk-outline.jpg',Buffer.from(await P.eval("trace.toDataURL('image/jpeg',.93).split(',')[1]"),'base64'));
    writeFileSync(file,Buffer.from(jpg,'base64'));
    console.log(file,Buffer.byteLength(jpg,'base64'));
  }
}finally{P.close()}
