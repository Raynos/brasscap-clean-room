// Every way the browser lays one layer over another, and draws on a canvas. It writes itself a program for each, on first
// sight, and holds the picture 130 to 300 ms for it: a hint that faded as it slid, seven seconds into the game; a sheet
// of the menu coming in. Which program it is hangs on a few things (read off the names in a trace of its graphics
// process), so a scrap of each is painted once while the title waits for
// an answer. Not in the ride: each held it as long as it would have later.

export interface Way {
  /** Drawn between two sizes, and not dot for dot: by itself, or with the frame that cuts it. */
  moving: '' | 'alone' | 'framed';
  faint: boolean;
  /** By a rounded corner: not, with its own edges in sight, just where they are, or with them beyond the corner. */
  cut: '' | 'in' | 'even' | 'over';
  multiply: boolean;
  /** Set down between two dots of the screen: drawn softly, as a moving one is, but not aslant. */
  between: boolean;
  /** In several tiles, one above the other. */
  tall: boolean;
  /** With a shadow of its own shape. */
  shadow: boolean;
}

const YES_NO = [false, true];

export function ways(): Way[] {
  const out: Way[] = [];
  for (const moving of ['', 'alone', 'framed'] as const) {
    for (const faint of YES_NO) {
      for (const cut of ['', 'in', 'even', 'over'] as const) {
        for (const between of moving ? [true] : YES_NO) {
          for (const multiply of YES_NO) for (const tall of YES_NO) out.push({ moving, faint, cut, between, multiply, tall, shadow: false });
          out.push({ moving, faint, cut, between, multiply: false, tall: false, shadow: true });
        }
      }
    }
  }
  return out;
}

/** The strips, side by side. */
function strips(tall: boolean): HTMLElement {
  const sheet = whole();
  const move = (e: HTMLElement) => e.animate([{ transform: 'translateY(3.3px) scale(.987)' }, { transform: 'translateY(.4px) scale(.996)' }], { duration: 8000, fill: 'both' });
  const all = ways().filter((w) => w.tall === tall);
  all.forEach((w, i) => {
    const box = document.createElement('div');
    const at = (x: number) => (w.between ? x + 0.37 : Math.round(x)) + 'px';
    box.style.cssText = `position:absolute;top:${at(innerHeight * (tall ? 0.02 : 0.92))};left:${at((i / all.length) * innerWidth)};width:${at((0.7 / all.length) * innerWidth)};height:${at(innerHeight * (tall ? 0.88 : 0.05))};${w.cut ? 'overflow:hidden;border-radius:5px;' : ''}`;
    const strip = document.createElement('div');
    // (a plain colour is no picture, and has a program of its own)
    strip.style.cssText = `position:absolute;inset:${w.cut === 'over' ? '-9px' : w.cut === 'even' ? '0' : '1px'};background:linear-gradient(#7b4c28,#e6ba84);will-change:transform,opacity;${w.faint ? 'opacity:.5;' : ''}${w.multiply ? 'mix-blend-mode:multiply;' : ''}${w.shadow ? 'filter:drop-shadow(0 1px 1px #000);' : ''}`;
    box.append(strip);
    sheet.append(box);
    if (w.moving) move(w.moving === 'framed' ? box : strip);
  });
  return sheet;
}

function whole(): HTMLElement {
  const sheet = document.createElement('div');
  sheet.style.cssText = 'position:absolute;inset:0';
  return sheet;
}

function map(): HTMLElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  canvas.style.cssText = 'position:absolute;right:0;bottom:0;width:24px;height:24px';
  scrap(canvas);
  // (and again over what is there: a canvas that is not wiped first has programs of its own)
  requestAnimationFrame(() => scrap(canvas));
  return canvas;
}

/** What is still to be painted: once in the life of a page is enough. */
let left = [() => strips(false), () => strips(true), shades, map, () => patches(false), () => patches(true)];

function lotOf(): HTMLElement {
  const lot = document.createElement('div');
  lot.setAttribute('aria-hidden', 'true');
  lot.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:91';
  return lot;
}

/**
 * While the title waits for an answer: one part after another, over the title and too faint for any screen to show (one
 * part in 255: at nought, or under the title, it would not be painted at all). Given up as soon as `stop` says so.
 */
export async function waysOnTitle(root: HTMLElement, stop: () => boolean): Promise<void> {
  const lot = lotOf();
  lot.style.opacity = '0.004';
  root.append(lot);
  try {
    while (left.length && !stop()) {
      lot.replaceChildren(left[0]!());
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        if (stop()) return;
      }
      left.shift();
    }
  } finally {
    lot.remove();
  }
}

