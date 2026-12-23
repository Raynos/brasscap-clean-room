import { Vector3, type Object3D } from 'three';
import type { Rig } from './rig';
import { B } from './skeleton';

export type HitSite = 'arm' | 'leg' | 'chest' | 'head';
const local = new Vector3();

/** The hit capsule reports a point on its surface. Measure to the left
 * and right of the spine in body space, including on a turning deck. */
export function siteOf(root: Object3D, point: Vector3, head: boolean) {
  root.worldToLocal(local.copy(point));
  const site: HitSite = head || local.y > 1.48 ? 'head' : local.y < .87 ? 'leg'
    : Math.abs(local.x) > .183 ? 'arm' : 'chest';
  return { site, left: local.x > 0 };
}

export interface Impact {
  site: HitSite;
  left: boolean;
}

/** The first recoil still goes away from the shooter. This second motion
 * protects the part struck, and dies away before the directional clip. */
export function protect({rot:r,off}: Rig, impact: Impact, u: number, gain: number) {
  const k = Math.max(0,Math.min(u/.18,1,(.9-u)/.67));
  const w = k*k*(3-2*k)*gain;
  if (!w) return;
  const s = impact.left ? 1 : -1;
  const arm = impact.left ? B.armL : B.armR;
  const other = impact.left ? B.armR : B.armL;
  const bend = (i:number, x:number, z:number) => {
    r[i*3] += (x-r[i*3])*w;
    r[i*3+2] += (z-r[i*3+2])*w;
  };
  switch (impact.site) {
    case 'head':
      r[B.head*3] -= .96*w;
      r[B.head*3+1] -= .58*s*w;
      r[B.neck*3] -= .21*w;
      r[B.chest*3] -= .22*w;
      bend(B.armL,.31,1.27);
      bend(B.armR,.34,-1.21);
      break;
    case 'arm':
      r[B.chest*3+1] += .59*s*w;
      r[B.chest*3+2] -= .31*s*w;
      bend(arm,.36,1.84*s);
      bend(arm+1,-.68,0);
      bend(other,-.84,.62*s);
      bend(other+1,-1.53,.69*s);
      r[B.head*3] += w*.37;
      r[B.head*3+1] += w*.64*s;
      break;
    case 'leg':
      off[0] -= s*.112*w;
      off[1] -= .224*w;
      r[B.chest*3] += .69*w;
      r[B.spine*3] += .34*w;
      r[B.head*3] += .42*w;
      bend(arm,-.24,.21*s);
      bend(arm+1,-.21,0);
      bend(other,-.69,-1.51*s);
      break;
    case 'chest':
      bend(B.armL,-.16,-.24);
      bend(B.foreL,-1.93,-.79);
      bend(B.armR,.07,.19);
      bend(B.foreR,-1.86,.74);
      bend(B.spine,.51,0);
      bend(B.chest,.57,.06);
      bend(B.head,.5,-.06);
      off[1] -= .09*w;
      off[2] -= .106*w;
      break;
  }
}

// Left and right already mirror the fall. On alternate deaths he folds
// the trailing knee and gets his free elbow under him as he goes down.
let folded = false;
export function nextFall() { return folded = !folded; }

export function fold({rot:r}: Rig, mirror: boolean, u: number) {
  const k = Math.max(0,Math.min(1,(u-.28)/.54));
  const w = k*k*(3-2*k);
  const thigh = mirror ? B.thighL : B.thighR;
  const arm = mirror ? B.armR : B.armL;
  r[thigh*3] -= .51*w;
  r[(thigh+1)*3] += .85*w;
  r[arm*3] -= .34*w;
  r[(arm+1)*3] -= .51*w;
  r[B.head*3+1] += (mirror ? .26 : -.26)*w;
}
