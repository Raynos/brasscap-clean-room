// Do the travellers on the roads stand on the ground? Walks every drifter's line a metre
// at a time, puts them down as townlife.ts does, and prints where that is off the land.
//   node_modules/.bin/tsx docs/v3/checks/riders.ts
import './stub.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const S = (p: string): Promise<Any> => import(new URL('../../../src/' + p, import.meta.url).href);
const { RAPIER } = await S('physics/physics.ts');
const { hasBake, headlessWorld } = await S('world/headless.node.ts');
if (!hasBake()) throw new Error('no bake: npm run bake first');
await RAPIER.init();
const w = await headlessWorld();
const T = await S('game/rpg/townlife-logic.ts');
const roads = (await S('world/roads.ts')) as Any;
const ROADS: Any[] = Object.values(roads).find((v: Any) => Array.isArray(v) && v[0]?.pts) as Any[];
for (const d of T.DRIFTERS as Any[]) {
  const line = d.route.flatMap((id: string) => ROADS.find((r) => r.id === id)?.pts ?? []);
  const pts = line.map((p: Any) => (Array.isArray(p) ? { x: p[0], z: p[1] } : p));
  const L = T.lineLength(pts);
  let n = 0, off = 0, last: number | null = null, jumps = 0;
  const said: string[] = [];
  for (let s = 0; s < L; s++) {
    const a = T.alongTrip(pts, L, s);
    const ty = w.heightAt(a.x, a.z);
    w.physics.ensureTerrain({ x: a.x, y: ty, z: a.z });
    const gy = w.physics.groundY(a.x, ty + 3, a.z, 8);
    const y = gy > -Infinity ? gy : ty;
    n++;
    if (Math.abs(y - ty) > 0.35) { off++; said.push(`${a.x.toFixed(0)},${a.z.toFixed(0)}: ${(y - ty).toFixed(1)}`); }
    if (last !== null && Math.abs(y - last) > 1.2) jumps++;
    last = y;
  }
  console.log(`${d.id} (${d.ride ? 'rides' : 'walks'}, ${d.route.join(' ')}): ${n} m, ${off} m more than 0.35 m off the land, ${jumps} steps over 1.2 m; ${said.slice(0, 40).join(' | ')}`);
}
process.exit(0);
