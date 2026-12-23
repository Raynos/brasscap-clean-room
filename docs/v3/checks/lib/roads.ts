// The roads as the world lays them, for the phone run to follow: .shots/roads.json
import '../stub.ts';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { ROADS } = await import('../../../../src/world/roads.ts');
writeFileSync(fileURLToPath(new URL('../../../../.shots/roads.json', import.meta.url)), JSON.stringify(ROADS));
console.log(ROADS.map((r) => `${r.id} ${r.pts.length} ${Math.round(r.pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - r.pts[i]![0], p[1] - r.pts[i]![1]), 0))} m`).join('\n'));
process.exit(0);
