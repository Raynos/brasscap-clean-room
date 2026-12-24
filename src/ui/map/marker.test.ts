import { expect, it } from 'vitest';
import { newGame } from '../../game/rules';
import { accessible } from './directions';
import { destination, signFor, TrailMarker } from './marker';
import { RouteMap, encode } from './route';

const street = {x:228,y:250,z:58};

it('crosses the street trigger for the sheriff without sending anyone into the saloon', () => {
  const wp = {questId:'mq01',label:'Main Street',poi:'saloon',x:242,z:74};
  const target = destination(wp,newGame(),()=>250);
  expect(Math.hypot(target.x-wp.x,target.z-wp.z)).toBeLessThan(16);
  expect(signFor(street,target,wp.poi)).toBeUndefined();
  expect(destination({...wp,questId:'another'},newGame(),()=>250).x).toBe(wp.x);
});

it('shows one sign for a floor change or a closed threshold, none for a person on the boardwalk', () => {
  expect(signFor(street,{...street,y:253})).toBe('up');
  expect(signFor(street,{...street,y:246})).toBe('down');
  expect(signFor(street,{...street,x:213},'sheriff_office')).toBe('door');
  expect(signFor(street,{...street,x:219.4},'sheriff_office')).toBeUndefined();
  expect(signFor(street,{...street,x:242,z:74},'saloon')).toBe('door');
});

it('the shaft entrance is on the street even when its ground query hits the bottom', () => {
  const save = newGame();
  const wp = {questId:'mq10',label:'Shaft',poi:'consolidated_head',x:186,z:96};
  expect(destination(wp,save,()=>60).y).toBeCloseTo(250.35);
  save.quests.mq10 = {state:'active',objective:2,count:0};
  expect(destination(wp,save,()=>60).y).toBe(120);
});

it('a shared landing hands one ladder to the next without walking off the roof', () => {
  const links = [0,1].map(a=>({kind:'ladder' as const,id:String(a),a,b:a+1}));
  const graph = new RouteMap(Uint8Array.from(encode({nodes:[0,0,0,0,20,0,0,40,0],edges:[],links})).buffer);
  const marker = new TrailMarker(graph,()=>0);
  const goal = {questId:'mq09',label:'Down',x:0,y:0,z:0};
  const save = newGame();
  expect(marker.aim({...goal,y:40},goal,save).exit?.y).toBe(20);
  expect(marker.aim({...goal,y:20},goal,save).exit?.y).toBe(0);
  expect(marker.aim(goal,goal,save)).toMatchObject({last:true,remaining:0});
});

it('leads to the rim over the Hanging Houses, not up through them from the river, until the way in is found', () => {
  const link = {kind:'ladder' as const,id:'walk_1',a:0,b:1};
  const save = newGame();
  save.quests.mq09 = {state:'active',objective:0,count:0};
  expect(accessible(save,link,true)).toBe(false);
  save.quests.mq09 = {state:'active',objective:1,count:0};
  expect(accessible(save,link,false)).toBe(true);
  save.quests.mq09 = {state:'done',objective:0,count:0};
  expect(accessible(save,link,true)).toBe(true);
  save.quests.mq09 = {state:'active',objective:0,count:0};
  expect(accessible(save,link,false)).toBe(true);
  expect(accessible(save,{...link,id:'bank_hobb'},true)).toBe(true);
});
