// Run with a muted headless WebGPU MEDIA_SESSION, Vite on 5311 and the world baked.
// node tools/look/motion.mjs walk|stand|hit|rest|work|tall|seat|coach|anchor|beats|lever|reins|talk [before-ref]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { browserUrl, connect } from '../media/cdp.mjs';

const [series, ref = 'HEAD'] = process.argv.slice(2);
const beats = series === 'beats';
const kind = beats || series === 'tall' || series === 'anchor' ? 'work' : series;
const moments = {
  walk: ['push', 'walk', 'pass', 'jog', 'run', 'flight', 'turn', 'brake'],
  stand: ['0.5 s', '2 s', '4 s', '6 s', '8 s', '10 s', '12 s', '14 s'],
  hit: ['front', 'back', 'left', 'right', 'fold', 'fall', 'down', 'rise'],
  rest: ['back roll', 'back', 'brace', 'front', 'side roll', 'side', 'kneel', 'folded'],
  reins: ['walk', 'bank', 'rise', 'trot', 'canter', 'turn', 'gallop', 'gather'],
  lever: ['92% −22°', '92% −7°', '92% +7°', '92% +22°', '108% −22°', '108% −7°', '108% +7°', '108% +22°'],
  talk: ['Ada 1', 'Ada 2', 'Amos 1', 'Amos 2', 'Mags 1', 'Mags 2', 'June 1', 'June 2'],
  seat: ['bench', 'skirt', 'chair', 'cards', 'stool', 'lean', 'head', 'asleep'],
  coach: ['Chen', 'Nettie', 'Walker', 'Ezekiel', 'Josiah', 'Lupe', 'Tom', 'Hanna', 'Ruth'],
  work: ['sweep', 'hammer', 'saw', 'crate', 'pump', 'smoke', 'cards', 'wipe', 'paper', 'horse'],
}[kind];
if (series === 'anchor') {
  moments.splice(4,1);
  moments.pop();
}
if (!moments || !process.env.MEDIA_SESSION) throw Error('Expected motion kind and MEDIA_SESSION');
const out = 'docs/v3/build/choices/motion';
mkdirSync(out, { recursive: true });
mkdirSync('.shots/motion', { recursive: true });
const snapshots = ['humanAnim', 'stride', 'hitClips'];
if (series === 'reins') snapshots.push('mareSeat');
if (beats || series === 'tall' || series === 'anchor') snapshots.push('workTools', 'townWork');
for (const name of snapshots) {
  const ts = execFileSync('git', ['show', ref + ':src/chars/' + name + '.ts'], { encoding: 'utf8' });
  // Rewriting the same comparison source can trigger a Vite reload mid-shot.
  const file = '.shots/motion/' + name + '.ts';
  const source = ts.replace(/from '\.\/(\w+)/g, (s, mod) => snapshots.includes(mod) ? s : "from '/src/chars/" + mod)
    .replaceAll("from '../render/", "from '/src/render/");
  if (!existsSync(file) || readFileSync(file, 'utf8') !== source) writeFileSync(file, source);
}
if (kind === 'seat' || kind === 'coach' || beats || series === 'anchor') {
  // Use Town's actual slatted chair and saloon stool in the studio even
  // when the rooms have yet to land on this branch.
  const path = 'src/world/places/furniture.ts';
  const src = existsSync(path) ? readFileSync(path, 'utf8') :
    execFileSync('git', ['show', 'fca4663:' + path], { encoding: 'utf8' });
  const file = '.shots/motion/furniture.ts';
  const fixture = src.replaceAll("from '../../", "from '/src/").replaceAll("from '../props/", "from '/src/world/props/")
    .replaceAll("from './porch", "from '/src/world/places/porch");
  if (!existsSync(file) || readFileSync(file, 'utf8') !== fixture) writeFileSync(file, fixture);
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
    const saddle=kind==='reins'&&await Promise.all([import('/src/chars/steed.ts'),import('/src/chars/mareSeat.ts'),
      import('/.shots/motion/mareSeat.ts'),import('/src/game/horse-logic.ts'),import('/src/chars/gait.ts')]);
    const lever=kind==='lever'&&await Promise.all([import('/src/chars/build.ts'), import('/src/render/lit.ts')]);
    const seated=kind==='seat'||kind==='coach';
    const voices=kind==='talk'&&await Promise.all([import('/src/chars/humanoid.ts'),import('/src/game/rpg/looks.ts')]);
    const anchor=${series==='anchor'}, beats=${beats};
    const fixtures=(seated||anchor||beats) && await Promise.all([import('/.shots/motion/furniture.ts'),import('/src/world/props/town.ts'),
      import('/src/chars/build.ts'),import('/src/render/lit.ts'),import('/src/chars/humanoid.ts'),import('/src/chars/looks.ts'),
      import('/src/chars/sitting.ts')]);
    const tick=g.cam.update.bind(g.cam);
    let pose=()=>{};
    g.cam.update=(dt,pl)=>{
      if(g.combat.held)g.combat.held.mesh.visible=false;
      pose();tick(dt,pl);
    };
    window.take=async (old,i,kind,job)=>{
      let body=h, chair=null, seatY=.46, style='sit';
      if(seated){
        const [room,town,build,lit,people,looks,sit]=fixtures,T=A.THREE,m=new build.MeshBuilder();
        const coach=kind==='coach';
        if(coach||i===1){
          const look=coach?['townsman_a','townswoman_a','townsman_b','miner','townsman_a','townswoman_a','townsman_b','townswoman_b','townswoman_b'][i]:'townswoman_a';
          body=people.buildHumanoid(looks.lookFor(look),40+i);g.gfx.scene.add(body.root);
          body.root.scale.setScalar(coach?[.92,1,1.08,1,1.06,.96,1,1,.86][i]:1);
        }
        style=coach?sit.COACH_POSES[i]:['sit','sit','sit_cards','sit_cards','sit_stool','sit_lean','sit_head','sit_asleep'][i];
        if(coach||i<2||i>4){town.bench(m,0,0,0,coach?-.01:0);seatY=coach?.46:.47}
        else if(i===4){room.stool(m,.74);seatY=.74}
        else {room.chair(m);seatY=.4725;if(i===3)room.put(m,0,0,.85,0,()=>{room.roundTable(m);room.cards(m,0,.769,-.29,12)})}
        chair=new T.Mesh(m.geometry(),lit.makeLit({rim:.2}));g.gfx.scene.add(chair);
      }
      const who=['larkin','amos','mags','june'][i>>1];
      if(voices){
        body=voices[0].buildHumanoid(voices[1].NPC_LOOKS[who],101+(i>>1)*17);
        body.root.position.copy(p.pos);
        if(window.phone)body.root.position.z-=1.72;
        g.gfx.scene.add(body.root);
      }
      const a=new (old?before:after).HumanAnim(body);
      if(voices) {
        if(old)a.play('talk');
        else a.say({who,text:'Stay a while. Where are you going?',seconds:3});
      }
      if(seated){
        a.play(old?'sit':style,{exclusive:false,fadeIn:0});a.seat={y:seatY,z:0};
        if(kind==='coach'&&!old)for(const side of ['L','R']){
          const cuff=p.pos.clone();cuff.y+=.715;cuff.z+=.35;cuff.x+=side==='L'?.035:-.035;
          a.hold(side,cuff,'wrist');
        }
      }
      a.seed=0;a.loose=1;
      const clips=['flinch','flinch_back','flinch_side','stagger_side','death_crumple','death_side','death_back','rise_back'];
      if(saddle){
        const [{Steed,STEEDS,STEED},now,then,logic,gait]=saddle,T=A.THREE;
        const rider=new (old?then:now).MareSeat(), mare=new Steed(STEEDS.horse_bay,17);
        mare.root.position.copy(p.pos);
        mare.speed=[1.9,1.9,4.6,4.6,8.6,8.6,13,13][i];
        mare.turn=[0,.46,0,0,0,-.54,0,0][i];
        g.gfx.scene.add(mare.root);
        const socket=h.sockets.handR,stash=socket.children.slice();
        for(const item of stash)item.removeFromParent();
        a.stirrup=new T.Vector3(...STEED.ankle);
        a.reins=a.seated=1;
        a.play('ride',{exclusive:false});
        const at=p.pos.clone();at.y+=1.89;at.z+=.29;
        let ticks=65+(i%2)*12;
        pose=()=>{
          h.root.rotation.y=0;
          for(let j=0;j<ticks;j++){
            mare.update(1/60);mare.root.updateMatrixWorld(true);
            mare.seat.getWorldPosition(h.root.position);h.root.position.y-=STEED.seatDrop;
            a.post=logic.riderPost(mare.speed,(mare.stride-.22)*Math.PI*2);
            a.forward=gait.forwardSeat(mare.speed);
            a.reinGive=mare.reinGive;
            a.update(1/60);rider.pose(1/60,mare,h,a,true,false);
          }
          ticks=1;
          h.update?.(0,g.gfx.camera);
        };
        if(!window.phone){
          pose();
          mare.rig.bones[mare.rig.index.rein].getWorldPosition(at);
        }
        const from=at.clone().add(window.phone?new T.Vector3(-2.28,.68,1.52):new T.Vector3(i%2?1.18:-1.18,.64,.86));
        g.cam.director.ask('study',{rank:'scene',from,subject:at,fov:window.phone?66:23,fovTall:window.phone?66:23,fixed:true,blend:0});
        await M.step(2);
        window.clean=()=>{
          a.seated=a.reins=0;a.update(1/60);
          mare.root.removeFromParent();for(const item of stash)socket.add(item);
          h.root.position.copy(p.pos);pose=()=>{};
        };
        return;
      }
      if(lever){
        // A shaft at Props' dimensions. The cage is turned so -X faces +Z.
        const [build,lit]=lever,T=A.THREE,m=new build.MeshBuilder();
        const grip=new T.Group(),pivot=new T.Group();
        m.rod([0,0,0],[0,.115,0],.012,.013,12,0xbe9137,.72);
        m.rod([0,.115,0],[0,.25,0],.016,.016,16,0xa32c16,.2);
        m.rod([0,.25,0],[0,.265,0],.016,.02,16,0xa32c16,.2);
        pivot.add(new T.Mesh(m.geometry(),lit.makeLit({rim:.1})),grip);
        pivot.position.copy(p.pos);pivot.position.x-=.215;pivot.position.z+=.42;pivot.position.y+=1.1;
        grip.position.y=.19;
        pivot.rotation.z=-[-22,-7,7,22][i%4]*Math.PI/180;
        g.gfx.scene.add(pivot);
        const centre=grip.getWorldPosition(new T.Vector3());
        const at=p.pos.clone();at.x-=.215;at.z+=.42;at.y+=1.28;
        if(!window.phone)at.copy(centre);
        const from=at.clone().add(window.phone?new T.Vector3(-1.24,.44,1.42):new T.Vector3(.24,.09,.73));
        if(window.phone){at.x+=.07;at.z-=.15}
        g.cam.director.ask('study',{rank:'scene',from,subject:at,fov:window.phone?52:37,fovTall:window.phone?52:37,fixed:true,blend:0});
        const socket=h.sockets.handR,stash=socket.children.slice();
        for(const item of stash)item.removeFromParent();
        if(old)a.hold('R',centre);else a.grip('R',grip);
        pose=()=>{
          h.root.scale.setScalar(i<4?.92:1.08);
          h.root.position.copy(p.pos);h.root.rotation.y=0;
          a.update(1/60);h.root.updateMatrixWorld(true);
          h.update?.(0,g.gfx.camera);
        };
        await M.step(3);
        window.clean=()=>{
          a.grip?.('R',null);pivot.removeFromParent();
          for(const item of stash)socket.add(item);
          h.root.scale.setScalar(1);pose=()=>{};
        };
        return;
      }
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
        if(beats||anchor&&!old) {
          const [room,town,build,lit]=fixtures,m=new build.MeshBuilder();
          const surfaceHeight={smoke:1.035,cards:.768,wipe:1.09,hammer:.92,saw:.92,paper:.475,pump:1.21}[job]??0;
          if(job==='paper')town.bench(m,0,-.56,0);
          if(job==='wipe')room.put(m,0,0,.456,Math.PI,()=>room.bar(m,2.4));
          if(job==='smoke')town.hitchingPost(m,0,.395,0,2);
          if(job==='cards'){room.chair(m);room.put(m,0,0,.85,0,()=>room.roundTable(m))}
          if(job==='hammer'||job==='saw')room.put(m,0,0,.41,Math.PI,()=>room.counter(m,1.32,undefined,1,.8775));
          if(surfaceHeight&&job!=='pump'){chair=new A.THREE.Mesh(m.geometry(),lit.makeLit({rim:.25,grain:true}));g.gfx.scene.add(chair)}
          a.workAt({job,position:p.pos,facing:0,surfaceHeight,clearance:.7});
        } else if(a.setJob)a.setJob(job);
        else a.play('work');
      }
      if(beats&&!old){a.work.wait=0;a.work.phase=.85}
      const count=voices?(i%2?153:26):anchor?[30,39,40,50,84,49,42,52][i]:seated?60:kind==='walk'?[7,40,53,94,134,141,162,181][i]:
        kind==='stand'?[30,120,240,360,480,600,720,840][i]:
        kind==='rest'?[47,73,40,61,33,66,33,87][i]:
        kind==='hit'?[4,4,4,9,28,24,66,27][i]:[30,26,40,50,60,84,49,42,52,42][i];
      pose=()=>{
        if(voices)h.root.visible=false;
        if(chair){chair.position.copy(p.pos);body.root.position.copy(p.pos);h.root.visible=body===h}
        h.root.rotation.y=0;
        h.root.position.copy(p.pos);
        for(let j=1;j<= (beats&&!old?120:count);j++){
          if(beats&&!old&&a.work.pause>=.82)break;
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
      window.clean=()=>{a.setJob?.(null);a.clearJobs?.();a.sling?.update(body,false);chair?.removeFromParent();if(body!==h)body.root.removeFromParent();h.root.visible=true;pose=()=>{}};
    };
    window.view=async phone=>{
      window.phone=phone;
      if(lever||saddle){M.camFree();return}
      if(voices)g.cam.director.drop('talk');
      if(phone&&voices){
        M.camFree();
        const pos=p.pos.clone();pos.z-=1.72;
        g.rpg.frameTalk({pos});await M.step(36);
      } else if(phone)M.cam({yaw:seated?2.37:kind==='rest'?.72:kind==='work'?2.35:kind==='hit'?.36:.72,pitch:kind==='rest'?-.46:-.12});
      else {
        M.camFree();
        const at=p.pos.clone();at.y+=seated?.79:.96;at.z+=seated?.19:beats?.08:kind==='work'?.35:kind==='hit'?-.57:0;
        if(voices){at.y+=.26;at.z+=.18}
        const from=at.clone();from.x-=(voices?2.4:seated?3.15:kind==='hit'?5.8:kind==='work'?4.3:3.35)/(2*Math.tan(Math.PI*33/360));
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
    const w=kind==='coach'?179:kind==='work'?184:210, h=phone?Math.round(w*874/402):kind==='rest'?190:kind==='hit'?224:kind==='work'?232:302;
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
