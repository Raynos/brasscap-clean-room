import * as THREE from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Blocks, piece } from '../world/blocks';
import { bunching, drawInBunches, drawnAs, gatherCrowd, type Bunched, type Shared } from './bunch';
import { setTier, tier } from '../base/tier';
import { ROOFED } from './shadows';

type Drawn = { mesh: THREE.Mesh; runs: number[] };
const drawn: Drawn[] = [];
let unready = (_o: THREE.Object3D): boolean => false;
/** As much of three's renderer as bunch.ts takes hold of: what it is told to draw is noted, stretch by stretch. */
const renderer = {
  backend: { isWebGPUBackend: true, _draw(_ro: unknown, _i: unknown, _d: unknown, _p: unknown, _b: unknown, _v: unknown, _q: unknown, enc: { drawIndexed(): void }) { enc.drawIndexed(); } },
  _callDepth: 0,
  _currentRenderContext: {},
  // (all can be drawn at once but what a test says is still being made)
  _objects: { getChainMap: () => ({ get: ([o]: THREE.Object3D[]) => o }) },
  _pipelines: { isReady: (o: THREE.Object3D) => !unready(o) },
  _renderObjects(this: { backend: { _draw: (...a: unknown[]) => void } }, list: { object: THREE.Mesh }[]) {
    for (const { object } of list) {
      const runs: number[] = [];
      this.backend._draw({ object }, { update() {} }, 0, 0, 0, 0, {}, { drawIndexed: (...a: number[]) => runs.push(...a) }, 0, 0);
      drawn.push({ mesh: object, runs });
    }
  },
};
const cam = new THREE.PerspectiveCamera();
const draw = (os: THREE.Object3D[], z: (o: THREE.Object3D) => number = () => 1, scene: object = {}): Drawn[] => {
  drawn.length = 0;
  const list = os.filter((o) => o.visible).map((o) => ({ object: o as THREE.Mesh, geometry: (o as THREE.Mesh).geometry, material: (o as THREE.Mesh).material, z: z(o), group: null }));
  (renderer._renderObjects as (...a: unknown[]) => void).call(renderer, list, cam, scene, null, null);
  return [...drawn];
};
const mat = new THREE.MeshBasicMaterial();
const box = (x: number, z = 0): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(x, 0, z);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
};
const bounds = (g: THREE.BufferGeometry) => g.boundingBox!;

beforeAll(() => drawInBunches(renderer));

