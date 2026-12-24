// A new drifter rides out before the country is built. The train, its line and the rock beside it are there from the
// first picture (world/ride-world.ts); towns, camps, trees and what is solid of them are placed in a worker meanwhile,
// put together here a few milliseconds at a time, and let in piece by piece where nobody sees them come: behind the
// lens, or behind the dust. For as long as anything is still to come the storm the ride begins in blows a gust that
// nobody sees forty metres through; then it thins to what it always was. On a line quick enough the whole world is
// there before the first picture, and there is no gust and none of this.
import * as THREE from 'three';
import { stampingOf } from '../physics/stamp';
import { atmo } from '../render/atmosphere';
import type { Bunched } from '../render/bunch';
import { firsts, type Firsts } from '../render/firsts';
import { WorldKeep } from '../render/letgo';
import { sending } from '../render/send';
import { castsFarOnly } from '../render/shadows';
import type { Placement } from '../world/placement';
import { GUST } from '../world/ride-path';
import type { RideWorld } from '../world/ride-world';
import type { World } from '../world/world-view';
import { buildRoadMask, roadMask } from '../world/roads';
import { inSlices, type Slices } from '../world/slices';
import { built } from './drawn';
import type { Game } from './game';
import { PlantLens } from './lens';

/** The most work between two frames, ms, and once the first things of the ride are over: at the end of it, half a minute on, a scene
 *  and the bank are waiting. And while there is no picture yet. */
const SLICE = 4;
const LATER = 7;
const EASY = 12_000;
const UNSEEN = 40;
/** How long the gust takes to blow itself out, s. */
const LULL = 7;
/** What the first stretch was drawn from is let go of so long after it has gone: the frames being drawn may still have it, ms. */
const AFTER = 5000;

/** At most so long is what will be seen of it made ready to be drawn, before it is, ms; and what that is, is asked again so often: the train goes on. */
const WARM = 7000;
const AGAIN = 2000;

const _vp = new THREE.Matrix4();
const _fr = new THREE.Frustum();
const _b = new THREE.Box3();

export class LateWorld {
  /** Its solids stand and its stamp is taken: anybody may walk in it, and a save may be written. */
  solid = false;
  /** Where everything stands is known: it is being put together. */
  near = false;
  private tell!: () => void;
  /** Kept once it is near. (Whoever waited for the placement itself went on a few steps before `near` was true, and set out without a country that was there.) */
  readonly known = new Promise<void>((r) => (this.tell = r));
  private seen = false;
  private since = Infinity;
  private go!: () => void;
  private readonly leaveGiven = new Promise<void>((r) => (this.go = r));
  /** Pieces still to be let in, once it is there. */
  private held = 0;
  private gone = false;
  private gust = 1;

  /** The most that may be built between two frames now, ms. */
  get slice(): number {
    return !this.seen || this.g.waiting ? UNSEEN : performance.now() - this.since < EASY ? SLICE : LATER;
  }

  /** `line`: what the ride set out over. */
  constructor(
    private readonly g: Game,
    private readonly line: RideWorld,
  ) {
    atmo.uGust.value = 1;
    g.uiSystems.push(this);
  }

  /** Put it together from `placement`, whenever that is known. */
  async arrive(placement: Promise<Placement>): Promise<void> {
    const { g, line } = this;
    const { terrain, physics } = g;
    const ground = (x: number, z: number): number => terrain.heightAt(x, z);
    const slice = (): number => this.slice;
    const packet = await placement;
    this.near = true;
    this.tell();
    performance.mark('boot:worker ready');
    // (asked for now, that it be here when it is its turn)
    void import('./country-systems').catch(() => {});
    // (the first picture is being made ready, and every millisecond spent here is one it comes later)
    await this.leaveGiven;
    const roads = packet.roads ? roadMask(packet.roads) : buildRoadMask(ground);
    // (all that a country is built with, which the line alone has no use for)
    const { assembling } = await import('../world/assemble');
    const { world, solids } = await inSlices(assembling(packet, terrain, physics, () => {}, line.world.dresser), slice, 'assemble');
    // (its lamps burn from now on, where the first stretch's do)
    line.world.douse();
    const lens = new PlantLens(world.group, world.dresser, true);
    await inSlices(lens.counting(), slice, 'plants');
    const stamp = await inSlices(stampingOf(solids, ground, terrain.manifest.stream!.rock), slice, 'stamp');
    await inSlices(sending(world.group, g.gfx.renderer), slice, 'send');

    // (and what is only met in it: the bosses, the duels, the carts and the wires)
    const { countrySystems } = await import('./country-systems');
    const met = await inSlices(countrySystems(g), slice, 'country');
    g.systems.splice(g.systems.indexOf(g.bossStage), 0, ...met);

    // (in time for the first picture: that is made ready as a whole, behind the title)
    const made = this.seen ? firsts() : null;
    if (made) await inSlices(readying(world, made, () => this.unseen(), () => g.gfx.camera.position), slice, 'ready');

    terrain.setRoadMask(roads);
    world.dresser.hold();
    g.world = world;
    g.worldStamp = stamp;
    g.gfx.scene.add(world.group);
    for (const c of line.solids) physics.drop(c);
    g.vfx.setFires(world.dresser.fires);
    g.cam.plants = lens;
    g.cam.director.drawn?.add(world.group, built);
    g.gfx.keep = new WorldKeep(world.group, terrain.group);
    g.townStage.again();
    this.held = Infinity;
    this.solid = true;
    world.dresser.cull(g.gfx.camera.position);
    // (nothing could be saved while it was not known in what world)
    g.rpg.autosave?.request();
    performance.mark('boot:world ready');
  }

