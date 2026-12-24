import { describe, expect, it } from 'vitest';
import { newGame } from '../../game/rules';
import { POIS } from '../../world/pois';
import { buildMarks, MapRenderer, type MapView } from '../minimap';
import { HALF, nameBox, placeNames, type Box, type Name } from './names';
import { fitScale } from './survey';

const over = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const name = (o: Partial<Name>): Name => ({ x: 100, y: 100, r: 10, w: 80, rank: 4, far: 0, ...o });

describe('names on the map', () => {
  it('of two in one place the more important stays, and of two alike the nearer', () => {
    // walled in: only the place to the right is open
    const walls: Box[] = [{ x0: 0, y0: 0, x1: 108, y1: 200 }, { x0: 0, y0: 0, x1: 400, y1: 88 }, { x0: 0, y0: 112, x1: 400, y1: 200 }];
    const two = (a: Partial<Name>, b: Partial<Name>) => placeNames([name(a), name(b)], walls, [], 400, 200).map((x) => !!x);
    expect(two({ rank: 4 }, { rank: 1 })).toEqual([false, true]);
    expect(two({ far: 200 }, { far: 30 })).toEqual([false, true]);
    expect(two({ far: 30 }, { far: 200 })).toEqual([true, false]);
  });

  it('goes to the other side of its mark before it lies along the rails', () => {
    const rail: number[] = [];
    for (let x = 105; x < 220; x += 6) rail.push(x, 100);
    expect(placeNames([name({})], [], [], 400, 200)[0]!.x).toBeGreaterThan(100);
    expect(placeNames([name({})], [], rail, 400, 200)[0]!.x).toBeLessThan(100);
    // and crosses them when there is nowhere else
    expect(placeNames([name({})], [{ x0: 0, y0: 0, x1: 108, y1: 200 }, { x0: 0, y0: 0, x1: 400, y1: 88 }, { x0: 0, y0: 112, x1: 400, y1: 200 }], rail, 400, 200)[0]).toBeTruthy();
  });

  // the whole mesa found, as late in the game as it gets, and drawn by the game's own hand
  const save = newGame();
  save.discovered = POIS.map((p) => p.id);
  const marks = buildMarks(save.discovered);
  const c = new Proxy({} as Record<string, unknown>, {
    get: (o, k) => (k === 'measureText' ? (t: string) => ({ width: t.length * 8.4 }) : k in o ? o[k as string] : () => {}),
    set: (o, k, v) => ((o[k as string] = v), true),
  }) as unknown as CanvasRenderingContext2D;
  const draw = (w: number, h: number, o: Partial<MapView>) => {
    const r = new MapRenderer({ heightAt: () => 250 });
    Object.assign(r, { relief: {} });
    r.drawFull(c, w, h, {
      cx: 250, cz: 250, scale: fitScale(w, h), dpr: 2, player: { pos: { x: 262, z: 208 }, yaw: 0 }, pois: marks, waypoints: [],
      corner: { w: 62, h: 160, bottom: h > w }, ...o,
    });
    return r;
  };

  for (const [w, h] of [[760, 640], [402, 696], [448, 416]] as const) {
    it(`at the first opening, ${w} by ${h}, and at every zoom, no name lies on a name, a mark or a button`, () => {
      for (const scale of [fitScale(w, h), 1.3, 1.7, 2.5, 4, 8]) {
        for (const [cx, cz] of scale === fitScale(w, h) ? [[250, 250]] : [[250, 250], [230, 80], [80, 200], [430, 210]]) {
          const r = draw(w, h, { scale, cx, cz });
          const put = r.named.map((n) => ({ id: n.id, box: nameBox(n, n.x, n.y) }));
          for (let i = 0; i < put.length; i++) {
            for (let j = 0; j < i; j++) expect(over(put[i]!.box, put[j]!.box), `${put[i]!.id} on ${put[j]!.id}`).toBe(false);
            for (const s of r.solid) expect(over(put[i]!.box, s), put[i]!.id).toBe(false);
          }
        }
      }
      expect(draw(w, h, {}).named.length).toBeGreaterThan(6);
    });
  }

  it('a name that had to wait comes when one zooms in on it', () => {
    for (const m of marks.filter((x) => x.named)) {
      const at = [1, 1.5, 2.5, 4, 6, 9].some((scale) => draw(760, 640, { scale, cx: m.x + 8, cz: m.z + 8, player: { pos: { x: 10, z: 490 }, yaw: 0 } }).named.some((n) => n.id === m.id));
      expect(at, m.name).toBe(true);
    }
  });

  it('a line of words is as high as its box says', () => {
    const b = nameBox({ w: 50 }, 20, 40);
    expect([b.y1 - b.y0, b.x1 - b.x0]).toEqual([2 * HALF, 58]);
  });
});
