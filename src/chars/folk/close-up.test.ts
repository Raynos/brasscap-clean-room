import { Texture } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import * as files from './file';
import { Folk } from './folk';

function deferred() {
  let resolve!: (pair: [Texture, Texture]) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<[Texture, Texture]>((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

afterEach(() => { vi.restoreAllMocks(); });

it.each(['success', 'failure'])('a stale close-up %s cannot take a new request’s turn', async (result) => {
  const first = deferred();
  const next = deferred();
  vi.spyOn(files, 'closeUp').mockReturnValueOnce(first.promise).mockReturnValueOnce(next.promise);
  const face = { value: null };
  const actor = Object.assign(Object.create(Folk.prototype), {
    root: { visible: true }, file: { info: { name: 'test' } }, face: {}, near: 'here',
    level: 'near', facing: 1, away: 0, mats: { flesh: { face, lines: {} } },
  });
  const old: [Texture, Texture] = [new Texture(), new Texture()];
  const fresh: [Texture, Texture] = [new Texture(), new Texture()];
  for (const t of [...old, ...fresh]) vi.spyOn(t, 'dispose');
  try {
    for (const distance of [1, 3, 1]) actor.keepNear(0.02, distance);
    if (result === 'success') first.resolve(old);
    else first.reject(Error('old request'));
    await first.promise.catch(() => {});
    next.resolve(fresh);
    await next.promise;
    expect(face.value).toBe(fresh[0]);
    if (result === 'success') for (const t of old) expect(t.dispose).toHaveBeenCalledOnce();
  } finally {
    actor.letGo();
  }
  for (const t of fresh) expect(t.dispose).toHaveBeenCalledOnce();
});
