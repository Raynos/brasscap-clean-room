// The guide is an illustration, not a projection. Its little cuts are
// registered individually to the survey. All distances stay in world metres.
import { DOORS } from '../../game/rpg/townlife-logic';
import { inWorkings, MINE_REGIONS } from '../../game/rpg/region-label';
import { MISSION_DOOR } from '../../game/ride-solids';
import { RAIL_Y, riverPath, trackPath } from '../../world/layout';
import { CHAMBERS, GALLERIES, galleryPath, SHAFTS } from '../../world/mines';
import { poi } from '../../world/pois';
import { ROADS } from '../../world/roads';
import type { MapMark } from '../minimap';
import type { Route } from './route';

type Brush = CanvasRenderingContext2D;
type Ground = { heightAt(x: number, z: number): number };
type Point = { x: number; z: number; y?: number };
export const LAYERS = ['All', 'Rim', 'Ledges', 'Floor', 'Below'] as const;
export type Layer = typeof LAYERS[number];
export function level(y: number): Layer {
  return y >= 200 ? 'Rim' : y >= 60 ? 'Ledges' : 'Floor';
}
export function placeLevel(p: Point & {region?: string}, ground: Ground): Layer {
  if (p.region && MINE_REGIONS.has(p.region)) return 'Below';
  const surface = ground.heightAt(p.x, p.z);
  if (!p.region && p.y !== undefined && p.y < surface - 9) return 'Below';
  return level(p.y ?? surface);
}

/** A shaft can be open to the sky. The railway tunnel continues beyond
 * Underhalt, but a shelf of rock over a street isn't a mine. */
export function localLevel(p: Point, ground: Ground): Layer {
  const surface = ground.heightAt(p.x, p.z);
  if (p.y === undefined) return level(surface);
  if (inWorkings({x:p.x,y:p.y,z:p.z}, surface)) return 'Below';
  if (p.y < surface - 9 && Math.abs(p.y - RAIL_Y) < 9 && trackPath().nearestXZ(p.x,p.z).dist < 7) return 'Below';
  return level(p.y);
}

// The stacked winzes are 40 m apart. On an incline let the next stretch
// come into view as the last one falls away.
export function sameFloor(y: number | undefined, other: number | undefined): boolean {
  return y === undefined || other === undefined || Math.abs(other - y) <= 20;
}
export function seeTrain(layer: Layer, y: number | undefined): boolean {
  return (layer === 'Floor' || layer === 'Below') && (y === undefined || Math.abs(y - RAIL_Y) < 12);
}

// Not all the painted fronts on Main Street let a person inside.
const entry: Record<string, Point> = { sheriff_office: DOORS[0]!, gunsmith: DOORS[2]!, telegraph_office: DOORS[5]!,
  saloon: DOORS[7]!, general_store: DOORS[8]!, mission_gate: MISSION_DOOR };