/** Shadows of a thing's own shape, sharp to wide, whole and cut through: the browser reads the cut ones another way. */
function shades(): HTMLElement {
  const sheet = whole();
  let i = 0;
  for (const wide of [0, 0.5, 1, 1.5, 3, 6, 12]) {
    for (const cut of ['', '-4px', '-12px']) {
      for (const faint of YES_NO) {
        const box = document.createElement('div');
        box.style.cssText = `position:absolute;left:${2 + (i % 21) * 4.6}%;top:${70 + Math.floor(i / 21) * 6}%;width:20px;height:20px;${cut ? 'overflow:hidden;' : ''}`;
        const thing = document.createElement('div');
        thing.style.cssText = `position:absolute;inset:${cut || '3px'};background:linear-gradient(#7b4c28,#e6ba84);will-change:transform,opacity;filter:drop-shadow(0 1px ${wide}px #000);${faint ? 'opacity:.5;' : ''}`;
        box.append(thing);
        sheet.append(box);
        i++;
      }
    }
  }
  return sheet;
}

/** Each kind of blend in each shape, as the hints and the buttons have them. */
function patches(round: boolean): HTMLElement {
  const sheet = document.createElement('div');
  sheet.style.cssText = `position:absolute;left:0;top:${round ? 60 : 30}%;width:340px;height:90px;will-change:transform`;
  // (a shape that is no box and no circle is smoothed in another way, and all that lies on the same sheet with it)
  if (round) sheet.innerHTML = '<svg width="60" height="60" style="position:absolute;right:0"><path d="M3 50C20 -30 30 90 55 5L40 55Z" fill="#7b4c28" stroke="#e6ba84"/></svg>';
  const cells: HTMLElement[] = [];
  for (const n of [2, 4, 6, 10]) {
    const stops = Array.from({ length: n }, (_, i) => (i % 2 ? '#7b4c2880' : '#e6ba84')).join(',');
    for (const kind of ['linear-gradient(', 'radial-gradient(circle at 50% 30%,']) {
      for (const edge of ['', 'border-radius:4px', 'border-radius:50%', 'border-radius:4px;border:1px solid #7b4c28']) {
        const cell = document.createElement('i');
        cell.style.cssText = `position:absolute;left:${(cells.length % 16) * 17}px;top:${Math.floor(cells.length / 16) * 17}px;width:14px;height:14px;background:${kind}${stops});${edge}`;
        cells.push(cell);
      }
    }
  }
  sheet.append(...cells);
  // (a picture laid over another within one sheet, as the grain is over the rider in their frame)
  for (const how of ['mix-blend-mode:multiply', 'opacity:.5']) {
    for (const edge of ['', 'border-radius:5px']) {
      const frame = document.createElement('i');
      frame.style.cssText = `position:absolute;left:${(cells.length % 16) * 17}px;top:${Math.floor(cells.length / 16) * 17}px;width:14px;height:14px;overflow:hidden;isolation:isolate;background:#e6ba84;${edge}`;
      frame.innerHTML = `<b style="position:absolute;inset:0;background:radial-gradient(#0000 44%,#260f0366 92%),linear-gradient(#461d0a45,#0000);${how}"></b>`;
      sheet.append(frame);
      cells.push(frame);
    }
  }
  // (and once more over what is painted: that is another program again)
  requestAnimationFrame(() => requestAnimationFrame(() => cells.forEach((c) => { c.style.width = '13px'; })));
  return sheet;
}

/** Each shape the maps are drawn with, in each kind of colour. */
function scrap(canvas: HTMLCanvasElement): void {
  const c = canvas.getContext('2d');
  if (!c) return;
  // (up to four colours are one kind of blend, more are another)
  const blend = (g: CanvasGradient, n: number) => {
    for (let i = 0; i < n; i++) g.addColorStop(i / (n - 1), i % 2 ? '#7b4c2880' : '#e6ba84');
    return g;
  };
  const fills = ['#7b4c28', ...[3, 6].flatMap((n) => [blend(c.createLinearGradient(0, 0, 16, 16), n), blend(c.createRadialGradient(8, 8, 1, 8, 8, 9), n)])];
  const shapes = [
    () => c.rect(1, 1, 14, 14),
    () => c.arc(8, 8, 6, 0, 2 * Math.PI),
    () => (c.moveTo(2, 14), c.lineTo(8, 1), c.lineTo(14, 14), c.closePath()),
  ];
  fills.forEach((fill, i) => shapes.forEach((shape, k) => {
    c.save();
    c.translate(i * 18, k * 18);
    c.fillStyle = c.strokeStyle = fill;
    c.beginPath();
    shape();
    c.fill();
    if (!i) c.stroke();
    c.restore();
  }));
}
