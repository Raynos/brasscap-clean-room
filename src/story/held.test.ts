import { describe, expect, it } from 'vitest';
import { heldSecs, voiceSecs } from './held';
import * as SCENES from './scenes';
import { lineSecs, SCRIPT } from './script';

interface Lined { id: string; length: number; lines: { t: number; id: string }[] }
const scenes = Object.values(SCENES as Record<string, unknown>)
  .flatMap((x) => (Array.isArray(x) ? x : x && typeof x === 'object' ? [x, ...Object.values(x)] : []))
  .filter((d): d is Lined => !!d && Array.isArray((d as Lined).lines) && !!(d as Lined).id);

describe('a line and its voice', () => {
  it('finds the scenes', () => expect(scenes.length).toBeGreaterThan(4));

  it('stays up as long as its voice, and never less than its reading time', () => {
    for (const l of SCRIPT) {
      expect(heldSecs(l.id), l.id).toBeGreaterThanOrEqual(lineSecs(l.id));
      expect(heldSecs(l.id), l.id).toBeGreaterThanOrEqual(voiceSecs(l.id));
    }
  });

  it('is said to the end before the next one in its scene, and before the scene is over', () => {
    const cut: string[] = [];
    for (const d of scenes)
      d.lines.forEach((l, i) => {
        const room = (d.lines[i + 1]?.t ?? d.length) - l.t;
        if (voiceSecs(l.id) > room + 0.01) cut.push(`${d.id} ${l.id}: ${voiceSecs(l.id).toFixed(2)} s of voice in ${room.toFixed(2)} s`);
      });
    expect(cut, 'a shorter take (tools/voice/record.py), or more room in scenes.ts').toEqual([]);
  });
});
