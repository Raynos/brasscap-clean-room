import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCRIPT } from './script';
import { VOICE_SET } from './voice-set';
import { LOUD_RATE, loudAt, VOICE_CREDIT, VOICED, voiceUrl } from './voices';

const pub = new URL('../../public/', import.meta.url);
const files = SCRIPT.flatMap((l) => (l.who === 'player' ? [0, 1, 2].map((d) => `${l.id.replace('.', '_')}-${d}`) : [l.id.replace('.', '_')]));

describe('voices', () => {
  it('has a file behind every line it says it can say, and none for a line that is not in the script', () => {
    for (const k of Object.keys(VOICED)) {
      expect(files, k).toContain(k);
      expect(existsSync(new URL(`${VOICE_SET.dir}/${k}.mp3`, pub)), k).toBe(true);
    }
  });

  it('says the words that are in the script now, not the ones it was recorded from', () => {
    const now = new Map(SCRIPT.flatMap((l) => (l.who === 'player' ? [0, 1, 2].map((d) => `-${d}`) : ['']).map((d) => [l.id.replace('.', '_') + d, l.text] as const)));
    const stale = Object.entries(VOICED).filter(([k, v]) => now.get(k) !== v.text).map(([k, v]) => `${k}: recorded "${v.text}", now "${now.get(k)}"`);
    expect(stale, 'record these again: tools/voice/record.py').toEqual([]);
  });

  it('carries a loudness track as long as the recording, for mouths and hands', () => {
    for (const [k, v] of Object.entries(VOICED)) {
      expect(v.secs, k).toBeGreaterThan(0.2);
      expect(Math.abs((v.loud?.length ?? 0) - v.secs * LOUD_RATE), `${k}: ${v.loud?.length} readings for ${v.secs} s`).toBeLessThanOrEqual(1.01);
      expect(Math.min(...v.loud), k).toBeGreaterThanOrEqual(0);
      expect(Math.max(...v.loud), `${k} is never silence`).toBe(1);
      for (const x of v.loud) expect(Math.round(x * 100) / 100, k).toBe(x);
    }
    const one = SCRIPT.find((l) => l.who !== 'player' && l.id.replace('.', '_') in VOICED);
    if (one) {
      expect(loudAt(one.id, 0, -0.1)).toBe(0);
      expect(loudAt(one.id, 0, 99)).toBe(0);
    }
  });

  it('gives the drifter the voice of whichever of the three it is, and says who made them', () => {
    const mine = SCRIPT.find((l) => l.who === 'player' && `${l.id.replace('.', '_')}-1` in VOICED);
    if (mine) expect(voiceUrl(mine.id, 1)).not.toBe(voiceUrl(mine.id, 2));
    if (Object.keys(VOICED).length) expect(VOICE_CREDIT).toBe(VOICE_SET.credit);
    else expect(VOICE_CREDIT).toBe('');
  });

  it('says "Built with Fish Audio" as long as anybody speaks through it (docs/v3/build/licences.md)', () => {
    const cast = JSON.parse(readFileSync(new URL('../../tools/voice/cast.json', import.meta.url), 'utf8')) as Record<string, { fish?: boolean }>;
    const theirs = SCRIPT.some((l) => cast[l.who]?.fish && l.id.replace('.', '_') in VOICED);
    if (theirs) expect(VOICE_CREDIT).toContain('Built with Fish Audio');
  });
});
