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
/** The same, small and soft: who stands on a card till the print is here (magick -resize 96x -blur 0x3, cwebp -q 22 -f 100: any
 * smaller, and it is drawn as a mosaic). */
export const BLURS = [
  'UklGRroBAABXRUJQVlA4IK4BAAAwEgCdASpgAHgAPvF4vF4/uzQ0M1nry/AeAAMtgtgCHtGkKIOmqV/OydwAVpbb6WA1qtCqNoF5/ofy3DLwKIt8NhXVMSpbU1aUnBz7QNuOsO6+98MT8QJVGUg5gcDk8V9b4v7HLtVjTGbBRluGCuX9OvR3DKhTLFU50YgqIgbpGG/uRwJWumJyibWJDe6rGbPASmLfdR0j5YAAAP7f0cQHYOyVhuolcKwyVqlHQopuE2OJbpjfy6lWfiq6y8DuRThEmWJOaVXGZiDH+bypMTAKo4IOWPqeZN6XbMJAz4AK3wjl6Bw5TFCekvAT2aFCrQDCkxR+BwbbjMdP4bMm+bYRKygrWkIw4Ok1KKRWDFaV6IO9MG+Oi8mCVFT+f4ouefJ2EMl8LTbZ3dw5DM4wZ+4vLaBIQ6y5TQU4VoV965nKjMr+69hQKQl1XKpaIYO1Iyr3VIpaTo9LooG8rpj8SlpF515bRIqVhuZkHX9OvbfQ7iwXnV+Mn5Anz0U0C5iGoUvTGTg7T5DcKr9ySmvXfqxZe6fpb3FgsnmHtYkAxE3UrgWFTadij9J4dD6AAAAA',
  'UklGRrgBAABXRUJQVlA4IKwBAACQEQCdASpgAHgAPvF4vF4/rbQ0M/s7G/AeABvga3KWDSC/6Oeu8PMo/6UFaS5pgYzQSuX6L0wy26sntm4n+JcE0/UhyhuJ6t1qjzxIsVRjxW2rJgiBd5VZ616WMc1WWsi+UCjvMZPZYZhTJRKi2+OjUCRMKF7XKSyxKCZrYcOmf4yIFMljPBpGvz4N1KwN5S+TkRWGwAD+4Ruh+kEOXVkF0upnAhZx+89dXLITNOfpgze+84QFxWxYLdbwmT8+Rwb75LKjCQIIX9SW21R9JYWKcvaHPQrbzaVXB6W6h+azNgIpJ6IL2Lj8q96TakH38MQCu2Ir8mickFkUea5ixWQB7Dp8TRXJAh0nEhprAuIDLcbOWCqAwzxVJV+mtwSH/37OIrO9OOusKituFYneyCs61/f/TRg1pOJINWRSdl+KHufa7n1V8PqPBVWhobB+qfeIZjIKTv798w0uCiYFocpTyRfzrmlzBzogaufx5s6qnxZ3J+nXomSSDYVVlMvDfJ4RCCU0bJkNhvYH8fGhWqvkg8no2lTRaOT4NBK0O4bsa0Nm0HVodEh9oAAAAA==',
  'UklGRqYBAABXRUJQVlA4IJoBAADwDgCdASpgAHgAPvF4vF40P7Q0MBdcU/AeABviFBAu8SqmYeAWYkxHURMuFaRYnb//X9aJzc9HDguMGhBETei+Vedm/S/pCAbxp/bB3UfwBKnPQprORyQC+DuBhXlm/mxZn+fqCipqjJAC0avl7li7VbYCQxIV7sb+8x5ezC3BwAD+4RtYffGD2B8mh6RK281X6gSpaCAbde1XerhMmXlsSgkNJK34ZVVYMfvPAuz1IdkJqXznjhWVZS2cHoLvdXQLmK6piLAIGoavSN2nevXbpnJ0U5kSBJ6djLK7vfYTri0PTzoXfW3faTXFwREBvqYZrjkRgz16VUOrI/7KnVAhvIrlhwbperCZquOdSlysMygDFunLXDtabqPfnofvez/KcG4lWumnZqNHMvLMEd0jCB+CVBVuy3tA6c+olGRnROdVUVs7uR3TzlKLl+RB/ylEPCwMlVw+bchSWZ6TWAFYmh3Uch4l6PhEAvw0PTBmKBh5hdWhbQgaHcljS9nfDRKZ3Gxa1J4WA1rsrSZAffdbVFoou4FOlUAAAA==',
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
