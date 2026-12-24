// Every way the browser lays one layer over another, and draws on a canvas. It writes itself a program for each, on first
// sight, and holds the picture 130 to 300 ms for it: a hint that faded as it slid, seven seconds into the game; a sheet
// of the menu coming in. Which program it is hangs on a few things (read off the names in a trace of its graphics
// process), so a scrap of each is painted once behind the loading screen (panels.ts `rehearse`).

export interface Way {
  /** Drawn between two sizes, and not dot for dot: by itself, or with the frame that cuts it. */
  moving: '' | 'alone' | 'framed';
  faint: boolean;
  /** By a rounded corner: not, with its own edges in sight, just where they are, or with them beyond the corner. */
  cut: '' | 'in' | 'even' | 'over';
  multiply: boolean;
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
        for (const multiply of YES_NO) for (const tall of YES_NO) out.push({ moving, faint, cut, multiply, tall, shadow: false });
        out.push({ moving, faint, cut, multiply: false, tall: false, shadow: true });
      }
    }
  }
  return out;
}

/** The strips, side by side, and the scrap of canvas. The caller takes them away again. */
export function strips(): HTMLElement {
  const lot = document.createElement('div');
  lot.setAttribute('aria-hidden', 'true');
  lot.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:41';
  const move = (e: HTMLElement) => e.animate([{ transform: 'translateY(3.3px) scale(.987)' }, { transform: 'translateY(.4px) scale(.996)' }], { duration: 8000, fill: 'both' });
  for (const tall of YES_NO) {
    const all = ways().filter((w) => w.tall === tall);
    all.forEach((w, i) => {
      const box = document.createElement('div');
      box.style.cssText = `position:absolute;top:${tall ? 2 : 92}%;left:${(i / all.length) * 100}%;width:${70 / all.length}%;height:${tall ? 88 : 5}%;${w.cut ? 'overflow:hidden;border-radius:5px;' : ''}`;
      const strip = document.createElement('div');
      // (a plain colour is no picture, and has a program of its own)
      strip.style.cssText = `position:absolute;inset:${w.cut === 'over' ? '-9px' : w.cut === 'even' ? '0' : '1px'};background:linear-gradient(#7b4c28,#e6ba84);will-change:transform,opacity;${w.faint ? 'opacity:.5;' : ''}${w.multiply ? 'mix-blend-mode:multiply;' : ''}${w.shadow ? 'filter:drop-shadow(0 1px 1px #000);' : ''}`;
      box.append(strip);
      lot.append(box);
      if (w.moving) move(w.moving === 'framed' ? box : strip);
    });
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  canvas.style.cssText = 'position:absolute;right:0;bottom:0;width:24px;height:24px';
  lot.append(canvas);
  scrap(canvas);
  // (and again over what is there: a canvas that is not wiped first has programs of its own)
  requestAnimationFrame(() => scrap(canvas));
  for (const round of YES_NO) lot.append(patches(round));
  lot.append(shades());
  return lot;
}

/** Shadows of a thing's own shape, sharp to wide, whole and cut through: the browser reads the cut ones another way. */
function shades(): HTMLElement {
  const sheet = document.createElement('div');
  sheet.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%';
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