describe('still pieces drawn together', () => {
  it('is on where the renderer is WebGPU, and draws a mesh of no bunch as it is', () => {
    expect(bunching()).toBe(true);
    const m = new THREE.Mesh(box(0), mat);
    expect(draw([m])[0]!.mesh).toBe(m);
  });

  it('draws nobody of the last picture in the crowd while the crowd cannot be put together', () => {
    const mesh = Object.assign(new THREE.Mesh(box(0), mat), { runs: [0, 36, 0, 0, 1], members: [new THREE.Object3D()] });
    const begin = () => void (mesh.runs.length = mesh.members.length = 0);
    gatherCrowd({ mesh, begin } as never);
    const got = draw([mesh]);
    gatherCrowd(null);
    expect(got).toHaveLength(1); // (so that its program is made)
    expect(got[0]!.runs).toEqual([]);
  });

  it('leaves no piece out while the stand-in it steps to is still being made', () => {
    const b = new Blocks();
    const ms = [0, 20].map((x) => new THREE.Mesh(box(x), mat));
    for (const m of ms) b.add('cell', piece(m, bounds(m.geometry)));
    b.build(() => ({ type: 'mesh' }));
    const far = draw(ms, () => 50)[0]!.mesh;
    unready = (o) => o !== far;
    const step = draw(ms, (o) => (o === ms[0] ? 10 : 50));
    expect(step).toHaveLength(2); // the new one, that three makes, and the old one with both still
    expect(step.find((d) => d.mesh === far)!.runs.filter((_, i) => i % 5 === 0).reduce((x, y) => x + y)).toBe(72);
    unready = () => false;
    expect(draw(ms, () => 10).map((d) => d.mesh)).not.toContain(far);
  });

  it('draws the pieces of a block with one set-up, each its own triangles, near ones first', () => {
    const b = new Blocks();
    const ms = [0, 20, 40].map((x) => new THREE.Mesh(box(x), mat));
    for (const m of ms) b.add('cell', piece(m, bounds(m.geometry)));
    b.build(() => ({ type: 'mesh' }));
    const [a, c] = [ms[2]!, ms[0]!];
    const got = draw([a, c]);
    expect(got).toHaveLength(1);
    const { mesh, runs } = got[0]!;
    // (index count, copies, first index, base, first copy)
    expect(runs).toEqual([36, 1, a.geometry.drawRange.start, 0, 0, 36, 1, c.geometry.drawRange.start, 0, 0]);
    // (theirs are windows on the stand-in's)
    const { shared } = a.geometry.attributes.position as Shared;
    expect(mesh.geometry.attributes.position).toBe(shared);
    expect((a.geometry.attributes.position!.array as Float32Array).buffer).toBe(shared!.array.buffer);
    // far off they go on a stand-in of their own, so near things are not drawn after far ones
    expect(draw([a, c], (o) => (o === a ? 1 : 300))).toHaveLength(2);
    // side by side they are one stretch
    const all = [...ms].sort((p, q) => p.geometry.drawRange.start - q.geometry.drawRange.start);
    expect(draw(all)[0]!.runs).toEqual([108, 1, 0, 0, 0]);
  });

  it('leaves out of a shadow map what casts none', () => {
    const b = new Blocks();
    const ms = [0, 20].map((x) => new THREE.Mesh(box(x), mat));
    for (const m of ms) b.add('cell', piece(m, bounds(m.geometry)));
    b.build(() => ({ type: 'mesh' }));
    ms[0]!.castShadow = true;
    const got = draw(ms, undefined, { overrideMaterial: { isShadowPassMaterial: true } });
    expect(got[0]!.runs).toEqual([36, 1, ms[0]!.geometry.drawRange.start, 0, 0]);
  });

  it('draws batches of one kind from one list of copies, and hears when a copy is folded away', () => {
    const b = new Blocks();
    const geo = box(0);
    const batch = (x: number, n: number) => {
      const im = new THREE.InstancedMesh(geo, mat, n);
      for (let i = 0; i < n; i++) im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x + i, 0, 0));
      im.computeBoundingBox();
      im.computeBoundingSphere();
      return im as THREE.InstancedMesh & Bunched;
    };
    const ims = [batch(0, 2), batch(60, 3)];
    for (const im of ims) b.add('kind:x', piece(im, im.boundingBox!));
    const [whole] = b.build(() => ({ type: 'instanced' })) as THREE.InstancedMesh[];
    const m = new THREE.Matrix4();
    const at = (im: THREE.InstancedMesh, i: number) => (im.getMatrixAt(i, m), m.elements[12]);
    expect([at(ims[0]!, 1), at(ims[1]!, 2), at(whole!, 0), at(whole!, 4)]).toEqual([1, 62, 0, 62]);
    expect(whole!.count).toBe(5);
    let got = draw([ims[1]!]);
    expect(got[0]!.runs).toEqual([36, 3, 0, 0, 2]);
    // both together are one run of copies
    expect(draw(ims)[0]!.runs).toEqual([36, 5, 0, 0, 0]);
    const all = got[0]!.mesh as THREE.InstancedMesh;
    const v = all.instanceMatrix.version;
    ims[1]!.instanceMatrix.array.set(new Float32Array(16), 0);
    ims[1]!.instanceMatrix.needsUpdate = true;
    got = draw([ims[1]!]);
    expect(all.instanceMatrix.version).toBe(v + 1);
    expect(all.instanceMatrix.updateRanges).toEqual([{ start: 32, count: 48 }]);
    expect(at(all, 2)).toBe(0);
    expect(at(whole!, 2)).toBe(0);
  });

  it('draws two blocks from one set of buffers, and tells the card when a door in one of them moves', () => {
    const b = new Blocks();
    const ms = [0, 20, 1000, 1020].map((x) => new THREE.Mesh(box(x), mat));
    for (const m of ms) b.add('cell', piece(m, bounds(m.geometry)));
    b.build(() => ({ type: 'mesh' }));
    const [a, c] = [ms[0]!, ms[3]!];
    expect(a.geometry.index).not.toBe(c.geometry.index);
    let got = draw([a, c]);
    expect(got).toHaveLength(1);
    // the second block's corners come after the first's: added to each of its indices
    expect(got[0]!.runs[3]).toBe(0);
    expect(got[0]!.runs[8]).toBe(48);
    const all = got[0]!.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const p = c.geometry.attributes.position as THREE.BufferAttribute;
    const v = all.version;
    p.setX(30, 7);
    p.needsUpdate = true;
    got = draw([c]);
    expect(all.version).toBe(v + 1);
    expect(all.getX(48 + 30)).toBe(7);
  });

  it('says what will draw a thing, for whoever makes it ready ahead', () => {
    const b = new Blocks();
    const ms = [0, 20].map((x) => new THREE.Mesh(box(x), mat));
    for (const m of ms) b.add('cell', piece(m, bounds(m.geometry)));
    b.build(() => ({ type: 'mesh' }));
    const s = drawnAs(ms[0]!)! as THREE.Mesh & { runs: number[] };
    expect(s.runs).toBeDefined();
    expect(drawnAs(ms[1]!)).toBe(s);
    expect(s.castShadow && s.receiveShadow).toBe(true);
    expect(drawnAs(new THREE.Mesh(box(0), mat))).toBeNull();
    expect(drawnAs(s)).toBeNull();
    // and it is let through as it is
    expect(draw([s])[0]!.mesh).toBe(s);
  });

  it('draws small rigid things of one material with one set-up, each where it stands', () => {
    const lit = new MeshStandardNodeMaterial();
    const ms = [1, 2, 3].map((x) => {
      const m = new THREE.Mesh(box(0), lit);
      m.position.x = x;
      m.updateMatrixWorld();
      return m;
    });
    const got = draw(ms);
    expect(got).toHaveLength(1);
    // (one copy each, the first, second and third)
    expect(got[0]!.runs.filter((_, i) => i % 5 === 1)).toEqual([1, 1, 1]);
    expect(got[0]!.runs.filter((_, i) => i % 5 === 4)).toEqual([0, 1, 2]);
    const im = got[0]!.mesh as THREE.InstancedMesh;
    const m = new THREE.Matrix4();
    const at = (i: number) => (im.getMatrixAt(i, m), m.elements[12]);
    expect([at(0), at(1), at(2)]).toEqual([1, 2, 3]);
    const v = im.instanceMatrix.version;
    draw(ms);
    expect(im.instanceMatrix.version).toBe(v); // (nothing moved)
    ms[1]!.position.x = 9;
    ms[1]!.updateMatrixWorld();
    draw(ms);
    expect(at(1)).toBe(9);
    // one turned inside out is drawn by itself
    ms[2]!.scale.x = -1;
    ms[2]!.updateMatrixWorld();
    const odd = new THREE.Mesh(box(0), lit);
    odd.scale.x = -1;
    odd.updateMatrixWorld();
    expect(draw([odd])[0]!.mesh).toBe(odd);
  });

  it('begins again with more room when the small things of a material fill it, also when only the picture has drawn them', () => {
    const lit = new MeshStandardNodeMaterial();
    const shape = box(0);
    const ms = Array.from({ length: 300 }, (_, x) => {
      const m = new THREE.Mesh(shape, lit);
      m.position.x = x;
      m.updateMatrixWorld();
      return m;
    });
    // (the game's picture is drawn one deep, so the place for depth 0 stays empty: clearing the room fell over that)
    renderer._callDepth = 1;
    draw(ms);
    const got = draw(ms);
    renderer._callDepth = 0;
    const at = new THREE.Matrix4();
    const seen = got.flatMap(({ mesh, runs }) => runs.filter((_, i) => i % 5 === 4).map((copy) => ((mesh as THREE.InstancedMesh).getMatrixAt(copy, at), at.elements[12])));
    expect(seen.sort((a, c) => a! - c!)).toEqual(ms.map((_, x) => x));
  });

  it('draws batches of several kinds of one material with one set-up, each its own shape at its own copies', () => {
    const b = new Blocks();
    const kinds = [box(0), box(5)];
    const coarse = box(9);
    const ims = kinds.map((g, k) => {
      const im = new THREE.InstancedMesh(g, mat, k + 2);
      for (let i = 0; i < im.count; i++) im.setMatrixAt(i, new THREE.Matrix4().makeTranslation(100 * k + i, 0, 0));
      im.computeBoundingBox();
      im.computeBoundingSphere();
      b.add(`kind:${k}`, piece(im, im.boundingBox!));
      return im;
    });
    b.build((group) => ({ type: 'instanced', shapes: group === 'kind:1' ? [kinds[1]!, coarse] : undefined }));
    const got = draw(ims);
    expect(got).toHaveLength(1);
    const { mesh, runs } = got[0]!;
    expect(runs).toHaveLength(10);
    const m = new THREE.Matrix4();
    /** The first corner of a stretch, and where its first copy stands. */
    const says = (r: number[]) => {
      const { index, attributes } = mesh.geometry;
      (mesh as THREE.InstancedMesh).getMatrixAt(r[4]!, m);
      return [r[0], r[1], attributes.position!.getX(index!.getX(r[2]!) + r[3]!), m.elements[12]];
    };
    const corner = (g: THREE.BufferGeometry) => g.attributes.position!.getX(g.index!.getX(0));
    expect(says(runs.slice(0, 5))).toEqual([36, 2, corner(kinds[0]!), 0]);
    expect(says(runs.slice(5))).toEqual([36, 3, corner(kinds[1]!), 100]);
    // a coarser shape of the kind is in there too
    ims[1]!.geometry = coarse;
    const far = draw(ims);
    expect(far).toHaveLength(1);
    expect(says(far[0]!.runs.slice(5))).toEqual([36, 3, corner(coarse), 100]);
  });

  it('draws a small set of copies among the loose things, as many as it shows, and hears when it changes', () => {
    const lit = new MeshStandardNodeMaterial();
    const one = new THREE.Mesh(box(0), lit);
    const set = new THREE.InstancedMesh(box(3), lit, 4);
    set.count = 2;
    for (let i = 0; i < 4; i++) set.setMatrixAt(i, new THREE.Matrix4().makeTranslation(50 + i, 0, 0));
    set.instanceMatrix.needsUpdate = true;
    let got = draw([set, one]);
    expect(got).toHaveLength(1);
    const im = got[0]!.mesh as THREE.InstancedMesh;
    expect(got[0]!.runs.filter((_, i) => i % 5 === 1)).toEqual([2, 1]);
    // (it has a place for each it may show)
    expect(got[0]!.runs.filter((_, i) => i % 5 === 4)).toEqual([0, 4]);
    const m = new THREE.Matrix4();
    const at = (i: number) => (im.getMatrixAt(i, m), m.elements[12]);
    expect([at(0), at(1)]).toEqual([50, 51]);
    set.count = 1;
    set.setMatrixAt(0, new THREE.Matrix4().makeTranslation(7, 0, 0));
    set.instanceMatrix.needsUpdate = true;
    got = draw([set, one]);
    expect(got[0]!.runs[1]).toBe(1);
    expect(at(0)).toBe(7);
    set.count = 0;
    expect(draw([set])).toHaveLength(0);
    // with colours of its own, or hung on something that has moved, it is drawn by itself
    const dyed = new THREE.InstancedMesh(box(0), lit, 1);
    dyed.setColorAt(0, new THREE.Color(1, 0, 0));
    expect(draw([dyed])[0]!.mesh).toBe(dyed);
    const hung = new THREE.InstancedMesh(box(0), lit, 1);
    hung.position.x = 2;
    hung.updateMatrixWorld();
    expect(draw([hung])[0]!.mesh).toBe(hung);
  });

  it('draws a far block with bands of its own from the same list of triangles', () => {
    const b = new Blocks();
    const ms = [0, 20, 40].map((x) => new THREE.Mesh(box(x), mat));
    ms.forEach((m, i) => {
      const bb = bounds(m.geometry);
      const s = m.geometry.boundingSphere!;
      b.add('cell', piece(m, bb, i ? undefined : { base: 24, bands: [{ far: 500, end: 36, box: bb }], box: bb, sphere: s }));
    });
    const [whole] = b.build(() => ({ type: 'mesh' })) as THREE.Mesh[];
    expect(whole!.geometry.index).toBe(ms[0]!.geometry.index);
    expect(whole!.geometry.index!.count).toBe(216);
    expect([whole!.geometry.drawRange.start, whole!.geometry.drawRange.count]).toEqual([108, 108]);
  });
});

