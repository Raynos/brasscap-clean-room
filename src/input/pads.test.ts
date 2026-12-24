import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const pad = (pressed = false): Gamepad => ({ index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed, touched: pressed, value: pressed ? 1 : 0 })) }) as unknown as Gamepad;
let list: (Gamepad | null)[] = [];
let asked = 0;

beforeEach(() => {
  vi.resetModules();
  list = [null, null, null, null];
  asked = 0;
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { getGamepads: () => (asked++, list) });
});
afterEach(() => vi.unstubAllGlobals());

it('asks the browser for pads only while there is one', async () => {
  const { pads } = await import('./gamepad');
  for (let i = 0; i < 100; i++) pads();
  // (once, for one that was there before the page)
  expect(asked).toBe(1);
  // plugged in later
  list = [pad()];
  window.dispatchEvent(new Event('gamepadconnected'));
  for (let i = 0; i < 10; i++) expect(pads().some((p) => p?.connected)).toBe(true);
  expect(asked).toBe(11);
  // and out again: one more look finds none
  list = [null, null, null, null];
  for (let i = 0; i < 10; i++) expect(pads().some((p) => p?.connected)).toBe(false);
  expect(asked).toBe(12);
  // and in
  list = [null, pad()];
  window.dispatchEvent(new Event('gamepadconnected'));
  expect(pads().some((p) => p?.connected)).toBe(true);
});

it('lets go what was held when the pad is pulled out', async () => {
  const { createInput } = await import('./index');
  list = [pad()];
  (list[0]!.buttons[0] as { pressed: boolean; value: number }).pressed = true;
  (list[0]!.buttons[0] as { pressed: boolean; value: number }).value = 1;
  const i = createInput();
  i.beginFrame(1 / 60);
  expect(i.down('jump')).toBe(true);
  i.endFrame();
  list = [];
  i.beginFrame(1 / 60);
  expect(i.down('jump')).toBe(false);
});
