import { Euler, Mesh, Quaternion, Vector3 } from 'three';
import { MeshBuilder } from './build';
import { B, type Humanoid } from './humanoid';
import { solveLimb } from './rig';
import { weaponMaterial, type WeaponModel } from './weapons';

const X = new Vector3(1,0,0);
const aim = new Vector3(), target = new Vector3(), offset = new Vector3();
const wrist = new Quaternion(), angles = new Euler(), rotation = new Quaternion();
const right = new Vector3(-1,-.3,-.3), left = new Vector3(1,-.3,-.3);
const over = new Vector3(1,1.4,.4);

function hand(h: Humanoid, arm: number, pole: Vector3, w: number) {
  const b = h.rig.bones;
  const socket = arm === B.armR ? h.sockets.handR : h.sockets.handL;
  target.sub(offset.copy(socket.position).multiplyScalar(h.root.scale.y).applyQuaternion(wrist));
  solveLimb(b[B.chest], b[arm], b[arm+1], b[arm+2], target, pole, wrist, w);
  b[arm].updateMatrixWorld(true);
}

// The stack is on her right. The lever pivots on the opposite side of the drum.
export function steamValve(h: Humanoid) {
  const m = new MeshBuilder();
  m.rod([-.08,0,0],[.044,0,0],.041,.041,8,0xb5853a,.7);
  m.rod([.025,0,0],[.025,.235,0],.019,.017,7,0xd8a844,.73);
  m.rod([.005,.235,0],[.157,.235,0],.022,.022,8,0x9c3720,.28);
  m.rod([.154,.235,0],[.169,.235,0],.03,.03,8,0xeab450,.75);
  const valve = new Mesh(m.geometry(), weaponMaterial());
  valve.position.set(.174,.209,-.3*(h.look.bulk ?? 1)+.045);
  valve.name = 'steamValve';
  h.rig.bones[B.chest].add(valve);
  return valve;
}

export function haul(h: Humanoid, valve: Mesh, w: number, pull: number) {
  valve.rotation.x = .16 + pull*1.63;
  valve.localToWorld(target.set(.094,.235,0));
  h.rig.bones[B.chest].getWorldQuaternion(wrist);
  wrist.multiply(rotation.setFromEuler(angles.set(.93-pull*.63,0,.43)));
  hand(h,B.armL,over,w);
}

/** +Z is the bore. The maul's tilt is already baked into its tip. */
export function brace(h: Humanoid, weapon: WeaponModel, w: number, pitch: number | null, lift: number) {
  const down = pitch === null;
  const b = h.rig.bones;
  b[B.chest].updateWorldMatrix(true,false);
  const x = down ? -.048 : -.16, y = down ? .786+lift : 1.153, z = down ? .46 : .49;
  target.set(x,y,z).applyMatrix4(h.root.matrixWorld);
  h.root.getWorldQuaternion(wrist);
  const tilt = Math.atan2(weapon.tip.y,weapon.tip.z);
  wrist.multiply(rotation.setFromAxisAngle(X,(down ? Math.PI/2 : -pitch)+tilt-Math.PI/2));
  hand(h,B.armR,right,w);
  // The other fist is a hand's breadth higher up the same haft.
  aim.set(0,0,1).applyAxisAngle(X,down ? Math.PI/2 : -pitch);
  target.set(x,y,z).addScaledVector(aim,down ? -.202 : .16).applyMatrix4(h.root.matrixWorld);
  h.root.getWorldQuaternion(wrist);
  wrist.multiply(rotation.setFromEuler(angles.set(down ? -.7 : -.94,0,down ? -.93 : -.31)));
  hand(h,B.armL,left,w);
}
