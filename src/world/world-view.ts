// Renderer-side assembly shared by the worker and synchronous fallback paths.
import * as THREE from 'three';
import { lights } from '../render/lit';
import { LonghornHerd } from '../chars/creaturesHerd';
import { castsStatic } from '../render/shadows';
import { SUMP_DRAIN_S, SUMP_DROP, SUMP_MOVERS } from './place-data';
import { lightRooms } from './room-view';
import { buildRiver } from './water';
import type { Apron, Dresser } from './dress';
import type { Railroad } from './rail';
import type { Terrain } from './terrain';

/** The drawn half of a bank. Apart from it, because the banks are laid by a worker with no renderer. */
function apronMesh(a: Apron, material: THREE.Material): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(a.pos, 3));
  geo.setAttribute('att', new THREE.BufferAttribute(a.att, 4, true));
  geo.setAttribute('sn', new THREE.BufferAttribute(a.sn, 4, true));
  geo.setIndex(new THREE.BufferAttribute(a.index, 1));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, material);
  mesh.userData.cost = 'terrain';
  castsStatic(mesh, geo.boundingSphere!);
  return mesh;
}

export interface World {
  dresser: Dresser;
  rail: Railroad;
  group: THREE.Group;
  /** `pumps`: the Consolidated's pumps are running, so the Sump stands dry. */
  update(dt: number, cam: THREE.Vector3, pumps?: boolean): void;
}

export function finishWorld(terrain: Terrain, d: Dresser, rail: Railroad, group: THREE.Group, onProgress: (f: number) => void): World {
  group.add(buildRiver((x, z) => terrain.heightAt(x, z)));
  for (const a of d.aprons) group.add(apronMesh(a, terrain.material));
  if (d.stock.length) group.add(new LonghornHerd(d.stock, terrain));
  for (const l of d.lamps) lights.add(l.pos, l.color, l.radius, { flicker: l.flicker, intensity: l.intensity ?? 1, haloScale: l.haloScale });
  onProgress(1);
  // the Sump: 0 = flooded, 1 = pumped dry. Unknown until the first frame says which, so a save loads with it already down.
  let drained = -1;
  let shown = -1;
  return {
    dresser: d,
    rail,
    group,
    update(dt, cam, pumps = false) {
      d.cull(cam);
      lightRooms(cam);
      const want = pumps ? 1 : 0;
      if (drained < 0) drained = want;
      else if (drained < want) drained = Math.min(want, drained + dt / SUMP_DRAIN_S);
      else if (drained > want) drained = want;
      if (drained !== shown) {
        shown = drained;
        // ease out: fast at first, the last inch takes its time
        const fall = (1 - (1 - drained) * (1 - drained)) * SUMP_DROP;
        for (const p of SUMP_MOVERS) {
          const mesh = d.movers.get(p.name);
          if (mesh) mesh.position.y = -Math.min(p.drop, fall);
        }
        const water = d.movers.get('sump_water');
        if (water) water.visible = drained < 1;
      }
    },
  };
}
