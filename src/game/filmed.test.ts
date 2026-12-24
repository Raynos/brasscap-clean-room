// Whatever is played with bars has nothing of play's own in it: no hands, no guns, no shot fired, and the drifter to be
// seen; and what they had drawn and aimed is there again afterwards. (The Deacon called his bell down behind two hands
// and two revolvers.) One rule, camera.ts `filmed`; asked here of every boss, with guns drawn and aiming.
import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { input } from '../input';
import { arena, type Arena } from './arena.node';
import { BossStage, type Finish, type Intro } from './boss-stage';
import { ENEMIES } from './data/enemies';
import type { Mob } from './mobs/mob';
import { Spent } from './spent';
import type { Facets } from './vfx';

const from = new THREE.Vector3(6, 2, 3);
const at = new THREE.Vector3(0, 1.4, 3);

describe('in a shot with bars', () => {
  let a: Arena;
  let stage: BossStage;
  const hands = (): THREE.Object3D => a.cam.hands!;
  const clips = (): string => JSON.stringify((a.combat as unknown as { clips: unknown }).clips);

  beforeEach(async () => {
    a = await arena({ level: 12, gear: ['rev_peacemaker'] });
    a.g.rpg.panels = { isOpen: false };
    a.g.bossStage = stage = new BossStage(a.game);
    // (where it is in the game: after the foes, inside the frame, so that it sees the same press as the guns do)
    const foes = a.mobs.update.bind(a.mobs);
    a.mobs.update = (dt: number) => {
      foes(dt);
      stage.update(dt);
    };
  });
  afterEach(() => input.inject.hold('attack', false));

  /** Guns out, and down the sights. */
  const aims = (): void => {
    a.combat.setStance('gun');
    a.run(0.8);
    a.tap('aim');
    a.run(0.8);
    expect(a.cam.fp).toBeGreaterThan(0.98);
    expect(a.cam.ads).toBeGreaterThan(0.9);
    expect(hands().visible).toBe(true);
  };
  const isFilmed = (what: string): void => {
    expect(a.cam.filmed, what).toBe(true);
    expect(hands().visible, `${what}: hands`).toBe(false);
    expect((a.cam as unknown as { heroAlpha: number }).heroAlpha, `${what}: the drifter`).toBeGreaterThan(0.5);
  };
  const isBack = (what: string): void => {
    expect(a.cam.filmed, what).toBe(false);
    expect(a.combat.stance, what).toBe('gun');
    expect(hands().visible, `${what}: hands again`).toBe(true);
    expect(a.cam.fp, what).toBeGreaterThan(0.98);
    expect(a.cam.adsTarget, `${what}: still aimed`).toBe(1);
  };

  it.each(ENEMIES.filter((d) => d.boss || d.id === 'elite_lariat_lou').map((d) => d.id))('%s: no hands, no guns, no shot; and all of it again after', (id) => {
    const m: Mob = a.foe(id, 0, 8, { idle: true });
    aims();
    const had = clips();
    const piece: Intro = {
      boss: id, name: 'n', sub: 's', named: 0.2, long: 1.5,
      begin: (_m, s) => s.look(from, at, 46, 60, true),
      frame: (_m, _t, _dt, s) => s.look(from, at, 46, 60),
      over: () => undefined,
    } as Intro;
    expect(stage.play(m, piece)).toBe(true);
    let n = 0;
    a.run(1.2, () => {
      if (n++ > 0 && stage.active) isFilmed(`${id}, picture ${n}`);
    });
    expect(n).toBeGreaterThan(60);
    // the press that ends it is held a while: it fires nothing
    input.inject.hold('attack', true);
    a.run(0.4);
    expect(stage.active).toBe(false);
    a.run(0.6);
    expect(clips()).toBe(had);
    input.inject.hold('attack', false);
    a.run(1);
    expect(stage.active).toBe(false);
    isBack(id);
    expect(clips()).toBe(had);
    a.clear();
  }, 60_000);

  it('a last blow too, and the press for it is no shot', () => {
    const id = 'boss_deacon';
    const m = a.foe(id, 0, 8, { idle: true });
    stage.finish({
      boss: id, at: 0.1, label: 'l', sub: 's', sting: 'deacon_finish', kill: 1, end: 2,
      begin: (_m, s) => s.look(from, at, 46, 60, true),
      hold: (_m, _t, _dt, _n, s) => s.look(from, at, 46, 60),
      blow: (_m, _t, _dt, _n, s) => s.look(from, at, 46, 60),
      over: () => undefined,
    } as Finish);
    aims();
    const had = clips();
    m.setAggro(true);
    m.hp = 1;
    let filmed = 0;
    a.run(4, (t) => {
      if (stage.playing?.phase === 'hold' && stage.playing.t > 1) a.tap('attack');
      if (stage.active && a.cam.filmed) {
        filmed++;
        isFilmed(`at ${t.toFixed(2)}`);
      }
    });
    expect(filmed).toBeGreaterThan(100);
    expect(m.dead).toBe(true);
    expect(clips()).toBe(had);
    a.run(2);
    isBack(id);
  }, 60_000);

  it('a scene of the story, eased to and eased out of', () => {
    aims();
    const shot = { rank: 'scene' as const, from, subject: at, fixed: true, blend: 0.8, out: 0.8, fov: 40 };
    a.cam.director.ask('scene', shot);
    a.run(1 / 60);
    let n = 0;
    a.run(1.5, () => {
      if (n++) expect(hands().visible).toBe(false);
    });
    isFilmed('the scene');
    a.cam.director.drop('scene');
    a.run(2);
    isBack('the scene');
  }, 60_000);

  it('the empty cases of a pair just loaded again are not in it, and lie there after', () => {
    const brass = (a.cam.brass = new Spent());
    const at = a.g.gfx.camera.position.clone().add(new THREE.Vector3(0, 0, 3));
    let drawn = 0;
    const f = { tri: () => drawn++ } as unknown as Facets;
    const see = (): number => {
      drawn = 0;
      brass.draw(1 / 60, f, new THREE.Vector3(at.x, at.y, at.z - 1), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), null);
      return drawn;
    };
    brass.toss(at, new THREE.Vector3(1, 0, 0), false);
    a.run(0.1);
    expect(see()).toBeGreaterThan(0);
    a.cam.director.ask('scene', { rank: 'scene', from, subject: at, fixed: true, blend: 0, out: 0 });
    a.run(1 / 60);
    expect(a.cam.filmed).toBe(true);
    expect(see()).toBe(0);
    a.cam.director.drop('scene');
    a.run(0.2);
    expect(see()).toBeGreaterThan(0);
  });

  it('a pair still being loaded lets its cases out where the drifter stands, not before the lens', () => {
    a.combat.setStance('gun');
    a.run(0.8);
    const c = (a.combat as unknown as { clips: Record<string, number> }).clips;
    for (const k of Object.keys(c)) c[k] = 1;
    const out: number[] = [];
    a.g.vfx.eject = (p: THREE.Vector3) => {
      const b = a.player.pos;
      if (a.cam.filmed) out.push(Math.hypot(p.x - b.x, p.z - b.z));
    };
    a.tap('reload');
    a.run(0.1);
    const far = a.player.pos.clone().add(new THREE.Vector3(20, 2, 0));
    a.cam.director.ask('scene', { rank: 'scene', from: far, subject: a.player.pos, fixed: true, blend: 0, out: 0 });
    a.run(2.5);
    expect(out.length).toBeGreaterThan(2);
    for (const d of out) expect(d).toBeLessThan(2);
  });

  it('a talk or a view in play is not one: the guns stay', () => {
    aims();
    a.run(0.5);
    expect(a.cam.filmed).toBe(false);
    expect(hands().visible).toBe(true);
  });

  it('no boss films past the rule: their pieces have the lens by the stage alone', () => {
    const dir = new URL('.', import.meta.url);
    const theirs = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.includes('.test.')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')] as const).filter(([, s]) => /bossStage!?\.(intro|finish|play)\(/.test(s));
    expect(theirs.length).toBeGreaterThan(4);
    // (the Queen's roll is a scene of her own, and by its rank under the same rule; the rest that look on in the middle of play ask as `boss`)
    for (const [f, s] of theirs) if (f !== 'queen.ts' && f !== 'boss-stage.ts') expect(s, f).not.toContain("rank: 'scene'");
    expect(readFileSync(new URL('boss-stage.ts', dir), 'utf8')).toContain("rank: 'scene'");
    expect(readFileSync(new URL('../story/story.ts', dir), 'utf8')).toContain("rank: 'scene'");
  });
});
