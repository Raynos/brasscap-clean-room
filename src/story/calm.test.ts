import { describe, expect, it } from 'vitest';
import { bus } from '../core/events';
import { CLOSE, Fight, type Foe, pressed, STAND_OFF } from './calm';

const me = { x: 0, y: 250, z: 0 };
const foe = (x: number, y = 250, o: Partial<Foe> = {}): Foe => ({ dead: false, aggro: true, wpos: { x, y, z: 0 }, ...o });

describe('quiet enough for a scene', () => {
  it('is not, with somebody on you', () => {
    expect(pressed([foe(6)], me)).toBe(true);
    expect(pressed([foe(CLOSE.flat - 1)], me)).toBe(true);
  });

  it('is, with somebody after you who is a street away, over the rim, dead, or has lost interest', () => {
    expect(pressed([foe(CLOSE.flat + 1), foe(4, 217), foe(3, 250, { dead: true }), foe(3, 250, { aggro: false }), foe(3, 250, { gone: true })], me)).toBe(false);
    expect(pressed([], me)).toBe(false);
  });

  it('is, once somebody has been after you a good while and no blood was drawn; a blow either way begins it anew', () => {
    const f = new Fight();
    const on = (secs: number, foes = [foe(6)]) => {
      for (let t = 0; t < secs; t += 0.1) f.update(foes, me, 0.1);
      return f.on;
    };
    expect(on(STAND_OFF - 1)).toBe(true);
    expect(on(2)).toBe(false);
    bus.emit('player:damaged', { amount: 1, source: 'rattler' });
    expect(on(STAND_OFF - 1)).toBe(true);
    bus.emit('enemy:damaged', { uid: 1, defId: 'rattler', amount: 1, crit: false, pos: me, killed: false });
    expect(on(STAND_OFF - 1)).toBe(true);
    // (and the next one who comes is a fight again)
    expect(on(0.1, [])).toBe(false);
    expect(on(1)).toBe(true);
  });

  it('is not while a boss is after you, however long he waits, nor while anybody shoots and misses', () => {
    const f = new Fight();
    const on = (secs: number, foes: (t: number) => Foe[]) => {
      for (let t = 0; t < secs; t += 0.1) f.update(foes(t), me, 0.1);
      return f.on;
    };
    expect(on(120, () => [foe(6, 250, { def: { boss: true } })])).toBe(true);
    // (a shot every quarter of a minute, wide of you)
    expect(on(121, (t) => [foe(20, 250, { busy: t % 15 < 1 })])).toBe(true);
    expect(on(STAND_OFF + 1, () => [foe(20)])).toBe(false);
  });
});
