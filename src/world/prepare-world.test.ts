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

it('fetches the worker early and gives it its full deadline after the last input arrives', async () => {
  const postMessage = vi.fn(), started = vi.fn();
  vi.stubGlobal('Worker', class { constructor() { started(); } terminate = terminate; postMessage = postMessage; });
  let finish!: () => void;
  const packs = new Promise<void>(resolve => { finish = resolve; });
  const result = prepareWorld(terrain, packs, progress);
  expect(started).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(35000);
  expect(terminate).not.toHaveBeenCalled();
  expect(postMessage).not.toHaveBeenCalled();
  finish();
  await vi.advanceTimersByTimeAsync(29999);
  expect(postMessage).toHaveBeenCalledOnce();
  expect(terminate).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toBeNull();
  expect(terminate).toHaveBeenCalledOnce();
});

it('terminates without posting an incomplete survey when a field fails', async () => {
  const postMessage = vi.fn();
  vi.stubGlobal('Worker', class { terminate = terminate; postMessage = postMessage; });
  expect(await prepareWorld(terrain, Promise.reject(Error('height')), progress)).toBeNull();
  expect(terminate).toHaveBeenCalledOnce();
  expect(postMessage).not.toHaveBeenCalled();
});
