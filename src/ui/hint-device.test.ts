import { expect, it } from 'vitest';
import { hintDevice } from './hint-device';

it('does not put mouse or keyboard hints on the touch HUD after a compatibility click', () => {
  for (const kind of ['portrait', 'landscape', 'desktop']) {
    const root = { classList: { contains: (s: string) => s === kind } } as HTMLElement;
    expect(hintDevice('kbm', root)).toBe(kind === 'desktop' ? 'kbm' : 'touch');
    expect(hintDevice('touch', root)).toBe('touch');
    expect(hintDevice('pad', root)).toBe('pad');
  }
});