// The survey records the feature at the summit. The path stops on the
// nearest reachable shelf of the same rim, where the rider can see it.
export const lookouts: Record<string, Point> = {
  needles: {x:436,y:251.94,z:49}, anvil_butte: {x:458,y:258.56,z:308},
  sisters: {x:421,y:254.81,z:370}, preacher: {x:31,y:267.13,z:309},
  high_rim: {x:393,y:252.19,z:432}, sentinels: {x:489,y:260.31,z:440},
};
export function doorway(id: string): Point | undefined {
  return entry[id];
}
export function doors(c: Brush, x: number, y: number, scale: number, k: number): void {
  for (const id in entry) {
    const p = entry[id]!;
    const a = x + p.x * scale, b = y + p.z * scale;
    c.fillStyle = '#fff0c6';
    c.fillRect(a - 5*k, b - 7*k, 10*k, 14*k);
    c.fillStyle = '#572816';
    c.fillRect(a - 4*k, b - 6*k, 8*k, 12*k);
    c.fillStyle = '#f6ce7d';
    c.fillRect(a + k, b, 2*k, 2*k);
  }
}
function stroke(c: Brush, color: string, width: number): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
export function inkGround(canvas: HTMLCanvasElement, ground: Ground): void {
  const c = canvas.getContext('2d')!;
  c.save();
  c.scale(canvas.width / 500, canvas.height / 500);
  c.lineCap = c.lineJoin = 'round';
  for (const road of ROADS) {
    c.beginPath();
    for (const [x,z] of road.pts) c.lineTo(x,z);
    if ((road.wear ?? 1) < .85) {
      c.setLineDash([2, 2.5]);
      stroke(c, '#9c512e', 1.2);
      c.setLineDash([]);
    } else {
      stroke(c, '#f1cd8e', 4);
      stroke(c, '#ac4124', 2.7);
      stroke(c, '#f6bd78', 1);
    }
  }
  c.beginPath();
  for (const [x,,z] of riverPath().pts) c.lineTo(x,z);
  stroke(c, '#815937', 12);
  stroke(c, '#f5cb8d', 10);
  stroke(c, '#257670', 8);
  stroke(c, '#55b4a1', 5);
  c.setLineDash([4, 6, 7, 2]);
  stroke(c, '#b9ecc9', 1);
  c.setLineDash([]);
  const rail = trackPath();
  c.lineCap = 'butt';
  for (let d = 0; d < rail.length; d += 3) {
    const [x,y,z] = rail.at(d);
    const [u,,v] = rail.at(d + 3);
    c.beginPath();
    c.moveTo(x,z); c.lineTo(u,v);
    if (ground.heightAt(x,z) > y + 6) {
      if (d % 6 === 0) stroke(c, '#593926', 1.8);
      continue;
    }
    stroke(c, '#321e12', 3.8);
    stroke(c, '#f2d7a4', 1.7);
    c.beginPath();
    c.moveTo(x - (v-z), z + (u-x)); c.lineTo(x + (v-z), z - (u-x));
    stroke(c, '#42291a', 1.3);
  }
  c.restore();
}
export function workings(c: Brush, ox: number, oy: number, s: number, floor?: number): void {
  c.save();
  c.translate(ox,oy); c.scale(s,s);
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  for (const g of GALLERIES) {
    let joining = false;
    for (const [x,y,z] of galleryPath(g.id).pts) {
      if (!sameFloor(floor,y)) { joining = false; continue; }
      if (joining) c.lineTo(x,z);
      else c.moveTo(x,z);
      joining = true;
    }
  }
  stroke(c, '#503225', 8); stroke(c, '#efb974', 4);
  for (const {c: [x,,z],floorY,r} of CHAMBERS) {
    if (!sameFloor(floor,floorY)) continue;
    c.beginPath();
    if (floor === undefined) c.ellipse(x,z,7,5,-.4,0,2*Math.PI);
    else c.ellipse(x,z,r[0],r[2],0,0,2*Math.PI);
    c.fillStyle = '#f5ce8f'; c.fill(); stroke(c, '#593420', 1.7);
  }
  if (floor !== undefined) {
    if (seeTrain('Below',floor)) {
      c.beginPath();
      for (const [x,,z] of trackPath().pts) c.lineTo(x,z);
      c.closePath();
      stroke(c,'#dfad69',7); stroke(c,'#351f14',4);
      c.setLineDash([3,2]); stroke(c,'#fff2c7',2); c.setLineDash([]);
    }
    for (const {x,z,stops} of SHAFTS) {
      if (floor < stops[0]! - 1 || floor > stops.at(-1)! + 1) continue;
      c.fillStyle = '#442718'; c.fillRect(x-5,z-7,10,14);
      c.strokeStyle = '#ffe5a6'; c.lineWidth = 1.5;
      c.strokeRect(x-3,z-5,6,10);
      c.fillStyle = '#ffe5a6'; c.fillRect(x-3,z-1,6,2);
    }
  }
  c.restore();
}