describe('a fault in here', () => {
  const block = (n: number) => {
    const b = new Blocks();
    const ms = Array.from({ length: n }, (_, i) => new THREE.Mesh(box(i * 20), mat));
    for (const m of ms) b.add('cell', piece(m, bounds(m.geometry)));
    b.build(() => ({ type: 'mesh' }));
    return ms;
  };
  type Row = { object: THREE.Mesh; geometry: THREE.BufferGeometry; material: THREE.Material; z: number; group: null };
  const row = (o: THREE.Mesh): Row => ({ object: o, geometry: o.geometry, material: o.material as THREE.Material, z: 1, group: null });
  const pass = (list: Row[], scene: object = {}): Drawn[] => {
    drawn.length = 0;
    (renderer._renderObjects as (...a: unknown[]) => void).call(renderer, list, cam, scene, null, null);
    return [...drawn];
  };
  const listen = () => vi.spyOn(console, 'error').mockImplementation(() => {});

  it('has its list drawn piece by piece from then on, says so once, and leaves other lists be', () => {
    const [bad, good] = [block(3), block(3)];
    /** Every place in the list of triangles that is drawn. */
    const drawnAt = (ds: Drawn[]) => ds.flatMap(({ runs }) => Array.from({ length: runs[0]! }, (_, i) => runs[2]! + i));
    const whole = drawnAt(draw(bad));
    expect(whole).toHaveLength(108);
    // (the page has let go of what only the picture reads: render/letgo.ts)
    for (const m of bad) (m.geometry.attributes.normal as { array: THREE.TypedArray }).array = new Float32Array(0);
    const { bunch } = bad[0]! as Bunched;
    (bunch as unknown as { stands: null }).stands = null;
    const small = new THREE.Mesh(box(5), new MeshStandardNodeMaterial());
    const list = [...bad.map(row), row(small)];
    const said = listen();
    for (let i = 0; i < 3; i++) {
      const got = pass(list);
      expect(got).toHaveLength(4);
      expect(drawnAt(got.slice(0, 3))).toEqual(whole);
      for (const d of got.slice(0, 3)) expect(d.mesh.geometry.attributes.normal!.array.length).toBeGreaterThan(0);
      expect(got[3]!.mesh).toBe(small);
    }
    expect(said).toHaveBeenCalledTimes(1);
    expect(pass(good.map(row))).toHaveLength(1);
    said.mockRestore();
  });

  it('draws the same when it is the drawing of a stand-in that throws, with a shadow material as it was', () => {
    const list = block(3).map(row);
    const together = pass(list)[0]!.mesh;
    const over: Record<string, unknown> = { isShadowPassMaterial: true, colorNode: null, side: 2 };
    const scene = { overrideMaterial: over };
    for (const { object } of list) object.castShadow = true;
    const real = renderer.backend._draw;
    let seen: unknown;
    renderer.backend._draw = function (...a: Parameters<typeof real>) {
      if ((a[0] as { object: unknown }).object === together) {
        over.colorNode = 'half way';
        throw new Error('no');
      }
      seen = over.colorNode;
      real.apply(this, a);
    };
    const said = listen();
    expect(pass(list, scene)).toHaveLength(3);
    expect(pass(list, scene)).toHaveLength(3);
    expect(seen).toBe(null);
    expect(said).toHaveBeenCalledTimes(1);
    said.mockRestore();
    renderer.backend._draw = real;
  });

  it('is not blamed for what does not draw piece by piece either', () => {
    const list = block(2).map(row);
    const real = renderer.backend._draw;
    renderer.backend._draw = () => {
      throw new Error('the card is gone');
    };
    const said = listen();
    expect(() => pass(list)).toThrow('the card is gone');
    renderer.backend._draw = real;
    expect(said).not.toHaveBeenCalled();
    said.mockRestore();
    expect(pass(list)).toHaveLength(1);
  });
});

