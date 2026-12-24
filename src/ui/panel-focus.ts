// Read the layout only on a navigation step. The gameplay input hub owns
// confirm, cancel and the panel hotkeys. Its disabled state filters D-pad
// gameplay actions, so read only directions here, only inside a panel.
export class PanelFocus {
  private direction = '';
  private repeat = 0;

  constructor(private root: HTMLElement, private layer: () => HTMLElement | null, signal: AbortSignal) {
    root.addEventListener('pointerdown', () => root.classList.remove('pad'));
    document.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!this.layer()) return;
      if (e.key === 'Tab' || e.key.startsWith('Arrow')) {
        e.preventDefault();
        e.stopPropagation();
        this.move(e.key, e.shiftKey);
      } else if (e.key === ' ' && this.current()) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) this.activate();
      }
    }, { signal });
  }

  private current(): HTMLElement | null {
    const active = document.activeElement;
    return active instanceof HTMLElement && this.layer()?.contains(active) ? active : null;
  }

  activate(): boolean {
    const target = this.current();
    if (!target) return false;
    target.click();
    return true;
  }

  private move(key: string, backwards = false): void {
    const layer = this.layer();
    if (!layer) return;
    const active = this.current();
    if (active?.hasAttribute('data-sl') && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      active.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      return;
    }
    const choices = Array.from(layer.querySelectorAll<HTMLElement>('button:enabled, [role=slider]'))
      .filter(el => el.checkVisibility() && !el.closest('[inert]'));
    if (!choices.length) return;
    const i = active ? choices.indexOf(active) : -1;
    const reverse = backwards || key === 'ArrowUp' || key === 'ArrowLeft';
    const next = choices[(i + (reverse && i >= 0 ? -1 : 1) + choices.length) % choices.length]!;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  poll(dt: number): void {
    let pad;
    try { pad = navigator.getGamepads?.().find(p => p?.connected); } catch { return; }
    if (!pad) return;
    const x = pad.axes[0] ?? 0;
    const y = pad.axes[1] ?? 0;
    const key = pad.buttons[12]?.pressed || y < -0.65 ? 'ArrowUp'
      : pad.buttons[13]?.pressed || y > 0.65 ? 'ArrowDown'
      : pad.buttons[14]?.pressed || x < -0.65 ? 'ArrowLeft'
      : pad.buttons[15]?.pressed || x > 0.65 ? 'ArrowRight' : '';
    if (key && (key !== this.direction || (this.repeat -= dt) <= 0)) {
      this.root.classList.add('pad');
      this.repeat = key === this.direction ? 0.13 : 0.38;
      this.move(key);
    }
    this.direction = key;
  }
}
