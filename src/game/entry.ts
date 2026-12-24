// The entry chunk may know the save envelope, never the quest or item tables.
import { openTitle, type Title, type TitleAnswer } from '../title/title';
import { openDoor } from '../audio/door';
import { bootState } from './front-logic';
import { titleSlot, slotSnapshot } from './rules/slot';

export interface Entry {
  screen: Title;
  answer: Promise<TitleAnswer>;
  unchanged(): boolean;
}

export function entryTitle(root: HTMLElement): Entry | undefined {
  const at = bootState(location.search);
  if (at !== 'play') openDoor(import.meta.env.BASE_URL + 'audio/door.mp3', at === 'ridein');
  if (at !== 'title') return;
  const before = slotSnapshot();
  const { hasSave, msg } = titleSlot(before);
  let accept!: (a: TitleAnswer) => void;
  const answer = new Promise<TitleAnswer>(resolve => { accept = resolve; });
  const screen = openTitle({
    root, hasSave, touch: navigator.maxTouchPoints > 0,
    still: { p: import.meta.env.BASE_URL + 'loading-p.jpg', d: import.meta.env.BASE_URL + 'loading-d.jpg' },
    msg,
    credits: () => import('../story/credits').then((m) => m.creditLines()),
    onAnswer: accept,
  });
  screen.wait('Saddling up', 0);
  return { screen, answer, unchanged: () => slotSnapshot().every((v, i) => v === before[i]) };
}