describe('a room of small things that fills up', () => {
  // (as in the picture: it is drawn one render deep, so no stand-in is ever made for depth 0)
  beforeAll(() => void (renderer._callDepth = 1));
  afterAll(() => void (renderer._callDepth = 0));
  const room = () => (renderer as unknown as { bunchRoom: { refilled: number } }).bunchRoom;
  const things = (n: number, m: THREE.Material, x0 = 0) =>
    Array.from({ length: n }, (_, i) => {
      const o = new THREE.Mesh(box(x0 + i), m);
      o.updateMatrixWorld();
      return o;
    });
  /** Where each stretch's first corner lies, read as the card would read it. */
  const places = (got: Drawn[]) =>
    got.flatMap(({ mesh, runs }) => {
      const at: number[] = [];
      for (let i = 0; i < runs.length; i += 5) {
        const { index, attributes } = mesh.geometry;
        let x = 0;
        for (let k = 0; k < runs[i]!; k++) x += attributes.position!.getX(index!.getX(runs[i + 2]! + k) + runs[i + 3]!) / runs[i]!;
        at.push(Math.round(x));
      }
      return at;
    });

  it('goes on drawing every one, in the pass that fills it and after', () => {
    const lit = new MeshStandardNodeMaterial();
    const ms = things(300, lit);
    const before = room().refilled;
    const all = Array.from({ length: 300 }, (_, i) => i);
    const got = draw(ms);
    expect(room().refilled).toBeGreaterThan(before);
    expect(places(got)).toEqual(all);
    draw(ms);
    const after = room().refilled;
    const again = draw(ms);
    expect(places(again)).toEqual(all);
    expect(again).toHaveLength(1);
    // all are seated by now: it is not filled again every frame
    draw(ms);
    expect(room().refilled).toBe(after);
  });

  it('lets go of the full one only when nothing that is being drawn can still want it', () => {
    const lit = new MeshStandardNodeMaterial();
    const [first] = draw(things(100, lit));
    let freed = 0;
    first!.mesh.geometry.addEventListener('dispose', () => freed++);
    draw(things(100, lit, 100));
    expect(freed).toBe(0);
    const frames = (n: number) => {
      renderer._callDepth = 0;
      for (let i = 0; i < n; i++) draw([]);
      renderer._callDepth = 1;
    };
    frames(200);
    expect(freed).toBe(0); // (a program for it may still be on its way: render/firsts.ts)
    const later = performance.now() + 11000;
    const clock = vi.spyOn(performance, 'now').mockReturnValue(later);
    frames(1);
    clock.mockRestore();
    expect(freed).toBe(1);
    // whoever still has it in a list can tell
    expect((first!.mesh as THREE.Mesh & { runs?: number[] }).runs).toBeUndefined();
  });

  it('is not filled by who only asks what will draw a thing', () => {
    const lit = new MeshStandardNodeMaterial();
    const before = room().refilled;
    const ms = things(1000, lit);
    const s = drawnAs(ms[0]!)!;
    for (const m of ms) expect(drawnAs(m)).toBe(s);
    expect(room().refilled).toBe(before);
    // and that is the one it is drawn by
    expect(draw([ms[999]!])[0]!.mesh).toBe(s);
  });

  it('does not grow for ever with the shapes of things long gone', () => {
    const lit = new MeshStandardNodeMaterial();
    let size = 0;
    for (let round = 0; round < 60; round++) {
      const got = draw(things(50, lit));
      expect(places(got)).toHaveLength(50);
      size = Math.max(...got.map(({ mesh }) => mesh.geometry.attributes.position!.count));
      for (let i = 0; i < 700; i++) draw([]);
    }
    expect(size).toBe(12000);
  });
});

