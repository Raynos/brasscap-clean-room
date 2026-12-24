// What the money is for, on paper: the Journal's "Saving" page (everything dear that is on show, one of it picked to save
// for, and what is already yours), and the same things at the head of the shelf of whoever sells them.
import { getDef } from '../game/data';
import { buyWant, coatOn, getWant, GUN_NAMES, gunName, hangCoat, hasWant, rungs, saveFor, saving, shown, wantFlag, WANTS, whyNot, type Rung, type Want } from '../game/data/wants';
import { bus } from '../core/events';
import type { PlayerState } from '../game/rules/player-state';
import { icon } from './icons';
import './wants.css';

export interface WantsDeps {
  state: PlayerState;
  play(sfx: string): void;
  flash(text: string, bad?: boolean): void;
  confirm(title: string, text: string, ok: string, fn: () => void): void;
  render(): void;
  /** Nothing is picked any more (what was picked is bought). */
  clear(): void;
  save(): void;
}

export interface Page { cls?: string; list: string; detail: string; key: string; foot: string; empty?: string }

const PRE = 'want:';
const money = (n: number, bad = false): string => `<span class="cn${bad ? ' bad' : ''}">${icon('cash')}<b>${n}</b></span>`;

export class WantsPanel {
  /** Which of Fitch's names is picked. */
  private name = 0;

  constructor(private readonly d: WantsDeps) {}

  // ------------------------------------------------------------------ pieces

  private row(act: string, r: Rung, sel: string | null, end: string, small: string): string {
    const mine = saving(this.d.state)?.id === r.id;
    return `<button type="button" class="row stk want ${sel === PRE + r.id ? 'on' : ''} ${mine ? 'mine' : ''}" data-act="${act}" data-arg="${PRE + r.id}"><span class="it wt-ic">${icon(r.icon)}</span><span class="rw-t"><b>${r.name}</b><small>${mine ? '<em>Saving for this.</em> ' : ''}${small}</small></span>${end}</button>`;
  }

  /** How far the purse goes toward it. */
  private purse(price: number, level = 0): string {
    const have = Math.min(this.d.state.money, price);
    const short = price - have;
    const paid = level > this.d.state.level ? ` · yours to buy at level ${level}` : ' · you can pay for it';
    return `<div class="wt-bar" role="img" aria-label="$${have} of $${price}"><i style="width:${Math.round((have / price) * 100)}%"></i></div><p class="wt-sum"><b>$${have}</b> of $${price}${short ? ` · $${short} to go` : paid}</p>`;
  }

  private card(r: Rung, more = ''): string {
    return `<div class="wt-card"><h4>${r.name}</h4><p>${r.note}</p><p class="wt-at">${icon('town')}${r.at}</p>${more}</div>`;
  }

  /** The button to save for something of a shop's own, when it is on the list. */
  saveItem(id: string): string {
    return rungs(this.d.state).some((r) => r.id === `item:${id}`) ? this.saveButton(`item:${id}`) : '';
  }

  private saveButton(id: string): string {
    const on = saving(this.d.state)?.id === id;
    return `<button type="button" class="pb ghost grow" data-act="want-save" data-arg="${id}">${on ? 'Stop saving' : 'Save for this'}</button>`;
  }

  // ------------------------------------------------------------------ the Journal

  /** The page; `sel` is what is picked (`want:<id>`), and a wide screen always has something picked. */
  journal(sel: string | null, wide: boolean): Page {
    const st = this.d.state;
    const open = rungs(st);
    const yours = WANTS.filter((x) => hasWant(st, x.id));
    const ids = [...open, ...yours].map((r) => r.id);
    let id = sel?.startsWith(PRE) ? sel.slice(PRE.length) : null;
    if ((!id || !ids.includes(id)) && wide) id = saving(st)?.id ?? ids[0] ?? null;
    const at = id ? PRE + id : null;
    let list = '';
    if (open.length) list += '<h5 class="pn-h">To be had</h5>' + open.map((r) => this.row('quest', r, at, money(r.price, r.price > st.money), r.at)).join('');
    if (yours.length) list += '<h5 class="pn-h">Yours</h5>' + yours.map((x) => this.row('quest', x, at, `<span class="lv">${icon('check')}</span>`, this.owned(x))).join('');
    if (!list) list = '<p class="wt-none">Nothing on show yet. Shopkeepers put things in the window as the town gets to know you.</p>';
    const pick = open.find((r) => r.id === id);
    const mine = yours.find((x) => x.id === id);
    return {
      cls: 'shop wants',
      list: `<div class="rows">${list}</div>`,
      detail: pick ? this.card(pick, this.purse(pick.price, pick.level)) : mine ? this.card(mine) : '',
      key: at ?? '',
      foot: pick ? this.saveButton(pick.id) : mine?.id === 'longcoat' ? this.coatButton() : '',
      empty: '<p class="wt-none">Pick one thing to save for. You will hear when it can be paid.</p>',
    };
  }

