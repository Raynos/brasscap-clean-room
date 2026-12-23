// The cast, speaking. One recorded file for each numbered line of the script
// (three for the drifter's own: one for each of the three), made on a Mac by
// tools/voice/record.py. No file: the subtitle does the work alone.
//
// To change who made the voices, change the one line marked below. The credit
// under Settings follows it.
import { audio } from '../audio';
import RECORDED from './voiced.json';
import { scriptLine } from './script';

/** Each file, and the words it says. */
export const VOICED: Readonly<Record<string, { secs: number; text: string }>> = RECORDED;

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

/** The file for a line, or null if it has none. `drifter`: which of the three is being played. */
export function voiceUrl(id: string, drifter: number): string | null {
  const line = scriptLine(id);
  const file = id.replace('.', '_') + (line.who === 'player' ? `-${drifter}` : '');
  const { dir } = SETS[SET];
  // (a line rewritten since says nothing, rather than its old words over the new)
  return dir && VOICED[file]?.text === line.text ? `${import.meta.env.BASE_URL}${dir}/${file}.mp3` : null;
}

/** Say a line, or hush. */
export function speak(id: string | null, drifter: number): void {
  audio.speak(id ? voiceUrl(id, drifter) : null);
}

/** Fetch the lines about to be wanted. */
export function readyLines(ids: readonly string[], drifter: number): void {
  audio.readySpeech(ids.map((i) => voiceUrl(i, drifter)).filter((u): u is string => !!u));
}
