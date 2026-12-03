import { describe, expect, it } from 'vitest';
import { LESSONS, lessonText } from './coach';

describe('coach lines follow the device in hand', () => {
  const gun = LESSONS.find((l) => l.id === 'gun')!;

  it('touch gets thumb words, keys and mouse get key words', () => {
    expect(lessonText(gun, 'touch')).toBe(gun.touch);
    expect(lessonText(gun, 'kbm')).toBe(gun.keys);
  });

  it('no touch line names a key or the mouse, and no key line names a thumb or a tap', () => {
    for (const l of LESSONS) {
      expect(l.touch).not.toMatch(/\b(click|mouse|right button|[A-Z] (draws|rolls|drinks|opens)|W A S D)\b/i);
      expect(l.keys).not.toMatch(/\b(thumb|tap)\b/i);
    }
  });

  it('desktop aim is taught as a toggle, not a hold', () => {
    expect(gun.keys).not.toMatch(/\bhold\b/i);
    expect(gun.keys).toMatch(/right-click/i);
  });
});
