// Lines said over play, fetched while there is still time. A talk's lines are fetched as you walk up, and a scene's as it
// begins; but nobody walks up to a boss's words or to Amos's on the way home, and on a phone's network a file asked for as
// the subtitle comes up is heard a third of a second after it. So: when a quest's step begins, whatever that step and the
// next may call for.
import { TOWN } from '../chars/folk/ready';
import { LEARNT } from '../game/data/learnt';
import { QUESTS } from '../game/data/quests';
import { HEARD } from './heard';
import { CALLS, COUNT, type Call } from './roll';
import { lineSecs, SCRIPT } from './script';

/** The count: every line said in it, and when, in seconds of the scene. */
export const COUNTED: readonly { id: string; t: number }[] = (() => {
  const out = CALLS.flatMap((c: Call & { answer?: { id: string; at: number } }) => [...(c.say ? [{ id: c.say, t: c.t }] : []), ...(c.answer ? [{ id: c.answer.id, t: c.t + c.answer.at }] : [])]);
  return [...out, { id: '13.50', t: COUNT.more }];
})();
/** The names and answers are 52 s of speech, more than is asked for at once: so half of them are here before the book is
 *  opened, and the others are sent for as the first name is read. */
const HALF = (() => {
  const all = [...new Set(COUNTED.map((c) => c.id))];
  let left = all.reduce((n, id) => n + lineSecs(id), 0) / 2;
  return all.filter((id) => (left -= lineSecs(id)) > 0);
})();
export const REST_AT = CALLS[0]!.t;
export const countRest = (): string[] => SCRIPT.filter((l) => /^(13\.[2-5]|99\.([01]|4))/.test(l.id) && !HALF.includes(l.id)).map((l) => l.id);

const road = (ten: string): string[] => SCRIPT.filter((l) => l.id.startsWith(`102.${ten}`)).map((l) => l.id);

/** What a step may call for that heard.ts does not name by its step: a fight's words, a chase's, a walk's; and the lines
 *  that open a scene in its first half second. */
const OVER: Readonly<Record<string, readonly string[]>> = {
  'mq01.0': ['103.01', '103.02', '103.03', '1.01', '1.02', '1.03'],
  'mq02.3': ['2.20', '2.21'],
  // (102: what is met on the road, extras/road.ts)
  'mq02.5': ['2.25', '2.26', '2.27', '2.28'],
  'mq03.0': road('1'),
  'mq03.3': ['3.10', '3.11', '3.12', '3.13'],
  'mq04.1': ['4.05'],
  'mq05.4': road('2'),
  'mq05.5': ['5.21', '5.22', '5.23', ...road('3'), ...road('4')],
  'mq08.3': ['8.10', '8.11', '8.12'],
  'mq09.3': ['9.11', '9.12'],
  'mq09.4': ['9.15'],
  'mq10.1': ['10.12'],
  'mq11.6': ['11.10'],
  'mq12.7': ['12.34', '12.36'],
  'mq13.2': ['13.07', '13.10', '13.11'],
  // the Queen: what is called along the roofs, and the roll in the coach she holds up, with the six who answer it
  'mq13.3': SCRIPT.filter((l) => /^99\.(0[13469]|10|2[03-9])/.test(l.id)).map((l) => l.id),
  // the count: the first half of the names in the book, and who answers; countRest() has the others
  'mq13.5': HALF,
  // the raid on Main Street: its first shout is the first anybody knows of it, and the others follow from that
  'shout:14.01': ['14.02', '14.03'],
};

/** What is said far into a step: fetched as that step begins, and not a step before it. */
const LATER: Readonly<Record<string, readonly string[]>> = {
  // (what Amos says of the road, on the walk home)
  'mq02.5': road('0'),
  'mq13.3': ['13.12', '13.13', '99.21', '99.22', '99.30', '99.31'],
};

/** Whose shouts are whose: the number each boss's begin with. They are fetched when he is near, whatever the quests say: he
 *  can be fought again. */
const SHOUTS: Readonly<Record<string, string>> = {
  boss_deacon: '51', boss_bess: '52', boss_ma_hobb: '53', boss_crowe: '54', boss_hanged_judge: '55', boss_gentleman_ash: '56', elite_lariat_lou: '57',
};
/** From here, metres: two and a half seconds of a gallop before he sees you. */
export const HAILS = 65;
export function shoutsOf(defId: string): string[] {
  const n = SHOUTS[defId];
  // (and what the drifter has learnt of him, said after a third fall)
  const learnt = LEARNT[defId];
  return [...(n ? SCRIPT.filter((l) => l.id.startsWith(`${n}.`)).map((l) => l.id) : []), ...(learnt ? [learnt] : [])];
}

