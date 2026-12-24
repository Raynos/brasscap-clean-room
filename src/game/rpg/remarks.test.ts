import { afterEach, describe, expect, it, vi } from 'vitest';
import { bus } from '../../core/events';
import { SMALL_TALK } from '../../story/small-talk';
import { lineSecs } from '../../story/script';
import { passRemark, remarkSecs, VOICED, voiceUrl } from '../../story/voices';
import { audio } from '../../audio';
import { lips } from '../../chars/folk/lips';
import { speak } from '../../story/voices';
import { NPCS } from '../data/npcs';
import { NpcActor } from './npcs';

const recorded = (id: string): boolean => `${id.replace('.', '_')}` in VOICED;

describe('small talk that has a number and no recording (yet)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is written over their head as before, for as long as before', () => {
    let asked = 0;
    const off = bus.on('remark', () => asked++);
    let n = 0;
    for (const [i, def] of NPCS.entries()) {
      const a = new NpcActor(def, i);
      for (const text of def.idle) {
        a.say(text);
        expect(a.bark).toBe(text);
        expect(a.barkLeft).toBeGreaterThanOrEqual(4.5);
        n++;
      }
    }
    expect(n).toBeGreaterThan(60);
    expect(asked).toBe(n);
    off();
    for (const [id] of SMALL_TALK) if (!recorded(id)) expect([4, 4.5].map((s) => remarkSecs(id, s)), id).toEqual([4, 4.5]);
  });

  it('asks for no file, in the street or in a talk, and the mouth still moves in a talk', () => {
    const remark = vi.spyOn(audio, 'remark').mockResolvedValue(undefined as never), said = vi.spyOn(audio, 'speak').mockImplementation(() => undefined);
    for (const [id, who, , text] of SMALL_TALK) {
      if (recorded(id)) continue;
      expect(voiceUrl(id, 0)).toBeNull();
      passRemark(id, { x: 0, y: 0, z: 0 });
      speak(id, 0);
      expect(said).toHaveBeenLastCalledWith(null);
      expect([lips.who, !!lips.line, text.length > 0]).toEqual([who, true, true]);
      expect(lineSecs(id)).toBeGreaterThan(0.5);
    }
    expect(remark).not.toHaveBeenCalled();
  });
});
