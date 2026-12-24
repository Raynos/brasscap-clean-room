import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Group, PerspectiveCamera, Texture, Vector3 } from 'three';
import { unpack } from './folk/file';
import { HumanAnim } from './humanAnim';
import { HATS } from './countActing';
import { ACTING_CLIPS } from './acting';
import { B } from './skeleton';

async function actor(id:string) {
  const { Folk } = await import('./folk/folk');
  const f = readFileSync('public/people/'+id+'-h.bin');
  const h = new Folk({ ...await unpack(f.buffer.slice(f.byteOffset,f.byteOffset+f.byteLength)),
    base:'',astc:false,color:new Texture(),detail:new Texture(),locks:new Texture() });
  h.pin='mid';
  return h;
}

it.each(['drifter','amos','larkin'])('%s keeps contact through the whole scene, a skip and a cut',
  {timeout:120000}, async id => {
  const h=await actor(id), a=new HumanAnim(h), stage=new Group();
  stage.add(h.root);
  stage.position.set(18,7,-33);
  h.root.rotation.y=-.45;
  h.root.scale.setScalar(id==='drifter'?1:id==='amos'?1.08:.92);
  a.loose=1;
  a.seed=19;
  const oldMood=h.face.mood, camera=new PerspectiveCamera();
  const carry=h.file.info.parts?.hang;
  const prop=carry&&!carry.worn?h.rig.bones[carry.bone]:null;
  const p=new Vector3(), q=new Vector3();
  for (const [name,def] of Object.entries(ACTING_CLIPS)) {
    const events:string[]=[];
    const dur=a.play(name,{onEvent:event=>events.push(event)});
    expect(dur).toBe(def.dur);
    const marks=a.acting!.marks;
    let gap=0, worst='', yaw=0;
    const head=()=>h.root.worldToLocal(h.rig.bones[B.head].getWorldPosition(new Vector3()));
    let frame=head();
    for(let i=0;i<=dur*30+1;i++) {
      stage.rotation.y=i*.01;
      a.update(i?1/30:0);
      if(i===30) frame=head();
      if(name==='sam_coin' && marks.coin.visible) {
        const eye=h.rig.bones[B.head].localToWorld(p.set(0,.101,.097));
        h.root.worldToLocal(eye);
        expect(eye.y-marks.coin.position.y).toBeGreaterThan(.07);
      }
      if(name==='hobb_fuse' && i===65) {
        marks.cigar.localToWorld(p.set(0,.097,0));
        expect(p.distanceTo(marks.fuse.getWorldPosition(q))).toBeLessThan(.001);
      }
      if(name==='pim_lantern' && i>=195 && i<243) {
        expect(marks.lantern.position.distanceTo(p.set(-.082,1.746,.586))).toBeLessThan(.001);
      }
      if(name==='crowe_steam' && i===180) {
        expect(h.rig.off[2]).toBeCloseTo(1.213,2);
        expect(marks.boiler.parent).toBe(h.rig.bones[B.chest]);
      }
      for(const side of ['L','R'] as const) {
        const g=(side==='L'?a['holdL']:a['holdR'])?.grip;
        if(!g) {
          const cuff=marks['cuff'+side];
          if(cuff) {
            const d=cuff.getWorldPosition(p).distanceTo(h.rig.bones[side==='L'?B.handL:B.handR].getWorldPosition(q));
            if(d>gap){gap=d;worst=side+' cuff '+(i/30).toFixed(3)}
          }
          continue;
        }
        const distance=g.marker.getWorldPosition(p).distanceTo(g.handle.getWorldPosition(q));
        if(process.env.TRACE && id==='drifter' && distance>.004 && i%3===0) console.log(name,side,i/30,distance);
        if(distance>gap) {
          gap=distance;
          worst=side+' '+g.handle.name+' '+(i/30).toFixed(3);
        }
        yaw=Math.max(yaw,p.set(0,1,0).transformDirection(g.marker.matrixWorld)
          .angleTo(q.set(0,1,0).transformDirection(g.handle.matrixWorld)));
      }
    }
    if(process.env.MOTION) console.log(id,name,{gap,worst,yaw});
    expect.soft(gap,name+' '+worst).toBeLessThan(.005);
    expect.soft(yaw,name).toBeLessThan(.001);
    expect(events).toEqual(def.events!.map(e=>e.name));
    if(name==='bess_firebox') {
      expect(h.face.mood.smileL).toBeGreaterThan(.7);
      expect(marks.right.position.distanceTo(marks.maul.position)).toBeLessThan(.001);
    }
    if(name==='deacon_count') {
      h.update(0,camera);
      expect(h.face.grip[0]).toBeGreaterThan(.85);
      if(prop) expect(prop.scale.x).toBeLessThan(.001);
      expect(marks.upper.position.y-marks.lower.position.y).toBeCloseTo(.214);
      expect(marks.rope.position.y).toBeCloseTo(1.281);
    }
    a.stop(name);
    expect(a.acting).toBeNull();
    h.update(0,camera);
    if(prop) expect(prop.scale.x).toBeCloseTo(1);
    expect(h.face.mood).toBe(oldMood);
    a.play(name);
    a.scrub(name,1/dur);
    a.update(0);
    expect.soft(head().distanceTo(frame),name+' skip').toBeLessThan(.002);
    a.stopAll();
    for(const socket of [h.sockets.handL,h.sockets.handR]) {
      expect(socket.children).toHaveLength(0);
      expect(socket.userData.gripCurl).toBeUndefined();
    }
  }
});

