// Record one jump with the real capsule, stick, jump arc, snap and impact
// clock. The strip replays that track on each packed body on the same tick.
import { Scene, Vector3 } from 'three';
import { Physics } from '../../src/physics/physics';
import { Player } from '../../src/game/player';
import { input } from '../../src/input';

export async function roofArc(hz=60, sprint=false, height=3.6, delay=0) {
  const ph=await Physics.create();
  ph.addBox(new Vector3(0,-.5,0),new Vector3(30,.5,40));
  ph.addBox(new Vector3(0,height*.5,-10),new Vector3(4,height*.5,10));
  const pl=new Player(ph,new Scene());
  pl.teleport(0,height+.05,-8-delay,0);
  const dt=1/hz;
  let impact=0, strike=-1, jump=-1;
  const frames=[];
  const land=pl.anim.land.bind(pl.anim);
  pl.anim.land=v=>{impact=v;land(v);};
  input.inject.move(0,1);
  input.inject.hold('sprint',sprint);
  try {
    for(let k=0;k<hz*4;k++){
      if(pl.pos.z>-.54 && jump<0){
        jump=k;
        input.inject.hold('jump',true);
      }
      input.beginFrame(dt);
      pl.update(dt,0);
      input.endFrame();
      ph.step();
      if(impact>0 && jump>=0 && strike<0)strike=k;
      frames.push({z:pl.pos.z,y:pl.pos.y,vy:pl.vel.y,speed:pl.speed,grounded:pl.anim.grounded,impact});
      impact=0;
      if(strike>=0 && k-strike>hz*.76)break;
    }
    if(strike<0 || jump<0)throw Error('The running jump missed its landing');
    return {frames,strike,jump};
  } finally {
    input.inject.move(0,0);
    input.inject.hold('jump',false);
    input.inject.hold('sprint',false);
    input.beginFrame(dt);
    input.endFrame();
    ph.world.free();
  }
}
