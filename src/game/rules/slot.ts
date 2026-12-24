// Keep this module free of game imports. The title only reads the envelope.
// The full loader migrates and normalizes progress after the world is built.
export const SAVE_VERSION = 3;
export const SAVE_KEY = 'brasscap.save.v2';

export function slotSnapshot(): (string | null)[] {
  try {
    return [SAVE_KEY, SAVE_KEY + '.bak', SAVE_KEY + '.run'].map(k => localStorage.getItem(k));
  } catch {
    return [null, null, null];
  }
}

export function previewSlot(slot: readonly (string | null)[]): boolean {
  return titleSlot(slot).hasSave;
}

/** The line under the name for whoever has been here before. (On the roof of the train nobody has a horse yet.) */
export const welcomeBack = (flags: unknown): string => ((flags as Record<string, unknown> | undefined)?.has_horse ? 'Your horse is saddled' : 'Right where you left off');

export function titleSlot([main, backup]: readonly (string | null)[]): { hasSave: boolean; msg: string } {
  for (const text of [main, backup]) {
    if (!text) continue;
    try {
      const raw = JSON.parse(text);
      const v = typeof raw?.v === 'number' ? raw.v : raw?.version;
      if (typeof v === 'number' && v > SAVE_VERSION)
        return { hasSave: false, msg: 'Your save needs a newer version. Reload to continue.' };
      if ((v === 2 || v === SAVE_VERSION) && typeof raw.world === 'string' && raw.world &&
          typeof raw.level === 'number' && raw.equipped && typeof raw.equipped === 'object' &&
          !Array.isArray(raw.equipped) && Array.isArray(raw.bags)) return { hasSave: true, msg: welcomeBack(raw.flags) };
    } catch { /* broken primary, try its backup */ }
  }
  return { hasSave: false, msg: 'A long way from Fort Mercy' };
}
