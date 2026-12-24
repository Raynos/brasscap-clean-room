// The director with a real physics world and a bare rig: ranks, leaving no
// trace, the thumb, and set shots that find a clear spot or fade what is in the way.
import * as THREE from 'three';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Physics } from '../physics/physics';
import { atmo } from '../render/atmosphere';
import { BASE, Director } from './director';
import { covers } from './director-logic';
import { DrawnNear } from './drawn';
import { talkShot } from './rpg/logic';

const DT = 1 / 60;
let ph: Physics;
let cam: THREE.PerspectiveCamera;
let rig: { yaw: number; pitch: number };
let d: Director;
let world: THREE.Group;

const wall = (x: number, y: number, z: number, w: number, h: number, t: number) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), new THREE.MeshBasicMaterial());
  m.position.set(x, y, z);
  world.add(m);
};
const built = () => {
  world.updateMatrixWorld(true);
  d.drawn = new DrawnNear();
  d.drawn.add(world, () => true);
};
const run = (secs: number) => {
  let p = null;
  for (let t = 0; t < secs; t += DT) {
    p = d.setShot(DT);
    d.fades(DT);
  }
  return p;
};
const face = { x: 0, y: 1.6, z: 0 };

beforeAll(async () => {
  ph = await Physics.create();
});
beforeEach(() => {
  cam = new THREE.PerspectiveCamera(60, 1.6, 0.05, 500);
  rig = { yaw: 0, pitch: 0 };
  d = new Director(rig, ph, cam);
  d.hero = { x: 0, y: 0, z: 2 };
  world = new THREE.Group();
});

describe('asking', () => {
  it('each part of the arm comes from the highest that names it, and nobody leaves a trace', () => {
    d.ask('horse', { rank: 'ride', arm: 6 });
    d.ask('queen', { rank: 'boss', arm: 8.4, lift: 1.5 });
    expect([d.top, d.arm, d.lift]).toEqual(['boss', 8.4, 1.5]);
    // the horse gets off first: the old "boom before me" put the wrong one back here
    d.drop('horse');
    expect(d.arm).toBe(8.4);
    d.drop('queen');
    expect([d.top, d.arm, d.lift]).toEqual(['play', BASE.arm, BASE.lift]);
  });

  it('a talk waits behind a scene, and death before both of them but the scene', () => {
    d.ask('talk', { rank: 'talk', subject: face });
    d.ask('intro', { rank: 'scene', from: { x: 5, y: 2, z: 5 }, subject: face });
    expect(d.setShot(DT)!.from.x).toBe(5);
    d.drop('intro');
    expect(d.setShot(DT)!.from.x).toBeLessThan(3);
    d.dead = true;
    expect(d.setShot(DT)).toBeNull();
    expect(d.top).toBe('death');
  });
});

describe('the thumb', () => {
  it('stops the view being turned for him at once', () => {
    d.idle = 5;
    d.follow('ride', 1, 4, 0.1);
    expect(rig.yaw).toBeGreaterThan(0.2);
    const y = rig.yaw;
    d.thumb(DT, 0.01, 0);
    d.follow('ride', 1, 4, 0.1);
    expect(rig.yaw).toBe(y);
  });

  it('ends a view he is only being shown, and leans a talk', () => {
    d.ask('vista', { rank: 'play', from: { x: 1, y: 1, z: 1 }, subject: face, yields: true });
    d.setShot(DT);
    expect(d.thumb(DT, 0.01, 0)).toBe(false);
    expect(d.setShot(DT)).toBeNull();
    d.ask('talk', { rank: 'talk', subject: face });
    const a = d.setShot(DT)!.from.clone();
    expect(d.thumb(DT, 0.3, 0)).toBe(true);
    const b = d.setShot(DT)!.from.clone();
    expect(b.distanceTo(a)).toBeGreaterThan(0.3);
    expect(b.distanceTo(d.setShot(DT)!.at)).toBeCloseTo(a.distanceTo(d.setShot(DT)!.at), 4);
    for (let t = 0; t < 4; t += DT) {
      d.thumb(DT, 0, 0);
      d.setShot(DT);
    }
    expect(d.setShot(DT)!.from.distanceTo(a)).toBeLessThan(0.01);
  });

  it('is not pulled against by the gun', () => {
    d.assist(0.02, 0, 0.05, 0); // (looking right turns the yaw down)
    expect(rig.yaw).toBe(0);
    d.assist(-0.02, 0, 0.05, 0);
    expect(rig.yaw).toBeCloseTo(-0.02, 9);
  });
});

