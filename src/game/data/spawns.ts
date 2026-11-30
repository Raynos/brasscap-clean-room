// Where the enemies of the zone stand. Mobs of one camp wake each other.
// y is only given where the ground under a point is not the highest surface
// there (canyon floor under a rim, mine galleries).
import type { SpawnDef } from '../mobs/mobs';

let n = 0;
/** A loose group around a point. */
function camp(camp: string, x: number, z: number, defs: string[], spread = 5, y?: number): SpawnDef[] {
  return defs.map((def, i) => {
    const a = (i / defs.length) * Math.PI * 2 + x * 0.37;
    const r = defs.length === 1 ? 0 : spread * (0.5 + ((i * 37) % 10) / 20);
    return { id: `${camp}_${n++}`, def, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y, camp };
  });
}

export const SPAWNS: SpawnDef[] = [
  // ---- the stage road, 1-3
  ...camp('road_coyotes_a', 276, 14, ['coyote', 'coyote', 'coyote'], 4),
  ...camp('road_coyotes_b', 222, 20, ['coyote', 'coyote'], 4),
  ...camp('road_rattler_a', 262, 36, ['rattler']),
  ...camp('road_rattler_b', 208, 34, ['rattler']),
  ...camp('road_rustlers_a', 290, 44, ['rustler', 'rustler_gun', 'rustler'], 4),
  ...camp('road_coyotes_c', 300, 22, ['coyote', 'coyote', 'coyote'], 5),
];
