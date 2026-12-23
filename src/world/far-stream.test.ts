import { MeshBasicMaterial, Scene } from 'three';
import { expect, it, vi } from 'vitest';
import { streamFarland } from './farland';
import { farSizes } from './world-files';

const fade = vi.hoisted(() => ({ value: 1 }));
vi.mock('../base/farmat', () => ({ horizonFade: fade, farPlainNode: () => new MeshBasicMaterial(), farRockNode: () => new MeshBasicMaterial(), farLidNode: () => new MeshBasicMaterial() }));

it('keeps the opening skyline still and brings the far country in through the haze', async () => {
  const scene = new Scene();
  const far = { verts: 1, indices: 0, pieces: [], plain: { v: 3, sectors: [{ io: 0, i: 3 }] } };
  const files: Record<string, number> = farSizes(far);
  let next: FrameRequestCallback;
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { next = f; });
  vi.stubGlobal('fetch', async (url: string) => new Response(new Uint8Array(files[url.split('/').pop()!]!)));
  let opening = true;
  try {
    await streamFarland(scene, far, () => opening);
    next!(100);
    expect(scene.children).toHaveLength(0);
    opening = false;
    next!(1000);
    expect(scene.children).toHaveLength(1);
    expect(fade.value).toBe(0);
    next!(2750);
    expect(fade.value).toBeCloseTo(0.5);
    next!(4500);
    expect(fade.value).toBe(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
