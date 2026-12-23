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

export function previewSlot([main, backup]: readonly (string | null)[]): boolean {
  for (const text of [main, backup]) {
    if (!text) continue;
    try {
      const raw = JSON.parse(text);
      const v = typeof raw?.v === 'number' ? raw.v : raw?.version;
      if (typeof v === 'number' && v > SAVE_VERSION) return false;
      if ((v === 2 || v === SAVE_VERSION) && typeof raw.world === 'string' && raw.world &&
          typeof raw.level === 'number' && raw.equipped && typeof raw.equipped === 'object' &&
          !Array.isArray(raw.equipped) && Array.isArray(raw.bags)) return true;
    } catch { /* broken primary, try its backup */ }
  }
  return false;
}
