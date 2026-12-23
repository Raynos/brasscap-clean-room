// Letting go of what has left the world. three.js r188 keeps a record of
// every mesh it has ever drawn, in a plain list, until the mesh or its
// material says it is disposed of; a disposed geometry is not enough. A gun's
// material is shared by every gun, so nobody disposes of it: each outlaw put
// away left the gun in his hand on that list, the gun held his hand, and the
// hand held the rest of him. Some 230 bodies after one tour, 135 MB.
//
// So rather than ask every maker of bodies to remember, the list is gone
// through now and then, a little at a time: a mesh that has been out of the
// scene for `AWAY` seconds is forgotten. If it comes back it is drawn as if
// new (its shader is kept while others of its kind share it).
import * as THREE from 'three';

interface Used {
  usedTimes: number;
}
interface Pipeline extends Used {
  vertexProgram?: Used;
  fragmentProgram?: Used;
}
interface RenderObject {
  object: THREE.Object3D;
  scene: THREE.Object3D;
  dispose(): void;
}
/** The parts of r188's renderer this reads. */
interface Insides {
  _objects?: { _renderObjects?: Set<RenderObject> };
  _pipelines?: { get(o: RenderObject): { pipeline?: Pipeline } };
  _nodes?: { get(o: RenderObject): { nodeBuilderState?: Used } };
  _attributes?: { get(a: object): { version?: number } };
  _geometries?: { has(g: THREE.BufferGeometry): boolean };
}

/** Seconds out of the scene before a mesh is forgotten: folk indoors for a moment are not. */
export const AWAY = 25;
/** Seconds between looks. */
const EVERY = 3;

const since = new WeakMap<RenderObject, number>();
const pinned = new WeakSet<object>();
let next = 0;
let warned = false;

const topOf = (o: THREE.Object3D): THREE.Object3D => {
  while (o.parent) o = o.parent;
  return o;
};

/** A shader that several share outlives the last of them: the next to come along would be built it again, a dropped frame. */
function pin(u: Used | undefined, by: number): void {
  if (!u || pinned.has(u) || by < 2) return;
  pinned.add(u);
  u.usedTimes++;
}

/** Call once a frame, between frames. `now` in seconds. Returns how many were let go. */
export function letGo(renderer: unknown, scene: THREE.Scene, now: number): number {
  if (now < next) return 0;
  next = now + EVERY;
  const r = renderer as Insides;
  const all = r._objects?._renderObjects;
  if (!all) {
    if (!warned && r._objects) console.warn('render/letgo.ts: this three.js keeps its render objects elsewhere; what leaves the world stays in memory');
    warned = !!r._objects;
    return 0;
  }
  let gone = 0;
  all.forEach((o) => {
    if (o.scene !== scene || topOf(o.object) === scene) {
      if (since.has(o)) since.delete(o);
      return;
    }
    const t = since.get(o);
    if (t === undefined) since.set(o, now);
    else if (now - t > AWAY) {
      const p = r._pipelines?.get(o).pipeline;
      if (p) {
        const n = p.usedTimes;
        pin(p, n);
        pin(p.vertexProgram, n);
        pin(p.fragmentProgram, n);
      }
      const s = r._nodes?.get(o).nodeBuilderState;
      pin(s, s?.usedTimes ?? 0);
      o.dispose();
      gone++;
    }
  });
  return gone;
}

/**
 * The world is built in the page's memory and copied to the graphics chip the
 * first time each piece is drawn; on a phone those are one and the same
 * memory, held twice. What only the picture reads (`PAINT`) is dropped from
 * the page once it is over there. Places stay: the camera casts its rays at
 * them. (After a lost device the page starts afresh, game/lost.ts, so nothing
 * needs the copy to come back from.) The mines go the other way: they keep
 * the page's copy, a tenth of the world and seldom seen, and the chip's is
 * given back once nobody has been near them for `DEEP` seconds.
 */
const PAINT = ['color', 'grain'] as const;
export const DEEP = 40;

export class WorldKeep {
  private paint: THREE.BufferAttribute[] = [];
  private deep: { o: THREE.Mesh; seen: number; out: boolean }[] = [];
  private next = 0;
  /** Bytes dropped from the page, and given back by the mines so far. */
  dropped = 0;
  givenBack = 0;

  /** `roots`: the built world. Things marked `userData.deep` are the mines'. */
  constructor(...roots: THREE.Object3D[]) {
    const kept = new Set<object>();
    const all = new Set<THREE.BufferAttribute>();
    for (const root of roots) root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const deep = !!m.userData.deep;
      if (deep) this.deep.push({ o: m, seen: 0, out: true });
      for (const n of PAINT) {
        const a = m.geometry.attributes[n] as THREE.BufferAttribute | undefined;
        if (!a || !ArrayBuffer.isView(a.array) || a.usage !== THREE.StaticDrawUsage) continue;
        if (deep || (a as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute) kept.add(a);
        else all.add(a);
      }
    });
    // (a kind of plant or stone that grows in the mines too is theirs)
    all.forEach((a) => {
      if (!kept.has(a)) this.paint.push(a);
    });
  }

  /** Call once a frame, between frames. `now` in seconds. */
  update(renderer: unknown, now: number): void {
    if (now < this.next) return;
    this.next = now + EVERY;
    const r = renderer as Insides;
    if (!r._attributes) return;
    let n = 0;
    for (let i = 0; i < this.paint.length; i++) {
      const a = this.paint[i]!;
      if (r._attributes.get(a).version === undefined) {
        this.paint[n++] = a;
        continue;
      }
      this.dropped += a.array.byteLength;
      // (its kind is still asked for, when a shader is made for it: the same kind, empty)
      a.array = new (a.array.constructor as new (n: number) => THREE.TypedArray)(0);
    }
    this.paint.length = n;
    for (let i = 0; i < this.deep.length; i++) {
      const d = this.deep[i]!;
      if (d.o.visible) {
        d.seen = now;
        d.out = false;
      } else if (!d.out && now - d.seen > DEEP) {
        d.out = true;
        for (const k in d.o.geometry.attributes) this.givenBack += (d.o.geometry.attributes[k] as THREE.BufferAttribute).array.byteLength;
        d.o.geometry.dispose();
      }
    }
  }
}
