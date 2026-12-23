// A piece from the packs that moves (a cage, a drum, a bell rope): a mesh of its own, at the level its distance asks
// for. What stands still goes in the field with everything else (field.ts), which is one draw for the lot.
import * as THREE from 'three';
import { MeshBuilder } from '../../chars/build';
import { makeLit } from '../../render/lit';
import { detailReady, shapeOf } from './packs';

/** A level of a piece as a shape, one for everything that wears it. */
const shapes = new Map<string, THREE.BufferGeometry | null>();
function shape(piece: string, lod: number): THREE.BufferGeometry | null {
  const key = `${piece}.${lod}`;
  let s = shapes.get(key);
  if (s === undefined) shapes.set(key, (s = shapeOf(piece, lod)));
  return s;
}

/**
 * What they wear: a ride's material, with next to no light round its edges. That light is for looking towards the low
 * sun, and on a big flat face seen aslant it is not an edge: the lift's drum and its wheel stood cream over the town.
 */
let mat: THREE.ShaderMaterial | null = null;
export function partMaterial(): THREE.ShaderMaterial {
  if (!mat) {
    mat = makeLit({ rim: 0.03 });
    mat.uniforms.uTint!.value.setScalar(0.8);
    mat.userData.kept = true; // every part wears it: a scene's own boards must not take it away with them
  }
  return mat;
}

/** A piece that moves: its level goes by how far off the lens is, and past `gone` it is not drawn. */
export class Part extends THREE.Mesh {
  /** Is it there at all (a gate that is up, a landing's chain)? */
  shown = true;
  private readonly piece: string;
  private readonly reach: readonly [near: number, mid: number, gone: number];
  private lod = 2;

  constructor(piece: string, reach: readonly [number, number, number], plain: (m: MeshBuilder) => void) {
    // (the pack did not come: plain boxes)
    const old = (): THREE.BufferGeometry => {
      const m = new MeshBuilder();
      plain(m);
      return m.geometry();
    };
    super(shape(piece, 2) ?? old(), partMaterial());
    this.name = piece;
    this.piece = piece;
    this.reach = reach;
  }

  see(d: number): void {
    const [near, mid, gone] = this.reach;
    this.visible = this.shown && d < gone;
    // (the close level comes later: the middle shape must not be kept under its name)
    const lod = d < near && detailReady(this.piece) ? 0 : d < mid ? 1 : 2;
    if (lod === this.lod) return;
    this.lod = lod;
    const s = shape(this.piece, lod);
    if (s) this.geometry = s;
  }
}

/** Where a hand goes on something that moves: +y along what it holds, and the name Motion's anim.grip looks for. */
export function grip(side: 'r' | 'l', x: number, y: number, z: number): THREE.Object3D {
  const o = new THREE.Object3D();
  o.name = `grip_${side}`;
  o.position.set(x, y, z);
  return o;
}
