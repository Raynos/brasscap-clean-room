import type { SaveData } from '../defs';

export interface Edition {
  after: string;
  step?: number;
  next?: string;
  cut: string;
  headline: string;
  left: string;
  right: string;
}

export const BUGLE: readonly Edition[] = [
  { after: 'mq01', step: 1, next: 'mq01', cut: 'train-robbed', headline: 'Mine Train Loses One Rider',
    left: 'A drifter went over the side.', right: 'The train kept the timetable.' },
  { after: 'mq01', next: 'mq02', cut: 'brasscap-lift', headline: 'Four Dollars for One Ride',
    left: 'Sato paid to send a witness up.', right: 'Nine in the coach, the sheriff was told.' },
  { after: 'mq05', next: 'mq06', cut: 'mission-bell', headline: 'The Deacon’s Book Changes Hands',
    left: 'The deputy brought the book to town.', right: 'The sheriff is reading the names.' },
  { after: 'mq06', next: 'mq07', cut: 'river-drop', headline: 'The Long Drop Runs Again',
    left: 'The deputy rode down with a fire key.', right: 'At Perdition the ground had moved.' },
  { after: 'mq08', next: 'mq09', cut: 'halt', headline: 'Train Taken, Cab Empty',
    left: 'The deputy took the engine from Bess.', right: 'There was a chain in the cab. It was open.' },
  { after: 'mq09', next: 'mq10', cut: 'wharf', headline: 'Engineer Free at the Wharf',
    left: 'The deputy cut Wen Li loose.', right: 'Ma Hobb no longer keeps the keys.' },
  { after: 'mq12', next: 'mq13', cut: 'miners', headline: 'The Cage Comes Up Full',
    left: 'The deputy found Sam at the winch.', right: 'The miners came up with them.' },
  { after: 'mq13', step: 5, cut: 'queen', headline: 'Queen Dead on the High Loop',
    left: 'The deputy fought from the roofs.', right: 'Sato kept the train moving.' },
  { after: 'mq13', cut: 'morning', headline: 'Wash Out on Main Street',
    left: 'The deputy brought the train home.', right: 'Work shirts are out on the line again.' },
];

export const cutUrl = (edition: Edition): string => import.meta.env.BASE_URL + 'bugle/news-' + edition.cut + '.png';

export function due(save: Pick<SaveData, 'quests'>, e: Edition): boolean {
  const q = save.quests[e.after];
  return !!q && (q.state === 'done' || (e.step !== undefined && q.objective >= e.step));
}

/** Zero-based, newest first. The Queen goes on the back of the homecoming issue. */
export function issues(save: Pick<SaveData, 'flags' | 'quests'>): number[] {
  const last = Number(save.flags['bugle:printed'] ?? -1);
  return BUGLE.flatMap((e, i) => i <= last && due(save, e) ? [i] : []).reverse();
}
