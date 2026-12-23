import { type Object3D, Vector3, Quaternion } from 'three';
import { solveLimb } from './rig';
import type { HumanAnim } from './humanAnim';
import type { Humanoid } from './humanoid';
import { B } from './skeleton';
import { ease } from './loading';

// Change frames once, with the hips still exactly where the saddle left
// them. The man's root stays on the street, so the hat and dropped rifle
// have their own flight and never roll away with the horse's backbone.
export function saddleFall(h: Humanoid, anim: HumanAnim, mount: Object3D, saddle: Object3D, from: number, speed: number) {
  const bones = h.rig.bones, hips = bones[B.hips];
  const lateral = Math.sin(from);
  const side = Math.abs(lateral) > .2 ? -Math.sign(lateral) : anim.seed%2 < 1 ? 1 : -1;
  const across = side * (1.44 - .28*Math.abs(lateral));
  const carry = Math.min(2.5, speed*.34)/mount.scale.y;
  const brake = Math.max(2,speed*.66/2.5);
  const pull = new Vector3(), local = new Vector3();
  const caught = side>0 ? B.thighL : B.thighR;
  const boot = bones[caught+2];
  const reach = bones[caught+1].position.length() + boot.position.length() - .003;
  const iron = saddle.worldToLocal(boot.getWorldPosition(new Vector3()));
  const heel = boot.getWorldQuaternion(new Quaternion()).premultiply(saddle.getWorldQuaternion(new Quaternion()).invert());
  const target = new Vector3(), toe = new Quaternion(), knee = new Vector3(.42*side,0,1);
  mount.attach(h.root);
  const root = h.root;
  hips.quaternion.premultiply(root.quaternion);
  hips.position.applyQuaternion(root.quaternion).addScaledVector(root.position,1/root.scale.y);
  root.quaternion.identity();
  root.position.set(across,0,carry);
  hips.position.addScaledVector(root.position,-1/root.scale.y);
  const start = hips.position.clone();
  const seat = bones.slice(0,B.footR+1).map(b=>b.quaternion.clone());
  let time = 0;
  anim.after = dt => {
    const t = time += dt;
    if (t >= .72) {
      anim.after = null;
      return;
    }
    // The trunk goes first. The far boot sweeps over the cantle while
    // the nearer one is still caught. Then the knees unfold into the fall.
    const release = 1-ease(t/.22);
    const far = side>0 ? B.thighR : B.thighL;
    const kick = ease(t/.17)*(1-ease((t-.18)/.24));
    if (t < .34) for (let j=0;j<seat.length;j++) {
      const hold = j>=B.thighL ? 1-ease(t/(j>=far && j<far+3 ? .33 : .26)) : release;
      bones[j].quaternion.slerp(seat[j],hold);
    }
    if (kick) {
      bones[far].rotateX(-.8*kick);
      bones[far].rotateZ(-side*.48*kick);
      bones[far+1].rotateX(.32*kick);
      hips.rotateZ(-side*.39*kick);
    }
    // Keep the forward speed into the slide. Gravity takes the belt
    // down until the normal fall's ribs or hip meet the ground.
    const u = Math.min(1,t/.66);
    const fall = ease(t/.28);
    hips.position.x = hips.position.x*fall + start.x*(1-u)*(1-.36*u);
    hips.position.z = hips.position.z*fall + start.z*Math.pow(1-u,brake);
    const air = start.y+.38*t-4.905*t*t;
    hips.position.y = Math.max(hips.position.y, air);
    if (t<.25) saddle.localToWorld(target.copy(iron));
    if (t<=.15) {
      // At a charge the iron can overtake the belt. Draw the hip along
      // with it for the last few centimetres instead of stretching the leg.
      pull.copy(bones[caught].position).applyQuaternion(hips.quaternion).add(hips.position);
      pull.sub(root.worldToLocal(local.copy(target))).negate();
      const gap = pull.length();
      pull.multiplyScalar(gap>reach ? 1-reach/gap : 0);
    }
    hips.position.addScaledVector(pull,1-ease((t-.15)/.28));
    if (t<.25) {
      saddle.getWorldQuaternion(toe).multiply(heel);
      hips.updateWorldMatrix(true,false);
      solveLimb(hips,bones[caught],bones[caught+1],boot,target,knee,toe,1-ease((t-.15)/.1));
    }
  };
}
