// The HUD quest tracker: the quests you are on (main first) with the
// current objective and its count. Re-rendered only when the quest log's
// revision moves; a progress tick flashes its quest gold.

import { bus } from '../../core/events';
import { input } from '../../input';
import { getNpc } from '../data/npcs';
import type { IQuestLog, QuestView } from '../quests/types';

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'));
}

function who(id: string): string {
  if (id === 'board') return 'the bounty board';
  return getNpc(id)?.name ?? id;
}

export function trackerHtml(qs: readonly QuestView[], level = Infinity): string {
  let html = '';
  for (const q of qs) {
    let line: string;
    if (q.state === 'ready') line = `<p class="done">Return to ${esc(who(q.turnIn))}</p>`;
    // the next main quest, not yet taken: who gives it (and when)
    else if (q.state === 'available') line = `<p>${level < q.level ? `Reach level ${q.level}, then see` : 'See'} ${esc(who(q.giver))}</p>`;
    else {
      const o = q.objectives[q.current];
      line = o ? `<p>${esc(o.text)}${o.need ? ` <b>${o.count ?? 0}/${o.need}</b>` : ''}</p>` : '';
    }
    html += `<div class="q ${q.kind}" data-q="${q.id}"><h4>${esc(q.name)}</h4>${line}</div>`;
  }
  return html;
}

export class Tracker {
  private rev = -1;
  private max = 0;
  private lvl = 0;
  private flashes = new Set<string>();
  private flip = false;

  constructor(
    private readonly el: HTMLElement,
    private readonly quests: IQuestLog,
    /** How many quests fit in the current layout. */
    private readonly fits: () => number,
    /** The drifter's level (the next main quest may want more). */
    private readonly level: () => number = () => Infinity,
  ) {
    el.classList.add('rpg');
    input.bindButton(el, 'quests');
    const flash = ({ questId }: { questId: string }) => this.flashes.add(questId);
    bus.on('quest:progress', flash);
    bus.on('quest:objective', flash);
    bus.on('quest:accepted', flash);
  }

  update(): void {
    const max = this.fits();
    const lvl = this.level();
    if (this.quests.revision === this.rev && max === this.max && lvl === this.lvl && !this.flashes.size) return;
    if (this.quests.revision !== this.rev || max !== this.max || lvl !== this.lvl) {
      this.rev = this.quests.revision;
      this.max = max;
      this.lvl = lvl;
      this.el.innerHTML = trackerHtml(this.quests.tracked().slice(0, max), lvl);
    }
    if (this.flashes.size) {
      // two identical animations under different names restart without a reflow
      this.flip = !this.flip;
      for (const id of this.flashes) {
        const q = this.el.querySelector(`[data-q="${id}"]`);
        if (!q) continue;
        q.classList.remove('fa', 'fb');
        q.classList.add(this.flip ? 'fa' : 'fb');
      }
      this.flashes.clear();
    }
  }
}
