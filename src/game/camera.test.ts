import '../world/props/prints';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GROUPS_PLATFORM, Physics, QUERY_LENS } from '../physics/physics';
import { KNEE, atmo } from '../render/atmosphere';
import { COUNT } from '../story/roll';
import { getScene } from '../story/scenes';
import { buildCaboose, buildFlatcar, type VehicleModel } from '../world/props/rolling';
import { buildCreature, type Wyrm } from '../chars/creatures';
import { Dresser } from '../world/dress';
import { CameraRig, craneArm } from './camera';
import { segSegDist } from './camera-logic';
import { DrawnNear } from './drawn';
import { frameFor } from './fightcam-logic';
import { Player } from './player';

describe('craneArm', () => {
  const dir = new THREE.Vector3(Math.sin(0.7) * Math.cos(-0.2), Math.sin(-0.2), Math.cos(0.7) * Math.cos(-0.2));

  it('is straight back from the look when not craned', () => {
    const v = craneArm(new THREE.Vector3(), dir, 0);
    expect(v.x).toBeCloseTo(-dir.x, 6);
    expect(v.y).toBeCloseTo(-dir.y, 6);
    expect(v.z).toBeCloseTo(-dir.z, 6);
  });

  it('craning raises the arm on the same heading, a unit vector, never past straight up', () => {
    let lastY = -dir.y;
    for (const a of [0.45, 0.8, 1.15]) {
      const v = craneArm(new THREE.Vector3(), dir, a);
      expect(v.length()).toBeCloseTo(1, 6);
      expect(v.y).toBeGreaterThan(lastY);
      lastY = v.y;
      expect(Math.atan2(v.x, v.z)).toBeCloseTo(Math.atan2(-dir.x, -dir.z), 6);
    }
    expect(craneArm(new THREE.Vector3(), dir, 3).y).toBeCloseTo(Math.sin(1.35), 6);
  });
});

// The Judge's first round, the first fight in the game: off the caboose's roof to the flat car with a cutthroat on
// the next roof, the lens followed him down through the caboose, and for half a second there was nothing else to see.
describe('off a roof to the car in front', () => {
  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('the lens never goes through the car behind him %s', async (_, aspect) => {
    const ph = await Physics.create();
    const drawn = new DrawnNear();
    const cars: [VehicleModel, number][] = [[buildCaboose(), 0], [buildFlatcar(1), 0]];
    cars[1]![1] = cars[0]![0].length / 2 + cars[1]![0].length / 2 + 0.5;
    const boxes: THREE.Box3[] = [];
    for (const [m, z] of cars) {
      m.mesh.position.z = z;
      m.mesh.updateMatrixWorld(true);
      drawn.add(m.mesh, () => true, true);
      for (const b of m.boxes) {
        const c = new THREE.Vector3(b.c[0], b.c[1], b.c[2] + z);
        const h = new THREE.Vector3(...b.h);
        ph.addBox(c, h, undefined, GROUPS_PLATFORM);
        boxes.push(new THREE.Box3().setFromCenterAndSize(c, h.clone().multiplyScalar(2)));
      }
    }
    ph.step();
    const lens = new THREE.PerspectiveCamera(60, aspect, 0.12, 500);
    const cam = new CameraRig(lens, ph);
    cam.director.drawn = drawn;
    const pl = new Player(ph, new THREE.Scene());
    const roof = cars[0]![0].decks[0]!;
    let y = roof.y;
    let vy = 0;
    let z = 2; // (before the cupola; then on to the end of the flat car, short of the crates)
    let hidden = 0;
    let longest = 0;
    const bad: string[] = [];
    const rest = new THREE.Box3();
    const v = new THREE.Vector3();
    cam.pitch = -0.12;
    cam.director.ask('fight', { rank: 'fight', arm: 4.3, lift: 0, second: { x: 0.3, y: 3.6, z: cars[1]![1] + 9 }, tall: 1.8 });
    for (let i = 0; i < 300; i++) {
      const dt = 1 / 60;
      if (i > 90 && z < cars[1]![1] - 4.2) z += 4.6 * dt;
      vy -= 22 * dt;
      y += vy * dt;
      const floor = z < roof.maxZ ? roof.y : 1.2;
      if (y < floor) (y = floor), (vy = 0);
      pl.teleport(0, y, z, 0, false);
      cam.update(dt, pl);
      lens.updateMatrixWorld(true);
      const eye = lens.position;
      // (he has stood still for a second)
      if (i >= 200) rest.expandByPoint(eye);
      const in_ = boxes.some((b) => b.distanceToPoint(eye) < 0.05);
      const to = v.set(0, y + 1.3, z).sub(eye);
      const far = to.length();
      const ray = new THREE.Ray(eye.clone(), to.normalize());
      const cut = boxes.some((b) => { const h = ray.intersectBox(b, new THREE.Vector3()); return !!h && h.distanceTo(eye) < far - 0.4; });
      const p = new THREE.Vector3(0, y + 1.3, z).project(lens);
      const out = cut || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      hidden = out ? hidden + dt : 0;
      longest = Math.max(longest, hidden);
      if (in_) bad.push(`${i}: he ${z.toFixed(1)}, ${y.toFixed(1)}, lens ${eye.toArray().map((a) => a.toFixed(1))}`);
    }
    expect(bad).toEqual([]);
    expect(longest).toBeLessThan(0.15);
    // and it comes to rest over the edge of the roof (it pumped in and out by 1.3 m, twice a second)
    expect(rest.getSize(v).length()).toBeLessThan(0.25);
  }, 120_000);
});

