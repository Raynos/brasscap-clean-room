// node docs/v3/checks/bake-order.mjs — no existing bake or output directory required.
import { execFileSync } from 'node:child_process';
import { strictEqual } from 'node:assert';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
function sample(region, threads) {
  const args = ['--import', 'tsx', 'tools/bake/bake.ts', '--check-region'];
  if (region === 'butte') args.push('--butte');
  const output = execFileSync(process.execPath, args, {
    cwd: root, encoding: 'utf8', env: { ...process.env, BAKE_THREADS: String(threads) },
  });
  const digest = output.match(/^\[sample\] ([a-f0-9]{64})$/m)?.[1];
  if (!digest) throw new Error(output);
  console.log(region, threads, 'workers', digest);
  return digest;
}
for (const region of ['canyon', 'butte'])
  strictEqual(sample(region, 1), sample(region, 4), region + ' depends on worker scheduling');
