import { describe, expect, it } from 'vitest';
import { cellKey, INTERIOR_SEE, inRock, MESA_BELOW, MESA_TOP, mesaHidden, NO_SKY, rockSeen, storey, UNDER } from './cull-logic';

describe('dresser cells', () => {
  it('puts a prop well under the ground and out of the sky in the rock; on it, a little under (a cellar, a ditch) or under an overhang, on the surface', () => {
    expect(inRock(120, 250, 0)).toBe(true);
    expect(inRock(250, 250, 0)).toBe(false);
    expect(inRock(250 - UNDER + 0.5, 250, 0)).toBe(false);
    expect(inRock(250 - UNDER - 0.5, 250, 0)).toBe(true);
    expect(inRock(120, 250, 0.2)).toBe(false);
  });

  it('keys the rock apart from the surface over it', () => {
    expect(cellKey(120, 60, false, 50)).toBe('2,1');
    expect(cellKey(120, 60, true, 50)).toBe('2,1,r');
    expect(cellKey(-1, 49.9, false, 50)).toBe('-1,0');
  });

  it('keys a cell by storey, so the canyon floor is not one cell with the rim over it', () => {
    expect(cellKey(120, 60, false, 50, 250)).toBe('2,1');
    expect(cellKey(120, 60, false, 50, 40)).toBe('2,1,b0');
    expect(cellKey(120, 60, true, 50, 40)).toBe('2,1,b0,r');
    expect(cellKey(120, 60, false, 50, 340)).toBe('2,1,b2');
    expect(storey(179)).not.toBe(storey(181));
  });

  it('shows a rock cell only from close, as the rock interior is', () => {
    expect(rockSeen(10, 30)).toBe(true);
    expect(rockSeen(30 + INTERIOR_SEE - 1, 30)).toBe(true);
    expect(rockSeen(30 + INTERIOR_SEE + 1, 30)).toBe(false);
  });

  it('hides a mesa top only from an eye deep in the rock, under it, that sees no sky', () => {
    expect(mesaHidden(240, 124, 0)).toBe(true);
    // a mesa top seen from the canyon floor, from near a mine mouth, from up on it
    expect(mesaHidden(240, 20, 0.3)).toBe(false);
    expect(mesaHidden(240, 124, NO_SKY * 3)).toBe(false);
    expect(mesaHidden(240, 240 - MESA_BELOW + 1, 0)).toBe(false);
    // a cell down in the canyon is never a mesa top
    expect(mesaHidden(MESA_TOP - 1, 20, 0)).toBe(false);
  });
});
