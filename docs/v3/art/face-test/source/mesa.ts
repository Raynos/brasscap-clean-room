import {t} from '../../src/faces/tsl';
import * as T from 'three/webgpu';
import { LOOKS } from '../../src/faces/person';
import { RIGS } from '../../src/faces/light';
const {sin,cos,PI,abs,pow}=Math
export function mesa(){
 LOOKS.ada={grain:.85,sun:.61,wet:.09,dirt:.11,tired:.43,up:.025,eyes:{iris:[.095,.041,.013],ring:[.012,.005,.002]},rest:{mouthSmileLeft:.215,mouthSmileRight:.105,browInnerUp:.285,cheekSquintLeft:.1,cheekSquintRight:.06},round:'collar',light:'noon',hair:{root:[.012,.009,.007],tip:[.079,.067,.064],bound:[[0,16,-86],[0,-60,-154]]}}
 const load=(path:string)=>{const a=new T.TextureLoader().load(path);a.colorSpace=T.SRGBColorSpace;return a}
 Object.assign(RIGS.noon,{plate:load('/mesa.jpg'),lamps:[
 {colour:0xff9f50,power:14.3,from:[-1.13,.235,.94],soft:3.1,shadow:true,tight:.00082},
 {colour:0xffa546,power:12,from:[.91,.07,-.69],soft:4,shadow:true},
 {colour:0xffe3c8,power:.60,from:[.3,.04,1.2],soft:9,shadow:true}],
 sky:[0x9fabe5,0xb07158,1.03],room:0x553440,shine:.36,exposure:.93,glint:0xffd293,
 glows:[{colour:0xffb862,power:22,size:[.5,.44],at:[-1.8,.45,.9]},{colour:0xb7ccff,power:2.5,size:[4,3],at:[.2,2.1,1.2]}]})
 Object.assign(RIGS.lamp,{plate:load('/night.jpg'),lamps:[
 {colour:0xffb872,power:3.3,from:[.56,.09,.63],soft:9,shadow:true,tight:.0012},
 {colour:0x92acff,power:2.2,from:[-.74,.25,-.48],soft:6,shadow:true}],
 sky:[0x91a0cb,0x855041,.85],exposure:1.1,glows:[{colour:0xffbc72,power:19,size:[.35,.65],at:[.93,.18,1.1]},{colour:0x8bafff,power:2.2,size:[1.2,2],at:[-1.6,.6,-.6]}]})
}
export async function dress(person:any,flat:boolean){
 if(flat){
  const skin=person.group.children.find((v:any)=>v.isMesh)
  // Retain a single normal per triangle, damping extreme normals from thin slivers.
  const g=skin.geometry.toNonIndexed(), pos=g.attributes.position, norm=g.attributes.normal
  const at=(a:any,i:number)=>new T.Vector3().fromBufferAttribute(a,i)
  for(let i=0;i<norm.count;i+=3){
   const avg=at(norm,i).add(at(norm,i+1)).add(at(norm,i+2)).normalize()
   const f=at(pos,i+1).sub(at(pos,i)).cross(at(pos,i+2).sub(at(pos,i))).normalize()
   const n=f.lerp(avg,Math.min(.91,.38+1.25*(1-avg.dot(f)))).normalize()
   for(let j=0;j<3;j++)norm.setXYZ(i+j,n.x,n.y,n.z)
  }
  delete g.morphAttributes.normal
  skin.geometry=g
  const map=await new T.TextureLoader().loadAsync('/plain.webp');map.flipY=false;map.colorSpace=T.SRGBColorSpace
  skin.material=new T.MeshStandardNodeMaterial({map,roughness:1,flatShading:false})
 }
 const root=new T.Group();root.scale.setScalar(.001);person.group.add(root)
 const mat=(color:number,roughness=.86,metalness=0,facet=false)=>new T.MeshStandardMaterial({color,roughness,metalness,flatShading:facet,side:T.DoubleSide})
 const felt=mat(0xd6b98a),edge=mat(0xe3c796),leather=mat(0x321f20,.54),brass=mat(0xffbd42,.36,.48,true),trim=mat(0x805332),blue=mat(0x102864),piping=mat(0x203f80),vest=mat(0x221d24),lapel=mat(0x332933,.92,0,true),shirt=mat(0xc9ab84),fold=mat(0xe6c99e,.9,0,true)
 for (const m of [felt,blue,vest,shirt,lapel,fold,leather]){
    const a=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:m.roughness,flatShading:m.flatShading});
    const scale=m===felt?.86:1.42
    const grain=t.mx_noise_float(t.positionLocal.mul(scale)).mul(.24).add(t.mx_noise_float(t.positionLocal.mul(.062)).mul(.1)).add(1);
    a.colorNode=t.vec3(m.color.r,m.color.g,m.color.b).mul(grain)
    m.userData.woven=a
 }
 function put(g:T.BufferGeometry,m:T.Material,parent=root){const mesh=new T.Mesh(g,m.userData.woven??m);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh}
 function grid(n:number,k:number,fn:any,m:any,wrap=true){
  let pos:number[]=[],idx:number[]=[]; const count=wrap?n:n+1
  for(let j=0;j<=k;j++)for(let i=0;i<count;i++){
   pos.push(...fn(i/n,j/k,j,i));if(j<k&&i<n){let a=j*count+i,b=j*count+(i+1)%count;idx.push(a,b,a+count,b,b+count,a+count)}
  }
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return put(g,m)
 }
 function line(pts:number[][],r:number,m:any,loop=false){
  const path=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)),loop)
  return put(new T.TubeGeometry(path,pts.length*2,r,5,loop),m)
 }
 const rad=(f:any,n=44)=>Array.from({length:n},(_,i)=>f(i/n))
 const brim=(u:number,t:number)=>{const a=u*2*PI,x=sin(a),z=cos(a),r=t*t
  return [(96+101*t)*x,51+3*x+4*z+53*r*r*pow(x,4)-5*t*z+6*r*sin(3*a+.5),-73+(111+75*t)*z]}
 grid(72,9,brim,felt);
 grid(64,2,(u:number,t:number)=>{let [x,y,z]=brim(u,0);return [x*(1-.55*t),y+.6+1.5*t,-73+(z+73)*(1-.55*t)]},mat(0x513424));
 line(rad((u:number)=>brim(u,1),72),2.4,edge,true)
 const crown=(u:number,t:number)=>{let a=u*PI*2,x=sin(a),z=cos(a)
  return [(99-23*t*t-8*t*z)*x,49+3*x+4*z+108*t-(13+27*z*z)*t*t*t,-74+(114-27*t*t)*z-6*t]}
 grid(64,10,(u:number,t:number)=>crown(u,t),felt)
 grid(64,6,(u:number,t:number)=>{let [x,y,z]=crown(u,1);return [x*(1-t),y*(1-t)+t*112+6*sin(t*PI),-80+(z+80)*(1-t)]},felt)
 function band(u:number,t:number){let [x,y,z]=crown(u,.06+.255*t);return [x*1.015,y,-74+(z+74)*1.015]}
 grid(64,3,band,leather)
 for (let k of [0,1])line(rad((u:number)=>band(u,k)),1.25,leather,true)
 for (let i=0;i<3;i++){let p=band(.18+.019*i,.53);put(new T.IcosahedronGeometry(2.5,1),brass).position.set(...p)}
 const hatPieces=[...root.children]
 for(const m of hatPieces){m.position.y-=5;m.scale.x*=.96;m.position.x*=.96}
 const chin=person.head.file.lips.chin[1]
 const neck=(u:number,t:number)=>{let a=2*PI*u,x=sin(a),z=cos(a),v=Math.max(0,z),b=sin(5*PI*t+1.2*x+.6*z),r=54+32*t+4.65*b+1.5*sin(a*6+t*3)
  return [x*r,chin-7-54*t+10*(1-z)-12*v*t-9*x*sin(t*6+.4)-56*pow(t,3)*pow(v,6),-83+(r+6)*z+t*(36+52*v*v)+2*b+9*v*sin(PI*t)]}
 grid(48,36,neck,blue)
 grid(48,4,(u:number,t:number)=>{const [x,y,z]=neck(u,0);return [x*(1-.38*t),y-10*t+1.6*sin(PI*t),-83+(z+83)*(1-.38*t)]},mat(0x12224b))
 for(let t of [.012,.991])line(rad((u:number)=>neck(u,t)),1.35,piping,true)
 const y=chin-31
 const body=(u:number,t:number)=>{let a=u*2*PI,x=sin(a),z=cos(a);return [x*(64+126*Math.sin(Math.min(1,t*2.1)*PI/2)),y-181*t-11*x*x-15*z,-75+z*(64+62*Math.pow(t,.68))]}
 grid(52,18,body,vest)
 for(let s of [-1,1]){
  let arm=put(new T.SphereGeometry(1,26,18),shirt);arm.position.set(174*s,y-146,-78);arm.scale.set(57,96,73);arm.rotation.z=.22*s
  const panel=(rows:number[][],m:any)=>grid(1,rows.length-1,(_:number,t:number,j:number,i:number)=>[s*rows[j][i*3],rows[j][i*3+1]+y,rows[j][i*3+2]],m,false)
  panel([[0,-40,7,45,-38,-25],[0,-76,41,52,-65,9],[0,-130,64,31,-121,51],[0,-200,72,2,-200,72]],shirt)
  panel([[56,4,-57,83,-10,-58],[60,-16,-6,116,-44,-10],[48,-68,47,99,-60,25],[46,-71,52,116,-67,26],[6,-185,75,78,-148,66],[4,-205,77,29,-210,75]],lapel)
  panel([[72,-12,-44,77,-14,-53],[75,-39,11,109,-51,10],[65,-61,34,88,-55,28]],fold)
 }
 const star=new T.Group();root.add(star);star.position.set(105,y-94,45);star.rotation.set(-.23,.20,.11)
 const tip=(i:number,k=1)=>{let a=i*PI/5,r=(i%2?11:25)*k;return [sin(a)*r,cos(a)*r,0]}
 const v:number[]=[];for(let i=0;i<10;i++){v.push(0,0,7,...tip(i+1),...tip(i));if(i%2===0)put(new T.IcosahedronGeometry(2.36,1),brass,star).position.set(...tip(i))}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();put(g,brass,star)
 const chest=new T.Group();root.add(chest);chest.position.z=-83;
 for(const m of [...root.children])if(m!==chest&&!hatPieces.includes(m)){
   m.position.z+=83;chest.add(m)
 }
 person.chestCloth=chest;
 let triangles=0;root.traverse((m:any)=>{if(m.isMesh)triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3});person.triangles.wardrobe=triangles
}
