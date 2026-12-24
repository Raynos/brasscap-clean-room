import type { SaveData } from '../../game/defs';
import type { Waypoint } from '../../game/quests/types';
import { accessible } from './directions';
import { SHAFTS } from '../../world/mines';
import type { RouteMap, Step } from './route';
import { doorway } from './survey';

export type Position = {x:number; y:number; z:number};
export type Sign = 'up' | 'down' | 'door';
export interface Aim extends Step {
  /** The lit walk at the Halt has fixed turns even before the map downloads. */
  leg?: number;
  sign?: Sign;
  last: boolean;
  /** Metres to the actual objective, independent of the next bend. */
  remaining: number;
  /** From the landing, where this ride takes us. */
  exit?: Step;
  /** A nearby entrance or visible objective may carry the pin itself. */
  pin?: Position;
  /** Where the walk leads from here, some metres on: for an arrow, which must not swing back to a foothold run past at arm's length. */
  ahead?: Position;
}
const distance = (a: Position, b: Position) => Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y);

/** How far along the walk an arrow looks, m. */
const LOOK = 9;

/** The farthest place on the walk that lies straight ahead: from the leg nearest to the drifter on, as long as the straight way there keeps
 * to the walk. Where it bends, that is the bend, and just before the bend the leg after it. */
export function leadOn(path: readonly Step[], at: number, from: Position): Position | undefined {
  let near = Infinity;
  let start = -1;
  for (let i = at; i < path.length && i < at + 16; i++) {
    const p = path[i]!;
    if (p.by) break;
    const q = path[i + 1];
    if (Math.abs(p.y - from.y) > 2) continue;
    // the leg from this foothold to the next, or this foothold alone if one climbs or rides from here
    const dx = q && !q.by ? q.x - p.x : 0;
    const dz = q && !q.by ? q.z - p.z : 0;
    const len = dx * dx + dz * dz;
    const t = len ? Math.max(0, Math.min(1, ((from.x - p.x) * dx + (from.z - p.z) * dz) / len)) : 0;
    const d = Math.hypot(p.x + dx * t - from.x, p.z + dz * t - from.z);
    if (d < near - 0.05) {
      near = d;
      start = t > 0 ? i + 1 : i;
    }
  }
  // (as far off as the marker keeps its trail: given up at 6 m, the arrow turned back to a foothold long passed)
  if (start < 0 || near > 13) return undefined;
  const wide = Math.max(1, near + 0.3);
  let best: Position | undefined;
  for (let j = start; j < path.length && !path[j]!.by; j++) {
    const to = path[j]!;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const len = Math.hypot(dx, dz);
    if (len < 2) continue;
    if (best && len > LOOK) break;
    let straight = true;
    for (let k = start; k < j && straight; k++) {
      const p = path[k]!;
      straight = Math.abs((p.x - from.x) * dz - (p.z - from.z) * dx) / len <= wide;
    }
    if (best && !straight) break;
    best = to;
  }
  return best;
}

/** Straight to somebody who rides away over open ground: no trail, no bend. */
export function straight(from: Position, to: Position): Aim {
  const at = { x: to.x, y: to.y, z: to.z };
  const remaining = distance(from, at);
  return { ...at, last: true, remaining, pin: remaining < 14 ? at : undefined };
}

// A height query through the mouth of a shaft hits the bottom.
export function destination(wp: Waypoint, save: SaveData, heightAt: (x:number,z:number)=>number): Position {
  // The first walk up Main Street trips a 16 m circle around the Brass
  // Bell. The hat scene starts in the street, before the saloon door.
  if (wp.questId === 'mq01' && wp.poi === 'saloon') {
    return { x: 229, y: heightAt(229, wp.z), z: wp.z };
  }
  if (wp.poi === 'consolidated_head' && wp.questId === 'mq10' && wp.y == null) {
    const cage = SHAFTS.find(l=>l.id==='consolidated_cage')!;
    const at = save.quests.mq10?.objective === 2 ? 1 : cage.stops.length - 1;
    return {x:cage.x,y:cage.stops[at]!,z:cage.z + cage.sides[at]! * 2.65};
  }
  return {x:wp.x,y:wp.y ?? heightAt(wp.x,wp.z),z:wp.z};
}

export function signFor(from: Position, to: Position, poi?: string): Sign | undefined {
  if (poi) {
    const door = doorway(poi);
    if (door && Math.hypot(door.x-to.x,door.z-to.z)<14 && Math.hypot(from.x-door.x,from.z-door.z)>2) {
      const east = door.x > 228;
      if (poi === 'mission_gate' || (east ? from.x < door.x && to.x > door.x+1 : from.x > door.x && to.x < door.x-1)) return 'door';
    }
  }
  return Math.abs(to.y-from.y) < 3 ? undefined : to.y > from.y ? 'up' : 'down';
}

/** A route belongs to the current objective. Advancing to the next bend
 * never searches the graph. Only a new target or leaving the trail does. */
export class TrailMarker {
  private goal?: Position;
  private quest?: string;
  private path: Step[] = [];
  private at = 0;
  private last?: Position;
  private aboard?: Step;
  private nearest = Infinity;
  private pushing = 0;
  constructor(private routes: RouteMap, private heightAt: (x:number,z:number)=>number) {}

  aim(from: Position, wp: Waypoint, save: SaveData, dt = 0): Aim {
    const target = destination(wp,save,this.heightAt);
    if (this.aboard && distance(from,this.aboard) < 2) {
      this.at++;
      this.aboard = undefined;
      this.last = undefined;
      this.nearest = Infinity;
      this.pushing = 0;
    }
    const remaining = distance(from,target);
    const step = this.path[this.at];
    const leftTrail = step && !this.aboard && distance(step,from) > 13;
    if (leftTrail || !this.goal || this.quest !== wp.questId || distance(target,this.goal)>2 || (this.last && distance(from,this.last)>8)) {
      this.goal = target;
      this.quest = wp.questId;
      this.path = remaining < 3 ? [] : this.routes.path(from,target,(l,up)=>accessible(save,l,up))?.pts ?? [];
      this.at = 0;
      this.aboard = undefined;
      this.nearest = Infinity;
      this.pushing = 0;
    }
    this.last = {...from};
    let point = this.path[this.at];
    while (point && distance(from,point) < (this.path[this.at+1]?.by ? 1.1 : .48)) {
      const exit = this.path[this.at+1];
      if (exit?.by && exit.by !== 'hop') {
        this.aboard = exit;
        return {...point,by:exit.by,exit,last:false,remaining,sign:exit.y>point.y?'up':'down'};
      }
      this.pushing = 0;
      this.nearest = Infinity;
      point = this.path[++this.at];
    }
    const last = !point || remaining < 2.5;
    const aim = last ? target : point!;
    const rise = aim.y-from.y;
    const gap = Math.hypot(aim.x-from.x,aim.z-from.z);
    const d = distance(from,aim);
    if (d < this.nearest - .15) { this.pushing = 0; this.nearest = d; }
    else this.pushing += dt;
    const jump = this.pushing > .55 || (rise > .55 && rise > gap*.67 && gap < 3.5);
    const sign = jump ? 'up' : signFor(from,target,wp.poi);
    const door = sign === 'door' && wp.poi ? doorway(wp.poi) : undefined;
    const pin = door && remaining < 24
      ? {x:door.x, y:door.y ?? this.heightAt(door.x,door.z), z:door.z}
      : remaining < 14 ? target : undefined;
    return {...aim,...(jump ? {by:'hop' as const} : {}),last,remaining,sign,pin,ahead: last ? undefined : leadOn(this.path, this.at, from)};
  }
}
