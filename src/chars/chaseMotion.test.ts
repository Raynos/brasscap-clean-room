import { readFileSync } from 'node:fs';
import { Texture, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { HumanBody, RiderBody } from '../game/mobs/body';
import { ENEMY_BY_ID } from '../game/data/enemies';
import { HumanAnim } from './humanAnim';
import { B } from './skeleton';
import { unpack } from './folk/file';

const tin = ENEMY_BY_ID.get('tin_gunhand')!;
const rider = ENEMY_BY_ID.get('tin_rider')!;
const p = new Vector3(), q = new Vector3();

it.each(['drifter','amos','larkin'])('%s opens either swaying pocket, reads, tucks and releases', {timeout:30000},async id=>{
  const { Folk } = await import('./folk/folk');
  const f = readFileSync('public/people/'+id+'-h.bin');
  const h = new Folk({...await unpack(f.buffer.slice(f.byteOffset,f.byteOffset+f.byteLength)),
    base:'',astc:false,color:new Texture(),detail:new Texture(),locks:new Texture()});
  h.pin='mid';
  const a=new HumanAnim(h), mare=new RiderBody(rider,5).horse;
  mare.root.position.set(32,8,16);
  mare.root.rotation.y=.83;
  a.seed=0;
  for (const side of [1,-1]) {
    const m=a.takeDeed(mare.root,side);
    h.root.position.set(m.x,m.y,m.z);
    h.root.rotation.y=m.yaw;
    const flap=mare.root.getObjectByName('deed-flap')!;
    const paper=h.root.getObjectByName('lazy-k-deed')!;
    let miss=0, loose=0;
    for(let i=1;i<=116;i++){
      mare.update(1/60);
      a.update(1/60);
      if(i>=21 && i<=69) {
        flap.localToWorld(p.set(.016*side,-.138,.063*side));
        miss=Math.max(miss,p.distanceTo(h.sockets.handL.getWorldPosition(q)));
      }
      if(i===44)expect(Math.abs(flap.rotation.z)).toBeGreaterThan(1.8);
      if(i>=66 && i<=91){
        expect(paper.visible).toBe(true);
        loose=Math.max(loose,paper.getWorldPosition(p).distanceTo(h.sockets.handR.getWorldPosition(q)));
      }
    }
    if(process.env.MOTION)console.log('deed',id,side,miss,loose);
    expect(miss).toBeLessThan(.025);
    expect(loose).toBeLessThan(.003);
    expect(flap.parent).toBe(null);
    expect(paper.parent).toBe(null);
    a.takeDeed(mare.root,side);
    a.stopAll();
    expect(mare.root.getObjectByName('deed-flap')).toBeUndefined();
  }
});

it('the foreman looks back and shoots behind him without leaving the stirrups',()=>{
  const r=new RiderBody(rider,5), a=r.man.anim;
  r.root.rotation.y=1.36;
  r.setMove(9,0);
  for(let i=0;i<30;i++)r.update(1/60);
  expect(a.play('foreman_look')).toBe(1.05);
  for(let i=0;i<27;i++)r.update(1/60);
  const front=r.root.getWorldDirection(p);
  expect(r.man.human.rig.bones[B.head].getWorldDirection(q).dot(front)).toBeLessThan(-.24);
  expect(a.play('foreman_shot')).toBe(1.7);
  for(let i=0;i<84;i++)r.update(1/60);
  const dot=r.man.weapon!.mesh.getWorldDirection(q).dot(r.root.getWorldDirection(p));
  if(process.env.MOTION)console.log('rear shot',dot);
  expect(dot).toBeLessThan(-.91);
  for(let i=0;i<38;i++)r.update(1/60);
  expect(a.isPlaying('ride')).toBe(true);
  expect(a.isPlaying('foreman_shot')).toBe(false);
});

it('rises and brings each muzzle level on the report, ducks and loads',()=>{
  for(const weapon of ['revolvers','lever','coachgun'] as const){
    const b=new HumanBody({...tin,weapon},5), a=b.anim;
    const cover=weapon==='coachgun'?'window':weapon==='lever'?1.2:.7;
    const sample=(t:number)=>{
      a.siege(t,cover);
      b.update(1/60);
      const head=b.human.rig.bones[B.head].getWorldPosition(p);
      return {y:head.y,z:head.z,muzzle:b.muzzle(q).y,forward:b.weapon!.mesh.getWorldDirection(q).z};
    };
    for(let i=0;i<20;i++)sample(-1);
    const low=sample(-1);
    for(let i=-24;i<0;i++)sample(i/60);
    const up=sample(0);
    b.fire();
    for(let i=1;i<30;i++)sample(i/60);
    const load=sample(.5);
    const down=sample(.7);
    if(process.env.MOTION) console.log('cover',weapon,{low,up,load,down});
    expect(up.y-low.y).toBeGreaterThan(.23);
    expect(Math.min(low.muzzle,load.muzzle,down.muzzle)).toBeGreaterThan(.12);
    expect(up.muzzle).toBeGreaterThan(1.2);
    expect(up.forward).toBeGreaterThan(.92);
    expect(down.y).toBeLessThan(up.y-.23);
    expect(load.muzzle).toBeLessThan(up.muzzle-.18);
    if(cover==='window')expect(up.z-low.z).toBeGreaterThan(.2);
    a.siege();
  }
});

it('casts one glance without breaking stride',()=>{
  const b=new HumanBody(tin,2);
  b.setMove(5,0,0);
  const head=b.human.rig.bones[B.head];
  let count=0,back=false;
  for(let i=0;i<104;i++){
    b.anim.siegeRun(i/60);
    b.update(1/60);
    const now=head.getWorldDirection(p).z<0;
    if(now&&!back)count++;
    back=now;
  }
  expect(count).toBe(1);
  expect(back).toBe(false);
});

it('only the eyes rise on a peek, with no aim or reload',()=>{
  for(const cover of [.7,1.2]){
    const b=new HumanBody(tin,5), a=b.anim;
    const head=b.human.rig.bones[B.head];
    a.siege(-1,cover);
    b.update(1/60);
    const start=head.getWorldPosition(p).y;
    let high=start, barrel=0;
    for(let i=-24;i<=42;i++){
      a.siege(i/60,cover,true);
      b.update(1/60);
      high=Math.max(high,head.getWorldPosition(p).y);
      barrel=Math.max(barrel,b.weapon!.mesh.getWorldDirection(q).z);
    }
    if(process.env.MOTION)console.log('peek',cover,start,high,barrel);
    expect(high).toBeGreaterThan(cover-.08);
    expect(high).toBeGreaterThan(start+.1);
    expect(high).toBeLessThan(1.41);
    expect(barrel).toBeLessThan(.6);
    expect(head.getWorldPosition(p).y).toBeCloseTo(start,2);
    a.siege(0,cover);
    b.update(1/60);
    expect(b.weapon!.mesh.getWorldDirection(q).z).toBeGreaterThan(.9);
  }
});
