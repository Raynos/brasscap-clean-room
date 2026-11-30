import { describe, expect, it } from 'vitest';
import type { SaveData } from '../defs';
import { getItem } from '../data';
import { BASE_BAG_SLOTS, Inventory } from './inventory';

function empty(): { bags: SaveData['bags']; equipped: SaveData['equipped'] } {
  return {
    bags: [],
    equipped: { melee: null, ranged: null, ranged2: null, thrown: null, tool: null, hat: null, coat: null, boots: null, charm: null },
  };
}

describe('stacking and capacity', () => {
  it('stacks up to the item limit and spills into new slots', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped);
    const max = getItem('tonic_small')!.stack;
    expect(inv.add('tonic_small', max + 3)).toBe(0);
    expect(s.bags).toEqual([
      { id: 'tonic_small', count: max },
      { id: 'tonic_small', count: 3 },
    ]);
    expect(inv.count('tonic_small')).toBe(max + 3);
    inv.add('tonic_small', 2);
    expect(s.bags[1]!.count).toBe(5);
  });

  it('weapons and gear take a slot each', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped);
    inv.add('rev_navy', 2);
    expect(s.bags.length).toBe(2);
  });

  it('returns what does not fit', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped, 2);
    expect(inv.capacity).toBe(2);
    expect(inv.add('knife_bowie')).toBe(0);
    expect(inv.add('jerky', 25)).toBe(5); // one slot of 20 left
    expect(inv.free).toBe(0);
    expect(inv.add('coffee', 1)).toBe(1);
    expect(inv.spaceFor('jerky')).toBe(0);
    expect(new Inventory([], empty().equipped).capacity).toBe(BASE_BAG_SLOTS);
  });

  it('removes all or nothing, last stacks first', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped);
    inv.add('jerky', 25);
    expect(inv.remove('jerky', 30)).toBe(false);
    expect(inv.count('jerky')).toBe(25);
    expect(inv.remove('jerky', 6)).toBe(true);
    expect(s.bags).toEqual([{ id: 'jerky', count: 19 }]);
    expect(inv.has('jerky', 19)).toBe(true);
    expect(inv.has('jerky', 20)).toBe(false);
  });

  it('throws on unknown ids', () => {
    const s = empty();
    expect(() => new Inventory(s.bags, s.equipped).add('no_such_thing')).toThrow();
  });
});

describe('move and sort', () => {
  it('swaps and merges', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped);
    s.bags.push({ id: 'jerky', count: 5 }, { id: 'rev_navy', count: 1 }, { id: 'jerky', count: 18 });
    inv.move(0, 1);
    expect(s.bags[0]!.id).toBe('rev_navy');
    inv.move(1, 2); // 5 jerky onto 18: 2 fit
    expect(s.bags.map((b) => b.count)).toEqual([1, 3, 20]);
  });

  it('sorts weapons, gear, then items, merging stacks', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped);
    s.bags.push(
      { id: 'jerky', count: 4 },
      { id: 'coyote_pelt', count: 1 },
      { id: 'hat_trail_stetson', count: 1 },
      { id: 'jerky', count: 4 },
      { id: 'rev_navy', count: 1 },
      { id: 'rev_peacemaker', count: 1 },
    );
    inv.sort();
    expect(s.bags.map((b) => b.id)).toEqual(['rev_peacemaker', 'rev_navy', 'hat_trail_stetson', 'jerky', 'coyote_pelt']);
    expect(inv.count('jerky')).toBe(8);
  });
});

describe('equip', () => {
  it('moves items between bags and slots', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped);
    inv.add('knife_bowie');
    inv.add('knife_skinner');
    expect(inv.equip('knife_bowie', 1)).toEqual({ ok: true, slot: 'melee', previous: null });
    expect(s.equipped.melee).toBe('knife_bowie');
    expect(inv.count('knife_bowie')).toBe(0);
    const r = inv.equip('knife_skinner', 5);
    expect(r).toEqual({ ok: true, slot: 'melee', previous: 'knife_bowie' });
    expect(inv.count('knife_bowie')).toBe(1);
    expect(inv.unequip('melee').ok).toBe(true);
    expect(s.equipped.melee).toBeNull();
  });

  it('enforces level and slot', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped);
    inv.add('rev_peacemaker');
    inv.add('jerky');
    expect(inv.equip('rev_peacemaker', 4)).toEqual({ ok: false, reason: 'level' });
    expect(inv.equip('rev_peacemaker', 5, 'melee')).toEqual({ ok: false, reason: 'wrong-slot' });
    expect(inv.equip('jerky', 20)).toEqual({ ok: false, reason: 'not-equippable' });
    expect(inv.equip('rev_navy', 20)).toEqual({ ok: false, reason: 'not-in-bags' });
    expect(inv.equip('nope', 20)).toEqual({ ok: false, reason: 'unknown' });
  });

  it('fills both ranged slots, then replaces the first', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped);
    inv.add('rev_navy');
    inv.add('lever_brass');
    inv.add('coach_sawn_off');
    expect(inv.equip('rev_navy', 10).ok).toBe(true);
    expect(inv.equip('lever_brass', 10)).toMatchObject({ ok: true, slot: 'ranged2' });
    expect(inv.equip('coach_sawn_off', 10)).toMatchObject({ ok: true, slot: 'ranged', previous: 'rev_navy' });
  });

  it('routes dynamite, lariat and gear to their slots', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped);
    for (const id of ['dyn_blasting', 'lariat_reata', 'hat_campaign', 'coat_serape', 'boots_jinglebob', 'charm_rattle']) inv.add(id);
    for (const id of ['dyn_blasting', 'lariat_reata', 'hat_campaign', 'coat_serape', 'boots_jinglebob', 'charm_rattle']) {
      expect(inv.equip(id, 20).ok, id).toBe(true);
    }
    expect(s.equipped).toMatchObject({
      thrown: 'dyn_blasting',
      tool: 'lariat_reata',
      hat: 'hat_campaign',
      coat: 'coat_serape',
      boots: 'boots_jinglebob',
      charm: 'charm_rattle',
    });
    expect(s.bags.length).toBe(0);
  });

  it('cannot unequip into full bags', () => {
    const s = empty();
    const inv = new Inventory(s.bags, s.equipped, 1);
    s.equipped.hat = 'hat_trail_stetson';
    inv.add('jerky');
    expect(inv.unequip('hat')).toEqual({ ok: false, reason: 'bags-full' });
    expect(inv.unequip('coat')).toEqual({ ok: false, reason: 'empty' });
  });
});
