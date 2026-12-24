import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lean } from './lean';

/** As much of three's renderer as sends lists to the card. */
function card() {
  const seen = new Map<object, { version?: number }>();
  const wrote: { a: object; start: number; count: number }[] = [];
  let calls = 0;
  const backend = {
    // (r188 WebGPUAttributeUtils: `writeBuffer` throws for a stretch that begins past the list's end, and only after the last are they cleared)
    updateAttribute(a: THREE.BufferAttribute) {
      calls++;
      for (const r of a.updateRanges.length ? a.updateRanges : [{ start: 0, count: a.array.length }]) {
        if (r.start > a.array.length) throw new Error('Data offset is too large');
        wrote.push({ a, ...r });
      }
      a.clearUpdateRanges();
    },
  };
  const attributes = {
    backend,
    get(a: object) {
      if (!seen.has(a)) seen.set(a, {});
      return seen.get(a)!;
    },
    update(a: THREE.BufferAttribute) {
      this.get(a).version = a.version;
    },
  };
  const renderer = { setOpaqueSort() {}, setTransparentSort() {}, backend, _attributes: attributes };
  // (the lists only: what is made ready ahead has tests of its own)
  vi.stubGlobal('location', { search: '?firsts=0' });
  lean(renderer);
  vi.unstubAllGlobals();
  return { attributes: attributes as unknown as { update(a: object, type: number): void }, wrote, calls: () => calls, unsent: () => (renderer as unknown as { unsent: { times: number } }).unsent.times };
}

describe('a list three cannot send', () => {
  const said = vi.fn();
  beforeEach(() => {
    said.mockClear();
    vi.spyOn(console, 'error').mockImplementation(said);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => void vi.restoreAllMocks());

  it('is named once and sent whole, and the draws go on', () => {
    const { attributes, wrote, calls, unsent } = card();
    const a = new THREE.BufferAttribute(new Float32Array(30), 3);
    a.name = 'the bad one';
    attributes.update(a, 1);
    a.addUpdateRange(33, 3);
    a.needsUpdate = true;
    expect(() => attributes.update(a, 1)).not.toThrow();
    expect(wrote).toEqual([{ a, start: 0, count: 30 }]);
    // and it is done with: nothing more is sent, or said, until it is changed again
    const n = calls();
    attributes.update(a, 1);
    expect(calls()).toBe(n);
    a.addUpdateRange(99, 3);
    a.needsUpdate = true;
    attributes.update(a, 1);
    expect(wrote).toHaveLength(2);
    expect(unsent()).toBe(2);
    expect(said).toHaveBeenCalledTimes(1);
    expect(said.mock.calls[0]![0]).toMatch(/the bad one.*Float32Array, 30 long, 10 of 3; changed: 33\+3/);
  });

  it('is passed over when the page has let go of it', () => {
    const { attributes, wrote } = card();
    const a = new THREE.BufferAttribute(new Uint8Array(40), 4);
    attributes.update(a, 1);
    a.array = new Uint8Array(0);
    a.addUpdateRange(8, 4);
    a.needsUpdate = true;
    for (let i = 0; i < 3; i++) expect(() => attributes.update(a, 1)).not.toThrow();
    expect(wrote).toEqual([]);
    expect(a.updateRanges).toEqual([]);
    expect(said).toHaveBeenCalledTimes(1);
  });

  it('is not what any other list is: those go as they did, by their changed stretches', () => {
    const { attributes, wrote } = card();
    const a = new THREE.BufferAttribute(new Float32Array(30), 3);
    attributes.update(a, 1);
    a.addUpdateRange(6, 3);
    a.needsUpdate = true;
    attributes.update(a, 1);
    expect(wrote).toEqual([{ a, start: 6, count: 3 }]);
    expect(said).not.toHaveBeenCalled();
  });
});