// A new game's first picture, on the caboose before its cupola: the cars' solids are set a frame's travel ahead of him,
// and at 30 frames a second the cupola was on him: the arm shut into his collar and the picture was the inside of a coat.
describe('on a moving roof, at any frame rate', () => {
  it.each([60, 30, 20])('the cupola behind him does not shut the arm at %i frames a second', async (fps) => {
    const ph = await Physics.create();
    const m = buildCaboose();
    const dt = 1 / fps;
    const ahead = 12.8 * dt;
    for (const b of m.boxes) ph.addBox(new THREE.Vector3(b.c[0], b.c[1], b.c[2] + ahead), new THREE.Vector3(...b.h), undefined, GROUPS_PLATFORM);
    ph.step();
    const cam = new CameraRig(new THREE.PerspectiveCamera(60, 402 / 874, 0.12, 500), ph);
    const pl = new Player(ph, new THREE.Scene());
    const roof = m.decks[0]!;
    pl.teleport(0, roof.y + 0.06, 2, 0, false); // (where he stands in the game: 0.8 m from the cupola)
    cam.pitch = -0.12;
    const least = (): number => {
      let l = Infinity;
      for (let i = 0; i < fps * 2; i++) {
        cam.update(dt, pl);
        l = Math.min(l, cam.boomNow);
      }
      return l;
    };
    ph.lead.set(0, 0, ahead);
    expect(least()).toBeGreaterThan(3);
    // (and the lead does its part: without it the solid is on him. The arm would now step out of it, `clearOf`, and so is not asked)
    if (fps === 20) {
      const room = (): number => ph.sphereCast(new THREE.Vector3(0, roof.y + 1, 2), new THREE.Vector3(0, 0, -1), 0.24, 2, QUERY_LENS, true);
      expect(room()).toBeGreaterThan(0.3);
      ph.lead.set(0, 0, 0);
      expect(room()).toBeLessThan(0.01);
    }
  }, 120_000);
});

// The Judge's vultures with the thumb turning the view up at them: the lens lay on the ground in the sage, over 15% of
// the picture in 5 looks of 28.
describe('looking up at a foe overhead', () => {
  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('the lens keeps off the ground, and both are in the picture %s', async (_, aspect) => {
    const ph = await Physics.create();
    ph.addBox(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(40, 0.5, 40));
    ph.step();
    const pl = new Player(ph, new THREE.Scene());
    const v = new THREE.Vector3();
    for (const [up, far] of [[3, 2.5], [3.5, 4], [4.5, 6]] as const) {
      const lens = new THREE.PerspectiveCamera(60, aspect, 0.12, 500);
      const cam = new CameraRig(lens, ph);
      const foe = { x: 0.4, y: up, z: far };
      cam.pitch = -0.12;
      cam.director.ask('fight', { rank: 'fight', arm: 4.3, lift: 0, second: foe, tall: 1 });
      for (let i = 0; i < 180; i++) {
        pl.teleport(0, 0, 0, 0, false);
        // (the thumb on the foe all the time, as the check's own hand is)
        const want = Math.atan2(foe.y + 0.6 - lens.position.y, Math.hypot(foe.x - lens.position.x, foe.z - lens.position.z));
        cam.pitch += Math.max(-0.12, Math.min(0.12, want - cam.pitch));
        cam.director.idle = 0;
        cam.update(1 / 60, pl);
      }
      lens.updateMatrixWorld(true);
      const at = `${up} m up, ${far} m off, lens ${lens.position.toArray().map((a) => a.toFixed(2))}, pitch ${cam.pitch.toFixed(2)}`;
      expect(lens.position.y, at).toBeGreaterThan(0.55);
      const him = v.set(0, 1.3, 0).project(lens).y;
      expect(Math.abs(him), `him: ${at}`).toBeLessThan(0.95);
      const it2 = v.set(foe.x, foe.y + 0.5, foe.z).project(lens).y;
      expect(Math.abs(it2), `the foe: ${at}`).toBeLessThan(0.98);
    }
  }, 60_000);
});