  /** What nobody sees come, from where the lens is now: behind it, or behind the dust. */
  private unseen(): (b: THREE.Box3) => boolean {
    const cam = this.g.gfx.camera;
    _fr.setFromProjectionMatrix(_vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem);
    return (b) => b.distanceToPoint(cam.position) > GUST || !_fr.intersectsBox(_b.copy(b).expandByScalar(2));
  }

  /** It may be put together: before the first picture, if it was there in time; or else once that is on the screen. */
  begin(): void {
    this.go();
  }

  /** The game is on the screen: no more than a little at a time from now on. */
  shown(): void {
    this.seen = true;
    this.since = performance.now();
    this.begin();
  }

  /** Every frame, also while the game is stopped. */
  update(real: number): void {
    const { g } = this;
    if (!this.solid) return;
    if (this.held) {
      this.held = g.world.dresser.admit(this.unseen());
    }
    if (!this.held) this.leave();
    // (the rock too: of what lies past the first stretch nothing is there yet)
    if (this.held || g.terrain.finishTrack) return;
    this.gust = Math.max(0, this.gust - real / LULL);
    atmo.uGust.value = THREE.MathUtils.smootherstep(this.gust, 0, 1);
    if (!this.gust) g.uiSystems.splice(g.uiSystems.indexOf(this), 1);
  }

  /** The picture is black: whatever still waits may come at once. */
  cut(): void {
    if (!this.solid) return;
    this.g.world.dresser.admit(() => true);
    this.held = 0;
    this.gust = 0;
    this.update(0);
  }

  /** The last of the world is in: the first stretch, which lies in it a second time, goes. */
  private leave(): void {
    if (this.gone) return;
    this.gone = true;
    const { g, line } = this;
    const { group, dresser } = line.world;
    group.removeFromParent();
    dresser.blocks.leave();
    g.cam.director.drawn?.drop(group);
    g.gfx.shadows.farDirty = true;
    performance.mark('boot:world whole');
    setTimeout(() => {
      const shapes = new Set<THREE.BufferGeometry>();
      group.traverse((o) => {
        const m = o as THREE.Mesh & Bunched;
        if (!m.isMesh) return;
        castsFarOnly(m);
        shapes.add(m.geometry);
        for (const w of m.bunch?.windows.values() ?? []) shapes.add(w.geo);
      });
      // (its materials the world wears now)
      for (const geo of shapes) geo.dispose();
    }, AFTER);
  }
}

/**
 * What will be drawn of it from about here, made ready a little at a time while it is not in the picture yet. Put in without
 * this, all of it was new to the frame that drew it first, and a slow phone stood still for a second and a half.
 */
export function* readying(world: Pick<World, 'group' | 'dresser'>, made: Pick<Firsts, 'prime'>, unseen: () => (b: THREE.Box3) => boolean, eye: () => THREE.Vector3, now = () => performance.now()): Slices<void> {
  const { group, dresser } = world;
  group.updateMatrixWorld(true);
  const until = now() + WARM;
  for (let some: THREE.Object3D[], all = false; !all && now() < until; ) {
    // (as `update` will let it in)
    dresser.hold();
    dresser.admit(unseen());
    dresser.cull(eye());
    some = [];
    group.traverseVisible((o) => void ((o as THREE.Mesh).isMesh && some.push(o)));
    // (all that is lettered is one thing, shown last, and its picture is the largest there is)
    if (dresser.packs.prints.mesh) some.push(dresser.packs.prints.mesh);
    yield;
    const again = Math.min(until, now() + AGAIN);
    while (!(all = made.prime(some, 2)) && now() < again) yield;
  }
  // (the last of the programs are still being made, beside the game)
  for (const from = now(); now() < from + 300; ) yield;
}
