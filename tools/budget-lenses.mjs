#!/usr/bin/env node
// The golden lenses of tools/media/shots.js as plain lines for tools/budget.sh:
//   id|fx,fy,fz|ax,ay,az|fov|px,py,pz|dax,day,daz|dfov|weather
// (the d* fields are the desktop take's own aim and fov, when it has one).
// Read from each golden item's `where` caption and `lens`, so the list can
// never drift from the frames the remaster is judged by.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const code = readFileSync(join(HERE, 'media/shots.js'), 'utf8');
const shots = new Function('window', `${code}\n;return MEDIA_SHOTS;`)({});
const num = (s) => s.split(',').map((v) => Number(v.trim()));
for (const s of shots) {
  if (!s.id.startsWith('golden/')) continue;
  const m = /Lens from \(([^)]+)\) at \(([^)]+)\), fov (\d+).*parked at \(([^)]+)\)/.exec(s.where);
  if (!m) throw new Error(`cannot read the lens of ${s.id}: ${s.where}`);
  const [, from, at, fov, park] = m;
  const d = s.lens?.d ?? {};
  const dat = d.at ? d.at.join(',') : num(at).join(',');
  console.log([s.id.slice(7), num(from).join(','), num(at).join(','), fov, num(park).join(','), dat, d.fov ?? fov, s.weather ?? ''].join('|'));
}
