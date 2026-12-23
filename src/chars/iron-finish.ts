import { type Col } from './build';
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
export type Works = Partial<Record<'hammer' | 'lever' | 'hinge' | 'cylinder', Span>>;
