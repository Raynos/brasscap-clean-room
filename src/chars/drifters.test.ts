import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { BodyDraw } from '../game/body-draw';
import { DRIFTERS } from '../story/drifters';
import { floats, view } from './folk/file';
import { load, rider } from './folk/rider.node';
import { HumanAnim } from './humanAnim';
import { B } from './skeleton';

// Slice the packed shaft at the grip. A marker alone would miss a shaft
// that thinned away at a distance, or moved when the coat was recut.
it.each(['near.wear', 'mid.wear', 'far.all'])('keeps the hammer shaft through the grip in %s', async level => {
  const { info, data } = await load('spike-h', level === 'near.wear' ? '.near' : '');
  const at = new Vector3(...(await load('spike-h')).info.parts!.hammer!);
  const piece = info.pieces[level], attr = piece.attributes;
  const vertices = floats(data, attr.position), indices = view(data, piece.index);
  const bones = view(data, attr.skinIndex), weights = floats(data, attr.skinWeight);
  const cut = new Box3(), a = new Vector3(), b = new Vector3();
  const onHammer = (i: number) => {
    for (let j = i*4; j < i*4+4; j++) if (bones[j] === B.coatB && weights[j] > .99) return true;
    return false;
  };
  for (let i = 0; i < indices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const u = indices[i+j], v = indices[i+(j+1)%3];
      if (!onHammer(u) || !onHammer(v)) continue;
      a.fromArray(vertices, u*attr.position.size);
      b.fromArray(vertices, v*attr.position.size);
      if ((a.y > at.y) === (b.y > at.y)) continue;
      cut.expandByPoint(a.lerp(b, (at.y-a.y)/(b.y-a.y)));
    }
  }
  expect(cut.isEmpty()).toBe(false);
  expect(cut.getCenter(a).distanceTo(at)).toBeLessThan(.01);
});

it('the driver carries the maul by its shaft, leaving the right hand free to climb or ride', {timeout:60000}, async () => {
  const h = await rider('spike-h'), a = new HumanAnim(h), camera = new PerspectiveCamera();
  const at = new Vector3(...h.parts.hammer!);
  const bone = h.rig.bones[B.coatB], bind = h.rig.skeleton.boneInverses[B.coatB];
  const grip = () => at.clone().applyMatrix4(bind).applyMatrix4(bone.matrixWorld);
  h.root.position.set(-3, 21, 18);
  a.loose = 1;
  let gap = 0;
  for (let i = 0; i < 120; i++) {
    h.parts.tails = i >= 60; // The maul swings wider with a duster.
    a.speed = i < 30 ? 0 : 3;
    h.root.rotation.y = i * .012;
    a.update(1/60);
    h.root.updateMatrixWorld(true);
    h.update(0, camera);
    const palm = h.sockets.handR.localToWorld(new Vector3(.028, -.03, -.018));
    gap = Math.max(gap, grip().distanceTo(palm));
    expect(h.face.grip[1]).toBeCloseTo(.60);
  }
  if (process.env.MOTION) console.log('hammer', gap);
  expect(gap).toBeLessThan(.01);
  for (const clip of ['climb', 'ride']) {
    a.play(clip);
    a.update(1/60);
    h.root.updateMatrixWorld(true);
    const belt = at.clone().applyMatrix4(h.rig.skeleton.boneInverses[B.hips]).applyMatrix4(h.rig.root.matrixWorld);
    expect(grip().distanceTo(belt)).toBeLessThan(.01);
    a.stopAll();
  }
});

it.each(DRIFTERS.slice(1))('$name fits in three draws and 44,000 triangles up close', async ({body}) => {
  // Replaceable clothes ship in pieces. Count what the renderer draws after dressing.
  const h = await rider(body);
  h.file.base = 'public/people/' + body;
  vi.stubGlobal('fetch', async (url: string) => new Response(new Uint8Array(readFileSync(url))));
  try {
    h.pin = 'near';
    h.update(0, new PerspectiveCamera());
    await vi.waitFor(() => expect(h.cost('near').draws).toBe(3), { timeout: 10000 });
    expect(h.cost('near').tris).toBeLessThanOrEqual(44000);
  } finally {
    vi.unstubAllGlobals();
    h.dispose();
  }
}, 30000);

it.each(DRIFTERS.slice(1))('$name draws and aims with the same hands and reach as the courier', {timeout:60000}, async ({body}) => {
  const { buildWeapon } = await import('./weapons');
  const near = await load(body, '.near');
  const courier = await load('drifter-h', '.near');
  // Compare the actual open hands and their curl, including the support hand.
  for (const side of ['gripL', 'gripR']) {
    const fingers = (f: typeof near) => {
      const flesh = f.info.pieces['near.flesh'], pos = flesh.attributes.position;
      const pts = floats(f.data, pos), move = flesh.moves![side];
      const ids = view(f.data, move.ids), by = floats(f.data, move.by);
      return Array.from(ids, (id, i) => [new Vector3().fromArray(pts, id*pos.size), new Vector3().fromArray(by, 4*i)]);
    };
    const p = fingers(near), ref = fingers(courier);
    expect(p.length).toBeGreaterThan(100);
    expect(p.length).toBe(ref.length);
    for (const [i, [point, curl]] of p.entries()) {
      expect(point.distanceTo(ref[i][0])).toBeLessThan(.01);
      expect(point.add(curl).distanceTo(ref[i][0].add(ref[i][1]))).toBeLessThan(.01);
    }
  }
  for (const cls of ['revolvers','lever'] as const) {
    const setup = async (id: string) => {
      const h = await rider(id), a = new HumanAnim(h), gun = buildWeapon(cls);
      a.seed = 0;
      a.loose = a.aim = 1;
      a.weapon = gun;
      a.carry = cls === 'lever' ? 'rifle' : 'pistol';
      new BodyDraw(h, a).draw(gun);
      return { h, a, gun };
    };
    const pair = await Promise.all(['drifter-h', body].map(setup));
    let gap = 0;
    for (let i=0; i<100; i++) {
      const [ref, actual] = pair.map(({h,a,gun}) => {
        a.aimPitch = .3*Math.sin(i/22);
        a.update(1/60);
        return [h.sockets.handL, h.sockets.handR, gun.mesh].map(p => p.getWorldPosition(new Vector3()));
      });
      actual.forEach((p,k) => gap = Math.max(gap, p.distanceTo(ref[k])));
    }
    if (process.env.MOTION) console.log(body, cls, gap);
    expect(gap).toBeLessThan(.01);
  }
});
