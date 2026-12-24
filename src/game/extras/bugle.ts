import { bus } from '../../core/events';
import { input } from '../../input';
import { frontPage } from '../../world/props/bills';
import { getQuest } from '../data/quests';
import type { Game } from '../game';
import { requestSave } from './common';
import { BUGLE, cutUrl, due, issues } from './editions';

export class Bugle {
  private latest = -1;
  private wall = -1;
  private pending = -1;
  private card?: HTMLButtonElement;
  private until = 0;
  private tick = 0;

  constructor(private g: Game) {
    this.latest = this.newest();
    const turn = () => {
      const i = this.newest();
      if (i <= this.latest) return;
      this.latest = i;
      // The first-frame compatibility event advances old saves without a ride.
      if (g.frames > 0) this.pending = i;
    };
    bus.on('quest:completed', turn);
    bus.on('quest:objective', turn);
    for (const [id, x, z] of [['stand', 221.6, 68.4], ['wires', 238, 50.95]] as const) {
      g.rpg.interact.add({
        id: 'bugle:' + id, label: 'Read the Brasscap Bugle', radius: 2.2,
        pos: { x, y: g.terrain.heightAt(x,z) + 0.5, z },
        enabled: () => this.wall >= 0,
        use: () => g.rpg.panels.openPaper(),
      });
    }
    g.uiSystems.push({ update: () => {
      if (!this.card) return;
      if (performance.now() >= this.until || input.pressed('confirm') || input.pressed('cancel')) this.dismiss();
    } });
  }

  private newest(): number {
    const save = this.g.state.save;
    for (let i = BUGLE.length - 1; i >= 0; i--) if (due(save, BUGLE[i]!)) return i;
    return -1;
  }

  private async print(index: number): Promise<void> {
    this.wall = index;
    const e = BUGLE[index]!;
    const image = new Image();
    image.fetchPriority = 'low';
    image.src = cutUrl(e);
    try { await image.decode(); } catch { return; }
    if (index !== this.wall) return;
    this.g.world.dresser.packs.prints.reprint?.('news', frontPage(e, image));
  }

  update(dt: number): void {
    if ((this.tick -= dt) > 0 || this.g.frames < 21) return;
    this.tick = 0.25;
    const g = this.g, p = g.player;
    const town = Math.abs(p.pos.x - 228) < 33 && p.pos.z > 34 && p.pos.z < 137 && !g.train.riding && !g.rides.lifts.some(l => l.riding);
    const save = g.state.save;
    if (town && this.latest > Number(save.flags['bugle:printed'] ?? -1)) {
      save.flags['bugle:printed'] = this.latest;
      requestSave(g);
    }
    const issue = Number(save.flags['bugle:printed']) !== this.wall ? issues(save)[0] : undefined;
    if (issue !== undefined && issue !== this.wall) void this.print(issue);
    if (this.pending < 0 || !input.enabled || g.story?.hushed || g.story?.opening.on || g.story?.director.scene || g.story?.homeward ||
        g.rpg.panels.isOpen || g.mobs.inCombat || g.state.dead || g.duels?.active || !p.grounded) return;
    if (this.pending === 7 && !town) return;
    const e = BUGLE[this.pending]!;
    this.pending = -1;
    const title = e.next ? getQuest(e.next)!.name : e.cut === 'queen' ? 'The Count' : 'The Morning After';
    const card = this.card = document.createElement('button');
    card.type = 'button';
    card.className = 'bugle-turn';
    card.innerHTML = `<span><img src="${cutUrl(e)}" alt=""><b>${title}</b><small>Skip</small></span>`;
    card.onclick = () => this.dismiss();
    g.hud.root.appendChild(card);
    card.focus({ preventScroll: true });
    this.until = performance.now() + 3000;
    input.take('sheet', true);
    g.stop('bugle', true);
  }

  private dismiss(): void {
    if (!this.card) return;
    this.card.remove();
    this.card = undefined;
    input.take('sheet', false);
    this.g.stop('bugle', false);
  }
}
