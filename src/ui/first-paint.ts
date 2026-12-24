// The browser writes itself a program for each new way of painting (a rounded corner, a soft shadow, the blur behind a
// sheet), on first sight, and holds the picture meanwhile: 170 ms and more for a whole sheet at once, in none of our script.
// So a copy of the sheet is painted beforehand, a thousandth short of nothing, one kind of thing to a frame.

const frame = (): Promise<number> => new Promise((ok) => requestAnimationFrame(ok));

/** One of each kind of element: what is painted alike is not worth a second frame. */
export function oneOfEach<E extends { tagName: string; getAttribute(name: string): string | null }>(all: Iterable<E>): E[] {
  const seen = new Set<string>();
  const out: E[] = [];
  for (const e of all) {
    const kind = `${e.tagName}.${e.getAttribute('class') ?? ''}`;
    if (seen.has(kind)) continue;
    seen.add(kind);
    out.push(e);
  }
  return out;
}

/** `copy` is put beside `beside`, shown bit by bit where nobody can see or press it, and taken away; at once when `stop` says so. */
export async function paintUnseen(copy: HTMLElement, beside: HTMLElement, stop: () => boolean): Promise<void> {
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  for (const e of [copy, ...copy.querySelectorAll('[id]')]) e.removeAttribute('id');
  copy.style.opacity = '0.001';
  // (what is drawn inside an icon goes with it)
  const all = [...copy.querySelectorAll<HTMLElement>('*:not(svg *)')];
  const kinds = oneOfEach(all);
  for (const e of all) e.style.visibility = 'hidden';
  beside.after(copy);
  const start = performance.now();
  try {
    for (const e of kinds) {
      if (stop()) return;
      e.style.visibility = 'visible';
      await frame();
    }
    await frame();
  } finally {
    copy.remove();
    performance.measure('sheet:unseen', { start, detail: kinds.length });
  }
}
