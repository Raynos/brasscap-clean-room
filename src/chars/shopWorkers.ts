import type { Object3D, Vector3 } from 'three';
import type { StreetAlarm } from './shelter';
import type { When } from '../game/data/town-stages';
import type { Hinges } from '../world/hinges';
import { SHUTTERS, ShutterRun } from './shutters';
import { HumanAnim } from './humanAnim';
import { someone, townSettled } from './folk/town';
import { Pace, turn, type Turns } from './pace';
import { lookFor } from './looks';
import { castsDynamic } from '../render/shadows';
import { CAST_INDOORS, casting } from './cast';
import type { WorkSpot } from './townWork';
import { workTools, type Job } from './workTools';
import { WORK_SPOTS } from '../world/places/spots';

// One crew across the five rooms and Main Street, after buildWorld has
// filled the lists. The remaining marks are alternatives, not extra bodies.
export const STAFF_MARKS = [
  'saloon-bar', 'saloon-cards', 'sheriff-floor', 'guns-bench', 'store-stock',
  'telegraph-bench', 'fitch-pump', 'joiner-trestles', 'saloon-rail', 'livery-yard', 'street-wagon', 'street-wagon-tail',
  // (these while what they work at stands: game/data/town-stages.ts)
  'mesa-porch', 'street-saw', 'lot-saw', 'bank-porch', 'depot-wagon', 'depot-porch', 'railroad-house-porch', 'bakery-porch',
] as const;
export function roomStaff(): ShopWorkers | undefined {
  if (!WORK_SPOTS.saloon.length) return;
  const all = Object.values(WORK_SPOTS).flat();
  return new ShopWorkers(STAFF_MARKS.flatMap(id => all.filter(spot => spot.id === id)));
}

// Room staff start at their posts. Quest givers keep their pins and rounds.
const clothes: Record<Job, string> = {
  wipe:'townswoman_a', cards:'townsman_b', hammer:'miner', saw:'townsman_a',
  smoke:'townsman_b', pump:'townsman_a', crate:'townsman_a', paper:'townswoman_b',
  sweep:'townsman_a', horse:'townsman_a',
};

type Worker = Turns & { root: Object3D; anim: HumanAnim; pace: Pace };

export class ShopWorkers {
  private readonly staff = new Map<WorkSpot,Worker>();
  private handle?: Object3D;

  private readonly marks: WorkSpot[] = [];
  constructor(marks: readonly WorkSpot[]) {
    for (const mark of marks) {
      const p = mark.position;
      if (mark.clearance <= 0 || this.marks.some(other => {
        const q = other.position;
        return Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z) < mark.clearance + other.clearance;
      })) continue;
      this.marks.push(mark);
    }
  }

  update(parent: Object3D, eye: Vector3, dt: number, fighting: boolean, alarm?: StreetAlarm, hinges?: Hinges, now: (w: When) => boolean = () => true, look: (at: Vector3) => Vector3 | null = () => null): void {
    let built = false;
    for (let i=0; i<this.marks.length; i++) {
      const spot = this.marks[i];
      const { x, y, z } = spot.position;
      const d2 = (x-eye.x)**2 + (y-eye.y)**2 + (z-eye.z)**2;
      let person = this.staff.get(spot);
      if (spot.when && !now(spot.when)) {
        if (person) person.root.visible = false;
        continue;
      }
      if (spot.job === 'pump') {
        if (!this.handle) {
          const handle = this.handle = workTools('pump')[0];
          handle.position.set(x + .67*Math.sin(spot.facing), y+spot.surfaceHeight, z + .67*Math.cos(spot.facing));
          handle.rotation.set(-.53,spot.facing,0,'YXZ');
          parent.add(handle);
        }
        this.handle.visible = d2 > 30*30 || (!person && (built || fighting));
      }
      // Shutters can still be seen from further down the street. Finish
      // the swing and the return while culled, without posing a distant body.
      const stand = spot.id === 'guns-bench' && alarm && hinges?.stand(SHUTTERS);
      if (d2 > 30*30) {
        if (person) {
          person.root.visible = false;
          person.anim.shutters?.update(dt,alarm);
        }
        continue;
      }
      if (!person) {
        // Spread first visits across frames and do not build distant bodies.
        if (built || (fighting && !stand) || !townSettled()) continue;
        const look = lookFor(clothes[spot.job]);
        const h = someone(spot.job === 'sweep' ? { ...look, shirt:0x588599, coat:'none', hair:0x242323 } :
          spot.job === 'crate' ? { ...look, shirt:0x9a4935, hat:'none', hair:0xc1a177 } : look, 813 + 31*i, { vary: spot.job !== 'sweep' && spot.job !== 'crate' });
        const anim = new HumanAnim(h);
        h.root.name = spot.id ?? spot.job;
        h.root.scale.setScalar(1);
        anim.seed = 3.7 * (i+1);
        anim.workAt(spot);
        castsDynamic(h.root);
        parent.add(h.root);
        this.staff.set(spot, person = { root:h.root, anim, pace: new Pace(i) });
        built = true;
      }
      person.root.visible = true;
      if (stand && hinges && alarm && alarm.age >= .58 && !person.anim.shutters)
        person.anim.shutters = new ShutterRun(hinges,stand,spot,person.root,person.anim);
      if (person.anim.shutters) {
        person.anim.shutters.update(dt,alarm);
        continue;
      }
      // Hold the job clock and both tool grips while the worker ducks.
      person.anim.shelter = alarm;
      if (!(WORK_SPOTS.street as readonly WorkSpot[]).includes(spot)) casting(person.root, d2 < CAST_INDOORS ** 2);
      const t = turn(person, dt, Math.sqrt(d2), i, person.root, person.root.position, !!alarm);
      if (t < 0) continue;
      // (spoken with, they look up from it: game/rpg/rpg.ts `gaze`)
      const to = look(person.root.position);
      const off = to ? Math.atan2(to.x - x, to.z - z) - person.root.rotation.y : 0;
      person.anim.attend = to ? Math.atan2(Math.sin(off), Math.cos(off)) : null;
      const step = person.pace.step(t, Math.sqrt(d2), person.root.position, person.root, !!alarm);
      if (step >= 0 && (!fighting || alarm)) person.anim.update(alarm ? 0 : step, alarm ? undefined : eye);
    }
  }
}
