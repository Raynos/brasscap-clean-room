import { readFileSync } from 'node:fs';
import { Group, Matrix4, PerspectiveCamera, Texture, Vector3 } from 'three';
import { floats, unpack, view } from './folk/file';
import { expect, it } from 'vitest';
import { HumanAnim } from './humanAnim';
import { B, buildHumanoid } from './humanoid';
import { lookFor } from './looks';
import { stowOnBack } from './weapons';
import { COACH_POSES } from './sitting';
import { DRIFTERS } from '../story/drifters';

const sizes = [.92, 1, 1.08, 1, 1.06, .96, 1, 1, .86];

it.each(DRIFTERS)('$name keeps a closed hand square to the lift lever through both stops', ({ look, id }) => {
  const cage = new Group(), pivot = new Group(), grip = new Group();
  cage.add(pivot);
  pivot.position.set(-1.04, 1.1, .25);
  pivot.add(grip);
  grip.position.y = .19;
  const h = buildHumanoid(look, id+1), a = new HumanAnim(h);
  a.seed = id+1;
  const socket = h.sockets.handR;
  const axis = (o: typeof socket) => new Vector3(0,1,0).transformDirection(o.matrixWorld);
  const palm = new Vector3(), centre = new Vector3();
  // All three currently share one reach. Bracket them with a short and
  // a tall actor as well. The actor is facing across the cage toward -X.
  let gap = 0, angle = 0, fixed = 0;
  for (const scale of [look.height ?? 1, .92, 1.08]) {
    h.root.scale.setScalar(scale);
    h.root.position.set(-.62, 0, .465);
    h.root.rotation.y = -Math.PI/2;
    cage.add(h.root);
    pivot.rotation.x = -22*Math.PI/180;
    grip.getWorldPosition(centre);
    a.hold('R',centre);
    a.update(0);
    socket.getWorldPosition(palm);
    fixed = Math.max(fixed,axis(socket).angleTo(axis(grip)));
    for (let i=0; i<=120; i++) {
      cage.position.set(30,200+i*.026,31);
      cage.rotation.y = .76+.002*i;
      pivot.rotation.x = -22 * Math.PI/180 * Math.cos(Math.PI*i/60);
      grip.rotation.y = i*.05;
      a.grip('R',grip);
      a.update(1/60);
      socket.getWorldPosition(palm);
      grip.getWorldPosition(centre);
      gap = Math.max(gap,palm.distanceTo(centre));
      angle = Math.max(angle,axis(socket).angleTo(axis(grip)));
      expect(socket.children).toHaveLength(1);
      expect(grip.parent).toBe(pivot);
    }
    a.grip('R',null);
    expect(socket.children).toHaveLength(0);
    a.grip('R',grip);
    a.hold('R',centre);
    expect(socket.children).toHaveLength(0);
    a.hold('R',null);
  }
  if (process.env.MOTION) console.log('lever',id,{gap,angle,fixed});
  expect(fixed).toBeGreaterThan(.2);
  expect(gap).toBeLessThan(.001);
  expect(angle).toBeLessThan(.001);
});

async function load(suffix: string) {
  const bytes = readFileSync('public/people/drifter-h' + suffix + '.bin');
  return unpack(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset + bytes.byteLength));
}
async function courier() {
  const { Folk } = await import('./folk/folk');
  const h = new Folk({ ...await load(''), base:'', astc:false, color:new Texture(), detail:new Texture(), locks:new Texture() });
  h.pin = 'mid';
  return h;
}

it('gives up the reins for a weapon, throw or dismount, leaving scene grips alone', {timeout:60000}, async () => {
  const h = await courier(), a = new HumanAnim(h), camera = new PerspectiveCamera();
  const { buildWeapon } = await import('./weapons');
  const check = (l:number, r:number) => {
    a.update(1/60);
    h.update(0,camera);
    expect(h.face.grip[0]).toBeCloseTo(l);
    expect(h.face.grip[1]).toBeCloseTo(r);
  };
  a.reins = a.seated = 1;
  a.play('ride');
  check(.79,.79);
  expect(a.reinPalm(true).parent).toBe(h.rig.bones[B.handL]);
  expect(a.reinPalm(false).parent).toBe(h.rig.bones[B.handR]);
  a.weapon = buildWeapon('revolvers');
  check(.79,.28);
  a.weapon = buildWeapon('lever');
  check(.28,.28);
  a.weapon = null;
  a.play('throw');
  check(.28,.28);
  a.stopAll();
  check(.79,.79);
  const handle = new Group();
  handle.position.set(-.2,1.18,.32);
  a.grip('R',handle);
  check(.79,.6);
  a.grip('R',null);
  check(.79,.79);
  a.reins = a.seated = 0;
  check(.28,.28);
});

