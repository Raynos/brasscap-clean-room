// Open through Vite. The contact sheets use the game's own WebGPU ports,
// one instance of the effects pool, fixed seeds and fixed simulation steps.
import * as T from 'three/webgpu';
import { Vfx, Trail } from '../../src/game/vfx.ts';
import { lights } from '../../src/render/lit.ts';
import { SHAFTS } from '../../src/world/mines.ts';
import { atmo } from '../../src/render/atmosphere.ts';
import { fxLight, installPorts, particleTwin, unported } from '../../src/base/ports.ts';
import { stackPuff, stackSparks, steamJet } from '../../src/world/props/rolling-exhaust.ts';

const v = (...a) => new T.Vector3(...a);
const scene = new T.Scene(), stage = new T.Group(), fx = new Vfx(scene);
const trail = new Trail(scene);
fx.ground = () => 0;
scene.add(stage);
const camera = new T.PerspectiveCamera(48, innerWidth / innerHeight, .04, 100);
const gpu = new T.WebGPURenderer({ antialias: false });
installPorts(gpu);
const phone = location.search.includes('tier=phone');
const width = innerWidth * devicePixelRatio, height = innerHeight * devicePixelRatio;
gpu.setSize(width, height);
const points = scene.children.find(o => o.isPoints);
const twin = particleTwin(points);
scene.add(twin);
points.visible = false;
const art = new Image();
art.src = '/docs/v3/art/packs/fx.jpg';
const ready = Promise.all([gpu.init(), art.decode()]);
const names = ['Revolver','Rifle','Coach gun','Wood','Rock','Dirt','Water','Iron','Blade cut','Body hit','Parry','Warning','Dynamite','Hoof','Boot','Wagon','Dodge','Train steam','Stack plume','Stack sparks','Pickup','Storm grit','Mine motes','Lamp'];
const peak = [.028,.028,.028,.146,.14,.128,.122,.076,.08,.068,.044,.044,.19,.18,.12,.2,.165,.27,.86,.24,.26,.28,.47,.32];
const release = [1.4,1.4,1.4,1.35,1.35,1.15,.66,.42,.29,1.31,.54,1.1,2.3,1.13,.69,1.15,.93,1.25,4.31,1.3,1.08,1.4,2.55,1.1];
const up = v(0,1,0), forward = v(1,0,0), origin = v(0,.03,0);
const fake = {train:{loco:{yaw:Math.PI/2}}, vfx:fx};
const box = new T.BoxGeometry();
let brightness = 1;
function block(x,y,z,w,h,d,c,angle=0) {
  const mesh = new T.Mesh(box,new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(brightness)}));
  mesh.position.set(x,y,z);
  mesh.rotation.z=angle;
  mesh.scale.set(w,h,d);
  stage.add(mesh);
}

