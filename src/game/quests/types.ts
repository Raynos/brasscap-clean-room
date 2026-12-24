// The quest log as the rest of the game sees it. The engine (questlog.ts)
// implements this; HUD, panels, NPCs and the map only use this interface.
import type { V3 } from '../../core/events';
import type { DialogLine } from '../defs';
import type { MarkWorld } from './marks';

export type QuestState = 'locked' | 'available' | 'active' | 'ready' | 'done';

export interface ObjectiveView {
  text: string;
  done: boolean;
  /** Present for counted objectives. */
  count?: number;
  need?: number;
}

export interface QuestView {
  id: string;
  name: string;
  kind: 'main' | 'side' | 'bounty' | 'activity';
  level: number;
  state: QuestState;
  /** Giver / turn-in NPC ids ('board', 'auto' possible). */
  giver: string;
  turnIn: string;
  summary: string;
  /** All objectives; the ones after the current one are listed but not done. */
  objectives: ObjectiveView[];
  /** Index of the objective in progress (objectives.length when ready). */
  current: number;
  rewards: { xp: number; money: number; items: { id: string; count: number }[]; choice: string[] };
}

/** What floats over an NPC's head. */
export type QuestMarker =
  | 'none'
  /** Yellow "!": a quest you can take now. */
  | 'available'
  /** Grey "!": a quest exists but you are under its level. */
  | 'low'
  /** Yellow "?": ready to hand in here. */
  | 'ready'
  /** Grey "?": you have a quest from them still in progress. */
  | 'active';

export interface Waypoint {
  questId: string;
  label: string;
  x: number;
  z: number;
  y?: number;
  /** POI or NPC the point came from, if any. */
  poi?: string;
  npc?: string;
}

/** One exchange with an NPC, resolved for the current state of the world. */
export interface Conversation {
  npc: string;
  lines: DialogLine[];
  /** Quests to offer after the lines (the player picks accept / later). */
  offers: QuestView[];
  /** Quests that will be handed in by finishing this conversation. */
  turnIns: QuestView[];
  /** True if the NPC also trades (show the Trade button). */
  shop?: string;
}

export interface IQuestLog {
  view(id: string): QuestView | undefined;
  /** All quests in a given state, main quests first, then by level. */
  list(state: QuestState): QuestView[];
  /** Up to three active quests for the HUD tracker: main first, then most recent. */
  tracked(): QuestView[];
  marker(npcId: string): QuestMarker;
  /** What this NPC says right now, and what they offer or accept. */
  talk(npcId: string): Conversation;
  accept(id: string): boolean;
  /** Hand in a ready quest. `choice` picks one of rewards.choice. */
  turnIn(id: string, choice?: string): boolean;
  abandon(id: string): boolean;
  /** Where the current objective of each tracked quest is, main quest first. */
  waypoints(): Waypoint[];
  /** What the world tells the marks: here, where somebody runs to (marks.ts MarkWorld). */
  readonly markWorld?: Pick<MarkWorld, 'running'>;
  /** Bounties posted on the board right now. */
  board(): QuestView[];
  /** Feed the player's position (for 'reach' objectives). */
  update(dt: number, playerPos: V3): void;
  /** Bumped whenever anything a view shows has changed (cheap dirty check for UI). */
  readonly revision: number;
}
