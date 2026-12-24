import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { reading } from './fps';

it('counts frames over the time they took, not the mean of their rates', () => {
  // 29 quick frames and one long hitch: half a second and more went by for thirty frames
  expect(reading(30, 29 * 16 + 200, 200)).toEqual({ fps: 45, worst: 200 });
  expect(reading(0, 0, 0)).toEqual({ fps: 0, worst: 0 });
});

it('stands in the bottom left corner on every screen, and is gone while a sheet is open', () => {
  const css = readFileSync('src/ui/hud.css', 'utf8');
  const rule = /\n\.fps \{([^}]*)\}/.exec(css)![1]!;
  expect(rule).toMatch(/left: calc\(var\(--sl, 0px\) \+ 6px\)/);
  expect(rule).not.toMatch(/50%/);
  expect(css).toMatch(/#ui:has\(> \.pn\.open\) > \.fps \{\s*display: none/);
});