function setup(i, light) {
  for (const mesh of stage.children) mesh.material.dispose();
  stage.clear();
  brightness = [1,.51,.24][light];
  fxLight.value = brightness;
  atmo.uGroundCol.value.set([0xeab987,0x9a8175,0x645779][light]);
  scene.background = new T.Color([0x786065,0x44394a,0x201d31][light]);
  const span = [1.8,1.8,2.3,2.15,2.15,2.45,2.6,1.95,2.85,2.85,1.65,1.65,12,2.3,1.85,3.3,3.6,3.6,8,4.7,2.1,4.2,4.2,2.8][i];
  const gun=i<3, strike=i>=3&&i<=7, level=gun||i===8||i===9||i===10||i===11||i===23;
  const y=level?1.02:span*.142;
  const x=gun?.21*span:i===18?-.16*span:0;
  const dist = Math.max(3.5, span*1.8);
  const pitch=level?.031:.25;
  camera.position.set(x,y+dist*Math.sin(pitch),dist*Math.cos(pitch));
  camera.lookAt(x,y,0);
  camera.updateMatrixWorld();
  camera.fov = 2*Math.atan(span*height/(width*2*dist))*180/Math.PI;
  camera.updateProjectionMatrix();
  const col=[0xb87945,0x836f74,0xab6943,0x318594,0x637078][i-3]??0x754737;
  block(0,-.13,0,45,.25,30,col);
  if (strike) for(let j=-3;j<=3;j++) {
    block(j*.43,-.094,0,.424,.188,2,col);
    if(i===3)block(j*.43,-.03,.75,.023,.028,.023,0x311e22);
  }
  if(i===3 || i===4 || i===7) {
    const wall = [0x88512e,0x69515a,0,0,0x4f4d55][i-3];
    for(let j=-3;j<=3;j++){
      block(j*.42,.55,-.08,.412,1.28,.14,wall);
      block(j*.42,.11,.004,.045,.045,.018,0x302727);
    }
  }
  if (gun) {
    block(-.64,1,0,1.24,.12,.12,0x292535);
    block(-.64,1.047,.07,1.24,.018,.014,0xbda47d);
    block(-.04,1,0,.04,.157,.16,0x987445);
    if(i===2)block(-.64,.89,0,1.24,.09,.12,0x241f2c);
  } else if(i===9) {
    block(0,.65,-.18,.41,.91,.21,0x855138,-.06);
    block(0,1.27,-.18,.26,.32,.23,0xb5825c);
    block(0,1.46,-.18,.55,.075,.36,0x362b2d);
  } else if(i===10||i===11) block(-.18,.82,-.05,.58,.058,.05,0xadacbd,.76);
  else if(i===13||i===14) {
    block(.135,.37,-.1,.14,.63,.16,0x57311e,-.32);
    block(.12,.064,-.1,.29,.119,.16,0x322523);
  } else if(i===15) {
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      block(Math.sin(a)*.59,.63+Math.cos(a)*.59,-.19,.317,.065,.105,0x473636,-a);
      block(Math.sin(a)*.3,.63+Math.cos(a)*.3,-.19,.041,.58,.068,0xad7946,-a);
    }
  } else if(i===17) block(-.5,.3,0,1,.22,.3,0x544442);
  else if(i===18||i===19) block(0,-.1,0,.62,.22,.65,0x28222b);
  else if(i===20) block(0,.16,-.12,.25,.22,.24,0xd99736,.36);
  else if(i===23) {
    block(0,1,-.12,.23,.29,.16,0xffad38);
    for(const h of [.83,1.17])block(0,h,-.12,.34,.072,.2,0x2c2326);
  }
}

function fire(i,finish=false) {
  const a=v(0,1,0);
  if(i<3) fx.muzzle(a,forward,i===2?1.6:1,true,['revolver','rifle','coachgun'][i]);
  else if(i<=7){
    if(i===5 || i===6) fx.impact(origin,up,i===5?'dirt':'water');
    else fx.impact(v(0,.3,0),v(0,0,1),i===3?'wood':i===4?'rock':'metal');
  } else if(i===9)fx.hit(a,forward,finish,false,finish);
  else if(i===10||i===11)fx.glint(a,.44,.11,i===10?[7,7.4,8]:[9,.7,.35]);
  else if(i===12)fx.explosion(origin);
  else if(i>=13&&i<=16)fx.dust(origin,[.8,.35,1.4,1.6][i-13],undefined,forward,['hoof','boot','wheel','dodge'][i-13]);
  else if(i===17)steamJet(fx,v(0,.3,0),forward);
  else if(i===18) stackPuff(fake,origin,1,false);
  else if(i===19)stackSparks(fx,origin,-Math.PI/2);
  else if(i===20)fx.glitter(v(0,.21,0),14);

}