it('keeps the leather between the courier’s fists through four gaits', {timeout:60000}, async () => {
  const { MareSeat } = await import('./mareSeat');
  const { Steed, STEEDS, STEED } = await import('./steed');
  const { riderPost } = await import('../game/horse-logic');
  const { forwardSeat } = await import('./gait');
  const h = await courier(), a = new HumanAnim(h), seat = new MareSeat();
  const mare = new Steed(STEEDS.horse_bay,17);
  const left = new Vector3(), right = new Vector3(), leather = new Vector3();
  // Measure the fingers facing into the gap, not the centres of the palms.
  const { info, data } = await load('.near');
  const flesh = info.pieces['near.flesh'], pos = flesh.attributes.position;
  const pts = floats(data,pos);
  const fingers = (side:number) => {
    const move = flesh.moves![side>0?'gripL':'gripR'];
    const ids = view(data,move.ids), by = floats(data,move.by);
    return Array.from(ids,(id,i)=>new Vector3().fromArray(pts,id*pos.size)
      .addScaledVector(new Vector3().fromArray(by,i*4),.79).sub(new Vector3(side*.215,.92,0)));
  };
  const hands = [fingers(1),fingers(-1)];
  const xform = new Matrix4(), p = new Vector3();
  let gap = 0, spread = 0, air = Infinity, thumbs = 1;
  a.reins = a.seated = 1;
  a.stirrup = new Vector3(...STEED.ankle);
  a.play('ride',{exclusive:false});
  for (const speed of [1.9,4.6,8.6,13]) {
    mare.speed = speed;
    mare.turn = .3;
    for (let i=0; i<75; i++) {
      mare.root.position.z += speed / 60;
      mare.update(1/60);
      mare.root.updateMatrixWorld(true);
      mare.seat!.getWorldPosition(h.root.position);
      h.root.position.y -= STEED.seatDrop;
      a.post = riderPost(speed,(mare.stride-.22)*Math.PI*2);
      a.forward = forwardSeat(speed);
      a.reinGive = mare.reinGive;
      a.update(1/60);
      seat.pose(1/60,mare,h,a,true,false);
      if (i<50) continue;
      a.reinPalm(true).getWorldPosition(left);
      a.reinPalm(false).getWorldPosition(right);
      spread = Math.max(spread,Math.abs(left.distanceTo(right)-.152));
      let clear = 0;
      for (let side=0; side<2; side++) {
        xform.copy(mare.seat!.matrixWorld).invert().multiply(h.rig.bones[side ? B.handR : B.handL].matrixWorld);
        thumbs = Math.min(thumbs,p.set(0,0,1).transformDirection(xform).y);
        let inside = Infinity;
        for (const finger of hands[side]) inside = Math.min(inside,(side ? -1 : 1)*p.copy(finger).applyMatrix4(xform).x);
        clear += inside;
      }
      air = Math.min(air,clear);
      mare.rig.bones[mare.rig.index.rein].getWorldPosition(leather);
      gap = Math.max(gap,leather.distanceTo(left.lerp(right,.5)));
    }
  }
  if (process.env.MOTION) console.log('leather',{gap,spread,air,thumbs});
  expect(air).toBeGreaterThanOrEqual(.05);
  expect(air).toBeLessThan(.06);
  expect(thumbs).toBeGreaterThan(.99);
  expect(spread).toBeLessThan(.005);
  expect(gap).toBeLessThan(.004);
});

