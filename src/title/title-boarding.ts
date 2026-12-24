// Also in the title's first paint. Keep this independent of the game,
// its tables and the renderer. Both sides of the handoff use one ticket.
export const boarding = `<span class="msg" role="status"></span>
  <div class="bar" role="progressbar" aria-label="Starting the ride" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>`;

/** A weighted share of completed stages (game/front-logic.ts), and of the code's bytes while that comes (title-line.ts); never a clock.
 * Only the HUD has the frame counter. The title cannot claim the last 1%. */
export function progressPercent(fraction: number, frames = 0): number {
  if (frames > 0) return 100;
  if (!Number.isFinite(fraction)) return 0;
  return Math.min(99, Math.max(0, Math.floor(fraction * 100 + 1e-8)));
}

export function ticket(root: HTMLElement) {
  const msg = root.querySelector<HTMLElement>('.msg')!;
  const bar = root.querySelector<HTMLElement>('.bar')!;
  const fill = bar.querySelector<HTMLElement>('i')!;
  let last = -1;
  return (fraction: number, words: string, frames = 0): void => {
    const n = progressPercent(fraction, frames);
    if (n < last) return;
    const text = n === 100 ? 'Ride out' : words === 'Ride out' ? 'Lighting the lamps' : words;
    if (n !== last) {
      last = n;
      fill.style.width = msg.dataset.percent = `${n}%`;
      bar.setAttribute('aria-valuenow', String(n));
    }
    if (msg.textContent !== text) msg.textContent = text;
  };
}
