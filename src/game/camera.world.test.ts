// "Near surface over 15% of the frame: 0" (docs/V3-MASTER-PLAN.md section 4),
// by what is drawn. Needs the bake. (That faded things are really gone from
// the picture is checked on a drawn one: tools/ground/lens.mjs.) The limits are an hour because on a machine shared
// by ten a limit only threw the answer away: nothing here can hang.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { checkSpot } from '../physics/open-ground';
import { Physics } from '../physics/physics';
import { hasBake, headlessWorld } from '../world/headless.node';
import { buildWorld } from '../world/world';
import type { World } from '../world/world-view';
import { BodyLens } from './bodies';
import { CameraRig } from './camera';
import { built, DrawnNear } from './drawn';
import { STAGE_PLACES, type Stage, type StagePlace } from './data/town-stages';
import { lensRuns, STAGED, TIGHT, type LensWorld } from './lensruns.node';
import { Player } from './player';

describe.skipIf(!hasBake())('the camera in tight places', () => {
  let w: LensWorld;
  let pl: Player;
  let world: World;
  /** The town as the story has it: with no stage set, all four of them stand in the street at once. */
  const stage = (n: Stage): void => {
    for (const p of Object.keys(STAGE_PLACES) as StagePlace[]) world.stage(p, n, w.physics);
    w.drawn.recut();
    w.physics.step();
  };
  beforeAll(async () => {
    const h = await headlessWorld();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    world = buildWorld({ heightAt: h.heightAt, setRoadMask() {}, skyAt: () => 1 } as never, await Physics.create(), () => {});
    vi.restoreAllMocks();
    world.group.updateMatrixWorld(true);
    const drawn = new DrawnNear();
    drawn.add(world.group, built);
    w = { physics: h.physics, heightAt: h.heightAt, group: world.group, drawn };
    stage(1);
    pl = new Player(h.physics, new THREE.Scene());
  }, 900_000);

  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('nothing fills the lens %s, and the drifter is in sight', (_, aspect) => {
    const r = lensRuns(w, pl, aspect);
    expect(r.frames).toBeGreaterThan(2000);
    // nothing built, ever. Of rock, which cannot fade, 3 frames in 2400 on a phone (22% at worst) and
    // none on a desktop, 2026-12-22: known, and may not grow. Before the director: 56 and 46, the worst the whole picture.
    expect(r.filled - r.rock, r.bad.join('\n')).toBe(0);
    expect(r.rock, r.bad.join('\n')).toBeLessThanOrEqual(3);
    expect(r.worst).toBeLessThan(0.25);
    // (a post going by hides him for the few frames it takes to fade; before the director, up to 1.65 s)
    expect(r.longest, r.lost).toBeLessThan(0.1);
  }, 3_600_000);

  it.each(([2, 3, 4] as const).flatMap((n) => [[n, 'on a phone', 402 / 874], [n, 'on a desktop', 1440 / 900]] as const))('nor does anything Main Street has at stage %i, %s', (n, _, aspect) => {
    stage(n);
    const r = lensRuns(w, pl, aspect, TIGHT.filter(([name]) => name === 'Main Street'));
    stage(1);
    expect(r.frames).toBeGreaterThan(400);
    expect(r.filled, r.bad.join('\n')).toBe(0);
    expect(r.longest, r.lost).toBeLessThan(0.1);
  }, 3_600_000);

  it.each(([1, 2, 3, 4] as const).flatMap((n) => [[n, 'on a phone', 402 / 874], [n, 'on a desktop', 1440 / 900]] as const))('nor at the Halt or on Boot Hill at stage %i, %s', (n, _, aspect) => {
    stage(n);
    const r = lensRuns(w, pl, aspect, STAGED);
    stage(1);
    expect(r.frames).toBeGreaterThan(400);
    // (one look in passing under the undertaker's eaves on a desktop, 15% of the picture and fading, at every stage alike)
    expect(r.filled - r.rock, r.bad.join('\n')).toBeLessThanOrEqual(1);
    expect(r.worst).toBeLessThan(0.25);
    expect(r.longest, r.lost).toBeLessThan(0.1);
  }, 3_600_000);

  // The Judge's first round: vultures hovering over the top edge of the picture (28 of 56 looks on a phone, 39 of
  // 56 on a desktop) and a gunman under the ledge at the rim camp (22 of 56), with the thumb left alone.
  /** The share of set-ups in which he and the foe are both in the picture after two seconds, and no rock before the foe. */
  const both = (aspect: number, cases: { x: number; y: number; z: number; fx: number; fy: number; fz: number; tall: number }[]): { share: number; bad: string[] } => {
    const bad: string[] = [];
    const v = new THREE.Vector3();
    for (const c of cases)
      for (const off of [0.25, -0.35]) {
        const cam3 = new THREE.PerspectiveCamera(60, aspect, 0.12, 500);
        const cam = new CameraRig(cam3, w.physics);
        cam.director.drawn = w.drawn;
        w.physics.ensureTerrain({ x: c.x, y: c.y, z: c.z });
        w.physics.ensureTerrain({ x: c.fx, y: c.fy, z: c.fz });
        w.physics.step();
        const yaw = Math.atan2(c.fx - c.x, c.fz - c.z) + off;
        pl.teleport(c.x, c.y + 0.05, c.z, yaw, true);
        cam.yaw = yaw;
        cam.pitch = -0.12;
        cam.director.ask('fight', { rank: 'fight', arm: 4.3, lift: 0, second: { x: c.fx, y: c.fy, z: c.fz }, tall: c.tall });
        for (let i = 0; i < 120; i++) cam.update(1 / 60, pl);
        cam3.updateMatrixWorld(true);
        const inside = (x: number, y: number, z: number) => {
          v.set(x, y, z).project(cam3);
          return v.z < 1 && Math.abs(v.x) < 0.98 && v.y < 0.92 && v.y > -0.85;
        };
        const him = inside(pl.pos.x, pl.pos.y + 1.2, pl.pos.z);
        const foe = [0.35, 0.8].some((k) => inside(c.fx, c.fy + c.tall * k, c.fz) && !w.physics.rockBetween(cam3.position, c.fx, c.fy + c.tall * k, c.fz));
        if (!him || !foe) bad.push(`${c.x.toFixed(1)}, ${c.z.toFixed(1)} foe ${(c.fx - c.x).toFixed(1)}, ${(c.fy - c.y).toFixed(1)}, ${(c.fz - c.z).toFixed(1)} off ${off}: ${him ? '' : 'he '}${foe ? '' : 'the foe '}out; he stands ${(pl.pos.x - c.x).toFixed(1)}, ${(pl.pos.y - c.y).toFixed(1)}, ${(pl.pos.z - c.z).toFixed(1)} off, lens ${(cam3.position.x - pl.pos.x).toFixed(1)}, ${(cam3.position.y - pl.pos.y).toFixed(1)}, ${(cam3.position.z - pl.pos.z).toFixed(1)}, foe at ${v.set(c.fx, c.fy + 0.9, c.fz).project(cam3).x.toFixed(2)}, ${v.y.toFixed(2)}${w.physics.rockBetween(cam3.position, c.fx, c.fy + 1.4, c.fz) ? ' behind rock' : ''}, he at ${v.set(pl.pos.x, pl.pos.y + 1.2, pl.pos.z).project(cam3).x.toFixed(2)}, ${v.y.toFixed(2)}`);
      }
    return { share: 1 - bad.length / (cases.length * 2), bad };
  };
  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('a foe overhead is in the picture with him %s', (_, aspect) => {
    const cases = [];
    for (const d of [0.8, 1.6, 2.5, 4])
      for (const up of [2.2, 3.2, 4.5])
        for (const a of [0.4, 2.5, 4.6]) {
          const y = w.heightAt(300, 60);
          cases.push({ x: 300, y, z: 60, fx: 300 + Math.sin(a) * d, fy: y + up, fz: 60 + Math.cos(a) * d, tall: 1 });
        }
    const r = both(aspect, cases);
    expect(r.share, r.bad.join('\n')).toBeGreaterThanOrEqual(0.95);
  }, 3_600_000);
  it.each([
    ['on a phone', 402 / 874],
    ['on a desktop', 1440 / 900],
  ])('and one below the ledge he stands on %s, as far as a lens at his back can', (_, aspect) => {
    // two sorts: the way over his hat to the foe is open, or the lip of the ledge is in it. (Left out, as they were at
    // first, the second made this a test of nothing: 0 of 60 looks, and it passed.)
    const open: { x: number; y: number; z: number; fx: number; fy: number; fz: number; tall: number }[] = [];
    const lip: typeof open = [];
    // round the rim camp: spots 2 to 7 m from another and 1.5 to 7 m over it
    for (let x = 366; x <= 414; x += 0.35)
      for (let z = 40; z <= 88; z += 0.35)
        for (let k = 0; k < 8; k++) {
          const d = 2 + ((k * 3 + Math.round(x + z)) % 6);
          const fx = x + Math.sin(k * 0.785) * d;
          const fz = z + Math.cos(k * 0.785) * d;
          const hy = w.heightAt(x, z);
          const hfy = w.heightAt(fx, fz);
          if (!(hy - hfy > 0.5 && hy - hfy < 8)) continue;
          // (where a body can stand: not the tip of a spire, nor a crack in the wall; and on the solid ground, which
          // at the carved edges here is up to 1.1 m under heightAt)
          const probe = { physics: w.physics, heightAt: w.heightAt };
          const his = checkSpot(probe, x, hy, z);
          const foes = checkSpot(probe, fx, hfy, fz);
          if (!his.ok || !foes.ok) continue;
          const y = his.y;
          const fy = foes.y;
          if (!(y - fy > 1.5 && y - fy < 7)) continue;
          (w.physics.rockBetween(new THREE.Vector3(x, y + 2.6, z), fx, fy + 1.7, fz) ? lip : open).push({ x, y, z, fx, fy, fz, tall: 1.8 });
        }
    const some = (list: typeof open) => list.filter((_, i) => i % Math.ceil(list.length / 24) === 0);
    expect(Math.min(open.length, lip.length)).toBeGreaterThanOrEqual(20);
    const clear = both(aspect, some(open));
    expect(clear.share, clear.bad.join('\n')).toBeGreaterThanOrEqual(0.95);
    // (tight under a lip 4 m ahead he is seen only from out over the drop, looking back at the drifter: 26 of the 60
    // set-ups. The view is not swung right round for that, the stick would turn under the thumb: ui/lip.ts marks him)
    const under = both(aspect, some(lip));
    expect(under.share, under.bad.join('\n')).toBeGreaterThanOrEqual(0.5);
  }, 3_600_000);

  // The dark slab of blind review 4: guns out, wide phone, and a cutthroat leaning into his blow with his hat
  // against the eye. Rock and walls are not judged in first person (a wall in his face is a wall), people are.
  it('with the guns out, a foe at arm\'s length does not fill the picture', () => {
    const share = (gap: number, lean: number, fade: boolean): number => {
      const cam3 = new THREE.PerspectiveCamera(56, 874 / 402, 0.12, 500);
      const cam = new CameraRig(cam3, w.physics);
      pl.teleport(300, w.heightAt(300, 60) + 0.1, 60, 0, true);
      const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }) as THREE.MeshBasicMaterial & { uniforms: Record<string, { value: number }> };
      mat.uniforms = { uOpacity: { value: 1 } };
      const root = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1), mat);
      body.position.y = 0.75;
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05), mat);
      const scene = new THREE.Scene();
      root.add(body, hat);
      scene.add(root);
      const a = 0.45;
      const at = new THREE.Vector3(pl.pos.x + Math.sin(a) * gap, pl.pos.y, pl.pos.z + Math.cos(a) * gap);
      root.position.copy(at);
      hat.position.set(-Math.sin(a) * lean, 1.68, -Math.cos(a) * lean);
      root.updateMatrixWorld(true);
      const foe = { dead: false, burrowed: false, wpos: at, height: 1.8, radius: 0.3, body: { root, materials: [mat], head: (o: THREE.Vector3) => hat.getWorldPosition(o) } };
      if (fade) cam.bodies = new BodyLens({ physics: w.physics, mobs: { list: [foe] }, rpg: null } as never);
      cam.fp = cam.fpTarget = 1;
      cam.yaw = 0;
      cam.pitch = 0;
      for (let i = 0; i < 60; i++) cam.update(1 / 60, pl);
      cam3.updateMatrixWorld(true);
      const rc = new THREE.Raycaster();
      let near = 0;
      for (let i = 0; i < 16; i++)
        for (let j = 0; j < 9; j++) {
          rc.setFromCamera(new THREE.Vector2(((i + 0.5) / 16) * 2 - 1, ((j + 0.5) / 9) * 2 - 1), cam3);
          rc.far = 1;
          if (rc.intersectObject(root, true).length) near++;
        }
      return mat.uniforms.uOpacity!.value > 0.5 ? near / 144 : 0;
    };
    for (const [gap, lean] of [[0.72, 0], [0.72, 0.55], [0.9, 0.6]] as const) {
      expect(share(gap, lean, false), `${gap} m off, unfaded`).toBeGreaterThan(0.15);
      expect(share(gap, lean, true), `${gap} m off`).toBeLessThanOrEqual(0.15);
    }
  });
});
