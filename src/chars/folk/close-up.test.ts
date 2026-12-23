import { NoColorSpace, SRGBColorSpace, Texture, TextureLoader } from 'three';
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

it('borrows the two close WebPs on a card without ASTC, with only colour in sRGB', async () => {
  const load = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation(async () => new Texture());
  const [colour, detail] = await files.closeUp({ base: '/people/doc-h', astc: false } as files.FolkFile);
  expect(load.mock.calls.map(([url]) => url)).toEqual(['/people/doc-h-color-close.webp', '/people/doc-h-detail-close.webp']);
  expect([colour.colorSpace, detail.colorSpace]).toEqual([SRGBColorSpace, NoColorSpace]);
});

it('releases a half-loaded pair and leaves the small pictures alone', async () => {
  const lone = new Texture<HTMLImageElement>();
  const dispose = vi.spyOn(lone, 'dispose');
  vi.spyOn(TextureLoader.prototype, 'loadAsync').mockResolvedValueOnce(lone).mockRejectedValueOnce(Error('missing detail'));
  await expect(files.closeUp({ base: '/people/doc-h', astc: false } as files.FolkFile)).rejects.toThrow('missing detail');
  expect(dispose).toHaveBeenCalledOnce();
});

it.each(['success', 'failure'])('a stale close-up %s cannot take a new request’s turn', async (result) => {
  const first = deferred();
  const next = deferred();
  vi.spyOn(files, 'closeUp').mockReturnValueOnce(first.promise).mockReturnValueOnce(next.promise);
  const face = { value: null }, focus = { value: 1 };
  const color = new Texture(), detail = new Texture();
  const actor = Object.assign(Object.create(Folk.prototype), {
    root: { visible: true }, file: { info: { name: 'test' }, color, detail }, face: {}, near: 'here',
    level: 'near', facing: 1, away: 0, mats: { flesh: { face, lines: {}, focus } },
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
    expect(focus.value).toBe(0);
    actor.keepNear(1, 1);
    expect(focus.value).toBeGreaterThan(0);
    expect(focus.value).toBeLessThan(0.2);
    for (let i = 0; i < 24; i++) actor.keepNear(1 / 60, 1);
    expect(focus.value).toBe(1);
    if (result === 'success') for (const t of old) expect(t.dispose).toHaveBeenCalledOnce();
  } finally {
    actor.letGo();
  }
  for (const t of fresh) expect(t.dispose).toHaveBeenCalledOnce();
  expect(face.value).toBe(color);
  expect(actor.mats.flesh.lines.value).toBe(detail);
});
