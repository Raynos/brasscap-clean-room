import './prints';
import { expect, it } from 'vitest';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Triangle, Vector3 } from 'three';
import { NPCS } from '../../game/data/npcs';
import { helpers, waitingPlaces } from '../../story/platform';
import { DECK, station } from '../../story/underhalt';
import { npcSpot, SCRIPT_SPOTS, TOWN_SPOTS } from '../../game/rpg/logic';
import { poi } from '../pois';
import { MeshBuilder } from '../../chars/build';
import { Dresser } from '../dress';
import { unpackGeometry } from '../geometry-packet';
import { Hinges } from '../hinges';
import { POINTS, setPoints } from '../underhalt-points';
import { platform } from '../places/halt';
import { loadPacksFromDisk } from './packs.node';
import { shapeOf } from './packs';
import { nearestTrackS, trackFrame } from '../rail';
import { stationEquipment } from './rolling-stops';
import { haltBallast } from './railway-ballast';

it('keeps both beds beneath the tie tops even where the bank rises over the spur', () => {
  const m = new MeshBuilder();
  haltBallast(m, nearestTrackS(264, 206), (x, z) => x > 1 && z > 3 ? 5 : -0.45);
  const y = m.pos.filter((_, i) => i % 3 === 1);
  expect(Math.max(...y)).toBeLessThan(-0.14);
  const mesh = new Mesh(m.geometry(), new MeshBasicMaterial());
  for (const x of [-5.8, 0]) {
    const ray = new Raycaster(new Vector3(x, 0, -1.6), new Vector3(0, -1, 0));
    expect(ray.intersectObject(mesh)[0].distance).toBeLessThan(0.26);
  }
});

it('rests all four baggage tyres on the curved Halt platform at every level', () => {
  loadPacksFromDisk();
  const s = nearestTrackS(264, 206);
  const f = trackFrame(s);
  const d = new Dresser({ addBox() {}, addCylinder() {}, addHull() {}, addTrimesh() {} }, { heightAt: () => f.y });
  stationEquipment(d, s, -1);
  const carts = d.packs.placed.filter(p => p.name === 'baggage_cart');
  expect(carts).toHaveLength(1);
  const boards = new MeshBuilder().translate(f.x, f.y, f.z).rotate(0, f.yaw, 0);
  platform(boards, f, s, () => 0);
  const deck = new Mesh(boards.geometry(), new MeshBasicMaterial({ side: DoubleSide }));
  const down = new Vector3(0, -1, 0);
  for (const lod of [0, 1, 2]) {
    const p = shapeOf('baggage_cart', lod)!.getAttribute('position');
    // The field centre is half a cart above the boards. Find the lowest
    // actual tyre corner at each axle end and cast onto the planks.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const low = new Vector3(0, Infinity, 0);
      for (let i = 0; i < p.count; i++) {
        if (sx * p.getX(i) > 0.4 && sz * p.getZ(i) > 0.5 && p.getY(i) < low.y) low.fromBufferAttribute(p, i);
      }
      low.applyMatrix4(carts[0]!.m);
      const [hit] = new Raycaster(low.clone().addScaledVector(down, -0.1), down, 0, 1.2).intersectObject(deck);
      const gap = low.y - hit!.point.y;
      expect(Math.abs(gap), `tyre ${sx}, ${sz} at level ${lod}`).toBeLessThan(0.025);
    }
  }
});

it('drops the platform semaphore and exchanges the red and green glass even when the points precede the scenery', () => {
  const hinges = new Hinges();
  setPoints(hinges, 1);
  const d = new Dresser({ addBox() {}, addCylinder() {}, addHull() {}, addTrimesh() {} }, { heightAt: () => 20 });
  stationEquipment(d, 775, 1);
  const cell = d.prepare([]).cells.find(c => c.leaves?.some(s => s.key === POINTS.signal))!;
  const parts = cell.leaves!.filter(s => s.key === POINTS.signal);
  expect(parts).toHaveLength(3);
  const [arm, danger, clear] = parts;
  const mesh = new Mesh(unpackGeometry(cell.shape));
  hinges.bindSpans(parts, mesh);
  const pos = mesh.geometry.getAttribute('position');
  function height({ start, end }: typeof arm) {
    const ys = Array.from({ length: end - start }, (_, i) => pos.getY(start + i));
    return Math.max(...ys) - Math.min(...ys);
  }
  for (const t of [1, 0, 1]) {
    setPoints(hinges, t);
    expect(height(arm) > 1).toBe(!!t);
    expect(height(danger) > 0.2).toBe(!t);
    expect(height(clear) > 0.2).toBe(!!t);
  }
});

