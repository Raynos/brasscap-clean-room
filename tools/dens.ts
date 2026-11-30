// Prints the density column at a point: npx tsx tools/dens.ts <x> <z> <y0> <y1>
// Each entry is y:density/material; positive is rock, negative is air.
import { densityColumn } from '../src/world/density.ts';

const [x, z, y0, y1] = process.argv.slice(2).map(Number) as [number, number, number, number];
const n = Math.round((y1 - y0) / 2) + 1;
const out = new Float32Array(n);
const mats = new Uint8Array(n);
densityColumn(x, z, y0, 2, n, out, mats);
let s = '';
for (let i = 0; i < n; i++) s += `${y0 + i * 2}:${out[i]!.toFixed(1)}/${mats[i]} `;
console.log(s);
