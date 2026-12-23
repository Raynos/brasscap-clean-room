// The fitted furniture and what people left on the tables, in the frame
// of the room. The walkable shell, work spots and lights belong to rooms.ts.
import { levelOf } from '../props/packs';
import { books, oilLamp, turned } from './furniture';
import type { RoomCtx } from './rooms';

type Tint = number | readonly [number, number, number];

export function saloonKit({ m, d }: RoomCtx) {
  // A room has a mesh of its own without the outdoor pack field. Use its
  // current matrix, including any table turn, and no shade on the dirt below.
  // In the absence of this download, leave the original built-ins in place.
  const ready = d.packs.ready && !!levelOf('mirror_bar', 2);
  const fit = (name: string, x = 0, y = 0, z = 0, yaw = 0, tint: Tint = 1, height = 1): boolean => {
    if (!ready) return false;
    m.push().translate(x, y, z).rotate(0, yaw, 0).scale(1, height, 1);
    d.packs.add(name, m.matrix(), { tint, bare: true });
    m.pop();
    return true;
  };

  function cabinet(): boolean {
    if (!fit('mirror_bar')) return false;
    const rows: Tint[] = [[0.11, 0.29, 0.88], [1.27, 0.41, 0.083], [0.1, 0.55, 0.23]];
    for (const s of [-1, 1]) {
      rows.forEach((colour, i) => fit('bottle_shelf', 1.939 * s, 1.135 + 0.517 * i, 0.209, 0, colour));
      fit('preserves', 1.14 * s, 1.008, 0.392, 0.31 * s, s < 0 ? [1, 0.26, 0.17] : [1, 0.82, 0.21]);
    }
    return true;
  }

  function upright(): boolean {
    if (!fit('shot_piano')) return false;
    oilLamp(m, 0.55, 1.345, 0.2, 0.9);
    books(m, -0.5, 1.345, 0.2, 2, 6);
    return true;
  }

  function table(cards: boolean): boolean {
    if (!fit('pedestal_table')) return false;
    // A ring of polished timber left around the green baize.
    if (cards) turned(m, [[0.472, 0.768], [0.472, 0.771]], 16, 0x24523c, 0, false, 2);
    return true;
  }

  return { fit, cabinet, upright, table };
}
