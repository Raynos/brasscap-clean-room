// What is done with a small thing off the road: one prompt for all of them, a thing is taken once, and what is taken stays taken.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { WAYSIDE } from '../data/wayside';
import type { Game } from '../game';
import type { Interactable } from '../rpg/logic';
import { Wayside } from './wayside';

function game(flags: Record<string, number | string | boolean> = {}) {
  const prompts: Interactable[] = [];
  const said: { title: string; lines: string[]; choices: { label: string; choose(): void }[] }[] = [];
  const got = { money: 0, xp: 0, healed: 0, goods: [] as string[] };
  const g = {
    gfx: { scene: new THREE.Scene() }, terrain: { heightAt: () => 250 }, physics: { groundY: () => -Infinity },
    player: { pos: new THREE.Vector3(0, 250, 0), yaw: 0 }, horse: { mounted: false }, mobs: { inCombat: 0, list: [] }, duels: undefined,
    cam: { director: { cutTo: vi.fn() } }, hud: { number: vi.fn() }, vfx: { glitter: vi.fn() }, extras: {}, story: undefined,
    rpg: { interact: { add: (i: Interactable) => prompts.push(i) }, panels: { isOpen: false, openAside: (title: string, lines: string[], choices: never[] = []) => said.push({ title, lines, choices }) } },
    state: {
      level: 3, dead: false, maxHp: 100, save: { quests: {} as Record<string, { state: string }>, flags },
      getFlag: (k: string) => flags[k], setFlag: (k: string, v: number) => (flags[k] = v),
      addMoney: (n: number) => ((got.money += n), true), gainXp: (n: number) => (got.xp += n), grant: (id: string) => got.goods.push(id), heal: (n: number) => ((got.healed += n), n),
    },
  };
  const w = new Wayside(g as unknown as Game);
  const go = (id: string) => {
    const t = w.things.find((x) => x.id === id)!;
    g.player.pos.set(t.at.x + 1, t.at.y, t.at.z);
    w.update(1);
    return prompts[0]!;
  };
  return { g, w, go, prompts, said, got, flags };
}

describe('a small thing off the road', () => {
  it('costs nothing between its looks, nor where there is none of its kind', () => {
    const { g, w, go } = game();
    const kinds = (w as unknown as { kinds: { batch: { mesh: THREE.InstancedMesh; update(...a: number[]): void } }[] }).kinds;
    const asked = kinds.map((k) => vi.spyOn(k.batch, 'update'));
    const count = () => asked.reduce((n, a) => n + a.mock.calls.length, 0);
    go('fire_0');
    const drawn = kinds.filter((k) => k.batch.mesh.visible).length;
    expect(drawn).toBeGreaterThan(0);
    expect(count()).toBe(drawn);
    for (let i = 0; i < 10; i++) w.update(0.016);
    expect(count()).toBe(drawn);
    // far from all of them: put away once, and then never asked again; and a jump is seen at once
    g.player.pos.set(-900, 250, -900);
    w.update(0.001);
    expect(kinds.some((k) => k.batch.mesh.visible)).toBe(false);
    const put = count();
    for (let i = 0; i < 20; i++) w.update(0.3);
    expect(count()).toBe(put);
  });
  it('asks with one prompt, wherever one stands', () => {
    const { go, prompts } = game();
    expect(go('fire_0').label).toBe(WAYSIDE.fire.label);
    expect(go('nest_1').label).toBe(WAYSIDE.nest.label);
    expect(prompts.length).toBe(1);
  });
  it('can be left and taken later, pays what it says, and only once', () => {
    const { go, said, got, flags } = game();
    const p = go('fire_0');
    expect(p.enabled!()).toBe(true);
    p.use();
    said[0]!.choices[1]!.choose();
    expect(got.money).toBe(0);
    expect(p.enabled!()).toBe(true);
    p.use();
    said[1]!.choices[0]!.choose();
    said[1]!.choices[0]!.choose();
    expect(got.money).toBe(2);
    expect(p.enabled!()).toBe(false);
    // and in the next sitting too
    expect(game({ ...flags }).go('fire_0').enabled!()).toBe(false);
  });
  it('has something else on the note once the story is over', () => {
    const { g, go, said } = game();
    go('note_0').use();
    g.state.save.quests.mq13 = { state: 'done' };
    go('note_0').use();
    expect(said[0]!.lines).toEqual(WAYSIDE.note.texts[0]!.lines);
    expect(said[1]!.lines).toEqual(WAYSIDE.note.texts[0]!.after);
  });
  it('is a rest on a bench, as often as one likes', () => {
    const { go, got } = game();
    const p = go('bench_0');
    p.use();
    p.use();
    expect(got.healed).toBe(200);
  });
  it('keeps quiet in a fight', () => {
    const { g, go } = game();
    g.mobs.inCombat = 2;
    expect(go('fire_0').enabled!()).toBe(false);
  });
});
