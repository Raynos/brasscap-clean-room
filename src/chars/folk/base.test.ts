import { afterEach, expect, it, vi } from 'vitest';
import { loadFolk } from './file';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('loads people and their shared pictures under the deployed base', async () => {
  vi.stubEnv('BASE_URL', '/games/west/');
  const fetch = vi.fn(async (_url: string) => new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', fetch);
  await expect(loadFolk('courier', true)).rejects.toThrow('404');
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    '/games/west/people/courier.bin', '/games/west/people/courier-color.ktx2',
    '/games/west/people/courier-detail.ktx2', '/games/west/people/locks.ktx2',
  ]);
});
