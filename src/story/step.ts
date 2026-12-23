// The same step and the same outstretched arm on either side of the last cut.
import { MathUtils, Object3D, Vector3 } from 'three';
import { MOODS } from '../chars/folk/face';
import type { Actor } from './actors';
import { feel, handTo, lastWord, setPose } from './sets/pose';

const rail = new Vector3(), palm = new Vector3();
const right = new Vector3(-1, -1, -0.35), left = new Vector3(1, -1, -0.51);

// A point between the two wrists, in the coach. Sam takes Will's weight,
// brings the hand back to his chest, then reaches again for the drifter.
export function joined(coach: Object3D, pull: number, out: Vector3): Vector3 {
  return coach.localToWorld(out.set(1.68 - 0.21 * pull, 2.45 + 0.16 * pull, 5.75 - 0.05 * pull));
}

export function onStep(sam: Actor, coach: Object3D, step: { pull: number; helping: boolean; travelling: boolean }): void {
  sam.at(1.07, 1.19, 5.81, 1.02);
  lastWord(sam, () => {
    if (sam.root.parent !== coach) return;
    const h = sam.human, k = step.pull, safe = step.travelling;
    const reach = safe ? 0 : 1;
    const lean = step.helping ? 0 : reach * (1 - k);
    sam.root.position.x = 1.07 + 0.085 * lean;
    setPose(h, {
      spine: [0.07 + 0.14 * reach - 0.09 * k + 0.26 * lean, 0.14, 0.04],
      chest: [0.09 * reach, 0.08, -0.04], head: [0.09 + 0.15 * k - 0.23 * lean, -0.24 + k * 0.53, 0.04],
    });
    feel(h, safe ? MOODS.plain : MOODS.hard, [0, -0.14]);
    handTo(h, 'R', coach.localToWorld(rail.set(0.93, 2.175, 6.19)), right);
    if (!safe) {
      if (step.helping) joined(coach, k, palm);
      else coach.localToWorld(palm.set(2.02 - 0.55 * k, 2.39 + 0.22 * k, 5.76 - 0.06 * k));
      handTo(h, 'L', palm, left);
      h.sockets.handL.userData.gripCurl = 0.08 + 0.64 * MathUtils.smoothstep(k, 0, 0.26);
    }
  });
}

export function atDoor(wen: Actor): void {
  wen.at(-0.61, 1.19, 5.69, 1.21);
  lastWord(wen, () => setPose(wen.human, { head: [0.14, -0.29, 0.11], chest: [0.045, 0.19, 0] }));
}