function simulate(i, t,finish=false) {
  trail.reset();
  lights.lights.length=0;
  atmo.uDust.value=0;
  const cam = camera.position.clone();
  if(i===21 && t<1.4)atmo.uDust.value=t<.01?.25:1;
  if(i===22 && t<2.55) {
    const s=SHAFTS[0];
    stage.position.set(s.x+.74,s.stops.at(-1)-3.7,s.z);
    camera.position.add(stage.position);
    camera.updateMatrixWorld();
  }
  if(i===23 && t<1.1)lights.add(v(0,1,0),0xffa550,12,{flicker:.15});
  fx.update(32,camera,innerHeight);
  let seed = i+7861;
  const random=Math.random;
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  try {
    fire(i,finish);
    const steps=Math.ceil(t*90),dt=t/steps;
    for(let k=0;k<steps;k++){
      if(i===8){
        const angle=2.78-2.31*Math.min(1,k*dt/.13);
        trail.on=k*dt<.13;
        trail.update(dt,v(0,.65,0),v(Math.cos(angle)*.95,.65+Math.sin(angle)*.95,0),camera.position);
      }
      if(i===17&&k>0&&k%10===0&&k*dt<.23)steamJet(fx,v(0,.3,0),forward);
      if(i===19&&k>0&&k%7===0&&k*dt<.18)stackSparks(fx,origin,-Math.PI/2);
      if(i===18&&k>0&&k%10===0&&k*dt<.78)stackPuff(fake,v((k*dt-.78)*2,0,0),1,false);
      atmo.uTime.value=k*dt;
      fx.update(dt,camera,innerHeight);
    }
  } finally { Math.random=random; }
  return cam;
}

window.strip=async (start,light)=>{
  await ready;
  const sheet=document.createElement('canvas');
  sheet.width=1504;sheet.height=start===6?1250:1084;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#171522';ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.fillStyle='#efb45b';ctx.font='bold 21px system-ui';
  ctx.fillText('G6   /   '+(phone?'SIMULATED PHONE':'DESKTOP')+'   /   '+['DAY','SHADE','MINE'][light],22,34);
  ctx.fillStyle='#f8e7ca';ctx.font='17px system-ui';
  for(const [label,x] of [['Painting',22],['Start',645],['Peak',943],['Release',1242]])ctx.fillText(label,x,66);
  for(let j=0;j<(start===6?7:6);j++){
    const finish=j===6,i=finish?9:start+j,y=80+166*j;
    setup(i,light);
    ctx.fillStyle='#24202e';ctx.fillRect(16,y,1472,160);
    ctx.drawImage(art,i<12?34:1104,143+(i%12)*129,1042,124,20,y+44,558,67);
    ctx.font='bold 17px system-ui';ctx.fillStyle='#fae7ce';ctx.fillText(finish?'Finisher':names[i],26,y+28);
    const times=[.005,peak[i],release[i]];
    for(let k=0;k<3;k++){
      const restore=simulate(i,times[k],finish);
      gpu.render(scene,camera);
      camera.position.copy(restore);
      stage.position.set(0,0,0);
      camera.updateMatrixWorld();
      const w=width,h=w*.48;
      ctx.drawImage(gpu.domElement,0,(height-h)/2,w,h,590+k*299,y+2,296,138);
      if((i<3||i===12) && k===2) {
        simulate(i,1.05);
        gpu.render(scene,camera);
        ctx.drawImage(gpu.domElement,0,(height-h)/2,w,h,1188,y+2,148,69);
        ctx.fillStyle='#ffe3b9';ctx.font='12px system-ui';ctx.fillText('1.05 s',1196,y+66);
      }
      ctx.font='13px system-ui';ctx.fillStyle='#e4bf85';ctx.fillText(times[k].toFixed(3)+' s',598+k*299,y+155);
    }
  }
  if(unported.size)throw Error([...unported].join(','));
  return sheet.toDataURL('image/jpeg',.88).split(',')[1];
};

