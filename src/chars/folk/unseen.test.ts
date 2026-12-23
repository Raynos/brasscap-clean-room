// The lens at the drifter's own eyes takes them out of the picture. What comes in after that stays out of it too.
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Texture } from 'three';
import { expect, it } from 'vitest';
import { unpack, type FolkFile } from './file';
import { Folk } from './folk';

const read = async (id: string): Promise<FolkFile> => {
  const b = readFileSync(`public/people/${id}.bin`);
  return { ...(await unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)), base: '', astc: false, color: new Texture(), detail: new Texture(), locks: new Texture() } as FolkFile;
};

it('the near body that comes in while the drifter is out of the picture is not seen, and only one body is when they are back', async () => {
  const file = await read('drifter-h');
  const h = new Folk(file);
  const more = await read('drifter-h.near');
  const near = { ...file, info: { ...file.info, pieces: more.info.pieces }, data: more.data };
  const lens = new PerspectiveCamera();
  lens.position.set(0, 1.6, 4);
  const seen = (): string[] => {
    const out: string[] = [];
    h.root.traverse((o) => void (o.name.startsWith('drifter') && o.visible && o.layers.isEnabled(0) && out.push(o.name.split('.')[1]!)));
    return [...new Set(out)];
  };
  // (as CameraRig.showHero does it)
  const picture = (on: boolean): void => h.root.traverse((o) => (on ? o.layers.enable(0) : o.layers.disable(0)));
  const inside = h as unknown as { near: string; nearFile: FolkFile; build(f: FolkFile): void };
  h.pin = 'mid';
  h.update(1 / 60, lens);
  expect(seen()).toEqual(['mid']);

  picture(false);
  expect(seen()).toEqual([]);
  inside.nearFile = near;
  inside.build(near);
  inside.near = 'here';
  h.pin = 'near';
  for (let i = 0; i < 3; i++) h.update(1 / 60, lens);
  expect(seen()).toEqual([]);

  picture(true);
  h.update(1 / 60, lens);
  expect(seen()).toEqual(['near']);
  h.dispose();
});
