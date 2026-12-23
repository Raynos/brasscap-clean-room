// How long a line stays up. The script's clock (secs.json) was read by a machine at one pace; the cast take their own
// time, and a voice must not be cut off with its subtitle. The longest of its recordings counts (three for the
// drifter's own), whether voices are on or off, so a scene runs the same for everybody.
import RECORDED from './voiced.json';
import { lineSecs, scriptLine } from './script';

const V = RECORDED as Readonly<Record<string, { secs: number; text: string } | undefined>>;
/** The voice begins this long after its subtitle (audio/engine.ts). A recording has its own little silence at the end. */
const BREATH = 0.06;

/** Seconds the longest recording of a line takes from its subtitle on, or 0 if there is none of these words. */
export function voiceSecs(id: string): number {
  const l = scriptLine(id);
  const k = id.replace('.', '_');
  let most = 0;
  for (const f of l.who === 'player' ? [`${k}-0`, `${k}-1`, `${k}-2`] : [k]) {
    const v = V[f];
    if (v && v.text === l.text) most = Math.max(most, v.secs + BREATH);
  }
  return most;
}

/** Seconds a line is up, if nothing comes after it sooner. */
export const heldSecs = (id: string): number => Math.max(lineSecs(id), voiceSecs(id));
