// No boss and nobody with a name stands in the world in the old faceted body. The Deacon met the judge as a doll in his own nave,
// and stayed one for three minutes: his files were sent for when he was already in sight, and a body changed only out of it.
import { existsSync, readFileSync } from 'node:fs';
import { PerspectiveCamera, type Object3D } from 'three';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';

const files = vi.hoisted(() => ({ held: null as Promise<void> | null, lost: false }));
vi.mock('../../chars/folk/folk', async (own) => {
  const real = await own<typeof import('../../chars/folk/folk')>();
  return { ...real, folkMaker: async (id: string) => {
    await files.held;
    if (files.lost) throw Error(`${id}: 404`);
    const { load } = await import('../../chars/folk/rider.node');
    const { Texture } = await import('three');
    const file = { ...(await load(id)), base: '', astc: false, color: new Texture(), detail: new Texture(), locks: new Texture() };
    return (o: object) => new real.Folk(file as never, o);
  } };
});

import { letOthersGo } from '../../chars/folk/cast';
import { Foe, GANG_OF, gangHere } from '../../chars/folk/foe';
import { changeUnseen } from '../../chars/folk/late';
import { bringLeaders, LEADERS, PATIENCE } from '../../chars/folk/leaders';
import { arena, type Arena } from '../arena.node';
import { DUNGEON_SPAWNS } from '../data/dungeon-spawns';
import { ENEMIES, getEnemy } from '../data/enemies';
import { SPAWNS } from '../data/spawns';
import type { SpawnDef } from './mobs';
import { BodyLens } from '../bodies';
import { HumanBody, RiderBody } from './body';

const gangs = [...new Set(Object.values(GANG_OF))].map((n) => `public/people/${n}.gang`).filter((f) => existsSync(f));
const camera = new PerspectiveCamera(50, 1.7, 0.1, 500);
let clock = 0;
let open = (): void => {};
let line: Promise<void> | null = null;
const hold = (): void => void (line = files.held = new Promise((r) => (open = () => (r(), (line = files.held = null)))));

const drawn = (o: Object3D): boolean => { for (let p: Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };
const isNew = (h: object): boolean => 'forStage' in h || h instanceof Foe;
/** those with a name who are drawn, and whether as themselves */
const named = (a: Arena) => a.mobs.list.filter((m) => (m.def.boss || m.def.elite) && drawn(m.body.root)).map((m) => [m.def.id, isNew((m.body instanceof RiderBody ? m.body.man : m.body as HumanBody).human)]);
const settle = async (): Promise<void> => { for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 5)); };

let a: Arena;
beforeAll(async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    await line;
    const f = `public/people/${String(url).split('/').pop()}`;
    return existsSync(f) ? new Response(readFileSync(f)) : new Response(null, { status: 404 });
  });
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  a = await arena({ level: 10 });
  bringLeaders({ tier: { name: 'high' }, renderer: {}, camera });
});
afterEach(() => {
  open();
  files.lost = false;
  letOthersGo([]);
  a.clear();
  (a.mobs as unknown as { spawns: unknown[] }).spawns.length = 0;
});
/** at his feet, as whoever loads a save there is */
const at = (def: string): SpawnDef => ({ id: `t.${def}`, def, x: a.player.pos.x + 12, y: a.player.pos.y, z: a.player.pos.z, yaw: 0, respawn: 0 });

it('every named human of the country has a body of the new kind to wait for', () => {
  const ids = [...new Set([...SPAWNS, ...DUNGEON_SPAWNS].map((s) => s.def))].filter((id) => { const d = getEnemy(id)!; return (d.boss || d.elite) && d.rig === 'humanoid'; });
  expect(ids).toEqual(expect.arrayContaining(['boss_deacon', 'boss_ma_hobb', 'boss_crowe']));
  for (const d of ENEMIES.filter((e) => e.boss && e.rig === 'humanoid')) ids.push(d.id);
  expect(ids.filter((id) => !LEADERS[id] && !GANG_OF[id])).toEqual([]);
});

