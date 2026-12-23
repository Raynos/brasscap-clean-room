import * as THREE from 'three';
import { MeshBuilder } from '../../chars/build';
import { lights } from '../../render/lit';
import type { Ground } from '../../world/dress';
import { crate, lanternBody, wagon } from '../../world/props/town';
import { nearestTrackS, trackFrame } from '../../world/rail';
import { haltWindows, semaphore } from '../../world/rail-fixtures';
import type { RailSite } from './rail-sites';

const GOLD = 0xefbb49;
const GREEN = 0x147553;

// Two folds, a yellow stripe and a swallowtail. The railroad flies the
// same colours over its restored stops and on the map.
function flag(m: MeshBuilder, x: number, z: number, h: number, yaw: number): void {
  m.push().translate(x, 0, z).rotate(0, yaw, 0);
  m.cyl(0, -0.15, h, 0, 0.067, 0.045, 7, 0x805033);
  m.blob(0, h, 0, 0.09, 0.12, 0.09, 6, 3, GOLD);
  m.translate(0, h - 0.12, 0);
  for (const [top, bottom, col] of [[0, -0.35, GREEN], [-0.35, -0.51, GOLD], [-0.51, -0.86, GREEN]] as const) {
    const tip = (y: number) => 1.22 + Math.abs(y + 0.43) * 0.88;
    m.poly([[0, top, 0], [0.75, top - 0.1, 0.19], [0.75, bottom - 0.1, 0.19], [0, bottom, 0]], col, 0, 0, true);
    m.poly([[0.75, top - 0.1, 0.19], [tip(top), top - 0.04, 0.04], [tip(bottom), bottom - 0.04, 0.04], [0.75, bottom - 0.1, 0.19]], col, 0, 0, true);
  }
  m.pop();
}

function caseOf(m: MeshBuilder, x: number, y: number, z: number, yaw: number, colour: number): void {
  m.push().translate(x, y, z).rotate(0, yaw, 0);
  m.box(0, 0.21, 0, 0.76, 0.42, 0.37, colour);
  for (const side of [-1, 1]) {
    m.box(side * 0.25, 0.21, 0, 0.044, 0.434, 0.39, 0x452617);
    m.box(side * 0.25, 0.24, 0.2, 0.066, 0.072, 0.02, GOLD, 0.65);
    m.box(side * 0.095, 0.46, 0, 0.025, 0.076, 0.03, 0x311b14);
  }
  m.box(0, 0.5, 0, 0.21, 0.036, 0.037, 0x311b14);
  m.pop();
}

export interface Arrival {
  at: THREE.Vector3;
  yaw: number;
  pose: 'sit' | 'work' | 'talk';
  from?: THREE.Vector3[];
}

