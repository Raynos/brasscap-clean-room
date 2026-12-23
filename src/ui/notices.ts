import { POSTER_POOL } from '../game/rpg/daily-logic';
import { icon } from './icons';

// Field sketches for the County's daily notices, on a 48 by 32 plate.
const cuts = {
  cougar: 'M2 6Q12 3 14 14L26 13 34 8 35 3 38 6 42 4 42 9 47 13 44 16 39 15 32 21 38 27H32L26 21 18 22 11 28H5L13 18Q10 7 2 9Z',
  coyote: 'M1 11Q7 9 14 15L26 14 34 8 33 1 38 6 41 2 41 10 48 13 44 16 38 15 32 21 34 29H30L26 21 18 22 13 29H8L15 19Q6 20 1 11Z',
  scorpion: 'M8 21Q-4 5 15 2L22 6 17 11 17 7C7 3 3 16 12 17L18 14 17 9 21 14 25 13 25 9 28 14 32 13 32 9 28 6 28 1 34 5 38 1 37 9 34 12 35 16 40 17 43 12 47 15 45 23 37 21 34 19 30 22 36 29 29 26 26 22 25 30 22 24 17 30 17 23 11 28 13 22Z',
  wyrm: 'M1 25Q6 19 15 23C33 27 9 17 16 10L26 6 25 1 32 5 42 6 46 11 32 13 38 16 30 16 25 12C21 16 44 29 26 30L11 27ZM34 8l3 1-3 1Z',
  crawler: 'M15 13 9 7 4 9 9 4 18 11 23 9 21 2 27 8 33 10 39 5 46 9 40 8 35 14 40 19 48 17 43 23 36 21 31 25 34 30 26 26 18 25 9 31 12 24 6 18 0 21 5 13Z',
};

const bills: Record<string, [string, string, (keyof typeof cuts)?]> = {
  coyotes: ['Coyotes', 'Stage Road', 'coyote'],
  rustlers: ['Rustlers', 'Lazy K'],
  rattlers: ['Rattlesnakes', 'The Wash', 'wyrm'],
  cutthroats: ['Cutthroats & gunhands', 'The Needles'],
  graves: ['Grave robbers', 'Boot Hill'],
  wyrmlings: ['Wyrmlings', 'The corrals', 'wyrm'],
  riflemen: ['Riflemen & dynamiters', 'Stagecoach Draw'],
  scorpions: ['Giant scorpions', 'Perdition', 'scorpion'],
  cougars: ['Cougars', 'Gulch trail', 'cougar'],
  bruisers: ['Bruisers, riders & shotgunners', 'High Rim'],
  canyon: ['Canyon wyrms', 'Sorrow trestle', 'wyrm'],
  jumpers: ['Claim jumpers & sappers', 'The Consolidated'],
  crawlers: ['Lode crawlers & bats', 'The Workings', 'crawler'],
  tinplate: ['Tinplate guards & marksmen', 'The Hollow'],
  deep: ['Deep crawlers & silverbacks', 'Deep Workings', 'crawler'],
};

// The conversation is a snapshot. Don't roll the day again or recompute
// rewards after the board has paid the rider and possibly raised their level.
export function dailyNotice(text: string): string | null {
  const job = POSTER_POOL.find(p => text.startsWith(`TODAY: ${p.text} `));
  const bill = job && bills[job.id];
  const values = text.match(/ (\d+)\/(\d+)\. \$(\d+)\.$/);
  if (!bill || !values || !job || Number(values[2]) !== job.need) return null;
  const [what, where, cut] = bill;
  const mark = cut ? `<svg aria-hidden="true" viewBox="0 0 48 32"><path fill="currentColor" fill-rule="evenodd" d="${cuts[cut]}"/></svg>` : icon('hat');
  const ticks = Array.from({length: job.need}, (_, i) => i < Number(values[1]) ? '<i class="filled"></i>' : '<i></i>').join('');
  return `<article class="poster"><small>${cut ? 'JOB' : 'WANTED'}</small>${mark}
    <strong>${what}</strong><span>${where}</span>
    <span class="tally"><span aria-hidden="true">${ticks}</span>${values[1]} of ${job.need}</span><b>$${values[3]}</b></article>`;
}