// The Judge, at the head of the back stair at Brasscap Halt: a strip of deck a metre wide with the station house along
// it. With a thumb steering the view may not turn aside, and the lens sat on his hat while he stood there.
describe('with his back to a house', () => {
  const stand = async (aspect: number, thumb: boolean) => {
    const ph = await Physics.create();
    ph.addBox(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(60, 0.5, 60));
    // (six metres deep, as high as its eaves and more)
    ph.addBox(new THREE.Vector3(0, 3, -3.45), new THREE.Vector3(6, 3, 3));
    ph.step();
    const pl = new Player(ph, new THREE.Scene());
    pl.teleport(0, 0, 0, 0, false);
    const cam = new CameraRig(new THREE.PerspectiveCamera(60, aspect, 0.12, 500), ph);
    cam.pitch = -0.12;
    let gone = 0;
    for (let i = 0; i < 180; i++) {
      if (thumb) cam.director.idle = 0;
      cam.update(1 / 60, pl);
      if (i > 60 && cam.heroAlpha < 0.99) gone++;
    }
    return { gone, turned: Math.abs(cam.yaw), arm: cam.boomNow, upTo: atmo.uLensFade.value.w, wide: atmo.uLensFade.value.z };
  };
  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('he is whole in the picture %s, and a view in the player\'s hand is not turned', async (_, aspect) => {
    const held = await stand(aspect, true);
    expect(held.gone).toBe(0);
    expect(held.arm).toBeGreaterThan(2);
    expect(held.turned).toBe(0);
    // (in Fitch's the wall at his back stood whole: the hole stopped 0.45 m short of him, and the wall was nearer)
    expect(held.upTo).toBe(1);
    expect(held.wide).toBeGreaterThan(0.4);
    // (left alone it turns along the wall, as it did)
    const free = await stand(aspect, false);
    expect(free.gone).toBe(0);
    expect(free.turned).toBeGreaterThan(0.3);
    expect(free.upTo).toBe(0);
  }, 60_000);
});

// Screens' first ten minutes: the first drag of a finger under the porch of Brasscap Halt took the lens up through the
// red roof, and the drifter was seen through a hole in it. The roof is there for the lens alone (dress.ts `awning`).
describe('under the roof of a porch', () => {
  const EDGE = 2.6;
  const roof = (z: number): number => 3.6 - ((3.6 - 2.85) * z) / 2.95;
  const look = async (aspect: number, yaw: number, pitch: number, thumb: boolean) => {
    const ph = await Physics.create();
    ph.addBox(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(60, 0.5, 60));
    // (the house behind him, and its porch out over his head)
    ph.addBox(new THREE.Vector3(0, 3, -3.2), new THREE.Vector3(6, 3, 3.2));
    new Dresser(ph, { heightAt: () => 0 }).awning(0, 0, 0, 0, [-6, 6, roof(0)], [-6, 6, roof(2.95)], 2.95);
    ph.step();
    const pl = new Player(ph, new THREE.Scene());
    pl.teleport(0, 0, 1.3, yaw, false);
    const lens = new THREE.PerspectiveCamera(60, aspect, 0.12, 500);
    const cam = new CameraRig(lens, ph);
    cam.yaw = yaw;
    let over = 0;
    for (let i = 0; i < 240; i++) {
      if (thumb) {
        cam.director.idle = 0;
        cam.yaw = yaw;
      }
      cam.pitch = pitch;
      cam.update(1 / 60, pl);
      const e = lens.position;
      if (e.z > 0 && e.z < EDGE && Math.abs(e.x) < 5.5 && e.y > roof(e.z)) over++;
    }
    lens.updateMatrixWorld(true);
    return { over, arm: cam.boomNow, off: Math.abs(new THREE.Vector3(0, 1.1, 1.3).project(lens).x) };
  };
  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('the lens stays under it with him, on an arm worth the name %s', async (_, aspect) => {
    for (const thumb of [true, false])
      for (const yaw of [0, 0.6, 1.57, 2.4, 3.14])
        for (const pitch of [-0.12, -0.35, -0.55]) {
          const at = `heading ${yaw}, pitch ${pitch}, ${thumb ? 'steered' : 'left alone'}`;
          const l = await look(aspect, yaw, pitch, thumb);
          expect(l.over, at).toBe(0);
          // (looking steeply down toward the low eaves there is no more than that)
          expect(l.arm, at).toBeGreaterThan(1.5);
          expect(l.off, at).toBeLessThan(0.6);
        }
  }, 120_000);
});

