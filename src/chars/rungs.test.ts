import { Group, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { DRIFTERS } from '../story/drifters';
import { LADDERS } from '../world/houses';
import { rider } from './folk/rider.node';
import { HumanAnim } from './humanAnim';
import { plantOnRungs } from './rungs';
import { B } from './skeleton';

it.each(DRIFTERS)('$name plants a hand and a boot on the built rungs in either direction', {timeout:60000}, async ({body}) => {
  const h = await rider(body), a = new HumanAnim(h);
  a.seed = 0;
  a.loose = 1;
  a.play('climb');
  for (const rope of [false, true]) {
    const ladder = LADDERS.find(l => l.id === (rope ? 'chimney_rope' : 'front_roof'))!;
    const { x, z, y0, yaw } = ladder;
    const local = new Group();
    local.position.set(x, y0, z);
    local.rotation.y = yaw;
    const onRung = (p: Vector3, delta: number) => {
      local.worldToLocal(p);
      const y = p.y - delta, k = Math.round((y-.16)*3);
      const yRung = Math.floor(k/3) + .16 + (k%3)*.333;
      return Math.hypot(y-yRung, p.z-(rope ? .42 : .41), Math.max(0, Math.abs(p.x)-.31));
    };
    let palm = 0, boot = 0;
    const plants = [0, 0, 0, 0];
    for (let frame=0; frame<160; frame++) {
      const y = y0 + .35 + Math.min(frame,160-frame)/60;
      const sway = rope ? .16*Math.cos(frame*.05) : 0;
      h.root.position.set(x-Math.cos(yaw)*sway, y, z+Math.sin(yaw)*sway);
      h.root.rotation.y = yaw;
      a.scrub('climb', (y-y0)/1.24%1);
      a.update(1/60);
      plantOnRungs(h, ladder, y, false);
      h.root.updateMatrixWorld(true);
      const hands = [h.sockets.handL,h.sockets.handR].map((s,i) =>
        onRung(s.localToWorld(new Vector3(i ? .028 : -.028, -.03, -.018)), 0));
      const feet = [B.footL,B.footR].map(k =>
        onRung(h.rig.bones[k].localToWorld(new Vector3(0,-.0555,.105)), rope ? .0225 : .028));
      [...hands,...feet].forEach((v,i) => {if (v < .01) plants[i]++;});
      palm = Math.max(palm, Math.min(...hands));
      boot = Math.max(boot, Math.min(...feet));
    }
    if (process.env.MOTION) console.log(body, ladder.id, {palm, boot, plants});
    expect(palm).toBeLessThan(.01);
    expect(boot).toBeLessThan(.01);
    expect(Math.min(...plants)).toBeGreaterThan(60);
    // A slide changes the hold to the vertical rails. Equipment stays hidden until release.
    a.update(1/60);
    plantOnRungs(h, ladder, h.root.position.y, true);
    for (const [i,s] of [h.sockets.handL,h.sockets.handR].entries()) {
      expect(s.visible).toBe(false);
      const p = local.worldToLocal(s.localToWorld(new Vector3(i ? .028 : -.028, -.03, -.018)));
      expect(Math.hypot(p.x - (i ? -.25 : .25), p.z - .42)).toBeLessThan(.01);
    }
    plantOnRungs(h, null, 0, false);
    for (const s of [h.sockets.handL,h.sockets.handR]) {
      expect(s.userData.gripCurl).toBeUndefined();
      expect(s.visible).toBe(true);
    }
  }
});