it('returns the hat to its band after every cut and bows when there is no hat bone', async()=>{
  const h=await actor('larkin'), a=new HumanAnim(h);
  const head=h.rig.bones[B.head];
  const hat=h.rig.bones[h.rig.index.hat], base=hat.position.clone(), p=new Vector3(),q=new Vector3();
  expect(hat.parent).toBe(h.rig.bones[B.head]);
  for(const name of [...HATS,'sato_tags']){
    const dur=a.play(name);
    let gap=0;
    for(let i=0;i<=Math.min(4,dur)*30;i++){
      a.update(i?1/30:0);
      const g=a[name==='sato_tags'?'holdL':'holdR']!.grip!;
      gap=Math.max(gap,g.handle.getWorldPosition(p).distanceTo(g.marker.getWorldPosition(q)));
    }
    if(process.env.MOTION) console.log('hat',name,gap);
    expect.soft(gap,name).toBeLessThan(.005);
    expect(hat.getWorldPosition(p).distanceTo(a.acting!.marks.hat.getWorldPosition(q))).toBeLessThan(.001);
    a.stopAll();
    expect(hat.position.distanceTo(base)).toBeLessThan(.001);
    expect(hat.quaternion.w).toBeCloseTo(1);
  }
  hat.removeFromParent();
  delete h.rig.index.hat;
  a.play('hat_off');a.update(0);
  const start=head.getWorldPosition(p).y;
  a.scrub('hat_off',1);a.update(0);
  expect(head.getWorldPosition(q).y).toBeLessThan(start-.038);
  expect(a.acting!.marks.hat).toBeUndefined();
});

it('takes the hat down in front of the face, the crown away from the chest', async()=>{
  // (Wicks drew it through his own head, and the crown went into his shirt)
  const h=await actor('wicks'), a=new HumanAnim(h);
  const hat=h.rig.bones[h.rig.index.hat], head=h.rig.bones[B.head], p=new Vector3(), c=new Vector3();
  for(const name of HATS){
    a.play(name);a.update(0);
    for(let t=1.7;t<4;t+=.05){
      a.scrub(name,t/4);a.update(0);h.root.updateMatrixWorld(true);
      head.localToWorld(c.set(0,.1,.02));
      let near=9;
      for(let i=0;i<16;i++) near=Math.min(near,hat.localToWorld(p.set(Math.cos(i*Math.PI/8)*.14,0,Math.sin(i*Math.PI/8)*.16)).distanceTo(c));
      expect(near,name+' '+t).toBeGreaterThan(.075);
    }
    expect(hat.localToWorld(p.set(0,.1,0)).z-hat.getWorldPosition(c).z,name).toBeGreaterThan(.06);
    a.stopAll();
  }
});

