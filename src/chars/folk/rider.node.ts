// Pose the shipped player rig in motion tests without a renderer or a network request.
import { readFileSync } from 'node:fs';
import { Texture } from 'three';
import { unpack } from './file';

export async function load(body: string, suffix = '') {
  const bytes = readFileSync('public/people/' + body + suffix + '.bin');
  return unpack(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset + bytes.byteLength));
}
export async function rider(body: string) {
  const { Folk } = await import('./folk');
  const h = new Folk({ ...await load(body), base:'', astc:false, color:new Texture(), detail:new Texture(), locks:new Texture() });
  h.pin = 'mid';
  return h;
}