const cuts: [string, number][] = [
  ['brasscap', 98], ['mission', 78], ['lazy_k', 100], ['consolidated_head', 48],
  ['pruitt_homestead', 59], ['hollis_homestead', 77], ['anvil_butte', 99], ['needles', 64], ['houses_rim', 66],
];
const engraved = new Set(cuts.map(([id]) => id));
export function hasCut(id: string): boolean {
  return engraved.has(id);
}

// Fit the tall survey to the page. Zoom blends back to equal metres in
// each direction. Gestures, taps and every overlay share this projection.
export function northScale(s: number, w: number, h: number): number {
  const fit = fitScale(w,h);
  const atFit = Math.min(fit * 1.8, (h - (h > w ? 90 : 22)) / 500);
  return s + (atFit - fit) * Math.max(0, 1 - (s - fit) / (2 * fit));
}
export function fitScale(w: number, h: number): number {
  return Math.min(w / 500, (h - 22) / 340);
}

export class Survey {
  private pencil?: HTMLCanvasElement;
  private pending = new Set<string>();
  private bleed = 0;
  private opened = false;
  get spreading(): boolean { return this.bleed > 0; }

  found(id: string): void {
    if (hasCut(id)) this.pending.add(id);
  }

  unfold(): void {
    this.opened = false;
  }
  private page?: HTMLImageElement;
  private prints?: HTMLCanvasElement;
  private requested = false;
  load(redraw: () => void): void {
    if (this.requested) return;
    this.requested = true;
    for (const name of ['paper', 'cuts']) {
      const im = new Image();
      im.onload = () => {
        if (name === 'paper') this.page = im;
        else {
          const cv = document.createElement('canvas');
          cv.width = im.width; cv.height = im.height;
          // (its points are read back below: kept off the graphics chip, or the page waits 145 ms for them)
          const c = cv.getContext('2d', { willReadFrequently: true })!;
          c.drawImage(im,0,0);
          c.globalCompositeOperation = 'destination-in';
          for (let i = 0; i < cuts.length; i++) {
            c.save();
            c.setTransform(96,0,0,66,(i%3)*192+96,Math.floor(i/3)*132+66);
            c.beginPath(); c.rect(-1,-1,2,2); c.clip();
            const g = c.createRadialGradient(0,0,.48,0,0,1);
            g.addColorStop(0,'#000'); g.addColorStop(1,'transparent');
            c.fillStyle = g; c.fillRect(-1,-1,2,2);
            c.restore();
          }
          this.prints = cv;
          // A pencil rubbing of the same cut. Only edges keep their ink.
          const outline = document.createElement('canvas');
          outline.width = cv.width;
          outline.height = cv.height;
          const pencil = outline.getContext('2d')!;
          const pixels = c.getImageData(0, 0, cv.width, cv.height);
          const ink = pixels.data;
          for (let i = 0; i < ink.length; i += 4) {
            const value = ink[i+1]!;
            const diff = Math.abs(value - (ink[i+5] ?? value)) + Math.abs(value - (ink[i+4*cv.width+1] ?? value));
            ink[i+3] = ink[i+3]! * Math.min(.87, diff / 98 + (210 - value) / 475);
            ink[i] = 70; ink[i+1] = 40; ink[i+2] = 19;
          }
          pencil.putImageData(pixels,0,0);
          this.pencil = outline;
        }
        redraw();
      };
      im.src = import.meta.env.BASE_URL + 'map/' + name + '.webp';
    }
  }