// Mare's pictures of the canyon wyrm: 1.4 m through the neck and 4.5 m tall, and the arm went round it as round a man.
describe('a foe as big as a wyrm', () => {
  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('its neck does not stand between the lens and the drifter %s, wherever it comes up', async (_, aspect) => {
    const ph = await Physics.create();
    ph.addBox(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(60, 0.5, 60));
    ph.step();
    const pl = new Player(ph, new THREE.Scene());
    const big = 1.6; // (data/enemies.ts, canyon_wyrm)
    const c = buildCreature('canyon_wyrm') as Wyrm;
    c.root.scale.setScalar(big);
    c.sunk = 0;
    for (let i = 0; i < 180; i++) c.update(1 / 60);
    const neck = Array.from({ length: 12 }, () => new THREE.Vector3());
    const bad: string[] = [];
    // (swung as for a man, the neck was before him when it came up straight at his back: 3 of these on a phone, 4 on a desktop)
    for (const dist of [2, 3, 3.5, 4.5, 6])
      for (let k = 0; k < 24; k++) {
        const b = (k / 24) * Math.PI * 2 + 0.05;
        const foe = { x: Math.sin(b) * dist, y: 0, z: Math.cos(b) * dist };
        c.root.position.set(foe.x, 0, foe.z);
        c.root.rotation.y = b + Math.PI;
        c.root.updateMatrixWorld(true);
        neck.forEach((p, i) => c.rig.bones[i]!.getWorldPosition(p));
        const lens = new THREE.PerspectiveCamera(60, aspect, 0.12, 500);
        const cam = new CameraRig(lens, ph);
        const { back, up } = frameFor(c.height * big, c.radius * big, dist);
        cam.pitch = -0.12;
        cam.director.ask('fight', { rank: 'fight', arm: 4.3 + back, lift: up, second: foe, tall: c.height * big, broad: c.radius * big });
        pl.teleport(0, 0, 0, 0, false);
        for (let i = 0; i < 150; i++) cam.update(1 / 60, pl);
        // (his chest and his head, against the neck from bone to bone)
        const at = lens.position;
        const hid = [1.2, 1.6].filter((y) =>
          neck.some((p, i) => i > 0 && segSegDist([at.x, at.y, at.z, 0, y, 0], [neck[i - 1]!.x, neck[i - 1]!.y, neck[i - 1]!.z, p.x, p.y, p.z]) < 0.34 * big),
        );
        if (hid.length) bad.push(`${dist} m off at ${b.toFixed(2)}: lens ${at.toArray().map((v) => v.toFixed(1))}`);
      }
    expect(bad).toEqual([]);
  }, 120_000);
});

