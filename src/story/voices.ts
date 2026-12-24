// The cast, speaking. One recorded file for each numbered line of the script
// (three for the drifter's own: one for each of the three), made on a Mac by
// tools/voice/record.py. No file: the subtitle does the work alone.
//
// The selection in voice-set.ts controls both Settings and the build check.
import { audio } from '../audio';
import { aloud } from '../chars/folk/lips';
import RECORDED from './voiced.json';
import { lineSecs, scriptLine } from './script';
import { VOICE_SET } from './voice-set';

/** One recording: its length, the words it says, and how loud it is, LOUD_RATE times a second, a letter of LOUD_STEPS each
 *  (0 is a shut mouth, _ the loudest syllable). */
export interface Voiced {
  secs: number;
  text: string;
  loud: string;
}
export const LOUD_STEPS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
export const LOUD_RATE = 20;
export const VOICED: Readonly<Record<string, Voiced>> = RECORDED;

/** Shown under Settings, once there is a voice to credit. */
export const VOICE_CREDIT: string = Object.keys(VOICED).length ? VOICE_SET.credit : '';

const fileOf = (id: string, drifter: number): string => id.replace('.', '_') + (scriptLine(id).who === 'player' ? `-${drifter}` : '');

/** The recording of a line, or null if there is none of these words. Sound on or off, heard or skipped. */
export function voiceOf(id: string, drifter: number): Voiced | null {
  // (a line rewritten since says nothing, rather than its old words over the new)
  const v = VOICED[fileOf(id, drifter)];
  return v && v.text === scriptLine(id).text ? v : null;
}

const loudOf = (loud: string, i: number): number => (i >= 0 && i < loud.length ? LOUD_STEPS.indexOf(loud[i]!) / (LOUD_STEPS.length - 1) : 0);

/** How wide a mouth is `t` seconds into a line: 0 shut to 1, eased between readings. 0 before it, after it, or with no recording. */
export function loudAt(id: string, drifter: number, t: number): number {
  const v = voiceOf(id, drifter);
  if (!v || t < 0 || t >= v.secs) return 0;
  const at = t * LOUD_RATE - 0.5;
  const i = Math.floor(at);
  const a = loudOf(v.loud, i);
  return a + (loudOf(v.loud, i + 1) - a) * (at - i);
}

/** The file for a line, or null if it has none. `drifter`: which of the three is being played. */
export function voiceUrl(id: string, drifter: number): string | null {
  const { dir } = VOICE_SET;
  return dir && voiceOf(id, drifter) ? `${import.meta.env.BASE_URL}${dir}/${fileOf(id, drifter)}.mp3` : null;
}

/** Say a line, or hush. */
export function speak(id: string | null, drifter: number): void {
  audio.speak(id ? voiceUrl(id, drifter) : null);
  // (whoever has a face that can move, moves it: with a voice or without)
  if (id) aloud(scriptLine(id).who, scriptLine(id).text, voiceOf(id, drifter)?.secs ?? lineSecs(id));
  else aloud(null);
}

const urls = (ids: readonly string[], drifter: number): string[] => ids.map((i) => voiceUrl(i, drifter)).filter((u): u is string => !!u);

/** A common foe calls a line out from where he stands. False: there is no recording, or it was not said. */
export async function callOut(id: string, pos: { x: number; y: number; z: number }): Promise<boolean> {
  const url = voiceUrl(id, 0);
  return !!url && audio.call(url, pos);
}
/** Fetch what he may call. */
export const readyCalls = (ids: readonly string[]): void => audio.readyCalls(urls(ids, 0));

/** Small talk, from where they stand. */
export function passRemark(id: string, pos: { x: number; y: number; z: number }): void {
  const url = voiceUrl(id, 0);
  if (url) void audio.remark(url, pos);
}
/** Seconds the words of a remark stay up: `least`, or as long as they take to say. */
export const remarkSecs = (id: string | null, least: number): number => Math.max(least, id ? (voiceOf(id, 0)?.secs ?? 0) + 0.5 : 0);

/** Fetch the lines about to be wanted. */
export function readyLines(ids: readonly string[], drifter: number): void {
  audio.readySpeech(urls(ids, drifter));
}
