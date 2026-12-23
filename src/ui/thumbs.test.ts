// "Thumb buttons at rest / with guns: 4 / 7", none over another, none too
// small for a thumb, none off the glass (docs/V3-MASTER-PLAN.md section 4).
// The same is counted on the real page: tools/ground/screen.mjs.
import { describe, expect, it } from 'vitest';
import { aimDoes, boxOf, dodgeDoes, gapBetween, LAYOUTS, pickLayout, placeOf, THUMBS, thumbsShown, WHEEL, WHEEL_AT, wheelPick, type ThumbFacts } from './thumbs-logic';

const rest: ThumbFacts = { gun: false, fight: false, prompt: false, gap: false, hurt: false, tonics: 3, hasGun: true, skill1: true, skill2: true, ride: 'none' };
const names = (f: Partial<ThumbFacts>) => [...thumbsShown({ ...rest, ...f })].sort();
const SCREENS = [
  [402, 874],
  [390, 664],
  [375, 553],
  [430, 932],
] as const;

describe('which buttons show', () => {
  it('three at rest, and a prompt when there is one makes four', () => {
    expect(names({})).toEqual(['attack', 'dodge', 'wheel']);
    expect(names({ prompt: true })).toEqual(['attack', 'dodge', 'prompt', 'wheel']);
  });

  it('seven with the guns out: fire, aim, dodge, two skills, tonic, wheel', () => {
    expect(names({ gun: true })).toEqual(['aim', 'attack', 'dodge', 'heal', 'skill1', 'skill2', 'wheel']);
  });

  it('never more than seven: a prompt takes the place of a button', () => {
    for (const gun of [false, true])
      for (const fight of [false, true])
        for (const prompt of [false, true])
          for (const hurt of [false, true]) {
            const n = thumbsShown({ ...rest, gun, fight, prompt, hurt });
            expect(n.size).toBeLessThanOrEqual(7);
            if (gun && prompt) expect([...n]).toEqual(expect.arrayContaining(['prompt', 'attack', 'aim', 'dodge', 'skill1', 'heal', 'wheel']));
          }
  });

  it('a tonic shows at rest only for the hurt who have one', () => {
    expect(names({ hurt: true })).toContain('heal');
    expect(names({ hurt: true, tonics: 0 })).not.toContain('heal');
  });

  it('dodge jumps at a gap; aim draws the gun from the blade', () => {
    expect(dodgeDoes({ gap: false, ride: 'none' })).toBe('dodge');
    expect(dodgeDoes({ gap: true, ride: 'none' })).toBe('jump');
    expect(dodgeDoes({ gap: true, ride: 'none', marked: true })).toBe('dodge');
    expect(dodgeDoes({ gap: false, ride: 'horse' })).toBe('jump');
    // (a handcar's and a cart's brake)
    expect(dodgeDoes({ gap: false, ride: 'line' })).toBe('dodge');
    expect(aimDoes(true)).toBe('aim');
    expect(aimDoes(false)).toBe('holster');
  });

  it('jumps what is low and ahead, foes or not; with nothing there it is the roll', () => {
    expect(dodgeDoes({ gap: false, low: true, ride: 'none' })).toBe('jump');
    expect(dodgeDoes({ gap: false, low: true, ride: 'none', marked: true })).toBe('jump');
    expect(dodgeDoes({ gap: false, low: false, ride: 'none', marked: true })).toBe('dodge');
    // (the brake stays the brake)
    expect(dodgeDoes({ gap: false, low: false, ride: 'line' })).toBe('dodge');
  });

  it('does what the hint on the screen says, whatever else is so', () => {
    for (const gap of [false, true])
      for (const low of [false, true])
        for (const marked of [false, true])
          for (const hint of ['jump', 'dodge'] as const) expect(dodgeDoes({ gap, low, marked, hint, ride: 'none' })).toBe(hint);
  });
});

it('keeps the resting left thumb on the stick when the tonic appears', () => {
  for (const [w,h] of SCREENS) {
    for (const key of ['heal','wheel','dodge'] as const) {
      const b = boxOf(LAYOUTS[1].tall.at[key], w, h);
      for (const y of [h-160, h-219, h-265]) {
        expect(y + 10, key).toBeLessThan(b.y);
      }
    }
  }
});

