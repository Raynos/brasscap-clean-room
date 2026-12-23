import { describe, expect, it } from 'vitest';
import { fitTag, nearestFirst, TAG_GAP, type Box } from './tags-logic';

// a phone held upright, 402 x 874, with its column of menu buttons on the right
const safe: Box = { left: 6, top: 6, right: 396, bottom: 868 };
const column: Box = { left: 350, top: 130, right: 394, bottom: 370 };
const mini: Box = { left: 296, top: 10, right: 392, bottom: 106 };

describe('fitTag', () => {
  it('leaves a tag in clear air where it is', () => {
    expect(fitTag(200, 500, 120, 40, safe, [column, mini], true, 80)).toEqual({ x: 200, y: 500, hide: false });
  });

  it('keeps a bubble whole on the screen at either edge and at the top', () => {
    expect(fitTag(10, 500, 120, 40, safe, [], true, 80).x).toBe(66);
    expect(fitTag(400, 500, 120, 40, safe, [], true, 80).x).toBe(336);
    expect(fitTag(200, 20, 120, 40, safe, [], true, 80).y).toBe(46);
  });

  it('lets a bare name leave by the edge with its owner', () => {
    expect(fitTag(10, 500, 120, 40, safe, [], false, 80)).toEqual({ x: 10, y: 500, hide: false });
  });

  it('slides a name out from under the button column', () => {
    const f = fitTag(330, 300, 120, 30, safe, [column], false, 78);
    expect(f.hide).toBe(false);
    expect(f.x + 60).toBe(column.left - TAG_GAP);
  });

  it('puts a tag out when its owner is too far under the column to reach', () => {
    expect(fitTag(385, 300, 120, 30, safe, [column], false, 78).hide).toBe(true);
  });

  it('slides to the nearer side of a piece in the open', () => {
    const tracker: Box = { left: 150, top: 200, right: 250, bottom: 240 };
    expect(fitTag(170, 230, 60, 30, safe, [tracker], true, 90).x).toBe(150 - TAG_GAP - 30);
    expect(fitTag(235, 230, 60, 30, safe, [tracker], true, 90).x).toBe(250 + TAG_GAP + 30);
  });

  it('does not slide round a banner: the tag under it is put out', () => {
    const banner: Box = { left: 60, top: 170, right: 340, bottom: 230, hard: true };
    expect(fitTag(200, 220, 120, 40, safe, [banner], true, 400).hide).toBe(true);
    expect(fitTag(200, 400, 120, 40, safe, [banner], true, 400).hide).toBe(false);
  });

  it('gives up when the slide lands on the next piece along', () => {
    const a: Box = { left: 100, top: 200, right: 200, bottom: 240 };
    const b: Box = { left: 0, top: 200, right: 95, bottom: 240 };
    const c: Box = { left: 205, top: 200, right: 400, bottom: 240 };
    expect(fitTag(150, 230, 60, 30, safe, [a, b, c], true, 500).hide).toBe(true);
  });
});

describe('two names side by side', () => {
  it('puts the second beside the first, or out, never over it', () => {
    const first: Box = { left: 140, top: 470, right: 260, bottom: 500 };
    for (let x = 100; x <= 300; x += 5) {
      const f = fitTag(x, 505, 90, 30, safe, [first], true, 63);
      if (!f.hide) expect(f.x + 45 <= first.left - TAG_GAP || f.x - 45 >= first.right + TAG_GAP).toBe(true);
    }
  });

  it('places the nearest first and does not let two at one distance trade places', () => {
    const a = { dist: 5 }, b = { dist: 4.8 }, c = { dist: 2 };
    const list = [a, b, c];
    nearestFirst(list, 0.5);
    expect(list).toEqual([c, a, b]);
    a.dist = 5.6;
    nearestFirst(list, 0.5);
    expect(list).toEqual([c, b, a]);
  });
});
