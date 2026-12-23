// What common foes call out: numbered, few, each man in one voice, and nothing that says what the drifter is.
import { describe, expect, it } from 'vitest';
import { SCRIPT, scriptLine } from '../../story/script';
import { ENEMIES } from '../data/enemies';
import { inVoice, isCommon, leaveLines, OWN_VOICE, spotLines } from './shouts';

const talkers = ENEMIES.filter((d) => d.rig === 'humanoid' && !d.boss && !OWN_VOICE.has(d.id));
const common = SCRIPT.filter((l) => isCommon(l.id));

describe('common shouts', () => {
  it('are at most twenty-four, and each is some foe’s to say', () => {
    expect(common.length).toBeLessThanOrEqual(24);
    const said = new Set(talkers.flatMap((d) => [...spotLines(d), ...leaveLines(d)]));
    expect(common.filter((l) => !said.has(l.id)).map((l) => l.id)).toEqual([]);
    for (const id of said) expect(() => scriptLine(id)).not.toThrow();
    expect(new Set(common.map((l) => l.text)).size).toBe(common.length);
  });

  it('leave everybody, wherever he stands, something to say in one voice', () => {
    for (const def of talkers)
      for (let x = 0; x < 6; x++) {
        const m = { def, homeX: x * 1.3, homeZ: 40 - x * 0.7 };
        const [spot, leave] = [inVoice(spotLines(def), m), inVoice(leaveLines(def), m)];
        expect(spot.length, def.id).toBeGreaterThan(0);
        expect(leave.length, def.id).toBeGreaterThan(0);
        expect(new Set([...spot, ...leave].map((id) => scriptLine(id).who)).size, `${def.id}: ${[...spot, ...leave].join(' ')}`).toBe(1);
      }
  });

  it('never say what the drifter is', () => {
    for (const l of common) expect(l.text).not.toMatch(/\b(him|her|'im|he|she|man|woman|boy|girl|sir|lady)\b/i);
  });
});
