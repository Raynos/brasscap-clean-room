import type { SaveData } from '../defs';

export const MIRRORS = 'trail:mirrors';
export const GREY = 'trail:grey';
export const rims = [
  { id: 'north', name: 'Lew Pike', x: 390, z: 76,
    intro: 'I keep watch for the sheriff. Nell keeps watch for the sheriff too. For different reasons.',
    move: 'Nell plays red. Three flashes for the third file. Two quick ones if she wants a king.' },
  { id: 'south', name: 'Nell Bell', x: 428, z: 233,
    intro: 'That’s me on the bill. Lew could turn me in for forty dollars. He’d have to finish this game first.',
    move: 'We keep a board apiece. Lew sends his moves by shaving glass. He’s two years getting out of that corner.' },
] as const;
export type Rim = typeof rims[number]['id'];
type RecordBook = Pick<SaveData, 'flags' | 'quests'>;

export function nextRumour(save: RecordBook) {
  if (save.quests.mq01?.state !== 'done') return;
  if (!save.flags[MIRRORS]) return { flag: MIRRORS, text: 'Mirrors wink east of the Longrope. Both rims.' };
  if (!save.flags[GREY]) return { flag: GREY, text: 'A loose grey grazes north of the Lazy K.' };
}

export function flash(save: RecordBook, rim: Rim): boolean {
  const previous = save.flags[MIRRORS];
  if (!previous || previous === 'both' || previous === rim) return false;
  save.flags[MIRRORS] = previous === 'heard' ? rim : 'both';
  return true;
}

export type Choice = 'tame' | 'free';
export function chooseGrey(save: RecordBook, choice: Choice): boolean {
  if (save.flags[GREY] !== 'heard') return false;
  save.flags[GREY] = choice;
  return true;
}

export function homecoming(save: RecordBook): boolean {
  const q = save.quests.mq13;
  return !!q && (q.state === 'done' || q.objective >= 5);
}

// The homecoming cuts from the trestle to a stopped train. Wait beside
// the fourth coach, then race it off the platform on the far side.
export function coachAtHalt(s: number, halt: number, length: number, offset: number): number {
  const delta = s - offset - halt;
  return delta - length * Math.round(delta / length);
}
