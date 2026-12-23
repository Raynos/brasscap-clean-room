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
export type Works = Partial<Record<'hammer' | 'lever' | 'hinge' | 'cylinder' | 'sight', Span>>;

// Rigid spans in a single vertex buffer. A stroke always starts from
// the original positions, so no number of shots can bend the steel.
export function mechanism(geo: THREE.BufferGeometry, parts: Works) {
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
  sight?.(-Math.PI / 2);
  let elapsed = 1, chamber = 0;
  return {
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
