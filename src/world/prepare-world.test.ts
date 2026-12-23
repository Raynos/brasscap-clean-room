import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Group } from 'three';
import { construct, survey } from './placement';
import * as world from './world';
import { Terrain } from './terrain';
import { prepareWorld } from './prepare-world';

const terrain = new Terrain();
const terminate = vi.fn();
const progress = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.useFakeTimers();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('rejects direct scene additions in the worker before a builder can lose a mesh', () => {
  vi.spyOn(world, 'placeWorld').mockImplementationOnce(d => {
    const mesh = new Group();
    mesh.name = 'stray herd';
    d.group.add(mesh);
    throw new Error('Builder continued after an unsupported addition');
  });
  expect(() => construct(survey(terrain), progress)).toThrow(/d\.group\.add.*stray herd.*placement/i);
});

it('ends the worker after its final message and forwards progress', async () => {
  const packet = { meshes: [] };
  vi.stubGlobal('Worker', class {
    terminate = terminate;
    onmessage!: (event: { data: unknown }) => void;
    postMessage() {
      this.onmessage({ data: 0.2 });
      this.onmessage({ data: packet });
    }
  });
  expect(await prepareWorld(terrain, Promise.resolve(), progress)).toBe(packet);
  expect(progress).toHaveBeenCalledWith(0.2);
  expect(terminate).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it('can fall back to synchronous construction if the script is blocked', async () => {
  vi.stubGlobal('Worker', class { constructor() { throw Error('blocked'); } });
  expect(await prepareWorld(terrain, Promise.resolve(), progress)).toBeNull();
  expect(progress).not.toHaveBeenCalled();
});

it('terminates a stalled worker even if the prop download is still pending', async () => {
  const postMessage = vi.fn();
  vi.stubGlobal('Worker', class { terminate = terminate; postMessage = postMessage; });
  let finish!: () => void;
  const packs = new Promise<void>(resolve => { finish = resolve; });
  const result = prepareWorld(terrain, packs, progress);
  await vi.runAllTimersAsync();
  expect(await result).toBeNull();
  finish();
  await packs;
  expect(terminate).toHaveBeenCalledOnce();
  expect(postMessage).not.toHaveBeenCalled();
});
