import * as THREE from 'three';
import type { Col } from './build';
import type { WeaponDef } from '../game/defs';

export type Finish = Pick<WeaponDef, 'id' | 'rarity'>;
export interface Stock { wood: Col; steel: Col; trim: Col; grade: number; id: string }
const grade = { common: 0, fine: 1, rare: 2, epic: 3, legendary: 4 };

export function finish(w?: Finish, accent = 0xc9973a): Stock {
  const n = grade[w?.rarity ?? 'common'];
  return {
    id: w?.id ?? '', grade: n,
    wood: [0x4a2818, 0x71351e, 0x532b23, 0x352229, 0x472023][n],
    steel: [0x30303f, 0x263347, 0x575a69, 0x787788, 0x322c3f][n],
    trim: [accent, 0xe4a850, 0xcad1db, 0xffc360, 0xffdd94][n],
  };
}

type Span = [first: number, end: number, pivotY: number, pivotZ: number];
export type Works = Partial<Record<'hammer' | 'lever' | 'hinge' | 'cylinder' | 'sight' | 'barrels' | 'crank' | 'drum', Span>> & {
  /** How many barrels go round. */
  count?: number;
};
/** Rounds to one turn of a crank, and to one of a drum. */
const PER_CRANK = 4, PER_DRUM = 24;

// Rigid spans in a single vertex buffer. A stroke always starts from
// the original positions, so no number of shots can bend the steel.
export function mechanism(geo: THREE.BufferGeometry, parts: Works, handle?: THREE.Vector3) {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const make = (span: Span | undefined, axial = false) => {
    if (!span) return;
    const [start, end, y, z] = span;
    const rest = pos.array.slice(start * 3, end * 3);
    let last = 0;
    return (angle: number) => {
      if (last === angle) return;
      last = angle;
      const c = Math.cos(angle), s = Math.sin(angle);
      for (let i = 0, j = start * 3; i < rest.length; i += 3, j += 3) {
        const dy = rest[i + 1] - y;
        if (axial) {
          pos.array[j] = rest[i] * c - dy * s;
          pos.array[j + 1] = y + rest[i] * s + dy * c;
        } else {
          const dz = rest[i + 2] - z;
          pos.array[j + 1] = y + dy * c - dz * s;
          pos.array[j + 2] = z + dy * s + dz * c;
        }
      }
      pos.needsUpdate = true;
    };
  };
  const hammer = make(parts.hammer), lever = make(parts.lever);
  const hinge = make(parts.hinge), cylinder = make(parts.cylinder, true);
  const sight = make(parts.sight);
  const barrels = make(parts.barrels, true), crank = make(parts.crank);
  // The drum lies on its back and turns about the upright through its middle (its span says where: across, along); off its seat it goes wherever the hand that has it goes.
  const pan = parts.drum;
  const lies = pan && pos.array.slice(pan[0] * 3, pan[1] * 3);
  let turned = 0;
  let held = false;
  function drum(at: THREE.Matrix4 | null): void {
    if (!pan || !lies || (!at && !held && turned === lastDrum)) return;
    held = !!at;
    lastDrum = turned;
    const a = -(turned / PER_DRUM) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    for (let i = 0, j = pan[0] * 3; i < lies.length; i += 3, j += 3) {
      const x = lies[i]! - pan[2], z = lies[i + 2]! - pan[3];
      _p.set(pan[2] + x * c + z * s, lies[i + 1]!, pan[3] + z * c - x * s);
      if (at) _p.applyMatrix4(at);
      pos.array[j] = _p.x;
      pos.array[j + 1] = _p.y;
      pos.array[j + 2] = _p.z;
    }
    pos.needsUpdate = true;
  }
  let lastDrum = 0;
  const grip = handle?.clone();
  sight?.(-Math.PI / 2);
  let elapsed = 1, chamber = 0;
  return {
    /** Rounds' worth of turning (auto-fire.ts): a barrel on for each, the crank once round for every four, and the hand's place with it. */
    turn(rounds: number) {
      if (rounds === turned || !parts.barrels) return;
      turned = rounds;
      barrels?.((rounds / (parts.count ?? 6)) * 2 * Math.PI);
      const a = (rounds / PER_CRANK) * 2 * Math.PI;
      crank?.(a);
      if (handle && grip && parts.crank) {
        const [, , y, z] = parts.crank;
        const dy = grip.y - y, dz = grip.z - z;
        handle.y = y + dy * Math.cos(a) - dz * Math.sin(a);
        handle.z = z + dy * Math.sin(a) + dz * Math.cos(a);
      }
      if (!held) drum(null);
    },
    /** The drum is in somebody's hand (its seat moved by this, in the gun's own space), or on its seat. */
    drum,
    fire() {
      if (cylinder) chamber = (chamber + 1) % 6;
      elapsed = 0;
    },
    advance(dt: number, open: number, aim: number) {
      sight?.((aim - 1) * Math.PI / 2);
      elapsed = Math.min(1, elapsed + dt);
      const settle = 1 - THREE.MathUtils.smoothstep(elapsed, 0.055, 0.22);
      hammer?.(settle * 0.71);
      cylinder?.((chamber - settle) * Math.PI / 3);
      lever?.(elapsed >= 0.42 ? 0 : -Math.sin(Math.PI * THREE.MathUtils.smoothstep(elapsed, 0.105, 0.42)) * 0.93);
      hinge?.(open * 0.55);
    },
  };
}

const _p = new THREE.Vector3();
