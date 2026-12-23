export const S = 256;

function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** soft noise that tiles: `n` by `m` cells over the picture */
function cloud(n: number, m: number, seed: number): (x: number, y: number) => number {
  const r = random(seed);
  const v = Float32Array.from({ length: n * m }, () => r() * 2 - 1);
  return (x, y) => {
    const a = (x / S) * n;
    const b = (y / S) * m;
    const i = Math.floor(a);
    const j = Math.floor(b);
    const f = a - i;
    const g = b - j;
    const u = f * f * (3 - 2 * f);
    const w = g * g * (3 - 2 * g);
    const at = (p: number, q: number) => v[(((q % m) + m) % m) * n + (((p % n) + n) % n)]!;
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
  };
}

/** cells: how far the nearest of n points is, and the next (both in pixels) */
function cells(n: number, seed: number): (x: number, y: number) => [number, number] {
  const r = random(seed);
  const p = Array.from({ length: n }, () => [r() * S, r() * S]);
  // Each pixel only needs the nearest two sites. The surrounding nine
  // squares cover at least one cell width in every direction, even on a seam.
  const width = 32;
  const side = S / width;
  const bins = Array.from({ length: side * side }, () => [] as number[][]);
  for (const point of p) {
    const i = Math.floor(point[0]! / width);
    const j = Math.floor(point[1]! / width);
    for (let y = j - 1; y <= j + 1; y++) for (let x = i - 1; x <= i + 1; x++)
      bins[((y + side) % side) * side + (x + side) % side]!.push(point);
  }
  function nearest(x: number, y: number, sites: number[][]): [number, number] {
    let a = 1e9;
    let b = 1e9;
    for (const [px, py] of sites) {
      let dx = Math.abs(px! - x);
      let dy = Math.abs(py! - y);
      if (dx > S / 2) dx = S - dx;
      if (dy > S / 2) dy = S - dy;
      const d = dx * dx + dy * dy;
      if (d < a) {
        b = a;
        a = d;
      } else if (d < b) b = d;
    }
    if (b >= width * width && sites !== p) return nearest(x, y, p);
    return [Math.sqrt(a), Math.sqrt(b)];
  }
  return (x, y) => nearest(x, y, bins[Math.floor(y / width) * side + Math.floor(x / width)]!);
}

const TAU = Math.PI * 2;
function heights(kind: number): Float32Array {
  const h = new Float32Array(S * S);
  const put = (f: (x: number, y: number) => number) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = f(x, y);
  };
  const lines = (n: number, x: number) => Math.sin((x / S) * n * TAU);
  if (kind === 0) {
    const c = cells(300, 1);
    const n = cloud(40, 40, 2);
    const w = cloud(9, 9, 3);
    put((x, y) => {
      const [a, b] = c(x, y);
      return Math.min(1, (b - a) / 5) * 0.8 - 0.75 * Math.exp(-a * a * 0.28) + n(x, y) * 0.3 + w(x, y) * 0.3;
    });
  } else if (kind === 1 || kind === 5) {
    // over and under, with threads of uneven thickness
    const n = kind === 1 ? 40 : 28;
    const u = cloud(n, 6, 5);
    const v = cloud(6, n, 6);
    const c = cloud(14, 14, 7);
    put((x, y) => {
      const i = Math.floor((x / S) * n);
      const j = Math.floor((y / S) * n);
      const over = (i + j) & 1;
      const a = Math.abs(lines(n / 2, x));
      const b = Math.abs(lines(n / 2, y));
      return (over ? a * 0.75 + b * 0.25 : b * 0.75 + a * 0.25) + u(x, y) * 0.3 + v(x, y) * 0.3 + c(x, y) * 0.18 - 0.5;
    });
  } else if (kind === 2) {
    const n = cloud(60, 60, 8);
    const c = cloud(18, 18, 9);
    put((x, y) => Math.abs(Math.sin(((x + y) / S) * 26 * TAU * 0.5)) * 0.7 + n(x, y) * 0.4 + c(x, y) * 0.35 - 0.4);
  } else if (kind === 3) {
    const c = cells(420, 10);
    const n = cloud(11, 11, 11);
    const w = cloud(4, 13, 12);
    put((x, y) => {
      const [a, b] = c(x, y);
      return Math.min(1, (b - a) / 4) * 0.8 - 0.4 + n(x, y) * 0.35 + w(x, y) * 0.4;
    });
  } else if (kind === 4) {
    const a = cloud(90, 90, 13);
    const b = cloud(30, 30, 14);
    const c = cloud(8, 8, 15);
    put((x, y) => a(x, y) * 0.45 + b(x, y) * 0.4 + c(x, y) * 0.35);
  } else if (kind === 6) {
    const a = cloud(110, 3, 16);
    const b = cloud(46, 2, 17);
    const c = cloud(14, 2, 18);
    put((x, y) => a(x, y) * 0.5 + b(x, y) * 0.45 + c(x, y) * 0.4);
  }
  return h;
}

