// A letter drawn once on a sheet of its own and stamped wherever it is wanted. Setting `font` on a canvas that is
// in the page makes the browser bring the whole page's styles up to date there and then, in the middle of the
// frame's script: the small map did it ten times a second, some 3 ms each time.

const sheets = new Map<string, HTMLCanvasElement>();

/** `text` in `font` (`px` high) and `fill`, its middle on (x, y); `edge`: a rim round it, `wide` px. */
export function stamp(c: CanvasRenderingContext2D, text: string, font: string, px: number, fill: string, x: number, y: number, edge = '', wide = 0): void {
  const key = `${text}|${font}|${fill}|${edge}|${wide}`;
  let s = sheets.get(key);
  if (!s) {
    s = document.createElement('canvas');
    s.width = s.height = Math.ceil(px * 2 + wide * 2);
    const g = s.getContext('2d')!;
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (edge) {
      g.strokeStyle = edge;
      g.lineWidth = wide;
      g.strokeText(text, s.width / 2, s.width / 2);
    }
    g.fillStyle = fill;
    g.fillText(text, s.width / 2, s.width / 2);
    if (sheets.size > 200) sheets.clear();
    sheets.set(key, s);
  }
  c.drawImage(s, x - s.width / 2, y - s.width / 2);
}
