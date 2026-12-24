// What the money puts up, as shapes: a colour that is read as a gloss of six million was a white sun over the trough.
import { describe, expect, it } from 'vitest';
import { MeshBuilder } from '../../chars/build';
import { HOOKS, roomNine, toLet } from './room-nine';
import * as S from './want-shapes';

const plate = 'f'.repeat(S.PLATE.w * S.PLATE.h);
const SHAPES: Record<string, (m: MeshBuilder) => void> = {
  cup: S.cupOnBar, plate: S.brassPlate, bell: S.mareBell, stand: (m) => S.coatStand(m, 0.5), coat: S.longCoat, stake: (m) => S.stake(m, ['Wanted', 'water']), bench: S.rimBench,
  bare: (m) => S.jimsGrave(m, false), marked: (m) => S.jimsGrave(m, true), photo: (m) => S.framed(m, plate), trough: S.stoneTrough, board: (m) => S.townBoard(m, 131), clock: (m) => S.townClock(m, 11, 42), crate: S.rocketCrate,
  toLet, empty: (m) => roomNine(m, { bed: false, wall: false, taken: [] }), full: (m) => roomNine(m, { bed: true, wall: true, taken: HOOKS }),
};

describe('shapes bought', () => {
  for (const [name, draw] of Object.entries(SHAPES)) it(`${name}: colours and gloss a lamp can light`, () => {
    const m = new MeshBuilder();
    draw(m);
    const g = m.geometry();
    const { color, position } = g.attributes;
    expect(position!.count).toBeGreaterThan(20);
    for (const a of [color!, position!]) expect([...a.array].every(Number.isFinite)).toBe(true);
    // (a flame is 5)
    for (let i = 0; i < color!.count; i++) {
      for (const k of [0, 1, 2]) expect(color!.getComponent(i, k)).toBeLessThan(6);
      if (color!.itemSize > 3) expect(color!.getComponent(i, 3)).toBeLessThanOrEqual(1);
    }
    expect(position!.count, 'no more than a room’s worth').toBeLessThan(60000);
  });
});
