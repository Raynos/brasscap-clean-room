// LZMA, unpacked. It packs a quarter smaller than gzip, and no browser unpacks it for us: this is for the one large file a slow
// line waits for (vendor/rapier/physics.lzma), in a thread of its own (unlzma-thread.ts). The packed file is a byte that says
// how it was packed, the size of what is in it (32 bits, little end first), and the bare stream (tools/pack-lzma.py).
//
// Written from the description of the format in the LZMA specification (Igor Pavlov, public domain).

const HALF = 1024;

/** A tree of `bits` choices, each remembered by how often it went which way. */
const tree = (bits: number): Uint16Array => new Uint16Array(1 << bits).fill(HALF);
interface Lengths { how: Uint16Array; low: Uint16Array[]; mid: Uint16Array[]; high: Uint16Array }
const lengths = (places: number): Lengths => ({ how: tree(1), low: Array.from({ length: places }, () => tree(3)), mid: Array.from({ length: places }, () => tree(3)), high: tree(8) });

export function unlzma(src: Uint8Array): Uint8Array<ArrayBuffer> {
  let d = src[0]!;
  if (d >= 225) throw new Error('not LZMA');
  const lc = d % 9;
  d = (d / 9) | 0;
  const lpMask = (1 << d % 5) - 1;
  const places = 1 << ((d / 5) | 0);
  const pbMask = places - 1;
  const size = (src[1]! | (src[2]! << 8) | (src[3]! << 16) | (src[4]! << 24)) >>> 0;
  const out = new Uint8Array(size);

  // ---- the range coder: `at` runs over what is packed (its first byte is always 0)
  let at = 6;
  let range = 0xffffffff;
  let code = 0;
  for (let i = 0; i < 4; i++) code = ((code << 8) | src[at++]!) >>> 0;

  const bit = (p: Uint16Array, i: number): number => {
    const v = p[i]!;
    const bound = (range >>> 11) * v;
    let b: number;
    if (code < bound) {
      range = bound;
      p[i] = v + ((2048 - v) >> 5);
      b = 0;
    } else {
      range -= bound;
      code -= bound;
      p[i] = v - (v >> 5);
      b = 1;
    }
    if (range < 0x1000000) {
      range = (range << 8) >>> 0;
      code = ((code << 8) | src[at++]!) >>> 0;
    }
    return b;
  };
  const even = (n: number): number => {
    let v = 0;
    while (n--) {
      range >>>= 1;
      const b = code >= range ? 1 : 0;
      if (b) code -= range;
      v = (v << 1) | b;
      if (range < 0x1000000) {
        range = (range << 8) >>> 0;
        code = ((code << 8) | src[at++]!) >>> 0;
      }
    }
    return v;
  };
  const down = (p: Uint16Array, bits: number): number => {
    let m = 1;
    for (let i = 0; i < bits; i++) m = (m << 1) | bit(p, m);
    return m - (1 << bits);
  };
  /** Lowest bit first; `from` is where its tree begins in `p`. */
  const up = (p: Uint16Array, from: number, bits: number): number => {
    let m = 1;
    let v = 0;
    for (let i = 0; i < bits; i++) {
      const b = bit(p, from + m);
      m = (m << 1) | b;
      v |= b << i;
    }
    return v;
  };
  const length = (l: Lengths, place: number): number =>
    !bit(l.how, 0) ? down(l.low[place]!, 3) : !bit(l.how, 1) ? 8 + down(l.mid[place]!, 3) : 16 + down(l.high, 8);

  const letters = new Uint16Array(0x300 << (lc + (d % 5))).fill(HALF);
  const isMatch = new Uint16Array(12 << 4).fill(HALF);
  const isLong = new Uint16Array(12 << 4).fill(HALF);
  const isRep = new Uint16Array(12).fill(HALF);
  const rep0 = new Uint16Array(12).fill(HALF);
  const rep1 = new Uint16Array(12).fill(HALF);
  const rep2 = new Uint16Array(12).fill(HALF);
  const slots = Array.from({ length: 4 }, () => tree(6));
  const middle = new Uint16Array(128).fill(HALF);
  const align = tree(4);
  const fresh = lengths(places);
  const again = lengths(places);

  let state = 0;
  let r0 = 0, r1 = 0, r2 = 0, r3 = 0;
  let n = 0;
  while (n < size) {
    const place = n & pbMask;
    if (!bit(isMatch, (state << 4) + place)) {
      // ---- a letter
      const base = 0x300 * (((n & lpMask) << lc) + ((n ? out[n - 1]! : 0) >> (8 - lc)));
      let m = 1;
      if (state >= 7) {
        let like = out[n - r0 - 1]!;
        do {
          const l = (like >> 7) & 1;
          like <<= 1;
          const b = bit(letters, base + ((1 + l) << 8) + m);
          m = (m << 1) | b;
          if (l !== b) break;
        } while (m < 0x100);
      }
      while (m < 0x100) m = (m << 1) | bit(letters, base + m);
      out[n++] = m;
      state = state < 4 ? 0 : state < 10 ? state - 3 : state - 6;
      continue;
    }
    // ---- something said before
    let len: number;
    if (bit(isRep, state)) {
      if (!n) throw new Error('broken LZMA');
      if (!bit(rep0, state)) {
        if (!bit(isLong, (state << 4) + place)) {
          state = state < 7 ? 9 : 11;
          out[n] = out[n - r0 - 1]!;
          n++;
          continue;
        }
      } else {
        let r: number;
        if (!bit(rep1, state)) r = r1;
        else {
          if (!bit(rep2, state)) r = r2;
          else {
            r = r3;
            r3 = r2;
          }
          r2 = r1;
        }
        r1 = r0;
        r0 = r;
      }
      len = length(again, place);
      state = state < 7 ? 8 : 11;
    } else {
      r3 = r2;
      r2 = r1;
      r1 = r0;
      len = length(fresh, place);
      state = state < 7 ? 7 : 10;
      const slot = down(slots[Math.min(len, 3)]!, 6);
      if (slot < 4) r0 = slot;
      else {
        const bits = (slot >> 1) - 1;
        r0 = (2 | (slot & 1)) << bits;
        if (slot < 14) r0 += up(middle, r0 - slot, bits);
        else r0 = (r0 + (even(bits - 4) << 4) + up(align, 0, 4)) >>> 0;
      }
      if (r0 === 0xffffffff) break; // (the end, said out loud)
    }
    len += 2;
    if (r0 >= n || n + len > size) throw new Error('broken LZMA');
    for (let from = n - r0 - 1; len--;) out[n++] = out[from++]!;
  }
  if (n !== size) throw new Error('broken LZMA');
  return out;
}
