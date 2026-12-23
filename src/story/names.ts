import { getNpc } from '../game/data/npcs';
import { VOICES } from './script';

/** Who is speaking, for a subtitle. */
export function npcName(who: string): string {
  if (who === 'player') return 'You';
  return getNpc(who)?.name ?? (VOICES as Record<string, string>)[who] ?? '';
}
