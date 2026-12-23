// Put in the page before its code: counts what the graphics chip is given.
// Every buffer and texture made on the device, by its own size, less what was
// destroyed; and, with `__m.time = true`, how long each drawing pass took on
// the chip (timestamp queries), summed a frame.
(() => {
  const M = (window.__m = { buf: 0, tex: 0, nBuf: 0, nTex: 0, peak: 0, gpu: [], time: false, frames: [], lost: 0, big: [] });
  if (!navigator.gpu) return;
  const note = () => { M.peak = Math.max(M.peak, M.buf + M.tex); };
  const BPP = (f) => {
    if (/^(r8|stencil8)/.test(f)) return 1;
    if (/^(rg8|r16|depth16)/.test(f)) return 2;
    if (/^(rgba16|rg32)/.test(f)) return 8;
    if (/^rgba32/.test(f)) return 16;
    if (/^(bc1|bc4|etc2-rgb8|eac-r11)/.test(f)) return 0.5;
    if (/^(bc|etc2|eac|astc-4x4)/.test(f)) return 1;
    if (/^depth32float-stencil8/.test(f)) return 8;
    return 4;
  };
  const D = GPUDevice.prototype;
  const cb = D.createBuffer, ct = D.createTexture;
  const track = (o, kind, size, what) => {
    M[kind] += size;
    M[kind === 'buf' ? 'nBuf' : 'nTex']++;
    if (size > 2e6) M.big.push([what, +(size / 1048576).toFixed(1)]);
    note();
    let gone = false;
    const off = () => { if (gone) return; gone = true; M[kind] -= size; M[kind === 'buf' ? 'nBuf' : 'nTex']--; };
    const was = o.destroy.bind(o);
    o.destroy = () => { off(); was(); };
    reg.register(o, off);
    return o;
  };
  const reg = new FinalizationRegistry((off) => off());
  D.createBuffer = function (d) { return track(cb.call(this, d), 'buf', d.size, 'buffer ' + (d.label ?? '')); };
  D.createTexture = function (d) {
    const s = d.size, w = s.width ?? s[0], h = s.height ?? s[1] ?? 1, n = s.depthOrArrayLayers ?? s[2] ?? 1;
    const mips = d.mipLevelCount > 1 ? 1.334 : 1;
    return track(ct.call(this, d), 'tex', w * h * n * BPP(d.format) * mips * (d.sampleCount ?? 1), `${d.label || 'texture'} ${w}x${h}x${n} ${d.format} ${d.sampleCount > 1 ? d.sampleCount + 'x' : ''}`);
  };
  // ---- how long the passes take on the chip
  const sizes = new WeakMap(), cv = GPUTexture.prototype.createView;
  GPUTexture.prototype.createView = function (d) { const v = cv.call(this, d); sizes.set(v, `${this.label || 'texture'} ${this.width}x${this.height}${this.sampleCount > 1 ? ' ' + this.sampleCount + 'x' : ''} ${this.format}${d?.baseArrayLayer ? ' layer ' + d.baseArrayLayer : ''}`); return v; };
  const E = GPUCommandEncoder.prototype, brp = E.beginRenderPass, fin = E.finish, sub = GPUQueue.prototype.submit;
  let set = null, at = 0, dev = null, names = [];
  M.by = {}; // by pass: what it draws into -> [ms in all, times]
  const Q = 256;
  const req = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (d) {
    const f = [...(d?.requiredFeatures ?? [])];
    if (this.features.has('timestamp-query') && !f.includes('timestamp-query')) f.push('timestamp-query');
    dev = await req.call(this, { ...d, requiredFeatures: f });
    dev.lost.then((i) => { M.lost++; M.why = i.message; });
    M.stamps = dev.features.has('timestamp-query');
    return dev;
  };
  const fresh = () => {
    set = dev.createQuerySet({ type: 'timestamp', count: Q });
    at = 0;
    names = [];
  };
  E.beginRenderPass = function (d) {
    if (M.time && M.stamps && !d.timestampWrites && at < Q - 2) {
      if (!set) fresh();
      d = { ...d, timestampWrites: { querySet: set, beginningOfPassWriteIndex: at, endOfPassWriteIndex: at + 1 } };
      at += 2;
      const v = [...(d.colorAttachments ?? [])].find(Boolean)?.view ?? d.depthStencilAttachment?.view;
      names.push(sizes.get(v) ?? d.label ?? '?');
    }
    return brp.call(this, d);
  };
  void fin; void sub;
  /** at a frame's end: read what its passes took */
  M.endFrame = () => {
    if (!M.time || !set || !at) return;
    const n = at, s = set, who = names;
    set = null;
    const r = cb.call(dev, { size: n * 8, usage: 0x200 | 0x4 });
    const m = cb.call(dev, { size: n * 8, usage: 0x1 | 0x8 });
    const e = dev.createCommandEncoder();
    e.resolveQuerySet(s, 0, n, r, 0);
    e.copyBufferToBuffer(r, 0, m, 0, n * 8);
    dev.queue.submit([e.finish()]);
    m.mapAsync(1).then(() => {
      const t = new BigUint64Array(m.getMappedRange());
      let sum = 0, a = null, b = null;
      for (let i = 0; i < n; i += 2) { const x = Number(t[i]), y = Number(t[i + 1]); if (y > x) { const w = (M.by[who[i / 2]] ??= [0, 0]); w[0] += (y - x) / 1e6; w[1]++; sum += y - x; a = a === null ? x : Math.min(a, x); b = b === null ? y : Math.max(b, y); } }
      M.gpu.push([+(sum / 1e6).toFixed(2), a === null ? 0 : +((b - a) / 1e6).toFixed(2), n / 2]);
      m.unmap(); m.destroy(); r.destroy(); s.destroy();
    }).catch(() => {});
  };
})();
