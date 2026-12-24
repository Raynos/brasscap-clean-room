// Typed event bus. Systems talk through this instead of importing each other.

export interface V3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Every event in the game. Add to this map when a system needs a new one;
 * keep payloads plain data (ids and numbers, not live objects).
 */
export interface GameEvents {
  // --- combat
  'enemy:killed': { uid: number; defId: string; level: number; pos: V3; rare: boolean; elite: boolean; boss: boolean; /** `<region>.<camp>`, or `hap:<id>` for one a happening brought. */ camp?: string };
  'enemy:damaged': { uid: number; defId: string; amount: number; crit: boolean; pos: V3; killed: boolean };
  'enemy:aggro': { uid: number; defId: string };
  /** A common foe calls out: a line of the script, from where he stands. */
  'enemy:shout': { id: string; uid: number; pos: { x: number; y: number; z: number } };
  /** Words called out near the drifter, over a head or in a subtitle: the Talk sheet keeps them (game/rpg/chat.ts). */
  'heard': { who: string; text: string };
  /** Somebody says a line of the small talk (story/small-talk.ts) to nobody in particular, from where they stand. */
  'remark': { id: string; pos: { x: number; y: number; z: number } };
  'player:damaged': { amount: number; source: string; pos?: V3 };
  'player:healed': { amount: number };
  'player:died': { source: string };
  'player:respawned': { pos: V3 };
  // --- body feel (sound, dust, camera)
  'player:step': { speed: number };
  'player:jump': {};
  'player:land': { impact: number };
  'player:roll': {};
  // --- progression
  'xp:gained': { amount: number; total: number };
  'player:levelup': { level: number };
  'money:changed': { delta: number; total: number };
  'item:gained': { itemId: string; count: number };
  'item:lost': { itemId: string; count: number };
  'item:equipped': { itemId: string; slot: string };
  'item:used': { itemId: string };
  // --- world
  'region:entered': { regionId: string };
  'poi:discovered': { poiId: string };
  'npc:talked': { npcId: string };
  'interact': { id: string; kind: string };
  'collectible:found': { id: string; kind: string };
  'chest:opened': { id: string };
  'travel:used': { from: string; to: string };
  // --- rides
  'mount:changed': { mounted: boolean };
  'train:boarded': { car: number };
  'train:left': {};
  'train:captured': {};
  'ride:started': { kind: string; id: string };
  'ride:ended': { kind: string; id: string };
  // --- quests & activities
  'quest:accepted': { questId: string };
  'quest:progress': { questId: string; objective: number; count: number; need: number };
  'quest:objective': { questId: string; objective: number };
  'quest:completed': { questId: string };
  'bounty:claimed': { bountyId: string };
  'duel:finished': { duelId: string; won: boolean; reaction: number };
  'activity:finished': { activityId: string; score: number; best: boolean };
  'happening:started': { id: string };
  'happening:ended': { id: string; success: boolean };
  /** Free-form trigger used by quest scripts ("flag:set", "boss:phase", ...). */
  'script': { key: string; value?: number | string };
  // --- sound & feel
  /** Ask for a sound by cue name; the audio bridge maps cues to voices. */
  'sfx': { name: string; pos?: V3; vol?: number };
  /**
   * A boss's own hit of music (audio/stings.ts): once, at the start of the piece. `hold` is the held breath
   * before a last blow: `on: true` begins it, `on: false` stops it dead.
   */
  'music:hit': { id: string; on?: boolean };
  // --- ui
  /** Plain text (never HTML); `color` tints it (loot names by rarity). */
  /** `key`: lines with one key are one line (a running count): a newer one takes the older one's place. */
  'toast': { text: string; kind?: 'info' | 'loot' | 'quest' | 'warn' | 'level'; color?: string; key?: string };
  /** `now` puts it up at once, ahead of anything waiting (a title card that has to land on its cut). */
  /** `soft`: a place card, which steps aside when a fight starts. */
  'banner': { title: string; sub?: string; now?: boolean; soft?: boolean };
  /**
   * What a set piece asks for now ("Shoot the bell down"): it takes the
   * tracker's place until the same `by` says null, he falls, or 90 s go by
   * with nothing new; then the quest line is back (rpg/tracker.ts).
   */
  'task': { by: string; text: string | null; title?: string };
  'save:written': {};
}

type Handler<T> = (payload: T) => void;

class Bus {
  private map = new Map<string, Set<Handler<any>>>();

  on<K extends keyof GameEvents>(type: K, fn: Handler<GameEvents[K]>): () => void {
    let set = this.map.get(type);
    if (!set) this.map.set(type, (set = new Set()));
    set.add(fn);
    return () => set!.delete(fn);
  }

  /** The game's net (game/nets.ts) hears what a listener throws. Without one it is thrown on, after everybody has heard. */
  onThrow: ((type: string, e: unknown) => void) | null = null;

  /** Everybody hears it, whatever one of them throws. */
  emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
    const set = this.map.get(type);
    if (!set) return;
    let bad: { e: unknown } | null = null;
    for (const fn of [...set]) {
      try {
        fn(payload);
      } catch (e) {
        if (this.onThrow) this.onThrow(type, e);
        else bad ??= { e };
      }
    }
    if (bad) throw bad.e;
  }

  /** Remove every listener (tests). */
  clear(): void {
    this.map.clear();
  }
}

export const bus = new Bus();
