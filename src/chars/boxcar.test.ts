import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import type { Game } from '../game/game';
import { Player } from '../game/player';
import { Train } from '../game/train';
import { input } from '../input';
import { Physics } from '../physics/physics';
import { pitchAt } from '../world/props/rolling';
import { RUN } from '../story/opening-logic';
import { rider } from './folk/rider.node';
import { B } from './skeleton';

vi.mock('../world/props/rolling-view', () => ({ RollingView: class { update() {} } }));
afterEach(()=>{
  input.inject.move(0,0);
  vi.unstubAllGlobals();
});

it('runs off the flat car, climbs outside the boxcar end and lands on its roof', {timeout:120000},async ()=>{
  vi.stubGlobal('location',{search:''});
  const ph = await Physics.create(), scene = new Scene();
  const pl = new Player(ph,scene,undefined,await rider('drifter-h'));
  const noop = ()=>{};
  const g = {
    physics:ph, player:pl, terrain:{heightAt:()=>-50}, gfx:{scene,camera:new PerspectiveCamera()},
    world:{rail:{portals:[],spans:[],kindAt:()=> 'open'}},
    cam:{yaw:0,shake:noop,fovPunch:0,director:{carry:noop}}, vfx:{burst:noop,dust:noop}, sound:{cue:noop},
    rpg:{interact:{add:noop,get:()=>({})}}, state:{getFlag:()=>0}, time:0,
  };
  const tr = new Train(g as unknown as Game);
  tr.scripted = true;
  tr.quiet = true;
  tr.hold('story',RUN);
  tr.speed = RUN;
  const flat = tr.vehicles[3], box = tr.vehicles[2], h = pl.human, b = h.rig.bones;
  const p = new Vector3();
  try {
    // Sample between the usual ticks too. The toe swings furthest from
    // the shin on the way to the rung. The last take uses Climb up from
    // the centre of the coupling, outside reach of the side ladder.
    for(const hz of [20,24,25,30,40,48,50,60,90,120]) for(const x of [-.97,-.85,-.70,-.48,0]){
      tr.riding = null;
      tr['hopT'] = 0;
      tr.jump(300);
      tr.toWorld(flat,p.set(x,1.25,x<0?3.7:5.24),p);
      pl.teleport(p.x,p.y,p.z,flat.yaw,false);
      pl.mode='move';
      pl.platformVel.setScalar(0);
      tr.riding = flat;
      let airborne = false, landed = false, grip = Infinity, step = Infinity, clearance = Infinity, shin = Infinity;
      const wall = box.model.decks[0].minZ, roof = box.model.decks[0].y;
      const gap = (v:Vector3, height:number) => {
        box.node.worldToLocal(v);
        return Math.hypot(v.z+5.06,v.y-height,Math.max(0,Math.abs(v.x+.97)-.2));
      };
      const outside = (joint:number,y:number,z:number) => {
        box.node.worldToLocal(b[joint].localToWorld(p.set(0,y,z)));
        // (over the roof as it is drawn there: it falls away from the ridge, and a boot at its edge stands under the ridge's height)
        return p.y<roof+pitchAt(box.model.decks[0],p.x) ? wall-p.z : Infinity;
      };
      for(let i=0;i<2*hz;i++){
        if(x===0 && i===5) tr.climb(box);
        input.inject.move(0,i<5?0:1);
        input.beginFrame(1/hz);
        tr.pre(1/hz);
        pl.update(1/hz,flat.yaw);
        tr.update(1/hz);
        ph.step();
        input.endFrame();
        if(!pl.grounded && (pl.ghost || airborne)){
          airborne=true;
          clearance=Math.min(clearance,outside(B.head,.08,.13),outside(B.chest,0,.18),outside(B.hips,0,.13));
          shin=Math.min(shin,outside(B.shinL,0,.06),outside(B.shinR,0,.06),outside(B.footL,-.06,.17),outside(B.footR,-.06,.17));
          const palm=gap(h.sockets.handL.localToWorld(p.set(-.028,-.03,-.018)),3.72);
          const boot=gap(b[B.footR].localToWorld(p.set(0,-.0555,.105)),2.66);
          grip=Math.min(grip,Math.max(palm,boot));
          step=Math.min(step,gap(b[B.footL].localToWorld(p.set(0,-.0555,.105)),3.74));
        }
        if(airborne && pl.grounded){landed=tr.riding===box;break;}
      }
      if(process.env.MOTION)console.log('flat to box',hz,x,landed,...[clearance,shin,grip,step].map(v=>Math.round(v*1000)));
      expect.soft(landed).toBe(true);
      expect.soft(clearance).toBeGreaterThan(0);
      expect.soft(shin).toBeGreaterThan(0);
      if(x<=-.70){
        expect.soft(grip).toBeLessThan(.02);
        expect.soft(step).toBeLessThan(.02);
      }
    }
  } finally { ph.world.free(); }
});
