// The lamps along the line. Apart from the rest of the canyon (canyon.ts), because the first ride sets out over them
// before the canyon is built (../ride-world.ts).
import { shade, type Col } from '../../chars/build';
import type { Dresser } from '../dress';
import { trackPath } from '../layout';
import { tbox } from '../props/joinery';
import { lampPost } from '../props/town';
import { nearestTrackS, trackFrame, type Railroad } from '../rail';

/** Down in the canyon's shade a lamp is the brightest thing there is: it throws further than one on the mesa in the sun. */
export const DEEP_LAMP = 20;
export const TIMBER: Col = 0x3c2421;

/** World position of a point given in a frame's local space (x right of heading, z along it). */
export function loc(f: { x: number; z: number; yaw: number }, lx: number, lz: number): [number, number] {
  const c = Math.cos(f.yaw);
  const s = Math.sin(f.yaw);
  return [f.x + lx * c + lz * s, f.z - lx * s + lz * c];
}

/**
 * Lamps along the line where it runs in the open: a switchman's lantern on a
 * post every forty yards of grade and trestle, left burning for the night
 * freight. They are what the canyon floor is lit by once the sun is off it.
 */
export function buildLineLamps(d: Dresser, rail: Railroad): void {
  const L = trackPath().length;
  const halt = nearestTrackS(264, 206);
  let n = 0;
  for (let s = 6; s < L; s += 34) {
    const k = rail.kindAt(s);
    if (k === 'tunnel' || rail.kindAt(s - 7) === 'tunnel' || rail.kindAt(s + 7) === 'tunnel') continue;
    // the Halt has its own
    if (Math.abs(s - halt) < 30) continue;
    const f = trackFrame(s);
    const side = n++ % 2 ? 1 : -1;
    const [x, z] = loc(f, side * (k === 'trestle' ? 2.5 : 3.0), 0);
    const y = k === 'trestle' ? f.y - 0.2 : d.ground.heightAt(x, z);
    // on the grade the arm reaches in over the ballast; on a trestle it lies along the walk, clear of the cars
    const yaw = k === 'trestle' ? f.yaw + Math.PI / 2 : f.yaw + (side > 0 ? Math.PI : 0);
    d.place(
      x,
      z,
      yaw,
      (m) => {
        lampPost(d, m, 0, 0, true, DEEP_LAMP);
        m.box(0, 1.45, 0.085, 0.46, 0.28, 0.03, 0xd8ccb4, 0);
        tbox(m, 0, 0.25, 0, 0.3, 0.5, 0.3, shade(TIMBER, 0.8));
      },
      y,
    );
    if (k !== 'trestle') d.post(x, y, z, 0.14, 3);
  }
}