it('gives every crew member a tag and keeps the last empty line open for the player', async()=>{
  const h=await actor('drifter'),a=new HumanAnim(h);
  const events:string[]=[];
  a.play('sato_tags',{onEvent:e=>events.push(e)});
  for(let i=0;i<11;i++){
    a.scrub('sato_tags',(2*i+1.23)/22);a.update(0);
    const tag=a.acting!.marks['tag_'+(i+1)];
    expect(tag.position.y).toBeCloseTo(.202);
    expect(events.slice(-2)).toEqual(['13.'+(30+i),'tag_'+(i+1)]);
    if(i!==10) expect(a.acting!.marks['tag_'+(i+2)].visible).toBe(false);
  }
  a.play('ada_read');a.update(0);
  const head=h.rig.bones[B.head], p=head.getWorldPosition(new Vector3()),q=new Vector3();
  a.scrub('ada_read',.99999);a.update(0);
  expect(p.distanceTo(head.getWorldPosition(q))).toBeLessThan(.001);
  a.play('ada_wait');a.scrub('ada_wait',1);a.update(0);
  head.getWorldPosition(p);
  let breath=0;
  for(let i=0;i<600;i++){
    a.update(.1);
    breath=Math.max(breath,p.distanceTo(head.getWorldPosition(q)));
  }
  expect(breath).toBeGreaterThan(.003);
  expect(breath).toBeLessThan(.018);
  expect(a.isPlaying('ada_wait')).toBe(true);
});

it('on every third courier roll, waits for quiet and reaches over the shoulder to the moving brim', async()=>{
  for(const id of ['drifter','amos','larkin']){
    const h=await actor(id), a=new HumanAnim(h);
    a.seed=17; a.loose=1;
    const hat=h.rig.bones[h.rig.index.hat], rest=h.rig.rest[h.rig.index.hat];
    const advance=(n:number)=>{for(let i=0;i<n;i++)a.update(1/60)};
    advance(70);
    for(let roll=1;roll<=6;roll++){
      a.play('roll');
      advance(56);
      if(id!=='drifter'||roll%3){
        expect(hat.position.distanceTo(rest)).toBeLessThan(.001);
        continue;
      }
      const back = h.rig.bones[B.chest].worldToLocal(hat.getWorldPosition(new Vector3()));
      expect(back.z).toBeLessThan(-.19);
      expect(back.y).toBeLessThan(.16);
      a.aim=1;
      advance(120);
      a.aim=0;
      advance(89);
      expect(hat.position.distanceTo(rest)).toBeGreaterThan(.32);
      let gap=0, high=0;
      for(let i=0;i<76;i++){
        advance(1);
        if(i<20||i>50)continue;
        const brim=hat.localToWorld(new Vector3(.237,-.01,.064));
        gap=Math.max(gap,brim.distanceTo(h.sockets.handL.getWorldPosition(new Vector3())));
        high=Math.max(high,hat.position.y-rest.y);
      }
      if(process.env.MOTION)console.log('brim gap, lift',gap,high);
      expect(gap).toBeLessThan(.02);
      expect(high).toBeGreaterThan(.05);
      expect(hat.position.distanceTo(rest)).toBeLessThan(.001);
    }
  }
});