it('fits a 32 mm shaft inside the courier’s curled fingers and opens on release', { timeout: 60000 }, async () => {
  const h = await courier();
  const a = new HumanAnim(h), camera = new PerspectiveCamera();
  const grip = new Group();
  grip.position.set(-.215,1.28,.42);
  a.grip('R',grip);
  const socket = h.sockets.handR, marker = socket.children[0]!;
  for (const scale of [.92,1,1.08]) {
    h.root.scale.setScalar(scale);
    for (let i=0; i<=44; i++) {
      grip.rotation.z = (i-22)*Math.PI/180;
      a.update(1/60);
      h.update(i?1/60:0,camera);
      expect(marker.getWorldPosition(new Vector3()).distanceTo(grip.position)).toBeLessThan(.001);
      const up = new Vector3(0,1,0);
      expect(up.clone().transformDirection(marker.matrixWorld).angleTo(up.transformDirection(grip.matrixWorld))).toBeLessThan(.001);
    }
  }
  // Measure the actual grip morph around the handle in hand space.
  const { info,data } = await load('.near');
  const flesh = info.pieces['near.flesh'], pos = flesh.attributes.position;
  const pts = floats(data,pos), move = flesh.moves!.gripR;
  const ids = view(data,move.ids), by = floats(data,move.by);
  const local = new Matrix4().multiplyMatrices(socket.matrix, marker.matrix).invert();
  const p = new Vector3();
  let radius = Infinity;
  for (let i=0;i<ids.length;i++) {
    p.fromArray(pts,ids[i]*pos.size).addScaledVector(new Vector3().fromArray(by,4*i),h.face.grip[1]);
    p.sub(new Vector3(-.215,.92,0)).applyMatrix4(local);
    if (Math.abs(p.y) < .075) radius = Math.min(radius, Math.hypot(p.x,p.z));
  }
  if (process.env.MOTION) console.log('lever clearance',radius);
  expect(radius).toBeGreaterThan(.014);
  expect(radius).toBeLessThan(.018);
  a.grip('R',null);
  h.update(0,camera);
  expect(h.face.grip[1]).toBeCloseTo(.28);
});

it('lays the slung gun across the lap and returns it to the back on standing', () => {
  const h = buildHumanoid(lookFor('drifter'), 1), a = new HumanAnim(h);
  stowOnBack(h, 'lever');
  const start = h.sockets.back.position.clone();
  a.play('sit_asleep', { fadeIn: 0 });
  a.update(0);
  const tip = h.root.worldToLocal(h.stowed!.mesh.localToWorld(h.stowed!.tip.clone()));
  expect(tip.z).toBeGreaterThan(.22);
  expect(tip.x).toBeGreaterThan(.35);
  a.stop('sit_asleep');
  for (let i = 0; i < 24; i++) a.update(1/60);
  expect(h.sockets.back.position.distanceTo(start)).toBeLessThan(1e-6);
});

it('keeps the courier’s baked coat out of the coach bench at each detail level', async () => {
  const h = buildHumanoid(lookFor('drifter'), 1);
  const a = new HumanAnim(h);
  h.root.scale.setScalar(1);
  a.loose = 1;
  a.seat = { y: .46, z: 0 };
  a.play('sit');
  a.update(0);
  h.root.updateMatrixWorld(true);
  const sk = h.rig.skeleton;
  const transforms = sk.bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[i]));
  for (const level of ['near.wear', 'mid.wear', 'far.all']) {
    const raw = readFileSync('public/people/drifter-h' + (level === 'near.wear' ? '.near' : '') + '.bin');
    const { info, data } = await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    const g = info.pieces[level], attrs = g.attributes;
    const positions = floats(data, attrs.position), bones = view(data, attrs.skinIndex), weights = floats(data, attrs.skinWeight);
    const rest = new Vector3(), posed = new Vector3(), scratch = new Vector3();
    let closest = Infinity;
    for (let i = 0; i < g.points; i++) {
      rest.fromArray(positions, i * attrs.position.size);
      posed.set(0,0,0);
      let panel = false;
      for (let j = 4*i; j < 4*i + 4; j++) {
        if (bones[j] >= B.coatB && bones[j] <= B.tailR2 && weights[j] > .01) panel = true;
        if (weights[j]) posed.addScaledVector(scratch.copy(rest).applyMatrix4(transforms[bones[j]]), weights[j]);
      }
      if (panel && posed.y < .46) closest = Math.min(closest, posed.z);
    }
    if (process.env.MOTION) console.log('nearest hem', level, closest);
    expect(closest, level).toBeGreaterThan(.28);
    expect(Number.isFinite(closest)).toBe(true);
  }
});