export function reopened(site: RailSite, ground: Ground) {
  const m = new MeshBuilder();
  const crew: Arrival[] = [];
  let cart: { x: number; z: number; yaw: number; y: number } | undefined;
  const lamp = (x: number, y: number, z: number, radius: number) =>
    lights.add(m.xf(x, y, z), 0xffac52, radius, { flicker: 0.09, intensity: 1.5 });
  const { x, z, yaw } = site;
  let smoke: THREE.Vector3;
  if (site.kind === 'station') {
    const f = trackFrame(nearestTrackS(x, z));
    m.translate(f.x, f.y + 1.15, f.z).rotate(0, f.yaw, 0);
    for (const p of [-13, -4.2, 6.6, 14.5]) {
      m.box(-5.55, 2.6, p, 0.184, 0.235, 0.184, [6, 3, 0.7]);
      lamp(-5.55, 2.6, p, 14);
    }
    m.push().translate(-8.3, -0.3, -0.8).rotate(0, Math.PI / 2, 0);
    haltWindows(m, true);
    smoke = m.xf(2.53, 7.42, -3.84);
    lanternBody(m, -1.2, 2.8, 0.24);
    lamp(-1.2, 2.7, 0.41, 8);
    m.pop();
    // (clear of the porch roof, off the north end of it)
    flag(m, -6.35, -7.4, 3.7, f.yaw > 0 ? -1.25 : 1.25);
    caseOf(m, -5.8, 0, 1.2, 1.62, 0xaf5328);
    caseOf(m, -5.8, 0.43, 1.2, 1.38, 0x355649);
    caseOf(m, -5.3, 0, 0.6, 1.08, 0xc4984d);
    for (const side of [-1, 1]) {
      // Come up the south stair, round the end of the house, then stop
      // well back from the platform edge and Sato's boarding point.
      crew.push({ at: m.xf(-5.4 + side * 0.34, 0, -2.35 + side * 0.57), yaw: f.yaw + (side > 0 ? -2.6 : 0.54), pose: 'talk',
        from: [m.xf(-11 + side * 0.42, -0.72, 11.32), m.xf(-11 + side * 0.42, 0, 10.48),
          m.xf(-10.5 + side * 0.42, 0, 7.8), m.xf(-4.6 + side * 0.42, 0, 7.8)] });
    }
  } else if (site.kind === 'signal') {
    m.translate(x, ground.heightAt(x, z), z).rotate(0, yaw, 0);
    m.box(0.8, 1.45, 0.07, 0.56, 0.46, 0.03, [4, 2.2, 0.68]);
    m.box(0.8, 1.45, 0.092, 0.035, 0.48, 0.025, 0x322318);
    lanternBody(m, -0.6, 2.03, 0.4);
    lamp(-0.6, 2, 0.6, 9);
    smoke = m.xf(0.9, 3.42, -2);
    flag(m, -1.55, 0.38, 3.7, Math.PI);
    crew.push({ at: m.xf(0.8, 0.035, 0.51), yaw: yaw - 0.15, pose: 'sit' },
      { at: m.xf(0.26, 0, 1.78), yaw: yaw + 2.76, pose: 'talk' });
    const mast = m.xf(2.4, 0, 2.6);
    m.translate(2.4, ground.heightAt(mast.x, mast.z) - mast.y, 2.6);
    semaphore(m, true);
  } else {
    m.translate(x, ground.heightAt(x, z), z).rotate(0, yaw, 0);
    m.cyl(0, 0.46, 0.88, 0, 0.32, 0.44, 10, 0x302d2a, 0.6);
    m.cyl(0, 0.87, 0.91, 0, 0.45, 0.45, 10, 0x564a3c, 0.6);
    for (const side of [-1, 1]) m.rod([0, 1.15, 0], [side * 0.44, 0.84, 0], 0.021, 0.021, 4, 0x302d2a);
    smoke = m.xf(0, 0.95, 0);
    crew.push({ at: m.xf(0.22, 0, 2.17), yaw: yaw + Math.PI, pose: 'sit' },
      { at: m.xf(-2.16, 0, -0.2), yaw: yaw + 1.5, pose: 'sit' });
    const bend = site.poi === 'tin_camp_basin';
    if (bend) {
      // The blown safe's old footprint and collider now hold tied freight.
      m.reset().translate(261.2, ground.heightAt(261.2, 278.8), 278.8).rotate(0, 0.4, 0);
      for (const p of [-1, 0, 1]) crate(m, p, 0, 0, 0.96, 0, 0x9d6b38);
      m.reset().translate(266.6, ground.heightAt(266.6, 259.8), 259.8);
      lanternBody(m, 0, 1.55, 2.25);
      lamp(0, 1.55, 2.25, 9);
      m.reset().translate(270.6, ground.heightAt(270.6, 280.4), 280.4);
      lanternBody(m, 0, 5.8, -1);
      lamp(0, 5.8, -1, 13);
    }
    const wx = x + (bend ? 4.6 : 3.8), wz = z - (bend ? 1.8 : 3.2);
    cart = { x: wx, z: wz, yaw: bend ? -0.58 : 0.6, y: ground.heightAt(wx, wz) };
    m.reset().translate(wx, cart.y, wz).rotate(0, cart.yaw, 0);
    wagon(m, 0, 0, 0, true);
    flag(m, 0.78, -1.55, 4.5, 0);
    lanternBody(m, -0.92, 1.64, -1.38);
    lamp(-0.95, 1.64, -1.38, 10);
  }
  return { geometry: m.geometry(), smoke, crew, cart };
}