const nextOf = (step: string): string => {
  const [q, n] = step.split('.');
  return `${q}.${Number(n) + 1}`;
};

/** The lines to have at hand from the moment a step begins (`mq02.5`: step 5 of quest 2, from 0). */
export function linesAhead(step: string): string[] {
  const out = new Set<string>();
  for (const on of [step, nextOf(step)]) {
    for (const h of HEARD) if (h.on === on) h.say.forEach((id) => out.add(id));
    OVER[on]?.forEach((id) => out.add(id));
  }
  LATER[step]?.forEach((id) => out.add(id));
  return [...out];
}

/** Everybody a scene brings (sets/*.ts `bring`; TOWN: somebody out of the town's wardrobe). All that they are made of is here before it
 *  begins, or it waits behind its black (story.ts `rolls`): Boiler Bess stood in her own entrance as a grey faceted doll. */
const IN_SCENE: Readonly<Record<string, readonly string[]>> = {
  hand: ['bess', 'sam'], river: ['sato_bank', 'sam', TOWN], lift: [TOWN], hat: ['jim'],
  rim: ['amos'], dollar: ['jim', 'third', 'amos'], ledger: ['larkin', 'wicks', 'mags', 'doc'], deacon: ['deacon'], bess: ['bess'], hobb: ['hobb', 'wen'],
  scales: ['pim'], crowe: ['crowe', 'sam', TOWN], wakes: ['sam', TOWN], aboard: ['sato', 'sam', 'wen', TOWN], count: ['larkin', 'sato', 'sam', TOWN],
};
/** The scenes no objective names (story.ts `entrance`), by the step they open in. */
const ENTERS: Readonly<Record<string, string>> = { 'mq01.4': 'hat', 'mq05.4': 'deacon', 'mq08.3': 'bess', 'mq09.3': 'hobb', 'mq11.5': 'scales', 'mq12.7': 'crowe', 'mq12.10': 'wakes', 'mq13.2': 'aboard' };

/** Who has to be here before this scene can begin. */
export const castOf = (scene: string): readonly string[] => IN_SCENE[scene] ?? [];

/** Whose bodies to have at hand from the moment a step begins: those of its own scene and of the next step's. */
export function castAhead(step: string): string[] {
  const at = (s: string) => {
    const [q, n] = s.split('.');
    const o = QUESTS.find((d) => d.id === q)?.objectives[Number(n)];
    return ENTERS[s] ?? (o?.type === 'event' && o.key?.startsWith('scene:') ? o.key.slice(6) : '');
  };
  return [...new Set([step, nextOf(step)].flatMap((s) => IN_SCENE[at(s)] ?? []))];
}

/** From the boarding on, the faces of the count (chars/folk/heads.ts) come in behind the fight: nobody else needs them. */
export const headsFrom = (step: string): boolean => /^mq13\.[2-5]$/.test(step);

/** From here the nearest person with something to say has the first of it fetched, from here all of it, and out here they
 *  are forgotten (others may have taken the room). A sprint is three seconds from the first to their face. */
const FIRST = 25;
const ALL = 14;
const GONE = 32;
/** And from here, if they have no work for you, the one line of small talk they would say. */
const CLOSE = 6;

/** Who you are walking up to, and how much of what they may say is at hand. */
export class TalkAhead<P extends { readonly dist: number }> {
  private readonly at = new Map<P, { rev: number; ids: readonly string[]; got: 0 | 1 | 2; small?: true }>();

  constructor(
    private readonly may: (p: P) => readonly string[],
    private readonly fetch: (ids: readonly string[]) => void,
    private readonly small: (p: P) => string | null = () => null,
  ) {}

  /** `rev`: goes up with every change in the quests, and what they may say with it. */
  step(people: readonly P[], rev: number): void {
    let near: P | null = null;
    for (const p of people) {
      if (p.dist > FIRST) {
        if (p.dist > GONE) this.at.delete(p);
        continue;
      }
      let e = this.at.get(p);
      if (e?.rev !== rev) this.at.set(p, (e = { rev, ids: this.may(p), got: 0 }));
      if (!e.ids.length) {
        if (p.dist > CLOSE) delete e.small;
        else if (!e.small) {
          e.small = true;
          const id = this.small(p);
          if (id) this.fetch([id]);
        }
        continue;
      }
      if (!near || p.dist < near.dist) near = p;
      if (p.dist > ALL || e.got === 2) continue;
      e.got = 2;
      this.fetch(e.ids);
    }
    // (one person at a time: on Main Street half the town has something to say)
    const e = near && this.at.get(near)!;
    if (!e || e.got) return;
    e.got = 1;
    this.fetch(e.ids.slice(0, 2));
  }
}
