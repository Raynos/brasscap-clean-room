// The scenes, in the order they come (docs/v3/STORY.md). Grey for now: today's
// people, today's places, the right shots and the right lines.
//
// Marks: 'you' is the player; an NPC's id is that person where they stand;
// anything else is a mark story.ts sets (the hand on the cord, a hat, a car).
import type { SceneDef } from './scene-def';
import { COUNT } from './roll';
import { lineSecs } from './script';

/** Lines one after another from `t`, each given its time and a gap. */
function talk(t: number, gap: number, ...ids: string[]): { t: number; id: string }[] {
  return ids.map((id) => {
    const at = t;
    t += lineSecs(id) + gap;
    return { t: Math.round(at * 100) / 100, id };
  });
}
const until = (lines: { t: number; id: string }[]) => {
  const l = lines.at(-1)!;
  return l.t + lineSecs(l.id);
};

const river = talk(1.2, 0.3, '1.10', '1.11');
const rim = talk(0.6, 0.5, '2.30');
const rim2 = talk(until(rim) + 3.4, 0.8, '2.31', '2.32', '2.33', '2.34');
const dollar = talk(1.0, 0.35, '4.10', '4.11', '4.12', '4.13');
/** Amos has his back to the table and one arm in his coat when it comes. */
const SHOT = until(dollar) + 0.5;
const deal = talk(SHOT + 2.6, 0, '4.14');

