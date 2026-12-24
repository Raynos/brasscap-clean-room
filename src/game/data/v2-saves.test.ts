// Saves the V2 game wrote, loaded by this one (rules/migrate-v3.ts). The
// fixture is the V2 build's own: its walkthrough's save after every objective
// and every hand-in of the story, of the completionist's run, and with each
// quest just taken (data/fixtures/v2-saves.json.gz, made from commit 4ac8c04's
// catalogue before any of it was changed).
//
// Whether each can still be played to the end is data/walkthrough.test.ts's
// business; here: nothing paid twice, nothing lost, every step lands on a step
// that means the same thing.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { SaveData } from '../defs';
import { totalXpAt } from '../rules/leveling';
import { CUT_V3, RECAP_FLAG, STEPS_V3 } from '../rules/migrate-v3';
import { MemoryStorage, readSave, SAVE_KEY } from '../rules/save';
import { getQuest, QUESTS } from './quests';

interface Old {
  run: string;
  after: string;
  text: string;
}
export const V2_SAVES: Old[] = JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/v2-saves.json.gz', import.meta.url))).toString());

function load(text: string): SaveData {
  const store = new MemoryStorage();
  store.setItem(SAVE_KEY, text);
  const r = readSave(store);
  if (!r.data) throw new Error(`did not load: ${r.error}`);
  return r.data;
}
const total = (s: { level: number; xp: number }) => totalXpAt(s.level) + s.xp;

describe('V2 saves', () => {
  it('cover every V2 quest just taken, part way, and handed in', () => {
    const seen = new Map<string, Set<string>>();
    for (const o of V2_SAVES) {
      for (const [id, e] of Object.entries((JSON.parse(o.text) as SaveData).quests)) {
        const s = seen.get(id) ?? seen.set(id, new Set()).get(id)!;
        s.add(e.state === 'active' ? `active ${e.objective}` : e.state);
      }
    }
    // V2 had 50 quests; every one is in here, and every step of the ones that changed
    expect(seen.size).toBeGreaterThanOrEqual(QUESTS.length + Object.keys(CUT_V3).length);
    for (const [id, map] of Object.entries(STEPS_V3)) {
      // (a last step that only picks up what is already in the bags is over as it comes up)
      const instant = ['mq10 5', 'mq12 7'];
      for (let i = 0; i < map.length; i++) if (!instant.includes(`${id} ${i}`)) expect([...seen.get(id)!], id).toContain(`active ${i}`);
    }
    for (const id of Object.keys(CUT_V3)) expect([...seen.get(id)!], id).toEqual(expect.arrayContaining(['active 0', 'done']));
  });

  it('all load, keep what was won, and pay only for a cut quest that was under way', () => {
    for (const o of V2_SAVES) {
      const was = JSON.parse(o.text) as SaveData;
      const now = load(o.text);
      const at = `${o.run} ${o.after}`;
      const owed = Object.entries(CUT_V3).filter(([id]) => ['active', 'ready'].includes(was.quests[id]?.state ?? ''));
      expect(now.money, at).toBe(was.money + owed.reduce((n, [, p]) => n + p.money, 0));
      if (!owed.length) expect(total(now), at).toBe(total(was));
      else {
        expect(total(now), at).toBeGreaterThanOrEqual(total(was));
        expect(total(now), at).toBeLessThanOrEqual(total(was) + owed.reduce((n, [, p]) => n + p.xp, 0));
      }
      expect(now.bags, at).toEqual(was.bags);
      expect(now.equipped, at).toEqual(was.equipped);
      expect(now.discovered, at).toEqual(was.discovered);
      expect(now.flags[RECAP_FLAG], at).toBe(1);
      for (const [id, e] of Object.entries(was.quests)) {
        if (id in CUT_V3) expect(now.quests[id], `${at}: ${id} is gone`).toBeUndefined();
        // (the Queen down and Ada not told yet: the ending is still to come, and still to be paid)
        else if (id === 'mq13' && e.state === 'ready') expect(now.quests[id], at).toEqual({ state: 'active', objective: 5, count: 0 });
        else if (e.state === 'done' || e.state === 'ready') expect(now.quests[id]?.state, `${at}: ${id}`).toBe(e.state);
        else expect(['active', 'ready'], `${at}: ${id}`).toContain(now.quests[id]?.state);
      }
    }
  });

  it('loading twice pays once', () => {
    const o = V2_SAVES.find((x) => x.after === 'sq_stingers taken')!;
    const store = new MemoryStorage();
    store.setItem(SAVE_KEY, o.text);
    const a = readSave(store).data!;
    store.setItem(SAVE_KEY, JSON.stringify({ ...a, v: a.version, world: 'test-world' }));
    const b = readSave(store).data!;
    expect(b.money).toBe(a.money);
    expect(b.flags).toEqual(a.flags);
  });

  it('puts each step under way on the step that means the same', () => {
    const same = new Map<string, string>();
    for (const o of V2_SAVES) {
      const was = JSON.parse(o.text) as SaveData;
      const now = load(o.text);
      for (const [id, e] of Object.entries(was.quests)) {
        if (e.state !== 'active' || !getQuest(id) || getQuest(id)!.kind !== 'main') continue;
        const n = now.quests[id]!;
        same.set(`${id} ${e.objective}`, n.state === 'ready' ? 'ready' : getQuest(id)!.objectives[n.objective]!.text);
      }
    }
    expect(Object.fromEntries([...same].filter(([k]) => /^mq(01|02|03|04|08|10|12) /.test(k)).sort())).toMatchInlineSnapshot(`
      {
        "mq01 0": "Speak to Deputy Amos Clay",
        "mq01 1": "Speak to Deputy Amos Clay",
        "mq01 2": "ready",
        "mq02 0": "Walk out to the Pruitt farm, west of town",
        "mq02 1": "Ask Hester Pruitt for the use of her fence",
        "mq02 2": "Shoot bottles with Amos for a dollar",
        "mq02 3": "Rustlers! Keep them off the Pruitt place",
        "mq03 0": "Head east past the Needles to the Longrope",
        "mq03 1": "Cross the Longrope to the Lazy K",
        "mq03 2": "Break the Tin Hand siege on the ranch house",
        "mq03 3": "Take the bay and run the foreman down",
        "mq04 0": "Ask Big Mags where Dandy Jim is dealing",
        "mq04 1": "Dandy Jim shot Amos dead. Face him",
        "mq08 0": "Wait for the train at the Widow's Needle",
        "mq08 1": "Gallop alongside the train and leap aboard",
        "mq08 2": "Fight car to car to the engine",
        "mq08 3": "Take the locomotive from Boiler Bess",
        "mq08 5": "Open the throttle and run the gauntlet past the Tin camps",
        "mq10 0": "Go to the Consolidated No. 1 Shaft at the edge of town",
        "mq10 1": "Ride the cage down into the dark",
        "mq10 2": "Fight through the drift into the Hollow",
        "mq10 3": "Find the lamps of Candlewick",
        "mq10 4": "Report to Agnes Thorne, shift boss",
        "mq12 0": "Board your train at Brasscap Halt",
        "mq12 1": "Drive her through the south tunnel to Underhalt",
        "mq12 2": "Take the Underhalt platforms from Crowe's Own",
        "mq12 3": "Go down shaft by shaft into the Deep Workings",
        "mq12 4": "Fight through what is crawling up from below",
        "mq12 5": "Reach the cavern walled in raw silver",
        "mq12 6": "End Tinplate Crowe",
      }
    `);
  });
});
