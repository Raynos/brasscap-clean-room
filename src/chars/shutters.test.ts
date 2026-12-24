import { Group, Line3, Mesh, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Hinges } from '../world/hinges';
import { windowIn } from '../world/places/facade';
import { MeshBuilder } from './build';
import { B } from './skeleton';
import { ShopWorkers } from './shopWorkers';
import { StreetAlarm } from './shelter';
import { SHUTTERS } from './shutters';
import { bringTown } from './folk/town';

// (the old bodies: no wardrobe comes)
await bringTown(true);

function shop(hz: number) {
  const room = new Group(), m = new MeshBuilder(), hinges = new Hinges();
  const yaw = Math.PI/2;
  // The front wall, measured from the middle of the gunsmith's window.
  const at = (x:number,y:number,z:number) => new Vector3(217.4+z,250.34+y,87.1275-x);
  const bench = {id:'guns-bench', job:'hammer' as const, position:at(-4.0525,0,-7.82),
    facing:-Math.PI/2, surfaceHeight:.92, clearance:.3};
  const crew = new ShopWorkers([bench]), alarm = new StreetAlarm(), eye = at(0,1.6,5);
  const run = (n:number) => {
    for (let i=0;i<Math.round(n*hz);i++) {
      alarm.tick(1/hz);
      crew.update(room,eye,1/hz,!!alarm.remaining,alarm.remaining ? alarm : undefined,hinges);
    }
  };
  const marks:number[] = [];
  const hang = () => {
    m.push().translate(217.4,250.34,87.1275).rotate(0,yaw,0);
    windowIn(m, {x:0,y:1.52,w:1.2,h:1.45,trim:0x333333,glow:null,finish:'sawn',
      shutter:0x222222,seed:34,open:true,
      hang:(side,pin,hand,leaf) => hinges.record(SHUTTERS,m,
        {pin,hand,sweep:-side*Math.PI,stand:{at:[0,0,-.62],facing:yaw}},()=>{
          leaf();
          // Two unrendered points in the wood, carried by Town's mesh.
          // The iron pin stands 20 mm proud of this plane.
          marks.push(m.vert(pin[0],hand[1]-.30,hand[2]),m.vert(hand[0],hand[1]-.30,hand[2]));
        }),
    },(_,draw)=>draw());
    m.pop();
    const mesh = new Mesh(m.geometry());
    hinges.bindSpans(hinges.spans(m),mesh);
    const pos = mesh.geometry.getAttribute('position');
    return (i:number,line:Line3) => {
      line.start.fromBufferAttribute(pos,marks[2*i]);
      line.end.fromBufferAttribute(pos,marks[2*i+1]);
    };
  };
  run(.7);
  return {hang,hinges,alarm,eye,run,bench,at,...crew['staff'].get(bench)!};
}

