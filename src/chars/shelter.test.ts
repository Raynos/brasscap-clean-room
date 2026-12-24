import { Group, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { bus } from '../core/events';
import type { Game } from '../game/game';
import type { Tags } from '../game/rpg/tags';
import { TownLife } from '../game/rpg/townlife';
import { B, buildHumanoid } from './humanoid';
import { HumanAnim } from './humanAnim';
import { lookFor } from './looks';
import { StreetAlarm } from './shelter';
import { ShopWorkers } from './shopWorkers';
import { bringTown } from './folk/town';

// (the old bodies: no wardrobe comes)
await bringTown(true);

it('ducks first, checks where the noise came from, then breaks into a low run', () => {
  const alarm = new StreetAlarm();
  alarm.shot(new Vector3(5,0,1));
  const h = buildHumanoid(lookFor('townswoman_a'),3);
  const a = new HumanAnim(h);
  a.seed = 24;
  for (let i=0;i<60;i++) a.update(1/60);
  const eye = () => h.rig.bones[B.head].getWorldPosition(new Vector3()).y;
  const up = eye();
  a.shelter = alarm;
  const advance = (n:number) => {
    for (let i=0;i<n;i++) {
      alarm.tick(1/60);
      a.speed = alarm.pace(a.seed);
      a.update(1/60);
    }
  };
  advance(14);
  const down = eye();
  h.root.updateMatrixWorld(true);
  const mesh = h.mesh, pos = mesh.geometry.attributes.position, skin = mesh.geometry.attributes.skinIndex;
  const v = new Vector3();
  let hem = Infinity;
  for (let i=0;i<pos.count;i++) {
    if (pos.getY(i)>.21 || ![B.coatL,B.coatR,B.coatB].some(j=>skin.getY(i)===j || skin.getX(i)===j)) continue;
    hem = Math.min(hem,mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i)).y);
  }
  if (process.env.MOTION) console.log('dress floor',hem);
  expect(hem).toBeGreaterThan(0);
  expect(hem).toBeLessThan(.23);
  advance(20);
  const glance = eye();
  expect(a.speed).toBe(0);
  expect(h.rig.rot[B.head*3+1]).toBeGreaterThan(.35);
  advance(45);
  if (process.env.MOTION) console.log('duck height change, look, pace',up-down,glance-down,a.speed);
  expect(up-down).toBeGreaterThan(.5);
  expect(glance-down).toBeGreaterThan(.14);
  expect(a.speed).toBeGreaterThan(3.7);
});

it('goes through a corner to a doorway, stays inside until twenty seconds after the last shot and comes back', () => {
  const g = {
    player:{pos:new Vector3(228,250,90)}, gfx:{scene:new Group()},rpg:{talkPartner:null},
    train:{s:12,speed:0,length:25,haltS:0,path:{length:500}},
    terrain:{heightAt:()=>250},physics:{groundY:()=>250,lineOfSight:()=>true},mobs:{inCombat:0},
  } as unknown as Game;
  const town = new TownLife(g,{add:()=>({})} as unknown as Tags);
  town.drifters.length = 0;
  town.folk.length = 1;
  const f = town.folk[0];
  const frames = (n:number) => { for(let i=0;i<n;i++) town.update(1/60); };
  frames(68);
  expect(f.out).toBe(true);
  f.pos.set(224.8,250,84);
  bus.emit('sfx',{name:'enemy_shot',pos:new Vector3(0,250,0)});
  frames(2);
  expect(f.anim!.shelter).toBeUndefined();
  bus.emit('sfx',{name:'shot_revolvers'});
  frames(60);
  const route = f.path;
  expect(f.anim!.speed).toBeGreaterThan(3);
  bus.emit('sfx',{name:'enemy_shot',pos:new Vector3(218,251,88)});
  frames(60);
  expect(f.path).toBe(route);
  frames(200);
  expect(f.out).toBe(false);
  frames(930);
  expect(f.out).toBe(false);
  frames(14);
  expect(f.out).toBe(true);
  expect(f.anim!.shelter).toBeUndefined();
});

it('has whoever is on Boot Hill down where they stand from the first of a fight, and up again after', () => {
  const stages = { street: 4, halt: 4, hill: 4 };
  const foe = { aggro: true, dead: false, wpos: new Vector3(152,250,260) };
  const g = {
    player:{pos:new Vector3(152,250,239)}, gfx:{scene:new Group()},rpg:{talkPartner:null},
    train:{s:12,speed:0,length:25,haltS:0,path:{length:500}},
    world:{dresser:{stages,now:()=>true}},
    terrain:{heightAt:()=>250.2},physics:{groundY:()=>250.2,lineOfSight:()=>true},mobs:{inCombat:1,list:[foe]},time:0,
  } as unknown as Game;
  const town = new TownLife(g,{add:()=>({})} as unknown as Tags);
  town.drifters.length = 0;
  const frames = (n:number) => { for(let i=0;i<n;i++) town.update(1/60); };
  frames(30);
  const f = town.folk.find(({part})=>part?.id==='visits-amos')!;
  const { root } = f.human!;
  expect(f.out).toBe(true);
  expect(root.position.distanceTo(new Vector3(f.part!.at.x,250.2,f.part!.at.z))).toBeLessThan(.01);
  expect(f.anim!.isPlaying('cower')).toBe(true);
  expect(town.folk.some(({part,out})=>out && part?.place==='halt')).toBe(false);
  foe.wpos.x = 400; // (still a fight, but a long way off)
  frames(5*60+30);
  expect(f.anim!.isPlaying('cower')).toBe(false);
  expect(f.anim!.isPlaying('bowed')).toBe(true);
  stages.hill = 3;
  frames(2);
  expect(f.out).toBe(false);
  expect(root.visible).toBe(false);
});

it('keeps the dealer seated and looks over the table before returning to the cards', () => {
  const mark = {job:'cards' as const, position:{x:0,y:0,z:0},facing:0,surfaceHeight:.768,clearance:.54};
  const crew = new ShopWorkers([mark]), room = new Group(), eye = new Vector3(3,0,2);
  crew.update(room,eye,1/60,false);
  const alarm = new StreetAlarm();
  alarm.shot(eye);
  const a = crew['staff'].get(mark)!.anim;
  const at = (bone:number) => a.rig.bones[bone].getWorldPosition(new Vector3());
  const hip = at(B.hips), up = at(B.head);
  const phase = a['work']!.phase;
  alarm.tick(.22);
  crew.update(room,eye,1/60,true,alarm);
  expect(at(B.hips).distanceTo(hip)).toBeLessThan(.005);
  const down = at(B.head);
  expect(up.y-down.y).toBeGreaterThan(.13);
  alarm.tick(19.63);
  crew.update(room,eye,1/60,true,alarm);
  expect(at(B.head).y-down.y).toBeGreaterThan(.1);
  expect(a['work']!.phase).toBe(phase);
  crew.update(room,eye,1/60,false);
  expect(a['work']!.phase).not.toBe(phase);
});