export const SCENES: readonly SceneDef[] = [
  // 1. The hand on the cord: ten seconds, the reason for everything after
  {
    id: 'hand',
    length: 10,
    shots: [
      { t: 0, frame: ['hand+0.05'], room: 0.3, az: 14, el: -4, fov: 34, push: 0.85, tall: { frame: ['hand+0.05', 'sam+1.5'], room: 0.28, az: 4 } },
      { t: 3.2, frame: ['sam+1.6'], room: 0.36, az: -8, el: 3, fov: 34 },
      { t: 5.4, frame: ['you+1.4', 'bess+1.5'], room: 0.6, az: 78, el: 8, fov: 44, tall: { az: 25, el: 14 } },
    ],
    lines: [{ t: 2.0, id: '1.04' }, { t: 3.6, id: '1.05' }, { t: 5.9, id: '1.06' }],
    events: [{ t: 0.2, do: 'whistle' }, { t: 5.4, do: 'bess' }, { t: 7.2, do: 'hit' }, { t: 7.4, do: 'thrown' }],
  },
  // the bank: the picture comes up on Sato, wringing out a sleeve
  {
    id: 'river',
    length: until(river) + 0.6,
    shots: [
      { t: 0, frame: ['sato+1.2', 'you+0.9'], room: 0.7, az: 60, el: 14, fov: 42, tall: { az: 20 } },
      { t: river[1]!.t - 0.1, frame: ['you+1.5'], room: 0.35, az: 200, el: 2, fov: 34 },
    ],
    lines: river,
  },
  // Main Street: Jim shoots your hat off. You keep the reins; so does everyone else, and nobody moves
  { id: 'hat', length: 12.5, free: true, shots: [], lines: talk(0.4, 0.5, '1.30', '1.31', '1.32'), events: [{ t: lineSecs('1.30') + 0.5, do: 'hat' }] },
  // 2. The rim: a train far below, and what it does not say
  {
    id: 'rim',
    length: until(rim2) + 0.8,
    shots: [
      { t: 0, frame: ['amos+1.4', 'you+1.4'], room: 0.8, az: 0, el: 10, fov: 46, push: 0.92 },
      { t: until(rim) + 0.2, from: 'you+1.7', frame: ['train+2'], az: 0, el: 0, fov: 22 },
      { t: rim2[0]!.t - 0.3, frame: ['amos+1.5'], room: 0.4, az: 150, el: 2, fov: 34 },
      { t: rim2[2]!.t - 0.1, frame: ['you+1.5'], room: 0.4, az: 205, el: 2, fov: 34 },
      { t: rim2[3]!.t - 0.1, frame: ['amos+1.4', 'you+1.4'], room: 0.7, az: 180, el: 6, fov: 42 },
    ],
    lines: [...rim, ...rim2],
    events: [{ t: until(rim) + 1.2, do: 'whistle_plain' }],
  },
  // 3. It is only a dollar
  {
    id: 'dollar',
    length: until(deal) + 0.5,
    shots: [
      { t: 0, frame: ['jim+1.2', 'amos+1.3', 'you+1.3'], room: 0.5, az: 20, el: 10, fov: 42 },
      { t: dollar[1]!.t - 0.1, frame: ['you+1.5'], room: 0.35, az: 190, el: 0, fov: 32 },
      { t: dollar[2]!.t - 0.1, frame: ['amos+1.5'], room: 0.38, az: 15, el: 1, fov: 32 },
      // the shot is not seen: the street, and a hat
      { t: SHOT, frame: ['hatmark+0.1'], room: 0.5, az: 30, el: 26, fov: 36 },
      { t: deal[0]!.t - 0.1, frame: ['jim+1.4'], room: 0.35, az: 10, el: 0, fov: 30, push: 0.8 },
    ],
    lines: [...dollar, ...deal],
    events: [{ t: SHOT, do: 'amos_shot' }],
  },
  // 5. The page
  {
    id: 'ledger',
    length: 13,
    shots: [
      { t: 0, frame: ['you+1.2'], room: 0.6, az: 180, el: 12, fov: 40, push: 0.85 },
    ],
    events: [{ t: 0, do: 'hush' }, { t: 2.5, do: 'page' }, { t: 12.6, do: 'page_off' }],
  },
  // 8. The empty chain, and the cord
  {
    id: 'cord',
    length: 12,
    shots: [
      { t: 0, frame: ['cuff+0.1'], room: 0.4, az: 25, el: 10, fov: 32, push: 0.9 },
      { t: 3.4, frame: ['you+1.5'], room: 0.4, az: 200, el: 2, fov: 32 },
      { t: 8.2, frame: ['train+3'], room: 10, az: 60, el: 16, fov: 40, tall: { room: 7 } },
    ],
    events: [{ t: 3.6, do: 'whistle' }],
  },
  // the cage, halfway down, in the dark
  {
    id: 'knock',
    length: 12.6,
    shots: [{ t: 0, frame: ['you+1.4'], room: 0.5, az: 195, el: 4, fov: 36, push: 0.9 }],
    events: [{ t: 0, do: 'dark' }, { t: 2.4, do: 'knock' }, { t: 7.7, do: 'knock_back' }, { t: 12.2, do: 'light' }],
    tap: { t: 7.6, label: 'Knock back' },
  },
  // 13. The train stops at the Halt. Sixty names, then yours
  {
    id: 'count',
    length: COUNT.length + 3,
    shots: [
      { t: 0, frame: ['you+1.3', 'larkin+1.4', 'sam+1.4'], room: 0.8, az: 30, el: 12, fov: 46, tall: { az: 10 } },
      { t: COUNT.dead, frame: ['sato+1.5'], room: 0.4, az: 15, el: 2, fov: 32, push: 0.9 },
      { t: COUNT.sam, frame: ['sam+1.5'], room: 0.38, az: 170, el: 1, fov: 32 },
      { t: COUNT.you, frame: ['you+1.5'], room: 0.38, az: 195, el: 1, fov: 30, push: 0.85 },
    ],
    lines: [{ t: COUNT.sam + 1.9, id: '13.46' }, { t: COUNT.more, id: '13.50' }, { t: COUNT.length + 0.1, id: '13.51' }],
    events: [{ t: 0, do: 'hush' }, { t: 0, do: 'roll' }, { t: COUNT.length + 1.1, do: 'here' }],
    tap: { t: COUNT.length, label: 'Here.' },
  },
];

const BY_ID: ReadonlyMap<string, SceneDef> = new Map(SCENES.map((s) => [s.id, s]));
export const getScene = (id: string): SceneDef | undefined => BY_ID.get(id);
