import './stub.ts';
const m = await import('../../../src/chars/humanAnim.ts') as any;
console.log(m.CLIP_NAMES.length + ': ' + m.CLIP_NAMES.map((n: string) => n + ' ' + m.clipDuration(n).toFixed(2)).join(', '));
