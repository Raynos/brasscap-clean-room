import { afterEach, expect, it, vi } from 'vitest';
import { catchDraws, OUT } from './net';

afterEach(() => vi.restoreAllMocks());

it('one thing that cannot be drawn is left out, the rest is drawn, and it is tried again later', () => {
  const says = vi.spyOn(console, 'error').mockImplementation(() => {});
  let now = 0;
  const drawn: string[] = [];
  let broken = true;
  const r = { _renderObjectDirect(o: { name: string }) {
    if (o.name === 'bad' && broken) throw new Error('no buffer');
    drawn.push(o.name);
  } };
  const net = catchDraws(r, () => now);
  const all = [{ name: 'a' }, { name: 'bad' }, { name: 'b' }];
  const frame = () => all.forEach((o) => r._renderObjectDirect(o));
  frame();
  frame();
  expect(drawn).toEqual(['a', 'b', 'a', 'b']);
  expect(net.caught).toBe(1);
  now = OUT.first + 1;
  frame();
  expect(net.caught).toBe(2);
  expect(says).toHaveBeenCalledTimes(1);
  // (twice as long now)
  broken = false;
  now += OUT.first + 1;
  drawn.length = 0;
  frame();
  expect(drawn).toEqual(['a', 'b']);
  now += OUT.first;
  frame();
  expect(drawn).toEqual(['a', 'b', 'a', 'bad', 'b']);
});
