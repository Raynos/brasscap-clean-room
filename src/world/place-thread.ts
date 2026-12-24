import { construct, type Placement, type survey } from './placement';
import { buffersOf } from './geometry-packet';
import { partsOf } from './handover';
import { roadPixels } from './roads';
import { Terrain } from './terrain';

self.onmessage = ({ data }: MessageEvent<ReturnType<typeof survey>>) => {
  const packet: Placement = construct(data, f => self.postMessage(f));
  const ground = Terrain.fromFields(data.fields);
  packet.roads = roadPixels((x, z) => ground.heightAt(x, z));
  for (const part of partsOf(packet)) self.postMessage(part, { transfer: 'value' in part ? buffersOf(part.value) : [] });
};