it.each([-1, 1] as const)('keeps the boarding strip and station door clear of freight on side %i', side => {
  const halt = side < 0;
  const s = halt ? nearestTrackS(264, 206) : nearestTrackS(317, 478);
  const centre = trackFrame(s);
  const doorX = halt ? -5.1 : 9.9, doorZ = halt ? -0.8 : -0.3;
  const door = {
    x: centre.x + doorX * centre.tz + doorZ * centre.tx,
    z: centre.z - doorX * centre.tx + doorZ * centre.tz,
  };
  const shapes: ((x: number, z: number) => number)[] = [];
  const geometry: MeshBuilder[] = [];
  const d: Pick<Dresser, 'place' | 'far' | 'post' | 'solid' | 'ground' | 'hinges' | 'aprons' | 'physics'> = {
    aprons: [],
    physics: { addTrimesh() {} } as unknown as Dresser['physics'],
    hinges: new Hinges(),
    ground: { heightAt: () => centre.y },
    place(x, z, yaw, build, y = centre.y) {
      const m = new MeshBuilder().translate(x, y, z).rotate(0, yaw, 0);
      build(m, y);
      geometry.push(m);
    },
    far(_range, build) { build(); },
    post(x, _y, z, radius) {
      shapes.push((px, pz) => Math.hypot(px - x, pz - z) - radius);
    },
    solid(x, z, yaw, _y, cx, _cy, cz, hx, _hy, hz) {
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      shapes.push((px, pz) => {
        const dx = (px - x) * c - (pz - z) * sn - cx;
        const dz = (px - x) * sn + (pz - z) * c - cz;
        return Math.hypot(Math.max(0, Math.abs(dx) - hx), Math.max(0, Math.abs(dz) - hz));
      });
    },
  };
  stationEquipment(d as Dresser, s, side);
  expect(shapes).toHaveLength(halt ? 4 : 5);
  const half = halt ? 15.4 : 7.5, edge = side * (halt ? 1.9 : 1.95);
  if (!halt) {
    // Forty-nine passengers plus Sato. The three named speakers also
    // have the full talk-camera clearance checked below.
    const crowd = [...waitingPlaces().map(p => p.at), ...helpers(), station([-2, 3, DECK])];
    for (const name of ['sam_platform', 'sato_platform', 'wen_platform']) {
      const spot = SCRIPT_SPOTS[name]!, home = poi(spot.poi);
      crowd.push(new Vector3(home.x + spot.dx, spot.y, home.z + spot.dz));
    }
    expect(crowd).toHaveLength(50);
    for (const gap of shapes) {
      for (const p of crowd) expect(gap(p.x, p.z), `passenger at ${p.x}, ${p.z}`).toBeGreaterThan(0.36);
      for (const [a, o] of [[2.2, 11.8], [7.5, 7.4]]) {
        const p = station([a, o, DECK]);
        expect(gap(p.x, p.z), 'stair landing').toBeGreaterThanOrEqual(1.2);
      }
    }
  }
  for (const clearance of shapes) {
    expect(clearance(door.x, door.z)).toBeGreaterThanOrEqual(1.2);
    let min = Infinity;
    for (let z = -half; z <= half; z += 0.1) {
      const frame = trackFrame(s + z);
      min = Math.min(min, clearance(frame.x + edge * frame.tz, frame.z - edge * frame.tx));
    }
    expect(min).toBeGreaterThanOrEqual(1.2);
  }

  // Every talk lens lies within 1.9 m plus 20 cm of shoulder offset.
  // Check the full circle, including the sack that hangs off the post.
  const people = new Map(Object.entries(TOWN_SPOTS));
  for (const [name, spot] of Object.entries(SCRIPT_SPOTS)) {
    const p = poi(spot.poi);
    people.set(name, { x: p.x + spot.dx, z: p.z + spot.dz, yaw: 0 });
  }
  const home = halt ? 'brasscap_halt' : 'underhalt';
  const group = NPCS.filter(n => n.poi === home);
  for (const n of group) people.set(n.id, npcSpot(n, home, poi, group.map(a => a.id))!);
  const tri = new Triangle(), eye = new Vector3(), closest = new Vector3();
  for (const [name, spot] of people) {
    if (Math.hypot(spot.x - centre.x, spot.z - centre.z) > 40) continue;
    for (const clearance of shapes) expect(clearance(spot.x, spot.z), name).toBeGreaterThanOrEqual(2.5);
    eye.set(spot.x, 0, spot.z);
    let min = Infinity;
    for (const { pos, idx } of geometry) {
      for (let i = 0; i < idx.length; i += 3) {
        tri.a.fromArray(pos, 3 * idx[i]);
        tri.b.fromArray(pos, 3 * idx[i+1]);
        tri.c.fromArray(pos, 3 * idx[i+2]);
        const { a, b, c } = tri;
        if (Math.max(a.y,b.y,c.y) < centre.y + 2.15 || Math.min(a.y,b.y,c.y) > centre.y + 3.25) continue;
        a.y = b.y = c.y = 0;
        min = Math.min(min, tri.closestPointToPoint(eye, closest).distanceTo(eye));
      }
    }
    expect(min, name).toBeGreaterThanOrEqual(2.5);
  }
});
