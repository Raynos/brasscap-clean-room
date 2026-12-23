// The cast, speaking. One recorded file for each numbered line of the script
// (three for the drifter's own: one for each of the three), made on a Mac by
// tools/voice/record.py. No file: the subtitle does the work alone.
//
// The selection in voice-set.ts controls both Settings and the build check.
import { audio } from '../audio';
import VOICED from './voiced.json';
import { scriptLine } from './script';
import { VOICE_SET } from './voice-set';

export const VOICE_CREDIT: string = Object.keys(VOICED).length ? VOICE_SET.credit : '';

/** The file for a line, or null if it has none. `drifter`: which of the three is being played. */
export function voiceUrl(id: string, drifter: number): string | null {
  const file = id.replace('.', '_') + (scriptLine(id).who === 'player' ? `-${drifter}` : '');
  const { dir } = VOICE_SET;
  return dir && file in VOICED ? `${import.meta.env.BASE_URL}${dir}/${file}.mp3` : null;
}

/** Say a line, or hush. */
export function speak(id: string | null, drifter: number): void {
  audio.speak(id ? voiceUrl(id, drifter) : null);
}

/** Fetch the lines about to be wanted. */
export function readyLines(ids: readonly string[], drifter: number): void {
  audio.readySpeech(ids.map((i) => voiceUrl(i, drifter)).filter((u): u is string => !!u));
}