// (the phone's picture is drawn inside two passes, the desktop's inside one)
describe.each([1, 2])('on a phone, the picture %i deep', (deep) => {
  const look = new THREE.PerspectiveCamera(50, 0.5, 0.1, 1000);
  const sun = new THREE.OrthographicCamera();
  const moving = { name: 'Shadow Map / moving', overrideMaterial: { isShadowPassMaterial: true } };
  const lit = new MeshStandardNodeMaterial();
  const thing = (x: number, y: number, z: number) => {
    const o = new THREE.Mesh(box(0), lit);
    o.geometry.computeBoundingSphere();
    o.castShadow = true;
    o.position.set(x, y, z);
    o.updateMatrixWorld();
    return o;
  };
  /** How many of `os` are drawn, by this camera and in this scene. */
  const shown = (os: THREE.Mesh[], camera: THREE.Camera, scene: object): number => {
    const list = os.map((object) => ({ object, geometry: object.geometry, material: object.material, z: object.position.distanceTo(look.position), group: null }));
    drawn.length = 0;
    (renderer._renderObjects as (...a: unknown[]) => void).call(renderer, list, camera, scene, null, null);
    return drawn.flatMap(({ runs }) => runs.filter((_, i) => i % 5 === 1)).reduce((a, c) => a + c, 0);
  };
  beforeAll(() => {
    setTier(true);
    renderer._callDepth = deep;
    (renderer as unknown as { _currentRenderContext: object })._currentRenderContext = { height: 874 };
    look.updateMatrixWorld();
    look.updateProjectionMatrix();
  });
  afterAll(() => {
    setTier(false);
    renderer._callDepth = 0;
    ROOFED.length = 0;
  });

  it('says what will draw a thing in that picture', () => {
    const o = thing(0, 0, -20);
    shown([o], look, {});
    expect(drawnAs(o)).toBe(drawn[0]!.mesh);
  });

  it('leaves out a loose thing under three dots high, and only there', () => {
    const [near, far] = [thing(0, 0, -20), thing(0, 0, -900)];
    expect(shown([near, far], look, {})).toBe(1);
    tier.dots = 0;
    expect(shown([near, far], look, {})).toBe(2);
    tier.dots = 3;
  });

  it('leaves out a rigid thing out of the picture that says it is never to be asked, unless its shape changes', () => {
    const behind = thing(0, 0, 60);
    behind.frustumCulled = false;
    behind.scale.x = -1;
    behind.updateMatrixWorld();
    drawn.length = 0;
    shown([behind], look, {});
    expect(drawn).toEqual([]);
    behind.position.z = -20;
    behind.updateMatrixWorld();
    drawn.length = 0;
    shown([behind], look, {});
    expect(drawn.map((d) => d.mesh)).toEqual([behind]);
    behind.position.z = 60;
    behind.updateMatrixWorld();
    drawn.length = 0;
    behind.geometry.attributes.position!.needsUpdate = true;
    shown([behind], look, {});
    expect(drawn.map((d) => d.mesh)).toEqual([behind]);
  });

  it('leaves nothing out while things are made ready ahead: they stand anywhere', () => {
    const behind = thing(0, 0, 60);
    behind.frustumCulled = false;
    behind.renderOrder = 1;
    // (a shape nobody has touched since it was made: `translate` counts as a change, and what changes is never left out)
    behind.geometry.setAttribute('position', behind.geometry.attributes.position!.clone());
    expect(behind.geometry.attributes.position!).toHaveProperty('version', 0);
    const firsts = { making: true };
    Object.assign(renderer, { firsts });
    try {
      shown([behind], look, {});
      expect(drawn.map((d) => d.mesh)).toEqual([behind]);
      firsts.making = false;
      shown([behind], look, {});
      expect(drawn).toEqual([]);
    } finally {
      delete (renderer as { firsts?: unknown }).firsts;
    }
  });

  it('draws into the map of what moves only what can throw its shadow into the picture', () => {
    shown([], look, {});
    // the lens looks along -z; the sun stands low in the west (-x) and a little toward it (+z)
    const ahead = thing(0, 0, -20);
    const behind = thing(0, 0, 60);
    // out of the picture on the sun's side: its shadow falls into it
    const west = thing(-10, 0, -14);
    const east = thing(40, 0, -20);
    expect([ahead, behind, west, east].map((o) => shown([o], sun, moving))).toEqual([1, 0, 1, 0]);
    // the kept map, which outlasts the view, has them all
    expect(shown([ahead, behind, west, east], sun, { ...moving, name: 'Shadow Map / still' })).toBe(4);
    // too far off for a shadow to be made out: the blot under it does
    expect(shown([thing(0, 0, -24)], sun, moving)).toBe(0);
    // in a room the lens is not near: none; from its door: yes
    ROOFED.push({ mid: new THREE.Vector3(0, 0, -20), half: new THREE.Vector3(4, 3, 4) });
    expect(shown([ahead], sun, moving)).toBe(0);
    // (a house that stands only at some stages of the town hides nobody)
    ROOFED[0]!.when = {};
    expect(shown([ahead], sun, moving)).toBe(1);
    delete ROOFED[0]!.when;
    ROOFED[0]!.half.z = 18;
    expect(shown([ahead], sun, moving)).toBe(1);
  });
});
