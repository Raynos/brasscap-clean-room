// The save at the start of quest 13, staged: the bot's own save from quest 11,
// with quests 11 and 12 handed in by the game's own quest log, so level, money
// and rewards are what the game pays for the story alone (nothing for the foes
// on the way). Run from the root:
//   npx tsx docs/v3/checks/saves/stage-13.ts <quest 11 save> <out>
import { readFileSync, writeFileSync } from 'node:fs';
import { bus } from '../../../../src/core/events';
import { getQuest } from '../../../../src/game/data/quests';
import { QuestLog } from '../../../../src/game/quests/questlog';
import { recordWorldScript } from '../../../../src/game/rpg/logic';
import { PlayerState } from '../../../../src/game/rules/player-state';
import { normalizeSave } from '../../../../src/game/rules/save';

const [from, out] = process.argv.slice(2);
if (!from || !out) throw new Error('stage-13.ts <quest 11 save> <out>');
const raw = JSON.parse(readFileSync(from, 'utf8'));
const st = new PlayerState(normalizeSave(raw));
const log = new QuestLog(st);
bus.on('script', ({ key }) => recordWorldScript(st, key));
/** The quest, and what a drifter would choose of its rewards. */
for (const [id, pick] of [['mq11', 'lever_express'], ['mq12', 'rev_engraved']] as const) {
  const def = getQuest(id)!;
  if (log.stateOf(id) !== 'active' && !log.accept(id)) throw new Error(`${id} cannot be taken: ${log.stateOf(id)}`);
  for (const o of def.objectives) if (o.type === 'collect') st.grant(o.item, o.count);
  for (const keys of Object.values(def.onStep ?? {})) for (const key of keys) recordWorldScript(st, key);
  st.save.quests[id] = { state: 'ready', objective: def.objectives.length, count: 0 };
  if (!log.turnIn(id, pick)) throw new Error(`${id} was not handed in`);
}
// (the pumps may be started by the scene at the valve wheel, not by the hand-in)
recordWorldScript(st, 'pumps:running');
if (log.stateOf('mq13') !== 'active') throw new Error(`quest 13 has not begun: ${log.stateOf('mq13')}`);
writeFileSync(out, JSON.stringify({ ...raw, ...st.save }));
console.log(`level ${st.level}, $${st.save.money}, quest 13:`, st.save.quests.mq13, st.save.equipped);