/**
 * Scrollwork as a painter lays it on a coat: a cord along the edge, a vine beside it, a curl in each bend of the vine.
 * 0 is cloth, 1 is paint. One turn of the vine along x (150 mm), the width of the band up y (60 mm). It tiles along x.
 */
function scrolls(): Float32Array {
  const [W, H] = [150, 60];
  const d = new Float32Array(S * S).fill(99);
  const dot = (x: number, y: number, r: number) => {
    const [px, py] = [(x / W) * S, (y / H) * S];
    const [rx, ry] = [((r + 1) / W) * S, ((r + 1) / H) * S];
    for (let j = Math.max(0, Math.floor(py - ry)); j <= Math.min(S - 1, py + ry); j++)
      for (let i = Math.floor(px - rx); i <= px + rx; i++) {
        const k = j * S + (((i % S) + S) % S);
        d[k] = Math.min(d[k]!, Math.hypot(((i + 0.5 - px) * W) / S, ((j + 0.5 - py) * H) / S) - r);
      }
  };
  for (let i = 0; i < 700; i++) {
    const t = i / 700;
    dot(t * W, 5.2, 1.9);
    dot(t * W, 57.4, 0.8);
    dot(t * W, 32 + 12 * Math.sin(t * TAU), 1.2);
  }
  for (const [x, up] of [[W * 0.25, -1], [W * 0.75, 1]] as const) {
    // thinner as it winds in, to a dot; and a leaf behind it
    for (let i = 0; i < 500; i++) {
      const t = i / 500;
      const a = t * TAU * 1.55 + Math.PI * 0.9;
      const r = 13.5 * (1 - t) ** 0.8 + 1.2;
      dot(x - 6 + r * Math.cos(a), 32 + up * (5 + r * Math.sin(a) * 0.8), 1.25 - 0.45 * t);
    }
    dot(x - 5, 32 + up * 5, 2);
    for (let i = 0; i < 60; i++) {
      const t = i / 60;
      dot(x + 12 + 15 * t, 32 + up * (2 - 13 * t * (1 - 0.4 * t)), 0.5 + 1.9 * Math.sin(Math.PI * t));
    }
  }
  return d.map((v) => Math.max(0, Math.min(1, 0.5 - v / 0.5)));
}

/** Calico: a sprig with three pairs of leaves and a bud, one up and one down, 42 mm apart. The picture is 60 mm of cloth. */
function sprigs(): Float32Array {
  const MM = S / 60;
  const d = new Float32Array(S * S).fill(99);
  const dot = (x: number, y: number, r: number) => {
    const n = Math.ceil((r + 1) * MM);
    const [px, py] = [Math.round(x * MM), Math.round(y * MM)];
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const k = ((py + j + S) % S) * S + ((px + i + S) % S);
      d[k] = Math.min(d[k]!, Math.hypot(i, j) / MM - r);
    }
  };
  for (const [x, y, up] of [[15, 15, 1], [45, 45, -1]] as const) {
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      dot(x + up * 1.6 * Math.sin(t * 3), y + up * (8 - 15 * t), 0.42);
      for (const [at, side, long] of [[4, 1, 5.5], [2, -1, 5.5], [-1, 1, 4.6], [-3, -1, 4.2]] as const)
        dot(x + up * (1 + side * long * t), y + up * (at - 3.4 * t), 0.3 + 0.85 * Math.sin(Math.PI * t));
    }
    dot(x + up * 0.3, y - up * 8, 1.35);
  }
  return d.map((v) => Math.max(0, Math.min(1, 0.5 - v / 0.4)));
}

export function grainPixels() {
  const n = 8;
  const px = new Uint8Array(S * S * 4 * n);
  const paint = scrolls(), print = sprigs();
  for (let k = 0; k < n; k++) {
    const h = heights(k);
    const steep = [0.9, 1.0, 0.9, 1.2, 0.7, 1.2, 0.8, 0][k]!;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const at = (a: number, b: number) => h[((b + S) % S) * S + ((a + S) % S)]!;
        const i = (k * S * S + y * S + x) * 4;
        const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
        px[i] = c(0.5 + (at(x + 1, y) - at(x - 1, y)) * 0.5 * steep);
        px[i + 1] = c(0.5 + (at(x, y + 1) - at(x, y - 1)) * 0.5 * steep);
        px[i + 2] = c(0.5 + at(x, y) * 0.5);
        // (the last picture is of plain cloth; its fourth number says where scrollwork is painted on it, the linen's where sprigs are)
        px[i + 3] = k === 7 ? c(paint[y * S + x]!) : k === 1 ? c(print[y * S + x]!) : 255;
      }
  }
  return px;
}
