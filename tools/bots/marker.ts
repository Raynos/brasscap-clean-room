// npx tsx tools/bots/marker.ts [mq02.0 ...]   after the world bake
// Restore the start of every objective. Only the production marker tells
// the real drifter which way to walk. No steering round obstructions here.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { gunzipSync } from 'node:zlib';
import { QUESTS } from '../../src/game/data/quests.ts';
import { Player } from '../../src/game/player.ts';
import { getNpc } from '../../src/game/data/npcs.ts';
import { footRunner } from '../../src/game/footrunner.node.ts';
import { newGame, PlayerState } from '../../src/game/rules/index.ts';
import { npcFlag, npcPlace, npcSpot, recordWorldScript } from '../../src/game/rpg/logic.ts';
import { QuestLog } from '../../src/game/quests/questlog.ts';
import { SHAFTS } from '../../src/world/mines.ts';
import { LIFTS } from '../../src/game/ride-solids.ts';
import { input } from '../../src/input/index.ts';
import { destination, TrailMarker, type Position } from '../../src/ui/map/marker.ts';
import { RouteMap } from '../../src/ui/map/route.ts';
import { POIS } from '../../src/world/pois.ts';
import { headlessWorld } from '../../src/world/headless.node.ts';

const mains = QUESTS.filter(q => q.kind === 'main');
const graph = new RouteMap(Uint8Array.from(gunzipSync(readFileSync(new URL('../../public/map/routes.bin',import.meta.url)))).buffer);
const {heightAt,physics} = await headlessWorld();
const pl = new Player(physics, new THREE.Scene());
// (the river bears him, as it does in the game)
pl.bed = heightAt;
const body = footRunner(physics, pl);
const fmt = (p: Position) => [p.x,p.y,p.z].map(x=>x.toFixed(1)).join(',');
const scripts = newGame();
scripts.quests = {};
const apply = (ops?: readonly string[]) => {
  for (const op of ops ?? []) {
    if (op.startsWith('flag:')) scripts.flags[op.slice(5)]=1;
    else recordWorldScript({setFlag:(k,v)=>scripts.flags[k]=v},op);
  }
};
const ground = (p: {x:number; y?:number; z:number}) => ({x:p.x,y:p.y ?? heightAt(p.x,p.z),z:p.z});
function landing(id:string,stop:number){
  const lift=SHAFTS.find(l=>l.id===id) ?? LIFTS.find(l=>l.id===id)!;
  return {x:lift.x,y:lift.stops[stop]!,z:lift.z+(lift.sides[stop]??1)*2.65};
}
// A ride or cut ends somewhere other than where the preceding mark was.
const arrivals: Record<string,Position> = {
  'mq01.1': {x:266,y:18,z:190},
  'mq01.3': landing('long_drop',1),
  'mq06.2': landing('long_drop',0),
  'mq08.7': {x:261,y:21.75,z:209},
  'mq10.1': landing('consolidated_cage',2),
  'mq10.2': landing('consolidated_cage',1),
  'mq12.3': {x:330,y:20,z:470},
  'mq13.5': {x:261,y:21.75,z:209},
};
let was: Position | undefined;
let failed = 0, walked = 0, rides = 0, metres = 0;
const filter = process.argv.slice(2);
for (const q of mains) {
  apply(q.onAccept);
  for (let i=0;i<=q.objectives.length;i++) {
    const key = q.id+'.'+i;
    apply(q.onStep?.[i]);
    scripts.quests[q.id] = {state:i<q.objectives.length?'active':'ready',objective:i,count:0};
    const save=structuredClone(scripts);
    const state=new PlayerState(save);
    const log=new QuestLog(state);
    const person = (id:string) => {
      const n=getNpc(id);
      if(!n)return;
      const spot=npcSpot(n,npcPlace(n,state.getFlag(npcFlag(id)),k=>log.stateOf(k)),k=>POIS.find(p=>p.id===k),[]);
      return spot && ground(spot);
    };
    log.npcAt = id => person(id) ?? undefined;
    const wp=log.waypoints().find(w=>w.questId===q.id);
    if(!wp) { console.log(key,'no walking mark',q.objectives[i]?.text ?? 'auto');continue; }
    const target=destination(wp,save,heightAt);
    const start=arrivals[key] ?? (i===0 ? person(q.giver) : undefined) ?? was ?? target;
    was=target;
    if(filter.length && !filter.some(f=>key===f||q.id===f))continue;
    physics.ensureTerrain(start);
    const stood=body.place(start.x,start.y,start.z,0);
    if(!stood){ console.log(key,'bad save position',fmt(start));failed++;continue; }
    const marker=new TrailMarker(graph,heightAt);
    const objective=q.objectives[i];
    const reach=objective?.type==='reach'?Math.min(12,objective.radius??12):2.65;
    let best=Infinity, slow=0, last='', distance=0, result='timeout';
    const trace:string[]=[];
    const dt=1/30;
    for(let tick=0;tick<30*300;tick++){
      const pos=body.pos;
      const aim=marker.aim(pos,wp,save,dt);
      // A pin can mark a different point inside the real trigger (Main Street).
      // Require the real drifter to enter the quest radius as well.
      const inside=objective?.type!=='reach'||Math.hypot(pos.x-wp.x,pos.z-wp.z)<(objective.radius??12);
      if(aim.remaining<reach && inside){result='ok';break;}
      if(aim.exit){
        // No lift simulation in headlessWorld. Resume at the marked landing.
        const e=aim.exit;
        physics.ensureTerrain(e);
        if(!body.place(e.x,e.y,e.z,0)){result='bad landing '+fmt(e);break;}
        trace.push('ride '+aim.by+' to '+fmt(e)+' landed '+fmt(body.pos));
        rides++; continue;
      }
      const same=fmt(aim);
      if(last!==same){trace.push(same+' '+(aim.by??''));best=Infinity;last=same;slow=0;}
      const d=Math.hypot(aim.x-pos.x,aim.y-pos.y,aim.z-pos.z);
      if(d<best-.1){best=d;slow=0;}
      if(++slow>65){result='blocked '+fmt(pos)+' -> '+fmt(aim);break;}
      const yaw=Math.atan2(aim.x-pos.x,aim.z-pos.z);
      physics.ensureTerrain(pos);
      if(aim.by==='hop' && body.player.grounded)input.inject.tap('jump');
      const x=pos.x,z=pos.z;
      body.frame(dt,yaw,true);
      distance+=Math.hypot(pos.x-x,pos.z-z);
    }
    metres+=distance;walked++;
    console.log(key,result,Math.round(distance)+'m','from',fmt(start),'to',fmt(target),wp.label);
    if(result!=='ok'){failed++;console.log('course',trace.slice(-6).join(' -> '))}
  }
  apply(q.onComplete);
  scripts.quests[q.id]={state:'done',objective:0,count:0};
}
console.log({walked,failed,metres:Math.round(metres),rides});
process.exit(failed?1:0);
