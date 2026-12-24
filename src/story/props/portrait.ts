import { MathUtils } from 'three';
import type { Humanoid } from '../../chars/humanoid';
import { B } from '../../chars/skeleton';

/** The two old stage bodies have no facial rig. Shade the sockets under
 * the brim and move the lower jaw about its hinge while they speak.
 * Only vertices on this disposable actor's head are changed. (A body with a face of its own is left alone, and speaks with it.) */
export function portrait(h: Humanoid): (open: number) => void {
  if (h.update) return () => {};
  const { position: p, color, skinIndex } = h.mesh.geometry.attributes;
  const jaw: { i: number; y: number; z: number; amount: number }[] = [];
  for (let i = 0; i < p.count; i++) {
    if (skinIndex.getX(i) !== B.head) continue;
    const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i);
    if (z < 0 || y < 1.55) continue;
    const brim = MathUtils.smoothstep(y, 1.695, 1.779);
    const socket = Math.exp(-(((x - 0.034) / 0.026) ** 2 + ((y - 1.742) / 0.017) ** 2));
    const shade = (1 - 0.63 * brim) * (1 - 0.54 * socket);
    // Preserve the whites, pupils and the point of light on the cornea.
    if (color.getX(i) > color.getZ(i) * 1.3) {
      color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade ** 1.15, color.getZ(i) * shade ** 0.87);
    }
    const amount = 1 - MathUtils.smoothstep(y, 1.647, 1.656);
    if (amount) jaw.push({ i, y, z, amount });
  }
  let last = 0;
  return (open: number) => {
    if (open === last) return;
    last = open;
    for (const { i, y, z, amount } of jaw) {
      const a = open * amount * 0.097, c = Math.cos(a), s = Math.sin(a);
      p.setXYZ(i, p.getX(i), 1.69 + (y - 1.69) * c - z * s, z * c + (y - 1.69) * s);
    }
    p.needsUpdate = true;
  };
}

/** Vowel centres on the delivered line, silence between words. */
export function vowels(t: number, beats: readonly number[]): number {
  let open = 0;
  for (const at of beats) open = Math.max(open, 1 - MathUtils.smoothstep(Math.abs(t - at), 0, 0.128));
  return open;
}