it.each(['boss_deacon', 'boss_ma_hobb', 'elite_dandy_jim'])('%s stands nowhere until his files are in, and then as himself', async (id) => {
  hold();
  a.mobs.addSpawns([at(id)]);
  for (let t = 0; t < 5; t++) { a.run(1); clock += 1000; await Promise.resolve(); expect(named(a)).toEqual([]); }
  open();
  await settle();
  a.run(1);
  expect(named(a)).toEqual([[id, true]]);
});

it.skipIf(gangs.length < 3)('nor do Crowe, Lariat Lou on his horse, and the named of the gangs', async () => {
  hold();
  const ids = ['boss_crowe', 'elite_coyote_kate', 'elite_lariat_lou'];
  a.mobs.addSpawns(ids.map(at));
  a.run(1);
  expect(gangHere(GANG_OF.boss_crowe!)).toBeUndefined();
  expect(named(a)).toEqual([]);
  open();
  await settle();
  a.run(1);
  expect(named(a)).toEqual(ids.map((id) => [id, true]));
});

it('fades in when he was waited for, and stands there at once when his files came ahead', async () => {
  const lens = (a.cam.bodies = new BodyLens({ ...a.g, frames: 1, rpg: null } as never));
  hold();
  a.mobs.addSpawns([at('boss_deacon')]);
  a.run(1);
  // (nobody is dead because he is not there yet, and he is not the fallen either)
  expect(a.mobs.foeAt('t.boss_deacon')).toBeUndefined();
  const comes = vi.spyOn(lens, 'comes');
  open();
  await settle();
  for (let i = 0; i < 90 && !a.mobs.list.length; i++) a.run(1 / 60);
  const m = a.mobs.list.find((o) => o.def.id === 'boss_deacon')!;
  const thin = (m.body.materials[0] as unknown as { uniforms: { uOpacity: { value: number } } }).uniforms.uOpacity;
  expect(comes).toHaveBeenCalledTimes(1);
  expect(thin.value).toBeLessThan(0.3);
  a.run(1);
  expect(thin.value).toBe(1);
  // the drifter dies beside him, and comes back from far away: there he stands, without a wait
  a.mobs.despawn(m);
  (a.mobs as unknown as { spawns: { mob: null; away: boolean }[] }).spawns[0]!.mob = null;
  (a.mobs as unknown as { spawns: { mob: null; away: boolean }[] }).spawns[0]!.away = true;
  a.run(1);
  expect(named(a)).toEqual([['boss_deacon', true]]);
  expect(comes).toHaveBeenCalledTimes(1);
  a.cam.bodies = null;
});

it('is not waited for when his files were asked for twice in vain (a bot loses three seconds, not twenty)', async () => {
  files.lost = true;
  const cry = vi.spyOn(console, 'warn').mockImplementation(() => {});
  a.mobs.addSpawns([at('boss_ma_hobb')]);
  let waited = 0;
  for (; waited < 20 && !named(a).length; waited++) { a.run(0.5); clock += 500; await settle(); }
  expect(waited * 0.5).toBeLessThan(4);
  cry.mockRestore();
});

it('comes all the same when no file will, and changes before one’s eyes as soon as he has a body and is not in a blow', async () => {
  files.lost = true;
  const cry = vi.spyOn(console, 'warn').mockImplementation(() => {});
  a.mobs.addSpawns([at('boss_deacon')]);
  a.run(1);
  await settle();
  expect(named(a)).toEqual([]);
  clock += PATIENCE * 1000 + 1;
  a.run(1);
  expect(named(a)).toEqual([['boss_deacon', false]]);
  const m = a.mobs.list.find((o) => o.def.id === 'boss_deacon')!, body = m.body as HumanBody;
  const see = (): void => { camera.position.copy(m.wpos); camera.position.y += 1.5; camera.position.z += 4; camera.lookAt(m.wpos.x, m.wpos.y + 1, m.wpos.z); changeUnseen(camera); };
  see(); see();
  files.lost = false;
  cry.mockRestore();
  clock += 11_000;
  body.bring();
  await settle();
  body.anim.stopAll();
  body.anim.play('heavy_1');
  see();
  expect(isNew(body.human), 'in the middle of a blow').toBe(false);
  body.anim.stopAll();
  see();
  expect(isNew(body.human), 'between two blows, in view').toBe(true);
});