  private owned(x: Want): string {
    const st = this.d.state;
    if (x.id === 'gun') {
      const cut = gunName(st.save.flags);
      return cut ? `\u201c${cut.name}\u201d, on the ${getDef(cut.gun)?.name ?? 'gun'}` : '';
    }
    if (x.id === 'longcoat') return coatOn(st.save.flags) ? 'You have it on' : 'Hung up';
    return x.got;
  }

  private coatButton(): string {
    return `<button type="button" class="pb pri grow" data-act="want-coat">${coatOn(this.d.state.save.flags) ? 'Hang it up' : 'Put it on'}</button>`;
  }

  // ------------------------------------------------------------------ over a counter

  /** What this shop has of the twenty: its rows, and the card of the one picked. Null when it has none. */
  shelf(shop: string, sel: string | null): Page | null {
    const st = this.d.state;
    // (Fitch keeps his: a plate comes off one gun and goes on the next)
    const here = WANTS.filter((x) => x.shop === shop && shown(st, x) && (!hasWant(st, x.id) || x.id === 'gun'));
    if (!here.length) return null;
    const list = here.map((x) => {
      const has = hasWant(st, x.id);
      const no = whyNot(st, x);
      return this.row('stock', x, sel, has ? `<span class="lv">${icon('check')}Yours</span>` : money(x.price, st.money < x.price), has ? this.owned(x) : no === 'First get a horse' ? no : 'Not for the saddlebags');
    }).join('');
    const x = here.find((w) => PRE + w.id === sel);
    if (!x) return { list, detail: '', key: '', foot: '' };
    const has = hasWant(st, x.id);
    const gun = x.id === 'gun' ? st.save.equipped.ranged : null;
    let why = has ? '' : whyNot(st, x);
    let more = has ? '' : this.purse(x.price);
    if (x.id === 'gun') {
      more = `<div class="wt-names" role="group" aria-label="The name">${GUN_NAMES.map((n, i) => `<button type="button" class="ct-chip ${i === this.name ? 'on' : ''}" aria-pressed="${i === this.name}" data-act="want-name" data-arg="${i}">${n}</button>`).join('')}</div><p class="wt-at">${icon('fire')}${gun ? `On the ${getDef(gun)?.name ?? 'gun'} in your hand` : 'You have no gun in hand'}</p>${more}`;
      if (!gun) why = 'No gun in hand';
    }
    const label = has ? 'Cut it on this gun' : x.id === 'gun' ? 'Cut it' : 'Buy';
    return {
      list,
      detail: this.card(x, more),
      key: `${PRE}${x.id}${has ? 1 : 0}`,
      foot: (has ? '' : this.saveButton(x.id)) + `<button type="button" class="pb pri grow" data-act="want-buy" data-arg="${x.id}" ${why ? 'disabled' : ''}>${why || label}${why || has ? '' : ` · $${x.price}`}</button>`,
    };
  }

  /** On the railway board, beside the car: what is sold by nobody but the railway. */
  posters(): string {
    const st = this.d.state;
    return WANTS.filter((x) => x.board && shown(st, x) && !hasWant(st, x.id)).map((x) => `<button type="button" class="poster" data-act="want-buy" data-arg="${x.id}" ${whyNot(st, x) ? 'disabled' : ''}>
      <small>THE RAILWAY</small>${icon(x.icon)}<strong>${x.name}</strong><span>${x.note}</span><span>In hand $${st.money}</span><b>$${x.price}</b></button>`).join('');
  }

  // ------------------------------------------------------------------ what is pressed

  act(a: string, arg: string): boolean {
    const st = this.d.state;
    switch (a) {
      case 'want-save':
        saveFor(st, arg);
        this.d.play('ui_click');
        this.d.save();
        break;
      case 'want-name':
        this.name = Math.max(0, Math.min(GUN_NAMES.length - 1, Number(arg) || 0));
        this.d.play('ui_click');
        break;
      case 'want-coat':
        hangCoat(st);
        this.d.play('ui_equip');
        this.d.save();
        break;
      case 'want-buy':
        this.buy(arg);
        return true;
      default:
        return false;
    }
    this.d.render();
    return true;
  }

  private buy(id: string): void {
    const st = this.d.state;
    const x = getWant(id);
    if (!x) return;
    const gun = st.save.equipped.ranged;
    if (id === 'gun' && !gun) return;
    const value = id === 'gun' ? `${gun}:${this.name}` : 1;
    const settle = (): void => {
      if (id === 'gun') bus.emit('item:equipped', { itemId: gun!, slot: 'ranged' });
      this.d.play(id === 'gun' ? 'ui_equip' : 'coin');
      this.d.clear();
      this.d.save();
      this.d.render();
      this.d.flash(x.got);
    };
    if (hasWant(st, id)) {
      if (id !== 'gun') return;
      st.setFlag(wantFlag(id), value);
      settle();
      return;
    }
    if (whyNot(st, x)) return;
    this.d.confirm(`${x.name} · $${x.price}`, `${x.note} You'll have $${st.money - x.price} left.`, id === 'gun' ? 'Cut it' : 'Buy', () => {
      if (buyWant(st, id, value)) settle();
      else this.d.flash('Not today', true);
    });
  }
}
