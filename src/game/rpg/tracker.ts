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

/** `line`: at rest, the first quest's objective alone, without its name. */
export function trackerHtml(qs: readonly QuestView[], level = Infinity, line1 = false): string {
  let html = '';
  for (const q of qs) {
    let line: string;
    if (q.state === 'ready') line = `<p class="done">Return to ${esc(who(q.turnIn))}</p>`;
    // the next main quest, not yet taken: who gives it (and when)
    else if (q.state === 'available') line = `<p>${level < q.level ? `Reach level ${q.level}, then see` : 'See'} ${esc(who(q.giver) + (q.giverAt && level >= q.level ? `, ${q.giverAt}` : ''))}</p>`;
    else {
      const o = q.objectives[q.current];
      line = o ? `<p>${esc(o.text)}${o.need ? ` <b>${o.count ?? 0}/${o.need}</b>` : ''}</p>` : '';
    }
    html += `<div class="q ${q.kind}" data-q="${q.id}">${line1 ? '' : `<h4>${esc(q.name)}</h4>`}${line}</div>`;
    if (line1) break;
  }
  return html;
}

export interface Task {
  text: string;
  title?: string;
}

/**
 * What the slot under his health says: a set piece's instruction while it has
 * one; else, with a boss up, the quest that is about the boss, or the boss
 * itself; else the quests. One thing to do at a time: in a fight, "find the
 * sheriff" is not it.
 */
export function slotOf(task: Task | null, boss: string | null, qs: readonly QuestView[]): { task: Task } | { quests: readonly QuestView[] } {
  if (task) return { task };
  if (!boss) return { quests: qs };
  const name = boss.replace(/^The /, '').toLowerCase();
  const about = qs.filter((q) => q.state === 'active' && q.objectives[q.current]?.text.toLowerCase().includes(name));
  return about.length ? { quests: about } : { task: { text: `Bring down ${boss}` } };
}

/** A task nobody has renewed or ended is let go after this long, seconds. */
export const TASK_LAPSE = 90;

export const taskHtml = (t: Task): string => `<div class="q main task">${t.title ? `<h4>${esc(t.title)}</h4>` : ''}<p>${esc(t.text)}</p></div>`;

export class Tracker {
  private readonly tasks = new Map<string, Task & { at: number }>();
  private latest: (Task & { at: number }) | null = null;
  private lastTask: Task | null = null;
  private lastBoss: string | null = null;
  private rev = -1;
  private max = 0;
  private lvl = 0;
  private one = false;
  private flashes = new Set<string>();
  private flip = false;

  constructor(
    private readonly el: HTMLElement,
    private readonly quests: IQuestLog,
    /** How many quests fit in the current layout. */
    private readonly fits: () => number,
    /** The drifter's level (the next main quest may want more). */
    private readonly level: () => number = () => Infinity,
    /** At rest: one objective line (src/ui/quiet-logic.ts decides). */
    private readonly line1: () => boolean = () => false,
    /** The boss who is up, by name, if any. */
    private readonly boss: () => string | null = () => null,
  ) {
    bus.on('task', ({ by, text, title }) => {
      this.tasks.delete(by);
      if (text) this.tasks.set(by, { text, title, at: performance.now() });
      this.pickTask();
    });
    bus.on('player:died', () => {
      this.tasks.clear();
      this.latest = null;
    });
    el.classList.add('rpg');
    input.bindButton(el, 'quests');
    const flash = ({ questId }: { questId: string }) => this.flashes.add(questId);
    bus.on('quest:progress', flash);
    bus.on('quest:objective', flash);
    bus.on('quest:accepted', flash);
  }

  /** Entries are renewed in insertion order, so the newest also expires last. */
  private pickTask(): void {
    this.latest = null;
    for (const t of this.tasks.values()) this.latest = t;
  }

  update(): void {
    const max = this.fits();
    const lvl = this.level();
    const one = this.line1();
    if (this.latest && performance.now() - this.latest.at > TASK_LAPSE * 1000) {
      this.tasks.clear();
      this.latest = null;
    }
    const task = this.latest;
    const boss = task ? null : this.boss();
    const changed = task !== this.lastTask || boss !== this.lastBoss || this.quests.revision !== this.rev ||
      max !== this.max || lvl !== this.lvl || one !== this.one;
    if (changed) {
      this.lastTask = task;
      this.lastBoss = boss;
      this.rev = this.quests.revision;
      this.max = max;
      this.lvl = lvl;
      this.one = one;
      if (task) this.el.innerHTML = taskHtml(task);
      else {
        const slot = slotOf(null, boss, this.quests.tracked());
        this.el.innerHTML = 'task' in slot ? taskHtml(slot.task) : trackerHtml(slot.quests.slice(0, boss || one ? 1 : max), lvl, !boss && one);
      }
    }
    if (task || boss) {
      if (this.flashes.size) this.flashes.clear();
      return;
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