it('sits nine different silhouettes on the moving coach, with wrists held through cuts', () => {
  const silhouettes = new Set<string>();
  for (const [index, name] of COACH_POSES.entries()) {
    const car = new Group();
    const h = buildHumanoid(lookFor('townsman_b'), 17);
    car.add(h.root);
    const side = index < 5 ? -1 : 1;
    const z = index < 5 ? index - 2 : 7.5 - index;
    h.root.position.set(side * 1.04, 1.2, z);
    h.root.rotation.y = -side * Math.PI / 2;
    h.root.scale.setScalar(sizes[index]);
    const a = new HumanAnim(h);
    a.seat = { y: .46, z: 0 };
    a.play(name, { exclusive: false, fadeIn: 0 });
    const point = new Vector3();
    a.hold('R', point, 'wrist');
    a.hold('L', point, 'wrist');
    const b = h.rig.bones;
    const pos = (id: number) => b[id].getWorldPosition(new Vector3());
    let worst = 0;
    const local = (id: number) => car.worldToLocal(pos(id));
    a.after = () => {
      for (const wrist of [B.handL, B.handR]) worst = Math.max(worst, pos(wrist).distanceTo(point));
    };
    for (let j = 0; j < 121; j++) {
      car.position.set(170 + j/5, 10 + j/20, 50);
      car.rotation.y = .9 + j/30;
      car.localToWorld(point.set(side * .69, 1.915, z));
      a.update(j ? 1/30 : 0);
      expect(local(B.hips).y).toBeCloseTo(1.66 + .127 * sizes[index], 4);
      for (const foot of [B.footL, B.footR]) expect(local(foot).y).toBeCloseTo(1.2 + .07 * sizes[index], 4);
    }
    const head = h.root.worldToLocal(pos(B.head));
    silhouettes.add(head.toArray().map(x => x.toFixed(2)).join());
    if (process.env.MOTION) console.log(name, worst, head.toArray());
    expect.soft(worst, name).toBeLessThan(.012);
    a.hold('L', null);
    a.hold('R', null);
    a.update(0);
    expect(pos(B.handR).distanceTo(point)).toBeGreaterThan(.03);
  }
  expect(silhouettes.size).toBe(9);
});

it.each(['drifter', 'townswoman_a', 'mags'])('keeps the skinned %s hem past the front edge', look => {
  const h = buildHumanoid(lookFor(look), 1);
  const a = new HumanAnim(h);
  h.root.scale.setScalar(1);
  a.seat = { y: .46, z: 0 };
  a.play('sit');
  a.update(0);
  h.root.updateMatrixWorld(true);
  h.rig.skeleton.update();
  const { position, skinIndex, skinWeight } = h.mesh.geometry.attributes;
  const v = new Vector3();
  let below = 0;
  for (let i = 0; i < position.count; i++) {
    for (let j = 0; j < 4; j++) {
      const bone = skinIndex.getComponent(i, j);
      if (bone < B.coatB || bone > B.tailR2 || skinWeight.getComponent(i, j) < .01) continue;
      h.mesh.getVertexPosition(i, v);
      if (v.y < .46) {
        expect(v.z).toBeGreaterThan(.29);
        below++;
      }
      break;
    }
  }
  expect(below).toBeGreaterThan(10);
});

it.each([['sit', .47], ['sit_cards', .4725], ['sit_stool', .74], ['sit_lean', .46]] as const)(
  '%s meets the seat, floor or foot rail, and keeps a palm on a live mark', (name, y) => {
    const h = buildHumanoid(lookFor('drifter'), 1);
    h.root.rotation.y = 1.3;
    h.root.scale.setScalar(.96);
    const a = new HumanAnim(h);
    a.loose = 1;
    a.seat = { y, z: .03 };
    a.play(name, { fadeIn: 0 });
    const target = new Vector3();
    a.hold('L', target);
    for (let j = 0; j < 100; j++) {
      h.root.localToWorld(target.set(.22, y/.96 + .35, .42 + .03 * Math.sin(j/30)));
      a.update(j ? 1/30 : 0);
      const b = h.rig.bones;
      expect(b[B.hips].getWorldPosition(new Vector3()).y).toBeCloseTo(y + .127 * .96, 4);
      expect(h.sockets.handL.getWorldPosition(new Vector3()).distanceTo(target)).toBeLessThan(.01);
      const floor = name === 'sit_stool' ? y * .34 : 0;
      for (const id of [B.footL, B.footR]) expect(b[id].localToWorld(new Vector3(0,-.07,0)).y).toBeCloseTo(floor, 3);
      for (const id of [B.tailL2, B.tailR2]) {
        const hinge = h.root.worldToLocal(b[id].getWorldPosition(new Vector3()));
        const hem = h.root.worldToLocal(b[id].localToWorld(new Vector3(0,-.32,0)));
        if (name === 'sit_stool') {
          expect(hinge.z).toBeLessThan(-.185);
          expect(Math.abs(hinge.z - hem.z)).toBeLessThan(.01);
          continue;
        }
        expect(hinge.z).toBeGreaterThan(.31);
        expect(hinge.y).toBeGreaterThan(y/.96);
        expect(hem.z).toBeGreaterThan(.34);
        expect(hem.y).toBeLessThan(y/.96);
      }
    }
  });
