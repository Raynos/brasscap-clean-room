import { describe, expect, it } from 'vitest';
import { KEEP_SECS, Lines } from './lines';

const of = (secs: number) => ({ duration: secs }) as AudioBuffer;

describe('the recorded lines at hand', () => {
  it('fetches a line once', async () => {
    let n = 0;
    const l = new Lines(() => (n++, Promise.resolve(of(3))));
    await Promise.all([l.get('a'), l.get('a')]);
    await l.get('a');
    expect(n).toBe(1);
    expect(l.bytes).toBe(3 * 32000 * 4);
  });

  it('holds a minute of speech at most, and lets the longest unused go first', async () => {
    const asked: string[] = [];
    const l = new Lines((u) => (asked.push(u), Promise.resolve(of(9))));
    for (let i = 0; i < 6; i++) await l.get(`${i}`);
    await l.get('0');
    for (let i = 6; i < 10; i++) await l.get(`${i}`);
    expect(l.bytes).toBeLessThanOrEqual(KEEP_SECS * 32000 * 4);
    asked.length = 0;
    await l.get('0');
    await l.get('1');
    expect(asked).toEqual(['1']);
  });

  it('holds less where it is told to', async () => {
    const l = new Lines(() => Promise.resolve(of(5)), 12);
    for (const u of ['a', 'b', 'c', 'd']) await l.get(u);
    expect(l.bytes).toBe(10 * 32000 * 4);
  });

  it('tries again after a line that did not come', async () => {
    let ok = false;
    const l = new Lines(() => (ok ? Promise.resolve(of(1)) : Promise.reject(new Error('no'))));
    expect(await l.get('a')).toBeNull();
    ok = true;
    expect(await l.get('a')).not.toBeNull();
  });
});
