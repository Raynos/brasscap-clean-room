// Islands: pieces of the baked rock that touch nothing, so that a chip hangs in the sky.
//
//   npx tsx tools/world/islands.ts [--world dir]
//
// Lists them all (src/world/islands.node.ts says what the kinds are). Ends with status 1 if any hangs.
import '../../docs/v3/checks/stub.ts';
import { loadChunks } from '../../src/world/headless.node.ts';
import { islands } from '../../src/world/islands.node.ts';

const arg = (n: string) => { const i = process.argv.indexOf(n); return i < 0 ? undefined : process.argv[i + 1]; };
const { great, list } = islands(loadChunks(arg('--world')));
console.log(`the great piece: ${great} triangles; others: ${list.length}, ${list.reduce((s, q) => s + q.triangles, 0)} triangles`);
const count: Record<string, number> = {};
for (const q of list) {
  count[q.kind] = (count[q.kind] ?? 0) + 1;
  console.log(`${q.kind.padEnd(7)} ${q.mid.map((v) => v.toFixed(1)).join(', ')}  size ${q.size.map((v) => v.toFixed(1)).join(' x ')}  ${q.triangles} triangles, ${q.volume.toFixed(1)} m3, ${q.below.toFixed(1)} m over the next rock`);
}
console.log(JSON.stringify(count));
process.exit(count.hangs ? 1 : 0);
