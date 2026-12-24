// Two people in a picture and nobody else: while a boss's own shot is on, whoever else is about is not drawn (they stand
// still for it anyway: boss-stage.ts), so that no guard stands between the lens and the blow; nor the horse of a man who
// is down, nor the drifter's own. Asked for each frame of the shot, and once with `false` when it is over.
import type { Game } from './game';
import type { Mob } from './mobs/mob';

const NEAR = 45;
/** Those not drawn for it: they are drawn again after, and nobody else is. */
const hid = new Set<{ visible: boolean }>();

function hide(root: { visible: boolean }): void {
  if (!root.visible) return;
  root.visible = false;
  hid.add(root);
}

export function alone(g: Game, m: Mob | null, on: boolean): void {
  if (!on) {
    for (const r of hid) r.visible = true;
    hid.clear();
    return;
  }
  const p = g.player.pos;
  for (const o of g.mobs.list) if (o !== m && o.wpos.distanceToSquared(p) < NEAR * NEAR) hide(o.body.root);
  const mare = g.horse?.body?.root;
  if (mare && g.player.mode !== 'ride') hide(mare);
}
