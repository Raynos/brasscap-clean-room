// Contacts on the ladders built in world/places/houses. Each one-metre
// section has three rungs. Only the last section can be shorter.
import { MathUtils, Object3D, Quaternion, Vector3 } from 'three';
import type { Ladder } from '../world/houses';
import type { Humanoid } from './humanoid';
import { solveLimb } from './rig';
import { shaftGrip } from './shaft';
import { holdPoint } from './sitting';
import { B } from './skeleton';

const offset = new Vector3(), knee = new Vector3(), facing = new Quaternion();
const hands = (['L', 'R'] as const).map(side => {
  const handle = new Object3D(), marker = new Object3D();
  shaftGrip(marker, side);
  return { side, point: new Vector3(), wrist: false, grip: { handle, marker, roll: 0 } };
});

function rung(k: number, height: number): number {
  k = MathUtils.clamp(k, 0, Math.ceil(height - .01) * 3 - 1);
  const section = Math.floor(k / 3);
  return section + Math.min(1, height - section) * (.16 + k % 3 * .333);
}

// Each side takes alternate rungs. Half a stride planted, half clearing
// the intervening rung. Distance drives both directions and holds a stop.
function reach(p: Vector3, l: Ladder, height: number, y: number, parity: number, x: number, z: number) {
  const phase = ((y - l.y0 - .16) * 3 - parity) / 2;
  const low = Math.floor(phase) * 2 + parity;
  const t = MathUtils.smoothstep(phase - Math.floor(phase), .25, .75);
  const a = rung(low, height), b = rung(low + 2, height);
  if (a !== b) z -= .135 * Math.sin(Math.PI * t);
  p.set(x, a + (b-a)*t, z).applyQuaternion(facing);
  p.x += l.x; p.y += l.y0; p.z += l.z;
}

/** After the climb clip. The floor, movement and input stay with Ladders. */
export function plantOnRungs(h: Humanoid, l: Ladder | null, y: number, slide: boolean): void {
  if (!h.update) return;
  const { handL, handR } = h.sockets;
  if (!l) {
    if (h.root.userData.onRungs) {
      [handL.visible, handR.visible] = h.root.userData.onRungs;
      delete h.root.userData.onRungs;
      for (const hand of [handL, handR]) {
        if (hand.userData.gripCurl === .48) delete hand.userData.gripCurl;
      }
    }
    return;
  }
  h.root.userData.onRungs ??= [handL.visible, handR.visible];
  handL.visible = handR.visible = false; // weapon models are children of the sockets
  handL.userData.gripCurl = handR.userData.gripCurl = .48;
  const extension = l.rope || l.id === 'chimney_2' || l.id.startsWith('walk_') ? 0 : 1.1;
  const height = l.y1 - l.y0 + extension, depth = l.rope ? .42 : .41;
  const bones = h.rig.bones, hips = bones[B.hips];
  // Lean against the swing. The ropes themselves stay fixed in the scene.
  const sway = (l.x-h.root.position.x)*Math.cos(l.yaw) - (l.z-h.root.position.z)*Math.sin(l.yaw);
  hips.position.x = .42*sway + .35*hips.position.x;
  hips.position.y -= .055;
  hips.position.z += .045;
  hips.updateWorldMatrix(true, false);
  h.root.getWorldQuaternion(facing);
  for (const [i, contact] of hands.entries()) {
    const side = i ? -1 : 1, handle = contact.grip.handle;
    if (slide) {
      handle.position.set(.25*side+sway, 1.47, .42).applyQuaternion(facing).add(h.root.position);
    } else {
      reach(handle.position, l, height, y + 1.56, i, .165*side, depth);
    }
    handle.rotation.set(0, 0, slide ? 0 : side * Math.PI / 2);
    handle.quaternion.premultiply(facing);
    // At a hatch with no projecting rails, let go once the last rung is below the chest.
    if (handle.position.y > y + 1.02) holdPoint(h, contact.side, contact);
    const thigh = i ? B.thighR : B.thighL;
    if (slide) offset.set(.22*side+sway, .135, .255).applyQuaternion(facing).add(h.root.position);
    else {
      reach(offset, l, height, y + .24, 1-i, .117*side, depth-.105);
      offset.y += .0555 + (l.rope ? .0225 : .028);
    }
    solveLimb(hips, bones[thigh], bones[thigh+1], bones[thigh+2], offset, knee.set(side*.94,0,1), facing, 1);
  }
}
