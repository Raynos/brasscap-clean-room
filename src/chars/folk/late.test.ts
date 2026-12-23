// A slow line: the gang's file comes twenty seconds after the fight has begun. Who is in view keeps the body he has.
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { Object3D, PerspectiveCamera, Scene, Vector3 } from 'three';
import { getEnemy } from '../../game/data/enemies';
import { HumanBody, RiderBody } from '../../game/mobs/body';
import { Foe, foeReady, loadGang, rankFoes } from './foe';
import { awaits, changeUnseen, forget, late } from './late';

const FILE = 'public/people/tin-hand.gang';
const DT = 1 / 30;
const scene = new Scene();
const cam = new PerspectiveCamera(50, 0.5, 0.1, 500);
/** the lens at head height by the origin, looking along -z, turned by `yaw` */
const look = (yaw: number) => {
  cam.position.set(0, 1.7, 0);
  cam.rotation.set(0, yaw, 0);
};
const isNew = (b: HumanBody) => b.human instanceof Foe;
const stand = (id: string, x: number, z: number) => {
  const b = new HumanBody(getEnemy(id)!, 5);
  b.root.position.set(x, 0, z);
  scene.add(b.root);
  return b;
};
const run = (bodies: { update(dt: number): void }[], seconds: number, each?: (t: number) => void) => {
  for (let t = 0; t < seconds; t += DT) {
    each?.(t);
    for (const b of bodies) b.update(DT);
    rankFoes([], cam, DT);
  }
};
afterEach(() => vi.unstubAllGlobals());

it.skipIf(!existsSync(FILE))('a body that comes 20 s late goes on only while nobody sees him', async () => {
  // (one file for the whole of this test: what is loaded stays loaded)
  expect(foeReady('tin_gunhand')).toBe(false);
  look(0);
  const ahead = stand('tin_gunhand', 0, -8), behind = stand('tin_gunhand', 0, 9), busy = stand('tin_gunhand', 1, 10), fallen = stand('tin_gunhand', -2, 10);
  const rider = new RiderBody(getEnemy('tin_rider')!, 3);
  rider.root.position.set(4, 0, 12);
  scene.add(rider.root);
  const all = [ahead, behind, busy, fallen, rider];
  ahead.anim.play('lean', { exclusive: false });
  const old = rider.materials;
  run(all, 20);
  expect(all.map((b) => isNew(b instanceof RiderBody ? b.man : b))).toEqual([false, false, false, false, false]);
  expect(late()).toBe(5);

  const b = readFileSync(FILE);
  vi.stubGlobal('fetch', async () => new Response(b));
  await loadGang('tin-hand');
  expect(foeReady('tin_gunhand')).toBe(true);
  fallen.die(0);
  busy.anim.play('flinch');
  rankFoes([], cam, DT);
  expect(isNew(behind), 'behind the lens').toBe(true);
  expect(isNew(rider.man), 'a rider behind the lens').toBe(true);
  expect(isNew(busy), 'in the middle of a blow').toBe(false);
  expect(isNew(fallen), 'dead').toBe(false);
  expect(isNew(ahead), 'in view').toBe(false);

  // the rider still sits his horse, and his new colours are the ones that get lit
  rider.update(DT);
  expect(rider.man.anim.isPlaying('ride')).toBe(true);
  expect(rider.man.root.parent).toBe(rider.horse.seat);
  expect(rider.man.anim.stirrup).toBeInstanceOf(Vector3);
  expect(rider.materials).not.toEqual(old);
  expect(rider.materials).toEqual([rider.horse.material, ...rider.man.materials]);

  // the lens follows him slowly: never while he is in the picture
  run(all, 5, (t) => look(0.2 * Math.sin(t)));
  expect(isNew(ahead)).toBe(false);
  expect(isNew(busy), 'the blow is over').toBe(true);
  // it turns away at the pace of a thumb: only when he has left it
  let seenAs = false;
  run(all, 4, (t) => {
    look(Math.min(1.6, t * 0.6));
    if (t * 0.6 < 0.2) seenAs ||= isNew(ahead);
  });
  expect(seenAs).toBe(false);
  expect(isNew(ahead)).toBe(true);
  expect(ahead.anim.isPlaying('lean')).toBe(true);
  expect(ahead.root.position.z).toBe(-8);
  expect(ahead.root.parent).toBe(scene);
  expect(ahead.materials).toEqual((ahead.human as Foe).materials);

  // nobody waits for ever: the dead one is forgotten with his body
  expect(late()).toBe(1);
  fallen.dispose();
  expect(late()).toBe(0);
});

it('in view he waits for a cut, or until he is a speck; on his first picture he need not', () => {
  const who = (z: number, here = false) => {
    const w = { root: new Object3D(), height: 1.8, here, on: false, ready: () => w.here, change: () => void (w.on = true) };
    w.root.position.z = z;
    scene.add(w.root);
    awaits(w);
    return w;
  };
  look(0);
  changeUnseen(cam);
  const first = who(-8, true), seen = who(-8), off = who(-90);
  changeUnseen(cam);
  expect([first.on, seen.on, off.on]).toEqual([true, false, false]);
  seen.here = off.here = true;
  changeUnseen(cam);
  expect([seen.on, off.on], 'a speck changes, a man does not').toEqual([false, true]);
  // the fastest run of the lens at the lowest frame rate is no cut
  for (let i = 0; i < 10; i++) {
    cam.position.x += 0.6;
    cam.rotation.y += 0.05;
    changeUnseen(cam);
  }
  expect(seen.on).toBe(false);
  cam.position.set(4, 1.7, -4);
  cam.lookAt(0, 1, -8);
  changeUnseen(cam);
  expect(seen.on).toBe(true);
  const gone = who(-8, true);
  forget(gone);
  changeUnseen(cam);
  expect(gone.on).toBe(false);
  expect(late()).toBe(0);
});
