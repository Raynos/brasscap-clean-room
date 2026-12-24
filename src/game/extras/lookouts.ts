import * as THREE from 'three';
import { MeshBuilder } from '../../chars/build';
import { someone, townSettled } from '../../chars/folk/town';
import { HumanAnim } from '../../chars/humanAnim';
import type { Game } from '../game';
import { neckTurn } from '../rpg/logic';
import { NPC_LOOKS } from '../rpg/looks';
import { extrasMaterial, requestSave } from './common';
import type { TownTalk } from './town-talk';
import { flash, MIRRORS, nextRumour, rims } from './trails';

// Two copies of the same endgame, turned to opposite sides of the board.
function draughts(south: boolean) {
  const b = new MeshBuilder();
  const oak = 0x784326, brass = 0xc88b3e;
  for (const x of [-.45, .45]) for (const z of [-.45, .45])
    b.box(x, .28, z, .09, 1.05, .09, oak);
  b.box(0, .77, 0, 1.16, .11, 1.16, oak);
  b.box(0, .83, 0, 1, .045, 1, brass);
  b.push().rotate(0, south ? Math.PI : 0, 0);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const x = (col - 3.5) * .12, z = (row - 3.5) * .12;
    const dark = (row + col) % 2;
    b.box(x, .856, z, .12, .012, .12, dark ? 0x724435 : 0xf6d692);
    if (!dark) continue;
    const q = row * 8 + col;
    const red = [17, 26, 39, 49].includes(q);
    if (!red && ![1, 12, 30, 44].includes(q)) continue;
    const top = q === 1 || q === 49 ? .937 : .9;
    b.cyl(x, .862, top, z, .053, .05, 10, red ? 0xcc321b : 0x171b23, .4);
    b.cyl(x, top, top + .006, z, .031, .031, 10, red ? 0xf96a37 : 0x434045, .3);
  }
  b.pop();
  // The little shaving glass can be seen from either bank.
  b.box(.5, 1.01, .38, .045, .4, .045, oak);
  b.push().translate(.5, 1.25, .38).rotate(Math.PI / 2, 0, 0);
  b.cyl(0, -.03, .03, 0, .2, .2, 16, brass, .85);
  b.cyl(0, -.034, .034, 0, .166, .166, 16, [.98, 1.2, 1.45], 1);
  b.pop();
  return new THREE.Mesh(b.geometry(), extrasMaterial());
}

type Bank = typeof rims[number];
class Lookout {
  private table?: THREE.Mesh;
  private actor?: ReturnType<typeof someone>;
  private anim?: HumanAnim;
  private at: THREE.Vector3;
  private mirror: THREE.Vector3;
  /** Where whoever keeps it stands. */
  readonly sitter: THREE.Vector3;
  private yaw: number;
  private pulse = -1;
  private reply = 0;

  constructor(private g: Game, private bank: Bank) {
    const { id, x, z, name } = bank;
    this.at = new THREE.Vector3(x, g.terrain.heightAt(x, z), z);
    const other = rims[id === 'north' ? 1 : 0];
    this.yaw = Math.atan2(other.x - x, other.z - z);
    this.mirror = this.local(.5, 1.25, .38);
    this.sitter = this.local(-.18, 0, -.89);
    this.sitter.y = g.terrain.heightAt(this.sitter.x, this.sitter.z);
    g.rpg.interact.add({
      id: 'draughts:' + id, pos: this.at, radius: 2.8, label: 'Talk to ' + name, kind: 'npc',
      enabled: () => !!g.state.getFlag(MIRRORS),
      use: () => this.speak(),
    });
  }

  private local(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.yaw).add(this.at);
  }

  private speak(): void {
    const { id, name, intro, move } = this.bank;
    const { state, rpg } = this.g;
    const stage = state.getFlag(MIRRORS);
    const north = id === 'north';
    // (they lean over their board, and look across the gorge)
    const who = { pos: this.sitter, yaw: this.yaw };
    if (stage === 'both') return rpg.aside(name, [north ? 'Another draw. We start again Tuesday.' : 'Tuesday I play black. Best wear my good hat.'], [], who);
    if (stage === id) return rpg.aside(name, [north ? 'Nell’s on the far rim, just north of the Lazy K.' : 'Lew’s across the gorge. East of the Longrope.'], [], who);
    const last = stage !== 'heard';
    const line = last ? 'Two quick flashes. A king apiece. Ask for a draw, would you?' : move;
    rpg.aside(name, [intro, line], [{
      label: last ? 'Offer a draw' : 'Flash the move',
      choose: () => {
        if (!flash(state.save, id)) return;
        this.reply = .55;
        this.glint();
        requestSave(this.g);
        const answer = north ? 'Nell flashes back from the Lazy K rim.' : 'Lew answers from east of the Longrope.';
        this.g.hud.toast(last ? 'One long flash in reply. A draw.' : answer);
      },
    }], who);
  }

  private glint(): void {
    this.g.vfx.glint(this.mirror, Math.min(4, .38 + this.at.distanceTo(this.g.player.pos) * .02), .38, [6, 6, 4]);
  }

  update(dt: number): void {
    const g = this.g, p = g.player.pos;
    const d = this.at.distanceToSquared(p);
    const south = this.bank.id === 'south';
    if (d < 190 * 190) {
      const beat = Math.floor(g.state.save.playSeconds / 3);
      if (beat !== this.pulse && beat % 2 === Number(south)) this.glint();
      this.pulse = beat;
      if (this.reply > 0 && (this.reply -= dt) <= 0) this.glint();
    }
    if (d < 64 * 64 && !this.table && townSettled()) {
      this.table = draughts(south);
      this.table.position.copy(this.at);
      this.table.rotation.y = this.yaw;
      const base = south ? NPC_LOOKS.june! : NPC_LOOKS.sato!;
      this.actor = someone({ ...base, lean: true, hat: 'stetson', gunbelt: true,
        hatCol: south ? 0x32221d : 0xbd9055, shirt: south ? 0xa6402e : 0x5f8790,
        bandana: south ? 0xe34928 : 0xd6a34c }, south ? 93 : 105);
      const root = this.actor.root;
      root.position.copy(this.sitter);
      root.rotation.y = this.yaw;
      this.anim = new HumanAnim(this.actor);
      this.anim.loose = 1;
      this.anim.play('talk');
      g.gfx.scene.add(root, this.table);
    }
    if (!this.table || !this.actor) return;
    this.table.visible = this.actor.root.visible = d < 64 * 64;
    if (!this.table.visible) return;
    const to = g.rpg.gaze(this.sitter);
    this.anim!.attend = to ? neckTurn(this.yaw, Math.atan2(to.x - this.sitter.x, to.z - this.sitter.z)) : null;
    this.anim!.update(dt);
  }
}

export class Lookouts {
  private banks: Lookout[];
  constructor(private g: Game, talk: TownTalk) {
    this.banks = rims.map(bank => new Lookout(g, bank));
    g.rpg.interact.add({
      id: 'trail:well', pos: { x: 228, y: g.terrain.heightAt(228, 88), z: 88 },
      radius: 2.8, label: 'Listen at the well',
      enabled: () => !!nextRumour(g.state.save),
      use: () => {
        const clue = talk.rumour();
        if (!clue) return;
        g.rpg.panels.openAside('At the well', [clue]);
        requestSave(g);
      },
    });
  }

  update(dt: number): void {
    if (this.g.state.getFlag(MIRRORS)) for (const bank of this.banks) bank.update(dt);
  }
}
