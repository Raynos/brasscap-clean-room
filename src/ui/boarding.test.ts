import { expect, it } from 'vitest';
import { LOAD_STAGES, LoadProgress } from '../game/front-logic';
import { progressPercent, ticket } from '../title/title-boarding';

it('counts the completed work, reserving 100 for a frame the GPU has finished', () => {
  const load = new LoadProgress();
  const seen = [progressPercent(load.fraction)];
  for (const s of LOAD_STAGES) {
    load.done(s.id);
    seen.push(progressPercent(load.fraction));
  }
  expect(seen).toEqual([0, 40, 56, 62, 78, 84, 90, 99]);
  expect(progressPercent(load.fraction, 1)).toBe(100);
  expect(progressPercent(1.1)).toBe(99);
  expect(progressPercent(-.1)).toBe(0);
  expect(progressPercent(NaN)).toBe(0);
});

it('keeps the visible rail, the words and the accessible value together across late reports', () => {
  const msg = { dataset: { percent: '' }, textContent: '' };
  const fill = { style: { width: '' } };
  const values: Record<string, string> = {};
  const bar = { querySelector: () => fill, setAttribute: (k: string, v: string) => { values[k] = v; } };
  const root = { querySelector: (q: string) => q === '.msg' ? msg : bar } as unknown as HTMLElement;
  const show = ticket(root);
  const check = (n: number, text: string) => {
    expect([fill.style.width, msg.dataset.percent, values['aria-valuenow'], msg.textContent])
      .toEqual([n + '%', n + '%', String(n), text]);
  };
  show(.78, 'Laying track');
  show(.56, 'Raising Brasscap');
  check(78, 'Laying track');
  show(1, 'Ride out');
  check(99, 'Lighting the lamps');
  show(1, 'Ride out', 1);
  show(1, 'Ride out');
  check(100, 'Ride out');
});
