// 6. Daylight (docs/v3/art/scenes/daylight.jpg): the first ride down the wall.
// The lens stays on the rim and lets the cage go; then it swings out over the
// river, and round to where the line comes out of the rock, and the engine with
// it. Free: a step, or a look round, and the view is the player's again.
//
// The cage keeps to its guides and its own speed. Nothing here moves it.
import type * as THREE from 'three';
import { trackFrame } from '../../world/rail';
import { LONG_DROP } from '../../world/places/canyon';
import { DAYLIGHT } from './marks';
import { SceneSet } from './set';

/** What the train does past the portal, m/s. */
const RUNS = 15;

export class DaylightSet extends SceneSet {
  enter(): void {
    const g = this.g;
    const tr = g.train;
    this.spaces.set('cage', g.rides.lift('long_drop')!.node);
    this.space('rim', LONG_DROP.x, LONG_DROP.top, LONG_DROP.z, 0);
    // the mouth the line comes out of nearest the Halt; and the engine, in the dark behind it, on its way
    const out = g.world.rail.portals.filter((p) => p.out > 0);
    const mouth = out.sort((a, b) => Math.hypot(a.x - LONG_DROP.x, a.z - LONG_DROP.z) - Math.hypot(b.x - LONG_DROP.x, b.z - LONG_DROP.z))[0];
    if (!mouth) return;
    const f = trackFrame(mouth.s);
    this.space('mouth', f.x, f.y, f.z, f.yaw);
    // (whoever is aboard it keeps their ride: then it comes when it comes)
    if (tr.riding) return;
    tr.jump(mouth.s - RUNS * (DAYLIGHT.train + 0.9));
    tr.hold('story', RUNS);
    tr.speed = RUNS;
    this.after(() => tr.hold('story', null));
  }

  override mark(name: string, out: THREE.Vector3): THREE.Vector3 | null {
    const m = this.spaces.get('mouth');
    return name === 'mouth' && m ? m.getWorldPosition(out) : null;
  }

  override update(): void {}
}
