import { cpus } from 'node:os';

/** Both pools share one setting. Use BAKE_THREADS=2 npm run bake on a busy host. */
export function bakeThreads(setting = process.env.BAKE_THREADS, cores = cpus().length): number {
  if (!setting) return Math.max(1, Math.floor(cores / 2));
  const count = Number(setting);
  if (!Number.isSafeInteger(count) || count < 1) throw new Error('BAKE_THREADS must be a positive integer');
  return count;
}
