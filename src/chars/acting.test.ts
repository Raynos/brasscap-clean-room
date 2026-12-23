import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Group, PerspectiveCamera, Texture, Vector3 } from 'three';
import { unpack } from './folk/file';
import { HumanAnim } from './humanAnim';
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
      if(i===60) frame=head();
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
    a.scrub(name,2/dur);
    a.update(0);
    expect.soft(head().distanceTo(frame),name+' skip').toBeLessThan(.002);
    a.stopAll();
    for(const socket of [h.sockets.handL,h.sockets.handR]) {
      expect(socket.children).toHaveLength(0);
      expect(socket.userData.gripCurl).toBeUndefined();
    }
  }
});
