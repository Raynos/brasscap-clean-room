import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCRIPT } from './script';
import { VOICE_SET } from './voice-set';
import VOICED from './voiced.json';
import { VOICE_CREDIT, voiceUrl } from './voices';

const pub = new URL('../../public/', import.meta.url);
const files = SCRIPT.flatMap((l) => (l.who === 'player' ? [0, 1, 2].map((d) => `${l.id.replace('.', '_')}-${d}`) : [l.id.replace('.', '_')]));

describe('voices', () => {
  it('has a file behind every line it says it can say, and none for a line that is not in the script', () => {
    for (const k of Object.keys(VOICED)) {
      expect(files, k).toContain(k);
      expect(existsSync(new URL(`${VOICE_SET.dir}/${k}.mp3`, pub)), k).toBe(true);
    }
  });

  it('gives the drifter the voice of whichever of the three it is, and says who made them', () => {
    const mine = SCRIPT.find((l) => l.who === 'player' && `${l.id.replace('.', '_')}-1` in VOICED);
    if (mine) expect(voiceUrl(mine.id, 1)).not.toBe(voiceUrl(mine.id, 2));
    if (Object.keys(VOICED).length) expect(VOICE_CREDIT).toBe(VOICE_SET.credit);
    else expect(VOICE_CREDIT).toBe('');
  });

  it('keeps the Fish Audio set out of the repo (docs/v3/build/licences.md)', () => {
    expect(readdirSync(pub).filter((d) => /drama|fish/i.test(d))).toEqual([]);
  });
});
