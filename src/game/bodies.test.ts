// Who fades for the camera: only what stands between the lens and the drifter.
import { Group, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Physics } from '../physics/physics';
import { BodyLens } from './bodies';
import { CameraRig } from './camera';
import { Director } from './director';
import type { Shot } from './director-logic';
import { Player } from './player';

/** The drifter at the middle, the lens four metres behind his shoulder, and one body at (x, z); what it comes to in a second. */
function seen(x: number, z: number, o: { foe?: { brain: string; aggro: boolean }; how?: 'arm' | 'off'; keep?: { x: number; y: number; z: number }[] } = {}): number {
  const scene = new Scene();
  const root = new Group();
  scene.add(root);
  const mat = Object.assign(new MeshBasicMaterial(), { uniforms: { uOpacity: { value: 1 } } });
  const pos = new Vector3(x, 0, z);
  const mob = { body: { root, materials: [mat], head: (v: Vector3) => v.set(x, 1.7, z) }, wpos: pos, height: 1.8, radius: 0.35, aggro: o.foe?.aggro, def: { brain: o.foe?.brain } };
  const folk = { human: { root, material: mat }, pos };
  const g = {
    frames: 1,
    mobs: { list: o.foe ? [mob] : [] },
    physics: { people: new Set(), veils: new Set(), world: { forEachCollider: () => undefined } },
    rpg: o.foe ? null : { npcs: { list: [folk] }, town: { folk: [], drifters: [] } },
  };
  const lens = new BodyLens(g as never);
  for (let i = 0; i < 60; i++) {
    g.frames++;
    lens.update(1 / 60, new Vector3(0, 1.7, -4), new Vector3(0, 0.95, 0), new Vector3(0, 1.65, 0), o.how ?? 'arm', o.keep ?? null);
  }
  return mat.uniforms.uOpacity.value;
}

describe('who fades for the camera', () => {
  it('one who stands between the lens and the drifter', () => {
    expect(seen(0, -2)).toBeCloseTo(0.5);
  });

  // (at the Bend and at Gate Rock guards 8 and 9 m off were half glass, on the line to what the picture was of)
  it.each([1, 4, 4.5])('never one further off than he is, %s m past him, though the picture is of something beyond', (z) => {
    expect(seen(0, z)).toBe(1);
    expect(seen(0, z, { keep: [{ x: 0, y: 1.2, z: 9 }] })).toBe(1);
    expect(seen(0, z, { foe: { brain: 'gunner', aggro: true }, keep: [{ x: 0, y: 1.2, z: 9 }] })).toBe(1);
  });

  it('never a foe who can shoot at him, but one who only stands in the way', () => {
    for (const brain of ['gunner', 'thrower', 'rider', 'boss']) expect(seen(0, -2, { foe: { brain, aggro: true } }), brain).toBe(1);
    expect(seen(0, -2, { foe: { brain: 'melee', aggro: true } })).toBeCloseTo(0.5);
    expect(seen(0, -2, { foe: { brain: 'gunner', aggro: false } })).toBeCloseTo(0.5);
  });

  it('nobody when the shot says so', () => {
    expect(seen(0, -2, { how: 'off' })).toBe(1);
  });
});

describe('in a scene', () => {
  it('nobody fades but by its own word; in a talk they do', async () => {
    const ph = await Physics.create();
    ph.addBox(new Vector3(0, -0.5, 0), new Vector3(30, 0.5, 30));
    ph.step();
    const pl = new Player(ph, new Scene());
    pl.teleport(0, 0, 0, 0, false);
    const how = (shot: Omit<Shot, 'subject' | 'from'>): string => {
      const cam = new CameraRig(new PerspectiveCamera(50, 0.46, 0.12, 100), ph);
      let got = '';
      cam.bodies = { fight: null, between: () => false, update: (...a: unknown[]) => void (got = a[4] as string) } as never;
      cam.director.ask('test', { ...shot, from: { x: 1, y: 1.7, z: 5 }, subject: { x: 0, y: 1.5, z: 1 }, fixed: true });
      for (let i = 0; i < 10; i++) cam.update(1 / 60, pl);
      return got;
    };
    expect(how({ rank: 'scene' })).toBe('off');
    expect(how({ rank: 'scene', thin: true })).toBe('arm');
    expect(how({ rank: 'talk' })).toBe('arm');
  });
});

describe('an animal and a talk', () => {
  // (Walt's thanks on the Lazy K porch: the line was spoken over a frame full of a red steer)
  const speaker = { x: 0, y: 1.5, z: 0 };
  const him = { x: 0, y: 0, z: 1.7 };
  const talk = async (stock: object[], horse: object | null = null) => {
    const ph = await Physics.create();
    ph.addBox(new Vector3(0, -0.5, 0), new Vector3(30, 0.5, 30));
    ph.step();
    const d = new Director({ yaw: 0, pitch: 0 }, ph, new PerspectiveCamera(34, 1.6, 0.05, 100));
    const g = { frames: 1, mobs: { list: [] }, rpg: null, physics: ph, world: { dresser: { stock } }, horse };
    const lens = new BodyLens(g as never);
    d.people = lens;
    d.hero = him;
    d.ask('talk', { rank: 'talk', subject: speaker, toward: him, dist: 1.9, height: 0.1, side: 0.2, aimTall: -0.23, fov: 34, fovTall: 54 });
    const pose = d.setShot(1 / 60)!;
    return { eye: pose.from.clone(), clear: !lens.beasts(pose.from, speaker) };
  };
  it('the lens steps round it, wherever one can stand', async () => {
    const ph = await Physics.create();
    const probe = new BodyLens({ frames: 1, mobs: { list: [] }, rpg: null, physics: ph, world: { dresser: { stock: [] } } } as never);
    const inWay = (st: object, eye: Vector3) => {
      (probe as unknown as { g: { world: { dresser: { stock: object[] } } } }).g.world.dresser.stock = [st];
      return probe.beasts(eye, speaker);
    };
    const bare = (await talk([])).eye;
    let met = 0;
    const left: string[] = [];
    for (let x = -3; x <= 3; x += 0.25) for (let z = -2; z <= 4; z += 0.25) for (let i = 0; i < 8; i++) {
      const yaw = (i * Math.PI) / 4;
      // (its middle line keeps a metre from the two of them: it stands in neither)
      const clear = [speaker, him].every((q) => {
        const t = Math.max(-0.75, Math.min(1.3, (q.x - x) * Math.sin(yaw) + (q.z - z) * Math.cos(yaw)));
        return Math.hypot(q.x - x - Math.sin(yaw) * t, q.z - z - Math.cos(yaw) * t) > 0.95;
      });
      const steer = { x, y: 0, z, yaw, scale: 1, pose: 'stand' };
      if (!clear || !inWay(steer, bare)) continue;
      met++;
      if (!(await talk([steer])).clear) left.push(`steer (${x}, ${z}) ${i * 45}`);
    }
    expect(met).toBeGreaterThan(80);
    expect(left).toEqual([]);
    // (and the mare, just got down from, at his back)
    expect((await talk([], { present: true, mounted: false, pos: { x: 0.9, y: 0, z: 3 }, yaw: 1.2 })).clear).toBe(true);
  }, 120_000);

  it('one that is out of the way changes nothing', async () => {
    const bare = (await talk([])).eye;
    expect((await talk([{ x: 5, y: 0, z: 1, yaw: 0, scale: 1, pose: 'graze' }])).eye.distanceTo(bare)).toBe(0);
  });
});