describe.each([1, 2, 3] as const)('layout %i', (k) => {
  const l = LAYOUTS[k];
  const round = l.look === 'disc';
  const each = (fn: (boxes: [string, ReturnType<typeof boxOf>][], W: number, H: number, side: typeof l.tall) => void) => {
    for (const [a, b] of SCREENS)
      for (const [W, H, side] of [
        [a, b, l.tall],
        [b, a, l.wide],
      ] as const)
        fn(THUMBS.filter((t) => t !== 'prompt').map((t) => [t, boxOf(placeOf(side, t), W, H)]), W, H, side);
  };

  it('no button lies over another, or within 3 px of it', () => {
    each((boxes, W, H) => {
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(gapBetween(boxes[i]![1], boxes[j]![1], round), `${boxes[i]![0]} and ${boxes[j]![0]} at ${W} x ${H}`).toBeGreaterThanOrEqual(3);
    });
  });

  it('every one is on the glass, and at least 44 px for a thumb', () => {
    each((boxes, W, H) => {
      for (const [n, b] of boxes) {
        expect(Math.min(b.w, b.h), n).toBeGreaterThanOrEqual(44);
        expect(b.x, n).toBeGreaterThanOrEqual(8);
        expect(b.x + b.w, n).toBeLessThanOrEqual(W - 8);
        expect(b.y + b.h, n).toBeLessThanOrEqual(H - 8);
      }
    });
  });

  for (const hand of ['left', 'right']) it('selects every picture from the ' + hand + ' thumb in both orientations', () => {
    each((_, W, H, side) => {
      const ring = boxOf(side.ring, W, H);
      const own = boxOf(placeOf(side, 'wheel'), W, H);
      const mirror = ((own.x < W / 2) === (hand === 'left')) ? 1 : -1;
      const targets = WHEEL.map(({ id, at }) => ({
        id,
        x: mirror * (ring.x + ring.w / 2 + Math.sin(at) * side.ring.w - own.x - own.w / 2) - 6,
        y: ring.y + ring.h / 2 - Math.cos(at) * side.ring.w - own.y - own.h / 2 + 4,
      }));
      for (const t of targets) {
        expect(wheelPick(t.x, t.y, () => true, targets)).toBe(t.id);
        expect(wheelPick(t.x + 22, t.y, () => true, targets)).toBe(t.id);
        expect(wheelPick(t.x, t.y, id => id !== t.id, targets)).toBeNull();
      }
      expect(wheelPick(0, -400, () => true, targets)).toBe('holster');
      expect(wheelPick(0, 0, () => true, targets)).toBeNull();
    });
  });

  it('the open wheel is on the glass, its things clear of each other', () => {
    each((_, W, H, side) => {
      const c = boxOf(side.ring, W, H);
      const at = WHEEL.map((w) => {
        const x = c.x + c.w / 2 + Math.sin(w.at) * side.ring.w;
        const y = c.y + c.h / 2 - Math.cos(w.at) * side.ring.w;
        return { x: x - WHEEL_AT.item / 2, y: y - WHEEL_AT.item / 2, w: WHEEL_AT.item, h: WHEEL_AT.item };
      });
      const own = boxOf(placeOf(side, 'wheel'), W, H);
      for (let i = 0; i < at.length; i++) {
        expect(gapBetween(at[i]!, own, round), `${WHEEL[i]!.id} and the wheel's own button`).toBeGreaterThanOrEqual(3);
        expect(at[i]!.x).toBeGreaterThanOrEqual(8);
        expect(at[i]!.x + at[i]!.w).toBeLessThanOrEqual(W - 8);
        expect(at[i]!.y).toBeGreaterThanOrEqual(8);
        expect(at[i]!.y + at[i]!.h).toBeLessThanOrEqual(H - 8);
        for (let j = i + 1; j < at.length; j++) expect(gapBetween(at[i]!, at[j]!, true)).toBeGreaterThan(8);
      }
    });
  });
});

describe('the wheel', () => {
  const all = () => true;
  it('a slide picks what it points at, a tap picks nothing', () => {
    expect(wheelPick(0, -60, all)).toBe('holster');
    expect(wheelPick(0, 60, all)).toBe('mount');
    expect(wheelPick(50, -30, all)).toBe('lariat');
    expect(wheelPick(3, 4, all)).toBeNull();
    expect(wheelPick(0, -60, (id) => id !== 'holster')).toBeNull();
  });
  it('every way it can be slid is somebody', () => {
    for (let a = 0; a < 6.28; a += 0.05) expect(wheelPick(Math.sin(a) * 50, -Math.cos(a) * 50, all)).not.toBeNull();
  });
  it('?hud= picks a painted screen, and the first is the one in use', () => {
    expect(pickLayout('')).toBe(1);
    expect(pickLayout('?hud=3&touch')).toBe(3);
    expect(pickLayout('?hud=9')).toBe(1);
  });
});