  draw(c: Brush, w: number, h: number, ox: number, oy: number, s: number, relief: HTMLCanvasElement, layer: Layer, ground: Ground, marks: readonly MapMark[]): void {
    c.fillStyle = '#f2d5a6'; c.fillRect(0,0,w,h);
    const sy = northScale(s,w,h);
    const width = Math.max(w, h/1.35);
    if (this.page) {
      c.drawImage(this.page,0,-width*.6,width,width*2);
      // Reserve the rose, at its original aspect, in the north-west corner.
      const r = Math.min(68,w*.16);
      c.drawImage(this.page,24,38,158,150,3,2,r,r*150/158);
    }
    if (this.prints && !this.opened) {
      this.opened = true;
      if (this.pending.size && !matchMedia('(prefers-reduced-motion: reduce)').matches) this.bleed = performance.now();
      else this.pending.clear();
    }
    const progress = this.bleed ? Math.min(1,(performance.now()-this.bleed)/660) : 1;
    if (progress >= 1 && this.bleed) { this.pending.clear(); this.bleed = 0; }
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = layer === 'Below' ? .19 : .78;
    c.drawImage(relief,ox,oy,500*s,500*sy);
    c.restore();
    if (layer !== 'Below') {
      // Extend only the outward ends of the survey, beyond the playable
      // square. The short coach-road gap inside it is the wooden bridge.
      c.save();
      c.translate(ox,oy); c.scale(s,sy);
      const reach = Math.max(w/s,h/s);
      const road = (x: number,z: number,u: number,v: number) => {
        c.beginPath(); c.moveTo(x,z); c.lineTo(u,v);
        stroke(c,'#ae5a31',2.6); stroke(c,'#e8b57e',1);
      };
      road(8,250,-reach,250+reach*.11);
      road(250,8,250+reach*.03,-reach);
      road(141.5,130.5,96.9,175.1);
      c.setLineDash([3,3]);
      road(35,38,0,12);
      road(0,12,-reach,12-reach*.75);
      c.setLineDash([]);
      c.beginPath();
      c.rect(-reach,-reach,500+2*reach,500+2*reach);
      c.rect(0,0,500,500);
      c.clip('evenodd');
      c.beginPath();
      for (const [x,,z] of riverPath().pts) c.lineTo(x,z);
      stroke(c,'#377e74',8); stroke(c,'#7fb6a5',5);
      c.restore();
    }
    if (layer === 'Below') { c.save(); c.scale(1,sy/s); workings(c,ox,oy*s/sy,s); c.restore(); }
    else if (this.prints) {
      for (let i=0; i<cuts.length; i++) {
        const [id,size] = cuts[i]!, p = poi(id);
        if (layer !== 'All' && placeLevel(p,ground) !== layer) continue;
        const r = size * s * 1.2;
        const x = ox+p.x*s, y = oy+p.z*sy;
        const draw = (source: HTMLCanvasElement) => c.drawImage(source,i%3*192,Math.floor(i/3)*132,192,132,x-r/2,y-r*.54,r,r*.6875);
        const found = marks.some(m => m.id === id && m.discovered);
        const fresh = this.pending.has(id);
        if (!found || fresh) draw(this.pencil!);
        if (found && fresh) {
          c.save();
          c.beginPath(); c.arc(x,y-r*.2,r*.65*Math.sqrt(progress),0,2*Math.PI); c.clip();
          draw(this.prints); c.restore();
        } else if (found) draw(this.prints);
      }
    }
    c.save();
    c.fillStyle = '#552b15';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    if (oy > 34) {
      c.textAlign = 'right';
      c.font = 'bold 16px Georgia, serif';
      c.fillText('BRASSCAP MESA',w-14,25);
    }
    const m = s > 4 ? 10 : s > 1.6 ? 25 : 50;
    const x = w*.5, y = h-10;
    if (h-oy-500*sy > 40) {
      c.fillRect(x-m*s/2,y,m*s,2);
      for (const t of [-.5,0,.5]) c.fillRect(x+m*s*t,y-3,1.5,7);
      c.font = 'bold 15px Georgia, serif'; c.fillText(m+' m',x,y-8);
    }
    c.restore();
  }
}
export function trail(c: Brush, route: Route, x: number, y: number, s: number): void {
  c.save();
  c.beginPath();
  for (const p of route.pts) c.lineTo(x+p.x*s,y+p.z*s);
  c.lineCap = c.lineJoin = 'round';
  stroke(c,'#fff2c9',5);
  c.setLineDash([2,5]); stroke(c,'#8a2113',3.5);
  c.restore();
}
