// "Near surface over 15% of the frame: 0" (docs/V3-MASTER-PLAN.md section 4),
// by what is drawn. Needs the bake. (That faded things are really gone from
// the picture is checked on a drawn one: tools/ground/lens.mjs.)
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Physics } from '../physics/physics';
import { hasBake, headlessWorld } from '../world/headless.node';
import { buildWorld } from '../world/world';
import { BodyLens } from './bodies';
import { CameraRig } from './camera';
import { built, DrawnNear } from './drawn';
import { lensRuns, type LensWorld } from './lensruns.node';
import { Player } from './player';

describe.skipIf(!hasBake())('the camera in tight places', () => {
  let w: LensWorld;
  let pl: Player;
  beforeAll(async () => {
    const h = await headlessWorld();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const world = buildWorld({ heightAt: h.heightAt, setRoadMask() {}, skyAt: () => 1 } as never, await Physics.create(), () => {});
    vi.restoreAllMocks();
    world.group.updateMatrixWorld(true);
    const drawn = new DrawnNear();
    drawn.add(world.group, built);
    w = { physics: h.physics, heightAt: h.heightAt, group: world.group, drawn };
    pl = new Player(h.physics, new THREE.Scene());
  }, 180_000);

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
  }, 900_000);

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