it.each([30,60])('rounds the counter and touches both moving leaves at %i Hz, then goes back to the same hammer', hz => {
  const {hang,hinges,alarm,eye,run,bench,root,anim,at} = shop(hz);
  const slat = hang();
  const tool = anim['work']!.tool;
  const handles = () => hinges.hands(SHUTTERS);
  const open = handles();

  const mesh = anim['human'].mesh;
  const skin = mesh.geometry.getAttribute('skinIndex');
  const hands:number[][] = [[],[]];
  for (let i=0;i<skin.count;i++) {
    if (skin.getX(i) === B.handR) hands[0].push(i);
    if (skin.getX(i) === B.handL) hands[1].push(i);
  }
  const line = new Line3(), p = new Vector3(), q = new Vector3(), n = new Vector3();
  const prev = root.position.clone();
  let gap = 0, miss = '', peakSpeed = 0, contact = 0, reached = false, span = 0;
  const begins = [-1,-1];
  let hammer: Vector3 | undefined, drift = 0, clearance = Infinity;
  const height = () => anim.rig.bones[B.head].getWorldPosition(p).y-root.position.y;
  alarm.shot(eye);
  for (let i=0;i<29*hz;i++) {
    run(1/hz);
    if (i === 6*hz) alarm.shot(eye);
    peakSpeed = Math.max(peakSpeed,root.position.distanceTo(prev)*hz);
    prev.copy(root.position);
    if (i === Math.round(.25*hz)) expect(height()).toBeLessThan(1.3);
    if (i === 6*hz) {
      expect(root.position.distanceTo(at(0,0,-.62))).toBeLessThan(.001);
      expect(height()).toBeLessThan(1.03);
    }
    if (!anim.shutters) continue;
    const pos = root.position;
    // Keep the waist clear of the full solid counter, including its corner.
    clearance = Math.min(clearance,Math.hypot(Math.max(0,Math.abs(pos.x-(217.4-4.27))-.36),
      Math.max(0,Math.abs(pos.z-(89.5+.99))-2.85)));
    hammer ??= tool.getWorldPosition(new Vector3());
    drift = Math.max(drift,tool.getWorldPosition(p).distanceTo(hammer));
    const ends = handles();
    const apart = ends[0].distanceTo(ends[1]);
    if (apart < .10) reached = true;
    if (reached && alarm.remaining > 0) expect(apart).toBeLessThan(.10);
    if (!anim.shutters['phase']) continue;
    root.updateMatrixWorld(true);
    span = Math.max(span,anim.rig.bones[B.handR].getWorldPosition(p)
      .distanceTo(anim.rig.bones[B.handL].getWorldPosition(q)));
    for (let j=0;j<2;j++) {
      if (begins[j]<0 && ends[j].distanceTo(open[j])>.01) begins[j]=i/hz;
      const t = anim.shutters['shut'][j];
      if (t<=0 || t>=1) continue;
      contact++;
      slat(j,line);
      line.delta(q);
      n.set(-q.z,0,q.x).normalize().multiplyScalar(j ? 1 : -1);
      // Nearest skinned fingertip or knuckle against the face of this
      // leaf, measured independently of the animator's wrist target.
      let near = Infinity;
      for (const v of hands[j]) {
        mesh.getVertexPosition(v,p).applyMatrix4(mesh.matrixWorld);
        if (Math.abs(p.y-line.start.y)>.13) continue;
        const along = line.closestPointToPointParameter(p,false);
        if (along < -.005 || along > 1.06) continue;
        near = Math.min(near,p.sub(line.start).dot(n)-.025);
      }
      const error = Math.abs(near);
      if (error > gap) {gap = error; miss = i/hz+' leaf '+j+' swing '+t;}
    }
  }
  if (process.env.MOTION) console.log('shutters',{gap,miss,peakSpeed,contact,clearance,drift,span,begins});
  expect(begins[1]-begins[0]).toBeCloseTo(.5,2);
  expect(span).toBeLessThan(1.26);
  expect(reached).toBe(true);
  expect(contact).toBeGreaterThan(1.7*hz);
  expect(gap,miss).toBeLessThan(.015);
  expect(drift).toBeLessThan(.001);
  expect(peakSpeed).toBeLessThan(3.56);
  expect(clearance).toBeGreaterThan(.37);
  run(6);
  expect(anim.shutters).toBeUndefined();
  expect(anim['work']!.tool).toBe(tool);
  expect(tool.matrixWorldAutoUpdate).toBe(true);
  expect(root.position.distanceTo(bench.position)).toBeLessThan(.001);
  expect(handles()[0].distanceTo(open[0])).toBeLessThan(.001);
});

it('waits for the building, reverses on a fresh shot and reopens out of sight', () => {
  const {hang,hinges,alarm,eye,run,anim,root} = shop(30);
  alarm.shot(eye);
  run(.8);
  expect(anim.shutters).toBeUndefined();
  hang();
  run(6);
  const gap = () => {
    const hands = hinges.hands(SHUTTERS);
    return hands[0].distanceTo(hands[1]);
  };
  expect(gap()).toBeLessThan(.10);
  run(14.25);
  const crack = gap();
  expect(crack).toBeGreaterThan(.13);
  expect(crack).toBeLessThan(1);
  alarm.shot(eye);
  run(.05);
  expect(gap()).toBeLessThan(crack);
  eye.x += 70;
  run(1.5);
  expect(root.visible).toBe(false);
  expect(gap()).toBeLessThan(.10);
  run(29);
  expect(gap()).toBeGreaterThan(2.7);
  expect(anim.shutters).toBeUndefined();
  eye.x -= 70;
  run(.1);
  expect(root.visible).toBe(true);
  expect(anim['work']!.job).toBe('hammer');
});
