// Run with npx tsx tools/look/workRoutes.ts after the bake. Walk the solid
// town from Main Street with the player's width, headroom and step limit.
// The dealer approaches the chair from beside it, then sits on its collider.
import { Vector3 } from 'three';
import { RAPIER, QUERY_WORLD_ONLY } from '../../src/physics/physics';
import { headlessWorld } from '../../src/world/headless.node.ts';
import { WORK_SPOTS } from '../../src/world/places/spots';

const world = await headlessWorld();
const ph = world.physics;
const start = new Vector3(225,world.heightAt(225,88),88);
ph.streamTerrain(start,true,95);
ph.step();
const spots = Object.values(WORK_SPOTS).flat();
// The street now includes both wagon loaders. Visit future marks too.
if (spots.length < 28) throw Error('Expected at least 28 work spots, got '+spots.length);
const q = {x:0,y:0,z:0,w:1};
const step = .46, pitch = .15;
const shape = new RAPIER.Cylinder((1.72-step)*.5,.299);
const ray = new RAPIER.Ray(start.clone(),{x:0,y:-1,z:0});
const centre = new Vector3();
const reached = new Set<number>();
const queue: {x:number;y:number;z:number;d:number}[] = [];
const best = spots.map(()=>({gap:Infinity,d:0,x:0,y:0,z:0}));
function visit(i:number,j:number,feet:number,d:number) {
  const x = start.x+i*pitch, z = start.z+j*pitch;
  if (x<198 || x>255 || z<43 || z>130) return;
  // Keep the balcony and the street underneath as two distinct paths.
  const key = (i+300)*1024 + (j+400) + Math.round(feet*3)*1048576;
  if (reached.has(key)) return;
  reached.add(key);
  ray.origin.x=x; ray.origin.y=feet+step+.001; ray.origin.z=z;
  const hit = ph.world.castRay(ray,2*step+.002,true,undefined,QUERY_WORLD_ONLY);
  if (!hit || hit.timeOfImpact<=.001) return;
  const y = ray.origin.y-hit.timeOfImpact;
  centre.set(x,y+(1.72+step)*.5,z);
  if (ph.world.intersectionWithShape(centre,q,shape,undefined,QUERY_WORLD_ONLY)) return;
  queue.push({x:i,y,z:j,d});
  for (let n=0;n<spots.length;n++) {
    const p = spots[n].position;
    if (Math.abs(p.y-y)>.09) continue;
    const gap = Math.hypot(p.x-x,p.z-z);
    if (gap<best[n].gap) best[n]={gap,d,x,y,z};
  }
}
visit(0,0,start.y,0);
for (let k=0;k<queue.length;k++) {
  const {x,y,z,d} = queue[k];
  visit(x+1,z,y,d+pitch); visit(x-1,z,y,d+pitch);
  visit(x,z+1,y,d+pitch); visit(x,z-1,y,d+pitch);
}
let failed = 0;
for (const [i,s] of spots.entries()) {
  const b = best[i], ok = b.gap <= (s.job==='cards'?.68:.22);
  if (!ok) failed++;
  console.log(ok?'walk':'BLOCK',s.id,b.d.toFixed(1)+' m', 'gap', b.gap.toFixed(3),
    [b.x,b.y,b.z].map(x=>x.toFixed(2)).join(','), JSON.stringify(s.position));
}
console.log(queue.length,'walkable samples,',failed,'unreached');
if (failed) process.exitCode=1;
