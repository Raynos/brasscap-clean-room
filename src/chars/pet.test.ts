import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { B, buildHumanoid } from './humanoid';
import { HumanAnim } from './humanAnim';
import { lookFor } from './looks';

it('rests one knee and strokes the live crown for two seconds, even across the yaw seam', () => {
  let gap = 0, knee = 0, sole = 0, toe = 0;
  for (const [i,id] of ['drifter','larkin','amos'].entries()) {
    const h = buildHumanoid(lookFor(id),17);
    const a = new HumanAnim(h);
    a.seed = 17;
    h.root.position.set(180,250,304);
    h.root.rotation.y = 1.18;
    h.root.scale.setScalar([1,.93,1.07][i]);
    const origin = h.root.position.clone(), yaw = h.root.rotation.y + [0,1.21,Math.PI][i];
    const target = new Vector3();
    const dog = {petting:true,headAt:(v:Vector3) => v.copy(target)};
    let strokes = 0;
    for (let frame=0;frame<220;frame++) {
      const t = frame/60;
      target.set(.04*Math.sin(5*t),.618+.004*Math.cos(3*t),.923+Math.max(0,.6-t))
        .applyAxisAngle(new Vector3(0,1,0),yaw).add(origin);
      dog.petting = t<3.3;
      a.pet(dog);
      a.update(1/60);
      for (const j of [B.footL,B.footR]) {
        const tip = h.rig.bones[j].localToWorld(new Vector3(0,-.06,.17));
        toe = Math.min(toe,h.root.worldToLocal(tip).y);
      }
      if (t<.65 || t>=2.65) continue;
      strokes++;
      const at = (bone:number,v = new Vector3()) => h.rig.bones[bone].localToWorld(v);
      gap = Math.max(gap,at(B.handR,new Vector3(.034,-.065,0)).distanceTo(target));
      knee = Math.max(knee,Math.abs(h.root.worldToLocal(at(B.shinR)).y-.079));
      sole = Math.max(sole,Math.abs(h.root.worldToLocal(at(B.footL)).y-.073));
    }
    expect(strokes).toBe(120);
    expect(h.root.position).toEqual(origin);
    expect(h.rig.off[1]).toBeGreaterThan(-.1);
  }
  if (process.env.MOTION) console.log('pet gap knee sole toe',gap,knee,sole,toe);
  expect(toe).toBeGreaterThan(-.02);
  expect(gap).toBeLessThan(.035);
  expect(knee).toBeLessThan(.012);
  expect(sole).toBeLessThan(.015);
});

it('releases immediately on a startle and never catches a departing player again', () => {
  const h = buildHumanoid(lookFor('drifter'));
  const a = new HumanAnim(h);
  a.seed = 19;
  const dog = {petting:true, headAt:(v:Vector3) => v.set(0,.62,.92)};
  for (let i=0;i<90;i++) {
    a.pet(dog);
    if (i===45) a.speed=3;
    a.update(1/60);
  }
  expect(h.rig.off[1]).toBeGreaterThan(-.19);
});
