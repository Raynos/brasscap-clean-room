// Three r188 holds a draw until either its object or its material says
// dispose. Check for forgotten draws in development. Owners release them
// immediately (dispose.ts), or mark a detached prop kept for reuse.
import * as THREE from 'three';
import { refuse, type Shared } from './bunch';
import { firsts } from './firsts';

interface RenderObject {
  object: THREE.Object3D;
  scene: THREE.Object3D;
}

interface Insides {
  _objects?: { _renderObjects?: Set<RenderObject> };
  _attributes?: { get(a: object): { version?: number } };
  _geometries?: { has(g: THREE.BufferGeometry): boolean };
}

const EVERY = 3;
export const AWAY = 25;
const since = new WeakMap<RenderObject, number>();
let next = 0;
/** Where the walk over them has got to: a few each frame, not all of them in one. */
let walk: Iterator<RenderObject> | null = null;
const A_FRAME = 200;

/** Warn once per detached draw. Log strings only, so the console never holds the mesh. */
export function checkDetached(renderer: unknown, scene: THREE.Scene, now: number): void {
  if (!walk) {
    if (now < next) return;
    next = now + EVERY;
    walk = (renderer as Insides)._objects?._renderObjects?.values() ?? null;
    if (!walk) return;
  }
  for (let i = 0; i < A_FRAME; i++) {
    const at = walk.next();
    if (at.done) {
      walk = null;
      return;
    }
    const draw = at.value;
    if (draw.scene !== scene) continue;
    let root = draw.object;
    while (root.parent) root = root.parent;
    // (three's own mesh for the sky hangs in no scene, and is drawn every frame)
    if (root === scene || root.userData.kept || root.name === 'Background.mesh') {
      since.delete(draw);
      continue;
    }
    const t = since.get(draw);
    if (t === undefined) since.set(draw, now);
    else if (now - t > AWAY) {
      console.warn(`Detached draw still held by Three: ${draw.object.name || draw.object.type} #${draw.object.id} in ${root.name || root.type} #${root.id}`);
      since.set(draw, Infinity);
    }
  }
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

/** Empty a list the card has. (Its kind is still asked for, when a shader is made for it: the same kind, empty.) */
function letGo(a: THREE.BufferAttribute): void {
  if (!a.array.length) return;
  a.array = new (a.array.constructor as new (n: number) => THREE.TypedArray)(0);
  a.clearUpdateRanges();
  // whoever changes it from now on hears of it there and then, and nothing is sent
  let said = false;
  Object.defineProperty(a, 'needsUpdate', {
    configurable: true,
    set(on: boolean) {
      if (on && !said) refuse(a);
      said = true;
    },
  });
}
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
        a.name ||= n;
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
    // (the first picture is out: from here on nothing new may hold a frame up)
    const f = firsts();
    if (f) {
      f.on = true;
      f.ahead(f.room());
    }
    if (now < this.next) return;
    this.next = now + EVERY;
    const r = renderer as Insides;
    if (!r._attributes) return;
    let n = 0;
    for (let i = 0; i < this.paint.length; i++) {
      const a = this.paint[i]!;
      // (a block's is a window on a list its whole kind shares, and only that is on the card: render/bunch.ts)
      const { shared = a } = a as Shared;
      const { version } = r._attributes.get(shared);
      // (nor while a change to it is still to be sent: it could not be, from an empty list)
      if (version === undefined || (shared.array.length && (version !== shared.version || (a as Shared).unsent?.()))) {
        this.paint[n++] = a;
        continue;
      }
      this.dropped += a.array.byteLength;
      letGo(a);
      letGo(shared);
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
