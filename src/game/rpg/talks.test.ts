// No talk is closed by what it sets off. In quest 12 the word that you had
// spoken to Sam sent Sam to the platform, 74 m away, before the first line was
// up; the talk box closed on the next tick and the reunion was never heard. So
// every talk of every quest, objective, job given and job handed in, is held
// here with the game's own people, quest log and rule for when a talk is over.
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { bus } from '../../core/events';
import { getNpc } from '../data/npcs';
import { QUESTS } from '../data/quests';
import type { QuestDef } from '../defs';
import { QuestLog } from '../quests/questlog';
import { newGame, PlayerState } from '../rules';
import { GONE, npcFlag, npcPlace, recordWorldScript, talkHolds } from './logic';
import { NpcActors } from './npcs';

/** A game at step `i` of a quest (its end: ready), the quests before it done, with everybody in their places. */
function stage(q: QuestDef, i: number | 'offer') {
  bus.clear();
  const save = newGame();
  save.level = 20;
  save.quests = {};
  const past: QuestDef[] = [];
  const need = (d: QuestDef) => {
    for (const r of d.requires) {
      const p = QUESTS.find((x) => x.id === r)!;
      if (!past.includes(p)) need(p), past.push(p);
    }
  };
  need(q);
  const st = new PlayerState(save);
  const script = (keys: readonly string[] | undefined) => {
    for (const k of keys ?? []) recordWorldScript(st, k);
  };
  for (const p of past) {
    save.quests[p.id] = { state: 'done', objective: p.objectives.length, count: 0 };
    script(p.onAccept);
    for (const ks of Object.values(p.onStep ?? {})) script(ks);
    script(p.onComplete);
  }
  if (i !== 'offer') {
    save.quests[q.id] = i < q.objectives.length ? { state: 'active', objective: i, count: 0 } : { state: 'ready', objective: i, count: 0 };
    script(q.onAccept);
    for (const [k, ks] of Object.entries(q.onStep ?? {})) if (Number(k) <= i) script(ks);
  }
  const player = { pos: new THREE.Vector3() };
  const camera = new THREE.PerspectiveCamera();
  const physics = { groundY: () => 0, lineOfSight: () => false, world: { removeCollider() {} } };
  const g = { state: st, player, gfx: { camera }, physics, terrain: { heightAt: () => 0 }, mobs: { inCombat: 0 } };
  const log = new QuestLog(st);
  const people = new NpcActors(g as never);
  const place = () => people.placeAll((id) => log.stateOf(id));
  // (as rpg.ts onScript)
  bus.on('script', ({ key }) => {
    if (recordWorldScript(st, key) === 'npc') place();
  });
  place();
  return { st, log, people, player, camera, place };
}

/** Say a whole talk through with somebody, asking the game's own rule at every turn if it still holds. */
function talk(q: QuestDef, i: number | 'offer', npc: string, act: (log: QuestLog) => void = () => {}): string | null {
  const s = stage(q, i);
  const a = s.people.get(npc)!;
  if (a.place === GONE) return `${npc} is nowhere`;
  s.player.pos.copy(a.pos).add(new THREE.Vector3(0, 0, 1.6));
  s.camera.position.copy(a.pos).add(new THREE.Vector3(0, 1.6, 3));
  s.camera.lookAt(a.pos);
  s.camera.updateMatrixWorld();
  const holds = (when: string): string | null => {
    s.place();
    const apart = Math.hypot(s.player.pos.x - a.pos.x, s.player.pos.z - a.pos.z);
    return talkHolds({ moved: 0, apart, hurt: false, fight: false, dead: s.st.dead }) ? null : `${npc} is ${apart.toFixed(0)} m off ${when}`;
  };
  s.people.beginTalk(a);
  const first = holds('before a word is said');
  if (first) return first;
  if (!s.log.talk(npc).lines.length) return 'nothing is said';
  act(s.log);
  const mid = holds('before it is over');
  if (mid) return mid;
  // it closes: they do not vanish from in front of you, and go once you have
  s.people.endTalk(a);
  const after = holds('the moment it closes');
  if (after) return after;
  s.player.pos.x += 5000;
  s.people.update(0.1);
  const want = npcPlace(getNpc(npc)!, s.st.getFlag(npcFlag(npc)), (id) => s.log.stateOf(id));
  return a.place === want ? null : `${npc} never went on to ${want}`;
}

describe('talks', () => {
  afterEach(() => bus.clear());

  it('the reunion: Sam stays for all of it', () => {
    const q = QUESTS.find((x) => x.id === 'mq12')!;
    const i = q.objectives.findIndex((o) => o.type === 'talk' && o.npc === 'sam');
    expect(talk(q, i, 'sam')).toBeNull();
    const s = stage(q, i);
    const sam = s.people.get('sam')!;
    expect(sam.place).toBe('sam_winch');
    s.people.beginTalk(sam);
    expect(sam.place).toBe('sam_winch');
    expect(s.log.talk('sam').lines.map((l) => l.id)).toEqual(['12.40', '12.41', '12.42', '12.43', '12.44', '12.45']);
  });

  it('every talk a quest asks for is heard out', () => {
    const cut: string[] = [];
    for (const q of QUESTS)
      q.objectives.forEach((o, i) => {
        if (o.type !== 'talk') return;
        const why = talk(q, i, o.npc);
        if (why) cut.push(`${q.id}.${i} "${o.text}": ${why}`);
      });
    expect(cut).toEqual([]);
  });

  it('every job is given and handed in without the talk breaking off', () => {
    const cut: string[] = [];
    for (const q of QUESTS) {
      if (getNpc(q.giver)) {
        const why = talk(q, 'offer', q.giver, (log) => log.accept(q.id));
        if (why) cut.push(`${q.id} given by ${q.giver}: ${why}`);
      }
      if (getNpc(q.turnIn)) {
        const why = talk(q, q.objectives.length, q.turnIn, (log) => log.turnIn(q.id));
        if (why) cut.push(`${q.id} handed to ${q.turnIn}: ${why}`);
      }
    }
    expect(cut).toEqual([]);
  });
});

// Cut loose, she stood behind the bars until the quest was handed in, while Rosa told how she had walked past.
describe('Wen, cut loose', () => {
  const mq09 = QUESTS.find((q) => q.id === 'mq09')!;
  it('is not taken from before your eyes, and is gone once you look away', () => {
    const s = stage(mq09, mq09.objectives.length - 1);
    const wen = s.people.get('wen')!;
    expect(wen.place).toBe('wen_cage');
    s.player.pos.copy(wen.pos).add(new THREE.Vector3(0, 0, 3));
    s.camera.position.copy(wen.pos).add(new THREE.Vector3(0, 1.6, 6));
    s.camera.lookAt(wen.pos);
    s.camera.updateMatrixWorld();
    s.st.save.quests.mq09 = { state: 'ready', objective: mq09.objectives.length, count: 0 };
    // (however long he stands and looks)
    for (let t = 0; t < 40; t++) {
      s.place();
      wen.linger = Math.max(0, wen.linger - 1);
      expect(wen.place).toBe('wen_cage');
    }
    s.camera.rotation.y += Math.PI;
    s.camera.updateMatrixWorld();
    s.place();
    expect(wen.place).toBe('candlewick');
  });
  it('and a save loaded before the hand-in has her at Candlewick', () => {
    expect(stage(mq09, mq09.objectives.length).people.get('wen')!.place).toBe('candlewick');
  });
});
