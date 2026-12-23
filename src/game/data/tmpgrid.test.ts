import { it } from 'vitest';
import { loadHeightField } from '../../world/heightfield.node';
import { SPAWNS } from './spawns';
import { HAPPENING_SITES } from './happenings';

const hf = loadHeightField()!;
it('heights', () => {
  const out: string[] = [];
  for (const s of SPAWNS) if (/flats_coyotes|old_scratch|grandfather|rim_camp|flat_wyrmlings/.test(s.id)) out.push(`H ${s.id} ${s.x.toFixed(0)},${s.z.toFixed(0)} y ${hf.heightAt(s.x, s.z).toFixed(1)}`);
  for (const [k, l] of Object.entries(HAPPENING_SITES)) for (const p of l) if (p.y === undefined) out.push(`H site ${k} ${p.x},${p.z} y ${hf.heightAt(p.x, p.z).toFixed(1)}`);
  // the mesa top east of the Needles' road, a letter a 6 m cell: # over 262, . 244 to 262, blank lower
  for (let z = 3; z <= 130; z += 5) {
    let r = '';
    for (let x = 320; x <= 500; x += 5) {
      const y = hf.heightAt(x, z);
      r += y > 262 ? '#' : y > 240 ? '.' : ' ';
    }
    out.push(`H z${String(z).padStart(3)} |${r}|`);
  }
  console.log(out.join('\n'));
});
