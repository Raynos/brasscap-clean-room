// The north workings under Brasscap: the Hollow and Candlewick, the Pump House, the Sump, the Singing Cave.
import { hash1 } from '../../core/noise';
import type { Dresser } from '../dress';
import { chamber } from '../mines';
import type { KeepOut } from '../scatter';
import { chamberLamps } from './workings';

/** Until a chamber has its own dressing: lamp posts round the floor and ore heaps along the walls. */
function plain(d: Dresser, id: string): void {
  const c = chamber(id);
  chamberLamps(d, c, Math.max(3, Math.round((c.r[0] + c.r[2]) / 9)));
  const n = Math.round((c.r[0] + c.r[2]) / 5);
  for (let i = 0; i < n; i++) {
    const a = hash1(c.c[0] * 3 + i * 7.7) * Math.PI * 2;
    const f = 0.62 + 0.2 * hash1(i * 3.3 + c.c[2]);
    d.put('ore_heap', c.c[0] + Math.cos(a) * c.r[0] * f, c.floorY - 0.05, c.c[2] + Math.sin(a) * c.r[2] * f, a, 0.8 + 0.7 * hash1(i * 9.1), 0.8 + 0.3 * hash1(i));
  }
}

export function buildMinesNorth(d: Dresser, _keep: KeepOut[]): void {
  for (const id of ['hollow', 'pump_house', 'sump', 'singing_cave']) plain(d, id);
}
