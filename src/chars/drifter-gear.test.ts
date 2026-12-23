import { readFileSync, statSync } from 'node:fs';
import type { BufferGeometry, Object3D, SkinnedMesh } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { expect, it, vi } from 'vitest';
import { DRIFTERS } from '../story/drifters';
import { rider } from './folk/rider.node';

const courier = statSync('public/people/drifter-h.gear').size;
const wear = (root: Object3D) => root.children.find(o => o.name.endsWith('.mid.wear')) as SkinnedMesh;
// The campaign hat and sombrero can have the same number of triangles.
const shape = (g: BufferGeometry) => Buffer.from(g.getAttribute('position').array.buffer);

it.each(DRIFTERS)('$name can try on and wear a fitted outfit from one lazy wardrobe', async ({ body }) => {
  const h = await rider(body);
  h.file.base = 'public/people/' + body;
  const bytes = readFileSync(h.file.base + '.gear');
  expect(bytes.length).toBeLessThanOrEqual(courier);
  const request = vi.fn(async () => new Response(new Uint8Array(bytes)));
  vi.stubGlobal('fetch', request);
  try {
    const starter = { hat: 'hat_trail_stetson', coat: 'coat_homespun_vest', boots: 'boots_cracked' };
    const base = { skirt: h.parts.skirt, tails: h.parts.tails };
    await h.dress(starter);
    expect(request).not.toHaveBeenCalled();
    const own = shape(wear(h.root).geometry);
    const outfit = { hat: 'hat_campaign', coat: 'coat_shell_jacket', boots: 'boots_stovepipe' };
    await h.dress(outfit);
    expect(request).toHaveBeenCalledWith(h.file.base + '.gear');
    const worn = wear(h.root).geometry;
    expect(shape(worn).equals(own)).toBe(false);
    for (const trial of [{ hat: 'hat_vaquero' }, { coat: 'coat_serape' }, { boots: 'boots_jinglebob' }]) {
      const copy = clone(h.root);
      const close = h.dressPreview(copy, { ...outfit, ...trial });
      const preview = wear(copy).geometry;
      expect(shape(preview).equals(shape(worn)), JSON.stringify(trial)).toBe(false);
      const disposed = vi.fn();
      preview.addEventListener('dispose', disposed);
      close();
      expect(disposed).toHaveBeenCalledOnce();
      expect(wear(h.root).geometry).toBe(worn);
    }
    await h.dress({ coat: 'coat_canvas_duster' });
    expect(h.parts).toMatchObject({ skirt: true, tails: true });
    await h.dress(starter);
    expect(h.parts).toMatchObject(base);
    expect(shape(wear(h.root).geometry).equals(own)).toBe(true);
    expect(request).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
    h.dispose();
  }
}, 30000);
