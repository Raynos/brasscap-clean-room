import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { newGame } from '../../game/rules';
import { POIS, poi } from '../../world/pois';
import { buildMarks, goalSlip, MapRenderer } from '../minimap';
import { accessible } from './directions';
import { encode, RouteMap } from './route';
import { doorway, fitScale, lookouts, northScale, placeLevel } from './survey';

const terrain = { heightAt: () => 250 };
const start = {x:264,y:19,z:206};

describe('the railway survey', () => {
  it('keeps the paper tag off the goal and rider, from the Halt out to the edge of the sheet', () => {
    for (const [x, y, px, py] of [[207,269,212,274],[234,92,253,108],[120,600,120,600],
      [397,690,390,682],[12,6,25,23],[180,153,189,188],[200,320,195,684]]) {
      const pin = goalSlip(x!,y!,px!,py!,402,696,280);
      expect(Math.hypot(pin.x-px!,pin.y-py!)).toBeGreaterThanOrEqual(29);
      expect(pin.top).toBeGreaterThanOrEqual(0);
      expect(pin.top+27).toBeLessThanOrEqual(696);
      expect(pin.top > pin.y+11 || pin.top+27 < pin.y-11).toBe(true);
      expect(pin.top > py!+16 || pin.top+27 < py!-16 || pin.left > px!+16 || pin.left+280 < px!-16).toBe(true);
    }
  });
  it('the shipped graph leads out of the canyon, up the stair and to every marked approach', () => {
    const file = readFileSync(new URL('../../../public/map/routes.bin',import.meta.url));
    const routes = new RouteMap(Uint8Array.from(gunzipSync(file)).buffer);
    for (const p of POIS) {
      const target = lookouts[p.id] ?? doorway(p.id) ?? p;
      const path = routes.path(start,target);
      expect(path,p.id).not.toBeNull();
      const tip = path!.pts.at(-1)!;
      expect(Math.hypot(tip.x-target.x,tip.z-target.z),p.id).toBeLessThanOrEqual(14);
    }
    expect(routes.path(start,{...poi('telegraph_hill'),y:298})).toBeTruthy();
    expect(routes.links.filter(l => l.kind === 'wire')).toHaveLength(2);
  });
  it('a drop is one-way, while a lift checks the winding key and direction', () => {
    const link = {kind:'lift' as const,id:'long_drop',a:0,b:1};
    const nodes = [1,19,1,1,250,1];
    const graph = (l: typeof link | (Omit<typeof link,'kind'> & {kind:'step'})) =>
      new RouteMap(Uint8Array.from(encode({nodes,edges:[],links:[l]})).buffer);
    const low = {x:1,y:19,z:1}, high = {...low,y:250};
    const lift = graph(link);
    expect(lift.path(low,high)?.pts.at(-1)?.by).toBe('lift');
    expect(lift.path(high,low,(_,up)=>up)).toBeNull();
    const save = newGame();
    save.quests.mq01 = {state:'done',objective:0,count:0};
    delete save.flags.lift_long_drop;
    expect(accessible(save,link,false)).toBe(false);
    expect(accessible(save,link,true)).toBe(true);
    save.flags.lift_long_drop = 1;
    expect(accessible(save,link,false)).toBe(true);
    const drop = graph({...link,kind:'step',a:1,b:0});
    expect(drop.path(high,low)).toBeTruthy();
    expect(drop.path(low,high)).toBeNull();
  });
  it('a tunnel underneath town and its street are different sheets', () => {
    expect(placeLevel(poi('hollow'),terrain)).toBe('Below');
    expect(placeLevel(poi('brasscap'),terrain)).toBe('Rim');
    expect(placeLevel(poi('perdition'),terrain)).toBe('Ledges');
    expect(placeLevel(poi('brasscap_halt'),terrain)).toBe('Floor');
  });
  for (const [w,h] of [[402,696],[525,292],[760,640]] as const) {
    it('all projected centres pick their own mark, including after zoom at '+w+' by '+h, () => {
      const renderer = new MapRenderer(terrain);
      const marks = buildMarks(POIS.map(p=>p.id));
      for (const scale of [fitScale(w,h),1.7,4]) {
        expect(northScale(scale,w,h)).toBeGreaterThan(0);
        const view = {cx:250,cz:250,scale,dpr:3,player:{pos:start,yaw:0},pois:marks,waypoints:[]};
        for (const m of marks) {
          if (m.kind==='shop' && scale<2.4) continue;
          const point = {x:0,y:0};
          renderer.toScreen(view,w,h,m.x,m.z,point);
          expect(renderer.hitTest(point.x,point.y,w,h,view)?.id,m.name).toBe(m.id);
        }
      }
    });
  }
});