describe('a set shot', () => {
  it('finds nothing in the way where there is nothing', () => {
    wall(50, 1, 50, 1, 1, 1);
    built();
    for (let i = 0; i < 40; i++) {
      d.look(new THREE.Vector3(Math.sin(i) * (2 + i * 0.1), 1.7, Math.cos(i) * (2 + i * 0.1)), new THREE.Vector3(0, 1.6, 0), 50, [face]);
      expect(d.seen.sight).toBe(1);
    }
  });

  it('says the same of a picture it has already judged as of a fresh one', () => {
    wall(0.6, 1.5, 0.9, 0.5, 3, 0.1);
    wall(-0.9, 1.5, 1.4, 0.8, 1, 0.1);
    built();
    const eye = new THREE.Vector3(0, 1.6, 2);
    const at = new THREE.Vector3(0, 1.5, 0);
    const spot = (z: number) => eye.setZ(z);
    for (const z of [2.95, 2.8, 2.6, 2.4, 2.2, 2.05]) {
      const first = { ...d.look(spot(z), at, 60, [face], false) };
      const again = { ...d.look(eye, at, 60, [face], false) };
      const whole = { ...d.look(eye, at, 60, [face]) };
      expect(first, `${z}`).toEqual(whole);
      expect(again).toEqual(whole);
    }
    expect(d.seen.soon).toBeGreaterThan(0);
  });

  it('goes over the other shoulder when a post hides the face', () => {
    built();
    d.ask('talk', { rank: 'talk', subject: face, dist: 2 });
    const was = d.setShot(DT)!.from.clone();
    d.drop('talk');
    d.setShot(DT);
    wall(was.x * 0.5, 1.5, was.z * 0.5, 0.3, 3, 0.3);
    built();
    d.ask('talk', { rank: 'talk', subject: face, dist: 2 });
    const now = d.setShot(DT)!.from;
    expect(Math.sign(now.x)).toBe(-Math.sign(was.x));
    expect(d.seen.sight).toBe(1);
  });

  it('fades what is in the way when there is nowhere better, and lets it come back', () => {
    // a tent round the speaker, a hand from every place the lens could stand
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6, 0.05), new THREE.MeshBasicMaterial());
      m.position.set(Math.sin(a), 1.5, Math.cos(a));
      m.rotation.y = a;
      world.add(m);
    }
    built();
    d.ask('talk', { rank: 'talk', subject: face, dist: 2 });
    run(0.5);
    expect(d.seen.sight).toBeLessThan(1);
    expect(atmo.uLensFade.value.y).toBe(1);
    d.drawn = null;
    run(1);
    expect(atmo.uLensFade.value.y).toBe(0);
  });

  describe('a talk', () => {
    const talk = (z: number) => {
      d.hero = { x: 0, y: 0, z };
      d.ask('talk', talkShot({ pos: { x: 0, y: 0, z: 0 } }, d.hero, { x: 0, y: 0, z: 0 }));
    };
    /** Does the drifter, where he is in the picture at all, stand before the face? */
    const hidden = (p: { from: THREE.Vector3; alone?: boolean }) => {
      const far = p.from.distanceTo(new THREE.Vector3(0, 1.6, 0));
      return !p.alone && covers(d.hero, p.from, -p.from.x / far, (1.6 - p.from.y) / far, -p.from.z / far, far - 0.1);
    };

    it.each([402 / 874, 16 / 9])('is a picture of whoever speaks, however near the drifter stands (%f)', (aspect) => {
      cam.aspect = aspect;
      built();
      for (let z = 0.5; z < 5; z += 0.07) {
        talk(z);
        expect(hidden(d.setShot(DT)!), `${z}`).toBe(false);
        d.drop('talk');
        d.setShot(DT);
      }
    });

    it('takes the drifter out of the picture, not the speaker, where walls leave no other place', () => {
      // an alley no wider than the two of them
      wall(-0.75, 1.5, 0, 0.1, 6, 12);
      wall(0.75, 1.5, 0, 0.1, 6, 12);
      built();
      talk(0.7);
      const p = run(0.3)!;
      expect(d.seen.sight).toBe(1);
      expect(Math.abs(p.from.x)).toBeLessThan(0.7);
      expect(hidden(p)).toBe(false);
    });

    it.each([-1, 1])('puts a post beside the bench out at the edge (%i)', (side) => {
      cam.aspect = 16 / 9;
      d.hero = { x: 0, y: 0, z: 4 };
      const at = { x: 0, y: 0, z: 0 };
      const shot = talkShot({ pos: { x: 0, y: 0, z: 0 }, yaw: 0, low: true }, d.hero, at);
      built();
      d.ask('talk', shot);
      const p = d.setShot(DT)!;
      const [f, eye] = [p.at.clone().sub(p.from).setY(0).normalize(), p.from.clone()];
      // (as near as the one who sits, a third of the way out from the middle)
      const post = new THREE.Vector3(eye.x + f.x * 1.45 - f.z * 0.42 * side, 1.5, eye.z + f.z * 1.45 + f.x * 0.42 * side);
      wall(post.x, 1.5, post.z, 0.2, 4, 0.2);
      built();
      d.drop('talk');
      d.setShot(DT);
      d.ask('talk', shot);
      const q = d.setShot(DT)!;
      cam.position.copy(q.from);
      cam.fov = q.fov;
      cam.lookAt(q.at);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      expect(q.from.distanceTo(eye)).toBeLessThan(0.01);
      expect(Math.abs(post.project(cam).x)).toBeGreaterThan(0.85);
      expect(Math.abs(new THREE.Vector3(0, 1.1, 0).project(cam).x)).toBeLessThan(0.6);
    });

    it('nor does a thumb bring the drifter before the face, or make them come and go', () => {
      built();
      for (let z = 0.6; z < 4; z += 0.2) {
        talk(z);
        const first = d.setShot(DT)!.alone;
        const from = d.setShot(DT)!.from.clone();
        let moved = 0;
        for (let i = 0; i < 90; i++) {
          d.thumb(DT, i % 60 < 30 ? 0.05 : -0.05, i % 40 < 20 ? 0.02 : -0.02);
          const p = d.setShot(DT)!;
          expect(hidden(p), `${z}`).toBe(false);
          expect(p.alone, `${z}`).toBe(first);
          moved = Math.max(moved, p.from.distanceTo(from));
        }
        // (it still leans)
        expect(moved, `${z}`).toBeGreaterThan(0.2);
        d.drop('talk');
        d.setShot(DT);
      }
    });
  });

  it('a shot laid out by hand moves as it was drawn', () => {
    wall(0, 1.5, 2, 4, 3, 0.2);
    built();
    d.ask('crane', { rank: 'scene', from: { x: 0, y: 1.6, z: 4 }, subject: face, fixed: true });
    expect(run(1)!.from.z).toBe(4);
    expect(atmo.uLensFade.value.y).toBe(1);
  });
});
