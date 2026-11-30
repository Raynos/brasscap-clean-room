// Prints an ASCII height map of the baked world: npx tsx tools/hmap.ts <cx> <cz> <half> <step>
// Numbers are the highest surface (m); == is the railroad, ~~ is river water.
import { loadHeightField } from '../src/world/heightfield.node.ts';
import { trackPath, riverPath, RIVER_Y } from '../src/world/layout.ts';
const hf = loadHeightField()!;
const [cx, cz, half, step] = process.argv.slice(2).map(Number);
const tp = trackPath();
const near = (x: number, z: number) => { let b = 1e9; for (const p of tp.pts) { const d = Math.hypot(p[0] - x, p[2] - z); if (d < b) b = d; } return b; };
let out = '      ';
for (let x = cx - half; x <= cx + half; x += step) out += String(Math.round(x)).padStart(4);
console.log(out);
for (let z = cz - half; z <= cz + half; z += step) {
  let line = String(Math.round(z)).padStart(5) + ' ';
  for (let x = cx - half; x <= cx + half; x += step) {
    const h = hf.heightAt(x, z);
    const t = near(x, z) < step * 0.6;
    line += t ? '  ==' : h < RIVER_Y ? '  ~~' : String(Math.round(h)).padStart(4);
  }
  console.log(line);
}