// Train's pictures of the opening: on the roof of a coach the whole roof round the drifter was taken out of the picture,
// and he hung in the air over the seats. (Drawn, and with the old rule beside it: tools/ground/boots.mjs.)
describe('what he stands on stays in the picture', () => {
  /** How far over the plane that is kept the point (x, y, z) lies, metres; over KNEE it may fade. */
  const over = (x: number, y: number, z: number): number => {
    const f = atmo.uLensFoot.value;
    return y - (f.x * x + f.y * z + f.z);
  };
  const stand = async (build: (ph: Physics) => void, at: [number, number, number]) => {
    const ph = await Physics.create();
    build(ph);
    ph.step();
    const pl = new Player(ph, new THREE.Scene());
    pl.teleport(at[0], at[1], at[2], 0, false);
    pl.grounded = true;
    const cam = new CameraRig(new THREE.PerspectiveCamera(60, 402 / 874, 0.12, 500), ph);
    for (let i = 0; i < 20; i++) cam.update(1 / 60, pl);
    return cam;
  };
  const tilted = (pitch: number) => (ph: Physics): void => {
    ph.addBox(new THREE.Vector3(0, 10, 0), new THREE.Vector3(20, 0.05, 20), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.atan(pitch)));
  };
  /** The top of that box over z. */
  const top = (pitch: number, z: number): number => 10 + 0.05 / Math.cos(Math.atan(pitch)) - pitch * z;

  it('a flat roof: all of it, however far from him, and a wall on it may fade', async () => {
    await stand(tilted(0), [3, 10.05, 4]);
    for (const [x, z] of [[3, 4], [3, -1], [9, 4]]) expect(over(x!, 10.05, z!)).toBeCloseTo(0, 2);
    expect(over(3, 11.2, 2)).toBeGreaterThan(KNEE + 0.15);
  });

  it("a pitched one, as steep as Main Street's, from ridge to eaves", async () => {
    for (const pitch of [0.2, 0.39, -0.39]) {
      await stand(tilted(pitch), [3, top(pitch, 4), 4]);
      for (const z of [-2, 1, 4, 7]) expect(Math.abs(over(3, top(pitch, z), z)), `pitch ${pitch}, z ${z}`).toBeLessThan(KNEE * 0.6);
    }
  });

  it('in a scene, the floor the lens looks along: the platform under the eleven lamps, on either screen', async () => {
    const boards = 1.18; // (sets/count.ts: 1.15 and a little)
    const four = getScene('count')!.shots.find((s) => s.t === COUNT.four)!;
    for (const laid of [four.laid!, { ...four.laid!, ...four.tall?.laid }])
      for (const [from, look] of [[laid.from, laid.look], [laid.to ?? laid.from, laid.lookTo ?? laid.look]] as const) {
        const cam = await stand(tilted(0), [3, 10.05, 4]);
        const v = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2]);
        cam.director.ask('scene', { rank: 'scene', from: v(from), subject: v(look), fixed: true, whole: true });
        const pl = new Player(await Physics.create(), new THREE.Scene());
        for (let i = 0; i < 3; i++) cam.update(1 / 60, pl);
        for (const z of [-1, -3, -6]) expect(over(-4, boards, z)).toBeLessThan(KNEE);
      }
  });

  it('a wall at his side does not tilt it', async () => {
    await stand((ph) => {
      tilted(0)(ph);
      ph.addBox(new THREE.Vector3(3.9, 12, 4), new THREE.Vector3(0.4, 2, 3));
    }, [3, 10.05, 4]);
    expect(over(3, 10.05, 0)).toBeCloseTo(0, 2);
    expect(over(3.5, 11.2, 4)).toBeGreaterThan(KNEE + 0.15);
  });
});

// Screens' first ten minutes: up from the flat car onto a boxcar his head goes into the end of it, and the arm that
// started in there had no length: for a fifth of a second and more there was no drifter in the picture.
describe('climbing the end of a car', () => {
  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('the lens stays behind him while his head is in the wall %s', async (_, aspect) => {
    const ph = await Physics.create();
    ph.addBox(new THREE.Vector3(0, 0.6, -4), new THREE.Vector3(1.4, 0.6, 4), undefined, GROUPS_PLATFORM);
    // (the boxcar: its end is at z 0.6, its roof 4.06 up)
    ph.addBox(new THREE.Vector3(0, 2.63, 5.6), new THREE.Vector3(1.4, 1.43, 5), undefined, GROUPS_PLATFORM);
    ph.step();
    const pl = new Player(ph, new THREE.Scene());
    const lens = new THREE.PerspectiveCamera(60, aspect, 0.12, 500);
    const cam = new CameraRig(lens, ph);
    cam.pitch = -0.2;
    pl.teleport(0, 1.2, -0.1, 0, false);
    pl.grounded = true;
    for (let i = 0; i < 90; i++) cam.update(1 / 60, pl);
    expect(cam.boomNow).toBeGreaterThan(3.5);
    pl.mode = 'leap';
    pl.grounded = false;
    // (the way his boots went, as it was traced in the game: metres up, metres along)
    let was = lens.position.clone();
    const way = [[1.64, 0.1], [2.23, 0.4], [2.59, 0.35], [2.93, 0.45], [3.23, 0.5], [3.51, 0.55], [3.76, 0.6], [4.06, 0.9]] as const;
    for (const [y, z] of way)
      for (let k = 0; k < 3; k++) {
        pl.pos.set(0, y, z);
        cam.update(1 / 60, pl);
        const at = `boots at ${y}, ${z}`;
        expect(cam.boomNow, at).toBeGreaterThan(1.5);
        // (nor is it in the car itself)
        expect(lens.position.z > 0.6 && lens.position.y < 4.06, at).toBe(false);
        // (and it never goes along by more than a step: he goes 0.4 m at most here)
        expect(Math.abs(lens.position.z - was.z), at).toBeLessThan(0.35);
        was = lens.position.clone();
      }
  });
});
