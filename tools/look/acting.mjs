// Muted headless WebGPU. Run with MEDIA_SESSION and Vite on port 5311.
// The left column is the board. The other columns are actual game frames.
// Bare measuring props are local to this shoot. Scenes supplies the real ones.
import { readFileSync, writeFileSync } from 'node:fs';
import { browserUrl, connect } from '../media/cdp.mjs';

const shots = {
  dialogue: ['dialogue',[.38,2.57,10.83,11.42,11.93,12.37,12.82,13.4]],
  step_careful: ['the-count',[0,.49,.85,1.2,1.83,2.33,2.89,3.46]],
  ada_read: ['the-count',[0,.29,.53,.72,.89,1.19,1.46,1.69]],
  ada_wait: ['the-count',[0,.98,1.39,2.65,3.29,4.31,6.93,10.37]],
  sato_tags: ['the-count',[0,1.14,4.19,7.29,10.74,15.25,21.14,21.94]],
  hat_off: ['the-count',[0,.44,.71,1.06,1.39,1.86,2.43,3.89]],
  sam_coin: ['the-count',[0,.45,.81,1.24,1.68,1.95,2.32,3.13]],
  coach: ['../packs/c10-train',[0,2.77,0,2.28,0,1.35,1.88,2.72]],
  hobb_fuse: ['ma-hobb',[0,.51,1.28,2.21,3.25,3.83,4.53,5.65]],
  pim_lantern: ['the-wall-has-scales',[2.3,3.02,4.81,6.44,7.91,8.43,8.94,9.7]],
  crowe_steam: ['crowe',[.31,1.57,2.92,3.44,4.68,6.44,9.38,10.72]],
  deacon_count: ['the-deacon', [0,.38,1.59,2.5,3.55,3.83,4.25,5.5]],
  bess_firebox: ['boiler-bess', [.24,.87,1.66,2.17,2.77,3.34,3.76,4.57]],
};
function studio(A,M,build,lit,HumanAnim,models) {
  const T=A.THREE,g=A.g,p=g.player;
  const tick=g.cam.update.bind(g.cam);
  let body,anim,duration,clock,neighbor,other;
  const contact=new T.Vector3();
  g.cam.update=(dt,pl)=>{
    tick(dt,pl);
    if(g.combat.held)g.combat.held.mesh.visible=false;
    p.human.root.visible=false;
  };
  function prop(node,draw) {
    const m=new build.MeshBuilder();
    draw(m);
    node.add(new T.Mesh(m.geometry(),lit.makeLit({rim:.12,grain:true})));
  }
  const wood=0x975433,iron=0x47545d;
  function props(m) {
    if(m.book) prop(m.book,b=>{
      b.box(0,0,0,.392,.29,.047,0x54332a);
      b.box(0,0,.026,.036,.29,.021,0xbb8051);
      for(const x of [-.095,.095]){
        b.box(x,0,-.03,.174,.263,.022,0xe9ce90);
        for(let i=0;i<8;i++) b.box(x,.104-i*.026,-.042,.142,.002,.001,0x593519);
      }
    });
    if(m.coin) prop(m.coin,b=>b.rod([0,0,-.004],[0,0,.004],.024,.024,20,0xf7b543,.75));
    if(m.tag_1) for(let i=1;i<=11;i++) prop(m['tag_'+i],b=>{
      b.box(0,0,0,.035,.008,.105,0xddad5a,.7);
      b.blob(0,.006,.03,.007,.003,.007,8,4,iron);
    });
    if(m.chain) prop(m.chain,b=>{
      b.rod([-.108,0,0],[.108,0,0],.014,.014,8,iron);
      for(const x of [-.047,.047]) {
        b.rod([x,0,-.027],[x,0,.025],.047,.047,12,iron);
        for(let j=0;j<4;j++) {
          const z=.017*(j%2);
          b.rod([x+j*.04,-j*.016,z],[x+(j+1)*.04,-(j+1)*.016,.017-z],.007,.008,8,iron);
        }
      }
    });
    if(m.rocker) prop(m.rocker,b=>{
      b.box(0,-.025,0,.58,.05,.46,wood);
      for(const x of [-.24,.24]){
        b.rod([x,-.46,-.2],[x,.67,-.24],.021,.021,8,wood);
        b.rod([x,-.46,.18],[x,.18,.18],.021,.021,8,wood);
        b.rod([x,-.453,-.35],[x,-.453,.28],.031,.031,8,wood);
      }
      for(const y of [.25,.38,.51,.64]) b.box(0,y,-.23,.5,.09,.035,wood);
    });
    if(m.cigar) prop(m.cigar,b=>{
      b.rod([0,-.042,0],[0,.097,0],.011,.011,10,0x4a2b1d);
      b.blob(0,.097,0,.014,.014,.014,8,4,0xff5221);
    });
    if(m.fuse) prop(m.fuse,b=>{
      b.rod([0,-.18,0],[0,0,0],.008,.008,8,0xd3ba8c);
      b.rod([0,-.7,0],[0,-.15,0],.135,.14,12,wood);
    });
    if(m.lantern) prop(m.lantern,b=>{
      b.rod([0,-.09,0],[0,.09,0],.012,.012,8,iron);
      for(const y of [-.09,.09]) b.rod([0,y,0],[-.16,y,0],.008,.008,8,iron);
      b.rod([-.39,0,0],[-.16,0,0],.088,.087,10,0xffd768);
      for(const x of [-.39,-.16]) b.rod([x-.021,0,0],[x+.02,0,0],.106,.105,10,iron);
    });
    if(m.pick) prop(m.pick,b=>{
      b.rod([0,-.09,0],[0,.75,0],.017,.017,10,wood);
      b.rod([-.244,.7,0],[0,.72,0],.006,.047,8,iron);
      b.rod([0,.72,0],[.22,.7,0],.047,.006,8,iron);
    });
    if(m.boiler) prop(m.boiler,b=>{
      b.rod([0,-.21,0],[0,.12,0],.187,.182,12,iron);
      for (const y of [-.185,.087]) b.rod([0,y,0],[0,y+.028,0],.197,.194,12,0xbc8436);
      b.rod([0,0,.17],[0,0,.201],.082,.081,12,0xc9a15d);
    });
    if(m.gun) prop(m.gun,b=>{
      b.box(0,.024,0,.054,.145,.062,wood);
      b.box(0,-.097,.042,.063,.203,.075,iron);
    });
    if(m.winch) prop(m.winch,b=>{
      b.rod([-.31,.113,.018],[.31,.113,.018],.016,.016,10,iron);
      b.rod([0,-.335,0],[0,.113,.018],.027,.031,10,wood);
    });
    if(m.rope) prop(m.rope,b=>{
      b.rod([0,-1.8,0],[0,2,0],.016,.016,10,0xb6854d);
      for(const y of [-.34,0,.34]) {
        b.blob(0,y,0,.039,.036,.036,10,6,0x905021);
        b.rod([-.012,y-.012,.022],[.024,y+.014,.012],.014,.012,8,0xdeaa63);
      }
    });
    if(m.shovel) prop(m.shovel,b=>{
      b.rod([0,-.08,0],[0,.69,0],.016,.015,12,wood);
      b.box(0,.76,0,.23,.27,.022,iron);
    });
    if(m.maul) prop(m.maul,b=>{
      b.rod([0,-.17,0],[0,.63,0],.016,.016,12,wood);
      b.box(0,.57,0,.28,.16,.155,iron);
      b.box(0,.57,0,.08,.18,.166,0xb8884d);
    });
  }
  window.start=(name,i)=>{
    if(other){other.stopAll();neighbor.root.removeFromParent();other=null}
    if(anim)anim.stopAll();
    if(body)body.root.removeFromParent();
    body=models[i];
    body.root.position.copy(p.pos);
    body.root.rotation.y=0;
    g.gfx.scene.add(body.root);
    anim=new HumanAnim(body);
    anim.loose=1;
    anim.seed=i+11;
    clock=0;
    if(name==='dialogue'){
      anim.seed=2;
      anim.say({who:i===2?'larkin':'amos',text:'Eleven days a deputy. Thirty years a cook.',seconds:3});
      body.root.position.z-=1.72;
      return;
    }
    duration=anim.play(name);
    if(!anim.acting)throw Error('No acting track for '+name);
    props(anim.acting.marks);
    if(name==='step_helped'){
      neighbor=models[(i+1)%3];
      neighbor.root.position.copy(p.pos);
      neighbor.root.position.x-=.948;
      neighbor.root.position.z+=.936;
      neighbor.root.rotation.y=2.14;
      g.gfx.scene.add(neighbor.root);
      other=new HumanAnim(neighbor);
      other.seed=6;
    }
    if(name.startsWith('step_'))prop(anim.acting.root,b=>{
      b.box(0,.2,-.21,1.15,.44,.89,wood);
      b.box(0,.104,.365,1.12,.212,.276,wood);
    });
    if(name==='sato_tags')prop(anim.acting.root,b=>{
      b.box(0,.105,.582,2,.176,.064,iron);
      b.box(0,.182,.582,2,.032,.124,iron);
    });
    if(name.startsWith('coach_')){
      prop(anim.acting.root,b=>{
        b.box(0,.41,0,1.78,.1,.45,wood);
        for(let j=0;j<6;j++) b.box(0,.54+.13*j,-.252,1.78,.117,.052,wood);
        b.box(0,.16,-.138,1.5,.32,.062,wood);
      });
      if(name==='coach_round'){
        neighbor=models[(i+1)%3];
        neighbor.root.position.copy(p.pos);neighbor.root.position.x+=.68;
        g.gfx.scene.add(neighbor.root);
        other=new HumanAnim(neighbor);
        other.play('coach_asleep');props(other.acting.marks);
      }
    }
    if(name==='crowe_steam')anim.acting.marks.maul.children[0].rotation.z=Math.PI;
  };
  window.frame=async(name,t)=>{
    while(clock<t-1e-6) {
      const dt=Math.min(1/30,t-clock);
      anim.update(dt);
      body.face.update(dt);
      if(other){
        if(name==='step_helped'){
          anim.acting.marks.help.getWorldPosition(contact);
          other.hold('L',clock<2.24?contact:null);
          other.lookPitch=.21;
        }
        other.update(dt);neighbor.face.update(dt);
      }
      clock+=dt;
    }
    if(name==='dialogue'){
      anim.inDialogue=window.inDialogue;
      anim.update(0);
      g.rpg.frameTalk({pos:body.root.position});
      body.update(0,g.gfx.camera);
      await M.step(4);
      return;
    }
    anim.scrub(name,t/duration);
    anim.update(0);
    body.root.updateMatrixWorld(true);
    const at=body.root.position.clone();
    let angle=-.85,up=1.0,d=2.22,fov=53,ahead=.13;
    if(name.startsWith('coach_')){
      angle=-.47;up=.82;d=1.88;
      if(other){at.x+=.34;d=2.62;angle=.18;up=.95}
    }
    if(name.startsWith('ada_')){angle=-.63;d=1.43;up=1.38;ahead=.158}
    if(name==='ada_wait'&&t<2.95){angle=-2.2;d=1.1;up=1.27;ahead=.347;at.x-=.044}
    if(name.startsWith('step_')){angle=-.78;d=3;up=1.13;ahead=.42}
    if(name==='step_helped'){angle=.22;at.x-=.426;d=3.63;ahead=.62;up=1.09}
    if(name.startsWith('hat_off')){angle=-.54;d=1.92;up=1.26}
    if(name==='sam_coin'){angle=-.24;d=1.42;up=1.404;ahead=.135;at.x-=.12}
    if(name==='sato_tags'){angle=-.68;d=1.95;up=.56;ahead=.317}
    if(name==='hobb_fuse'){angle=t<2.5?-1.1:t<4?-.95:.48;ahead=.23;up=t<2.5?.87:1.03;d=t<2.5?1.73:2.42}
    if(name==='pim_lantern'){angle=-1.14;ahead=anim.rig.off[2]+.15;d=2.48}
    if(name==='crowe_steam'){angle=-.32;ahead=anim.rig.off[2]+.045;d=t<6?3.02:1.09;up=t<6?1:1.57}
    if(name.startsWith('miner')){angle=-.81;d=3.17;ahead=.385}
    if(name==='sam_winch'){angle=-.81;d=1.98;up=1.28;ahead=.275}
    if(name==='deacon_count') {
      angle=t<2.5?-.97:t<4.5?.46:1.64;
      up=t<2.5?1.18:1.46;
      d=t<2.5?1.87:1.25;
      if(t>=4.5)d=1.85;
    }
    if(name==='bess_firebox') {
      angle=t<2.5?-1.08:t<3.65?-.61:.34;
      if(t<2.5){up=.89;ahead=.26}
      if(t>3.65){up=1.6;d=.91;ahead=0}
      else if(t>=2.5){angle=-1.02;d=2.6;up=1.14}
    }
    at.y+=up; at.z+=ahead;
    const rise=name==='ada_wait'&&t<2.95?.63:name==='sato_tags'?.48:.12;
    const from=at.clone().add(new T.Vector3(d*Math.sin(angle),rise,d*Math.cos(angle)));
    g.cam.director.ask('study',{rank:'scene',from,subject:at,fov,fovTall:fov,fixed:true,blend:0});
    body.update(0,g.gfx.camera);
    if(other)neighbor.update(0,g.gfx.camera);
    await M.step(2);
    body.update(0,g.gfx.camera);
    await M.step(1);
  };
  window.sheet=document.createElement('canvas');
  sheet.width=9*166;sheet.height=3*361+88;
  window.ctx=sheet.getContext('2d');
  window.board=async (name,file,times)=>{
    ctx.fillStyle='#1c1715';ctx.fillRect(0,0,sheet.width,sheet.height);
    ctx.fillStyle='#ffe2b2';ctx.font='bold 23px system-ui';
    ctx.fillText(name.replaceAll('_',' ').toUpperCase()+'    /    SIMULATED    402 × 874    3×',10,29);
    ctx.font='bold 17px system-ui';ctx.fillText('BOARD',10,60);
    times.forEach((t,i)=>ctx.fillText(t.toFixed(2)+' s',(i+1)*166+9,60));
    if(name==='dialogue'){
      ctx.fillStyle='#1c1715';ctx.fillRect(0,40,166,38);
      ctx.font='bold 18px system-ui';ctx.fillStyle='#ffe2b2';
      ['BEFORE','AFTER','LARKIN'].forEach((label,j)=>ctx.fillText(label,10,250+361*j));
      return;
    }
    const img=new Image();img.src='/docs/v3/art/scenes/'+file+'.jpg';await img.decode();
    const w=img.width/4;
    for(let j=0;j<3;j++){
      if(file==='the-count'){
        const col={step_careful:0,ada_read:1,ada_wait:4,sato_tags:2,hat_off:2,sam_coin:3}[name];
        ctx.drawImage(img,img.width*col/6,241,img.width/6,517,1,69+j*361,164,359);
      }else if(name==='coach')ctx.drawImage(img,221+j*204,65,203,444,1,69+j*361,164,359);
      else ctx.drawImage(img,w*(1+j),0,w,img.height,1,69+j*361,164,359);
      ctx.fillStyle='#291e17';ctx.fillRect(166,69+j*361,137,28);
    }
  };
  window.expose=async (data,i,j)=>{
    const img=new Image();img.src='data:image/jpeg;base64,'+data;await img.decode();
    const x=166*(1+i),y=69+j*361;
    ctx.drawImage(img,x+1,y,164,359);
    if(!i&&!window.dialogue){
      ctx.fillStyle='#211b18dd';ctx.fillRect(x+1,y+330,164,29);
      ctx.fillStyle='#ffe2b2';ctx.font='bold 16px system-ui';
      ctx.fillText(['COURIER','AMOS','LARKIN'][j],x+10,y+351);
    }
  };
}
const kit=name=>readFileSync('tools/media/'+name+'.js','utf8');
const P=await connect(browserUrl(process.env.MEDIA_SESSION));
try {
  await P.viewport(402,874,3);
  await P.initScript('window.__MEDIA_OPTS={touch:true,virtualNow:true};\n'+kit('init'));
  await P.open('http://127.0.0.1:5311/?media&tier=phone&opening=none',{poll:true});
  await P.eval([kit('runner'),kit('adapter'),kit('shots'),kit('clips'),readFileSync('tools/look/strips.js','utf8'),
    "MEDIA.shots=MEDIA_SHOTS;MEDIA.clips=LOOK_STRIPS;window.ST=ST;MEDIA.start('strip/revolver-draw','p',{fast:true});void 0"].join('\n'));
  if(await P.eval('MEDIA.done',180000)!=='done') throw Error(await P.eval('MEDIA.error'));
  await P.eval(`(async()=>{
    const M=MEDIA,A=M.A,g=A.g;
    A.third(true);A.emptyStreet();A.marks(false);M.camFree();
    const {makeFolk}=await import('/src/chars/folk/folk.ts');
    const models=await Promise.all(['drifter','amos','larkin'].map(id=>
      makeFolk(id+'-h',{tier:g.gfx.tier.name,renderer:g.gfx.renderer})));
    (${studio})(A,M,await import('/src/chars/build.ts'),await import('/src/render/lit.ts'),
      (await import('/src/chars/humanAnim.ts')).HumanAnim,models);
  })()`,120000);
  for(const name of process.argv.slice(2)){
    const [file,times]=shots[name];
    await P.eval(`board('${name}','${file}',${JSON.stringify(times)})`);
    for(let j=0;j<3;j++){
      let prev;
      if(name==='dialogue'){
        prev=name;
        await P.eval("window.dialogue=true;window.inDialogue="+(j>0)+";start('dialogue',"+(j===2?2:1)+");MEDIA.A.g.rpg.frameTalk({pos:MEDIA.A.g.player.pos.clone().add(new MEDIA.A.THREE.Vector3(0,0,-1.72))});MEDIA.step(36)");
      }
      for(const [i,t] of times.entries()){
        const track=name==='step_careful'?['step_careful','step_helped','step_look'][j]:
          name==='hat_off'?['hat_off','hat_off_slow','hat_off_heart'][j]:
          name==='coach'?'coach_'+[['window','wall','heavy'],['head','straight','door'],['sprawl','asleep','round']][j][i<2?0:i<4?1:2]:name==='crowe_steam'?(t<3?'miner_stop_'+(j+1):t>=9?'sam_winch':name):name;
        if(prev!==track)await P.eval("start('"+track+"',"+j+")");
        prev=track;
        await P.eval("frame('"+track+"',"+t+")",60000);
        const jpeg=(await P.shot(402,874,.63,92)).toString('base64');
        await P.eval(`expose('${jpeg}',${i},${j})`);
      }
    }
    const dest='docs/v3/build/choices/motion/'+(name==='coach'?'coach_reaction':name)+'-simulated.jpg';
    for(const quality of [.82,.76,.7,.64]){
      const data=await P.eval("sheet.toDataURL('image/jpeg',"+quality+").split(',')[1]");
      if(Buffer.byteLength(data,'base64')>=400000)continue;
      writeFileSync(dest,Buffer.from(data,'base64'));
      console.log(dest,Buffer.byteLength(data,'base64'));
      break;
    }
  }
} finally { P.close() }
