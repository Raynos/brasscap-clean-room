// The title's logic half: which page is up, and the one answer it gives.
// No imports, so it can sit in the first small file with title.ts.

/** `title`: Continue / New game. `who`: the three drifters. `gone`: an answer was given; nothing more is taken. */
export type TitlePage = 'title' | 'who' | 'gone';
export type TitleAnswer = { what: 'continue' } | { what: 'new'; drifter: number };

/** The words under each drifter. The same as DRIFTERS in src/story/drifters.ts (title.test.ts holds them together). */
export const WHO: readonly { id: number; name: string; sub: string }[] = [
  { id: 0, name: 'The long coat', sub: 'Slept in it. Fought in it.' },
  { id: 1, name: 'The sheepskin', sub: 'Good hands. Bad luck.' },
  { id: 2, name: 'The red blanket', sub: "Has been told to go home. Hasn't one." },
];

/** Same indices as the save. These three prints belong to the choice only. */
export const PRINTS = ['courier', 'spike', 'survey'] as const;
/** The same, twenty dots wide: who stands on a card till the print is here (cwebp -resize 20 25 -q 40). */
export const BLURS = [
  'UklGRrAAAABXRUJQVlA4IKQAAABwBQCdASoUABkAPu1qrVCppaQiqAqpMB2JbACxHoR/UBTjyKdY5y7yHOBOFK0rO5Kzj40AAP59Lmf5zxVilTB53W/Z+3doRH/B/s8xgWNehNjC8QRFO+/jpaVTOE8VCNXoO+SagrVxvBoFqaLSrNXayZub4TgzCExpnPgzFzBULQq2kW9CnAfoy+hNXsJ5dlj6bUGU9W1K4GJ1vTxCQPUqRQAAAA==',
  'UklGRrYAAABXRUJQVlA4IKoAAACwBQCdASoUABkAPu1srFEppaQiqAqpMB2JZgCsMuI3wn/AO/x2iOhY04aDkNpeZUh5ZEos2AAA/n0wFdZuhA1xzipKeqWMPdom6SaiCJ4gQ3tQsD4EcovKBkxeLyZXYNTPCA3pMM76mPeb7gx5DhVj2ziquAbXRa1fyyL8oJekXmRRpfEm2SSIeWo1i/LEb26UQpypteSYBt8xftJI/F0f/j6B/Q976AAAAA==',
  'UklGRqoAAABXRUJQVlA4IJ4AAAAwBQCdASoUABkAPu1sq1EppaOiqAqpMB2JbACdMtSEABbn8mdvqOpMoPhopwKzfjrBgAD+fS6r4aRaxhrAoWVdDmqf9UifwUWQKIrqGsjB22DT9siYVNubA30JLGRnj36tTwXAbyoYYOtwHDqW/NU5bgodOYj5kKaVrzPmG/rXAKP7497L+KI8x7dcQIbYuFIifKUxOdlOo30ITH8AAA==',
] as const;

export class TitleLogic {
  page: TitlePage = 'title';
  /** New game was pressed once with a save to lose: the next press means it. */
  armed = false;

  constructor(readonly hasSave: boolean) {}

  /** Continue, if there is a save to continue. */
  carryOn(): TitleAnswer | null {
    if (this.page !== 'title' || !this.hasSave) return null;
    this.page = 'gone';
    return { what: 'continue' };
  }

  /** New game. With a save it takes two presses: a stray tap must not lose it. */
  fresh(): void {
    if (this.page !== 'title') return;
    if (this.hasSave && !this.armed) this.armed = true;
    else this.page = 'who';
  }

  pick(drifter: number): TitleAnswer | null {
    if (this.page !== 'who' || !WHO.some((w) => w.id === drifter)) return null;
    this.page = 'gone';
    return { what: 'new', drifter };
  }

  back(): void {
    if (this.page !== 'who') return;
    this.page = 'title';
    this.armed = false;
  }
}