// Worst close blast. Sum projected bounding areas of the submitted point
// quads and rasterize the clipped triangles on the same 96-column grid.
// Count each covered sample even if depth would have rejected it.
function overdraw() {
  const src=points.geometry.attributes, count=points.geometry.drawRange.count;
  const view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const p=v(), num=96, rows=Math.ceil(num*height/width), cells=new Uint16Array(num*rows);
  let area=0, peak=0;
  for(let i=0;i<count;i++){
    p.fromBufferAttribute(src.position,i);
    const depth=-p.clone().applyMatrix4(camera.matrixWorldInverse).z;
    if(depth<.04)continue;
    p.applyMatrix4(view);
    const r=.5*Math.min(420,src.aSize.getX(i)*points.material.uniforms.uScale.value/depth);
    const x=(p.x+1)*width*.5,y=(1-p.y)*height*.5;
    const l=Math.max(0,(x-r)/width),t=Math.max(0,(y-r)/height);
    const b=Math.min(1,(y+r)/height),right=Math.min(1,(x+r)/width);
    if(l>=right||b<=t)continue;
    area+=(right-l)*(b-t);
    for(let j=Math.ceil(t*rows-.5);j<b*rows-.5;j++)
      for(let k=Math.ceil(l*num-.5);k<right*num-.5;k++)peak=Math.max(peak,++cells[j*num+k]);
  }
  const mesh=scene.children.find(o=>o.isMesh&&!o.isInstancedMesh&&o.geometry.attributes.color);
  if(mesh?.visible) {
    const pos=mesh.geometry.attributes.position;
    function raster(a,b,c) {
      const edge=(p,q,x,y)=>(x-p.x)*(q.y-p.y)-(y-p.y)*(q.x-p.x);
      const sign=Math.sign(edge(a,b,c.x,c.y));
      if(!sign)return;
      const l=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x)));
      const r=Math.min(num,Math.ceil(Math.max(a.x,b.x,c.x)));
      const t=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y)));
      const d=Math.min(rows,Math.ceil(Math.max(a.y,b.y,c.y)));
      for(let j=t;j<d;j++)for(let k=l;k<r;k++){
        const x=k+.5,y=j+.5;
        if(sign*edge(a,b,x,y)<0||sign*edge(b,c,x,y)<0||sign*edge(c,a,x,y)<0)continue;
        area+=1/(num*rows);
        peak=Math.max(peak,++cells[j*num+k]);
      }
    }
    for(let i=0;i<mesh.geometry.drawRange.count;i+=3) {
      const tri=[0,1,2].map(j=>v().fromBufferAttribute(pos,i+j).applyMatrix4(camera.matrixWorldInverse));
      const poly=[];
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3];
        if(a.z<=-camera.near)poly.push(a);
        if((a.z<=-camera.near)!==(b.z<=-camera.near))
          poly.push(a.clone().lerp(b,(-camera.near-a.z)/(b.z-a.z)));
      }
      for(const p of poly){
        p.applyMatrix4(camera.projectionMatrix);
        p.x=(p.x+1)*num*.5;p.y=(1-p.y)*rows*.5;
      }
      for(let j=2;j<poly.length;j++)raster(poly[0],poly[j-1],poly[j]);
    }
  }
  return {area,peak};
}

window.measure=async()=>{
  await ready;
  setup(12,0);
  stage.clear();
  camera.fov=56;
  camera.position.set(0,.78,2);
  camera.lookAt(0,.78,0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  fx.update(32,camera,innerHeight);
  trail.reset();
  let maxQuads=0,maxPeak=0,draws=0,tris=0;
  const rand=Math.random;
  let n=921;
  Math.random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
  for(let trial=0;trial<6;trial++){
    fx.update(32,camera,innerHeight);
    fire(12);
    for(let i=0;i<136;i++){
      fx.update(1/60,camera,innerHeight);
      const o=overdraw();
      maxQuads=Math.max(maxQuads,o.area);maxPeak=Math.max(maxPeak,o.peak);
    }
  }
  const times=[];
  atmo.uDust.value=.77;
  for(let i=0;i<12;i++)lights.add(v((i%4)-2,2,-4-Math.floor(i/4)),0xffa550,12,{flicker:.15});
  for(let run=0;run<15;run++){
    fx.update(32,camera,innerHeight);
    for(let i=0;i<3;i++)fire(12);
    fire(17);fire(18);fire(19);fire(20);fire(13);fire(15);
    for(let i=0;i<8;i++){fire(2);fire(3+i%5);fire(9);fire(10);fx.tracer(v(0,0,1),origin)}
    for(let i=0;i<24;i++){
      const t=performance.now();
      fx.update(1/120,camera,innerHeight);
      if(run>=3)times.push(performance.now()-t);
      if(run===2&&i<12){
        gpu.info.reset();
        gpu.render(scene,camera);
        draws=Math.max(draws,gpu.info.render.drawCalls);
        tris=Math.max(tris,gpu.info.render.triangles);
      }
    }
  }
  Math.random=rand;
  times.sort((a,b)=>a-b);
  return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio,draws,tris,maxScreens:maxQuads,maxPeak,median:times[times.length>>1],p95:times[Math.floor(times.length*.95)]};
};
