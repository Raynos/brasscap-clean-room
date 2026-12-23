// The cast, speaking. One recorded file for each numbered line of the script
// (three for the drifter's own: one for each of the three), made on a Mac by
// tools/voice/record.py. No file: the subtitle does the work alone.
//
// To change who made the voices, change the one line marked below. The credit
// under Settings follows it.
import { audio } from '../audio';
import RECORDED from './voiced.json';
import { scriptLine } from './script';

/** One recording: its length, the words it says, and how loud it is, 0 to 1, LOUD_RATE times a second. */
export interface Voiced {
  secs: number;
  text: string;
  loud: readonly number[];
}
export const LOUD_RATE = 20;
export const VOICED: Readonly<Record<string, Voiced>> = RECORDED;

const SETS = {
  /** Apache 2.0: free for any use. It asks that machine speech be called that. */
  voxcpm2: { dir: 'voice', credit: 'Voices are machine-made, from written descriptions, with VoxCPM2 by OpenBMB.' },
  /** Not in this repo: see docs/v3/build/licences.md first. */
  drama3: { dir: 'voice-drama3', credit: 'Voices are machine-made, from written descriptions. Built with Fish Audio.' },
  none: { dir: '', credit: '' },
} as const;

/** THE SWITCH: whose voices the game has. */
const SET: keyof typeof SETS = 'voxcpm2';

export const VOICE_CREDIT: string = SETS[SET].credit;

const fileOf = (id: string, drifter: number): string => id.replace('.', '_') + (scriptLine(id).who === 'player' ? `-${drifter}` : '');

/** The recording of a line, or null if there is none of these words. Sound on or off, heard or skipped. */
export function voiceOf(id: string, drifter: number): Voiced | null {
  // (a line rewritten since says nothing, rather than its old words over the new)
  const v = VOICED[fileOf(id, drifter)];
  return v && v.text === scriptLine(id).text ? v : null;
}

/** How wide a mouth is `t` seconds into a line: 0 shut to 1, eased between readings. 0 before it, after it, or with no recording. */
export function loudAt(id: string, drifter: number, t: number): number {
  const v = voiceOf(id, drifter);
  if (!v || t < 0 || t >= v.secs) return 0;
  const at = t * LOUD_RATE - 0.5;
  const i = Math.floor(at);
  const a = v.loud[i] ?? 0;
  return a + ((v.loud[i + 1] ?? 0) - a) * (at - i);
}

/** The file for a line, or null if it has none. `drifter`: which of the three is being played. */
export function voiceUrl(id: string, drifter: number): string | null {
  const { dir } = SETS[SET];
  return dir && voiceOf(id, drifter) ? `${import.meta.env.BASE_URL}${dir}/${fileOf(id, drifter)}.mp3` : null;
}

/** Say a line, or hush. */
export function speak(id: string | null, drifter: number): void {
  audio.speak(id ? voiceUrl(id, drifter) : null);
}

/** Fetch the lines about to be wanted. */
export function readyLines(ids: readonly string[], drifter: number): void {
  audio.readySpeech(ids.map((i) => voiceUrl(i, drifter)).filter((u): u is string => !!u));
}
