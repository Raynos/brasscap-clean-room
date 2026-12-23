import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';
import type { GangInfo } from '../src/chars/folk/foe';

type Block = [number, number, number, string, number];

/** Partition the existing meshopt streams. Keep the layout of the whole gang
 * because its half and least index lists point into the shared vertex pool. */
export function splitGang(file: Uint8Array) {
  const b = gunzipSync(file);
  let pos = 4 + b.readUInt32LE(0);
  const { packed, foes, ...info } = JSON.parse(b.toString('utf8', 4, pos)) as GangInfo & { size: number; packed: Block[] };
  const { tin_cutthroat: rider, ...others } = foes;
  const needed = new Set<number>(), early: string[] = [];
  for (const level of ['mid', 'far']) for (const part of rider.wears) {
    const key = `${level}.${rider.body}.${part}`;
    const piece = info.pieces[key];
    if (!piece) continue;
    early.push(key);
    for (const run of [piece.index, ...Object.values(piece.attributes)]) needed.add(run.at);
  }
  for (const r of [rider.half, rider.least]) if (r) needed.add(r.at);
  const blocks = packed.map(run => {
    const start = pos;
    pos += run[4];
    return { run, bytes: b.subarray(start, pos) };
  });
  if (pos !== b.length || !needed.size) throw Error('Unexpected gang layout');
  function part(ride: boolean) {
    const take = blocks.filter(({ run }) => needed.has(run[0]) === ride);
    if (ride && take.length !== needed.size) throw Error('Incomplete lookout');
    const h = Buffer.from(JSON.stringify({
      ...info, pieces: ride ? info.pieces : {}, foes: ride ? { tin_cutthroat: rider } : others,
      early: ride ? early : undefined, packed: take.map(x => x.run),
    }));
    const length = Buffer.alloc(4);
    length.writeUInt32LE(h.length);
    return gzipSync(Buffer.concat([length, h, ...take.map(x => x.bytes)]), { level: 9 });
  }
  return { ride: part(true), detail: part(false) };
}

export function rideGangAsset(): Plugin {
  let file: string;
  return {
    name: 'ride-gang', apply: 'build',
    configResolved(config) { file = join(config.publicDir, 'people/tin-hand.gang'); },
    buildStart() {
      for (const [part, source] of Object.entries(splitGang(readFileSync(file))))
        this.emitFile({ type: 'asset', fileName: 'people/tin-hand.' + part + '.gang', source });
    },
  };
}
