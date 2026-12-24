// What the money puts up, as shapes: a colour that is read as a gloss of six million was a white sun over the trough.
import { describe, expect, it } from 'vitest';
import { MeshBuilder } from '../../chars/build';
import { HOOKS, onTheGlass, roomNine, toLet } from './room-nine';
import * as S from './want-shapes';

const plate = 'f'.repeat(S.PLATE.w * S.PLATE.h);
const SHAPES: Record<string, (m: MeshBuilder) => void> = {
  cup: S.cupOnBar, plate: S.brassPlate, bell: S.mareBell, stand: (m) => S.coatStand(m, 0.5), coat: S.longCoat, stake: (m) => S.stake(m, ['Wanted', 'water']), bench: S.rimBench,
  bare: (m) => S.jimsGrave(m, false), marked: (m) => S.jimsGrave(m, true), photo: (m) => S.framed(m, plate), trough: S.stoneTrough, board: (m) => S.townBoard(m, 131), clock: (m) => S.townClock(m, 11, 42), crate: S.rocketCrate,
  gilt: onTheGlass, toLet, empty: (m) => roomNine(m, { bed: false, wall: false, taken: [] }), full: (m) => roomNine(m, { bed: true, wall: true, taken: HOOKS }),
};

/** The bank's window over its floor: the blind ends above the upper sash's middle, and the rail where the sashes meet is here. */
const RAIL = 1.52, SILL = 0.795;

it('the name on the bank\'s glass can be read: large, on the dark, and no bar of the window behind it', () => {
  const m = new MeshBuilder();
  onTheGlass(m);
  const { color, position } = m.geometry().attributes;
  const box = (want: (light: number) => boolean) => {
    const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity, n: 0 };
    for (let i = 0; i < position!.count; i++) {
      if (!want(color!.getX(i))) continue;
      const [x, y, z] = [position!.getX(i), position!.getY(i), position!.getZ(i)];
      Object.assign(b, { x0: Math.min(b.x0, x), x1: Math.max(b.x1, x), y0: Math.min(b.y0, y), y1: Math.max(b.y1, y), z0: Math.min(b.z0, z), z1: Math.max(b.z1, z), n: b.n + 1 });
    }
    return b;
  };
  const gilt = box((r) => r > 0.3), dark = box((r) => r < 0.05);
  expect(dark.n, 'something dark behind the letters').toBeGreaterThan(0);
  expect(gilt.x0).toBeGreaterThan(dark.x0);
  expect(gilt.x1).toBeLessThan(dark.x1);
  expect(gilt.y0).toBeGreaterThan(dark.y0);
  expect(gilt.y1).toBeLessThan(dark.y1);
  expect(gilt.z0).toBeGreaterThan(dark.z0);
  expect(gilt.x1 - gilt.x0, 'as wide as the pane allows').toBeGreaterThan(1.05);
  expect(dark.x1 - dark.x0).toBeLessThan(1.4);
  expect(dark.y1).toBeLessThan(RAIL);
  expect(dark.y0).toBeGreaterThan(SILL);
});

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