// A duelist already waiting in the street has a looping lean. Calling him
// out keeps the same body. A direct start skips the wait entirely.
it('plants both heels and toes from the street through Steady, the draw and the shot', async () => {
  const { HumanBody } = await import('../game/mobs/body');
  const { getEnemy } = await import('../game/data/enemies');
  const { REST } = await import('./skeleton');
  const { BodyDraw } = await import('../game/body-draw');
  const { buildWeapon } = await import('./weapons');
  const jim = new HumanBody(getEnemy('elite_dandy_jim')!, 7);
  for (const id of ['jim', 'amos', 'drifter']) {
    const h = id === 'jim' ? jim.human : await actor(id);
    const a = id === 'jim' ? jim.anim : new HumanAnim(h);
    if (id !== 'jim') a.loose = 1;
    a.seed = 7 * 1.37;
    h.root.position.set(228, 11, 59);
    h.root.rotation.y = .54;
    const gun = jim.human === h ? jim.weapon! : buildWeapon('revolvers');
    h.sockets.handR.add(gun.mesh);
    a.weapon = gun;
    a.carry = 'pistol';
    const draw = new BodyDraw(h, a);
    const update = (dt:number) => id === 'jim' ? jim.update(dt) : a.update(dt);
    for (const wait of [false, true]) {
      if (wait) a.play('lean', {exclusive:false});
      for (let i=0; i<90; i++) update(1/60);
      a.play('duel_ready', {exclusive:false});
      const p = new Vector3(), marks:Vector3[] = [];
      let height = 0, drift = 0;
      for (let i=0; i<=390; i++) {
        if (i === 300) {
          a.stop('duel_ready');
          if (id === 'jim') jim.aim(1, 0);
          else a.aim = 1;
        }
        if (i >= 300 && i < 378) draw.at(gun, 33 * (i - 300) / (78 * .96));
        if (i === 378) {
          draw.finish();
          a.fire();
        }
        update(1/60);
        let j = 0;
        for (const foot of [B.footL, B.footR]) for (const z of [-.06, .15]) {
          h.rig.bones[foot].localToWorld(p.set(0, -REST.ankleY, z));
          marks[j] ??= p.clone();
          drift = Math.max(drift, p.distanceTo(marks[j++]));
          height = Math.max(height, Math.abs(p.y - h.root.position.y));
        }
      }
      if (process.env.MOTION) console.log('duel', id, {wait, height, drift});
      expect.soft(height, id+' off ground').toBeLessThan(.002);
      expect.soft(drift, id+' moved').toBeLessThan(.002);
      expect.soft(a.isPlaying('lean')).toBe(false);
      jim.aim(0, 0);
      a.aim = 0;
    }
  }
});

it('leaves the coffee pot behind from Steady until the gun is put away', async () => {
  const h = await actor('amos'), a = new HumanAnim(h);
  const { buildWeapon } = await import('./weapons');
  const pot = h.rig.bones[h.file.info.parts!.hang!.bone];
  const camera = new PerspectiveCamera();
  const frame = () => {
    a.update(1/60);
    h.update(1/60,camera);
    return pot.scale.x;
  };
  expect(frame()).toBeGreaterThan(.9);
  a.play('duel_ready',{exclusive:false});
  expect(frame()).toBeLessThan(.001);
  a.stop('duel_ready');
  a.weapon = buildWeapon('revolvers');
  h.sockets.handR.add(a.weapon.mesh);
  expect(frame()).toBeLessThan(.001);
  a.weapon.mesh.removeFromParent();
  a.weapon = null;
  expect(frame()).toBeGreaterThan(.9);
});

it('Ada holds the small book by its two edges all the time she reads from it, clear of herself', async()=>{
  const { W } = await import('../story/props/count-things');
  const h=await actor('larkin'),a=new HumanAnim(h);
  a.loose=1;
  a.play('ada_read');
  const p=new Vector3(),chest=new Vector3();
  for(const u of [.02,.2,.35,.5,.65,.8,.95]) {
    a.scrub('ada_read',u);a.update(0);
    h.root.updateMatrixWorld(true);
    const book=a.acting!.marks.book;
    for(const [side,sign] of [['handL',1],['handR',-1]] as const) {
      const fist=h.sockets[side].children.find((c)=>c.type==='Object3D')!;
      book.worldToLocal(fist.getWorldPosition(p));
      expect(p.x*sign,`${side} at ${u}`).toBeGreaterThan(W-.005);
      expect(p.x*sign,`${side} at ${u}`).toBeLessThan(W+.03);
      expect(Math.abs(p.y),`${side} at ${u}`).toBeLessThan(.08);
    }
    // (the lower edge of it is well out from the breastbone)
    h.rig.bones[B.chest].getWorldPosition(chest);
    book.localToWorld(p.set(0,-.086,0));
    expect(p.z-chest.z,`${u}`).toBeGreaterThan(.2);
  }
},60000);
