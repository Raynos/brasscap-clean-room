// A graphics chip that does nothing (run.mjs --nodraw; put in before the page's
// own scripts). The game runs whole: scripts, physics, story, its own clock and
// the sound's. Every program is ready at once, every frame drawn at once, and
// nothing is ever computed or shown. So a page costs script only, and runs on a
// machine that has no graphics at all. After its first frames the renderer is
// not even asked: only what a frame does for the game (where things are in the
// world) is done.
(() => {
  const nop = () => {};
  const soon = async () => {};
  const define = (o, k, v) => Object.defineProperty(o, k, { configurable: true, get: () => v });
  const USE = {
    GPUBufferUsage: { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 },
    GPUTextureUsage: { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16, TRANSIENT_ATTACHMENT: 32 },
    GPUShaderStage: { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 },
    GPUMapMode: { READ: 1, WRITE: 2 },
    GPUColorWrite: { RED: 1, GREEN: 2, BLUE: 4, ALPHA: 8, ALL: 15 },
  };
  for (const [k, v] of Object.entries(USE)) if (!window[k]) window[k] = v;
  const LIMITS = {
    maxTextureDimension1D: 16384, maxTextureDimension2D: 16384, maxTextureDimension3D: 2048, maxTextureArrayLayers: 2048, maxBindGroups: 4, maxBindGroupsPlusVertexBuffers: 24,
    maxBindingsPerBindGroup: 1000, maxDynamicUniformBuffersPerPipelineLayout: 10, maxDynamicStorageBuffersPerPipelineLayout: 8, maxSampledTexturesPerShaderStage: 48, maxSamplersPerShaderStage: 16,
    maxStorageBuffersPerShaderStage: 10, maxStorageTexturesPerShaderStage: 8, maxUniformBuffersPerShaderStage: 12, maxUniformBufferBindingSize: 65536, maxStorageBufferBindingSize: 4294967292,
    minUniformBufferOffsetAlignment: 256, minStorageBufferOffsetAlignment: 256, maxVertexBuffers: 8, maxBufferSize: 4294967296, maxVertexAttributes: 30, maxVertexBufferArrayStride: 2048,
    maxInterStageShaderVariables: 28, maxColorAttachments: 8, maxColorAttachmentBytesPerSample: 128, maxComputeWorkgroupStorageSize: 32768, maxComputeInvocationsPerWorkgroup: 1024,
    maxComputeWorkgroupSizeX: 1024, maxComputeWorkgroupSizeY: 1024, maxComputeWorkgroupSizeZ: 1024, maxComputeWorkgroupsPerDimension: 65535,
  };
  const FEATURES = new Set(['core-features-and-limits', 'depth-clip-control', 'depth32float-stencil8', 'texture-compression-bc', 'texture-compression-etc2', 'texture-compression-astc', 'indirect-first-instance', 'rg11b10ufloat-renderable', 'bgra8unorm-storage', 'float32-filterable', 'float32-blendable', 'clip-distances']);
  const pass = () => {
    const p = { label: '' };
    for (const k of ['setPipeline', 'setBindGroup', 'setVertexBuffer', 'setIndexBuffer', 'draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect', 'setViewport', 'setScissorRect', 'setBlendConstant', 'setStencilReference', 'beginOcclusionQuery', 'endOcclusionQuery', 'executeBundles', 'dispatchWorkgroups', 'dispatchWorkgroupsIndirect', 'pushDebugGroup', 'popDebugGroup', 'insertDebugMarker', 'end']) p[k] = nop;
    p.finish = () => ({});
    return p;
  };
  const PASS = pass(); // (nothing is kept in it: one does for all)
  const texture = (d = {}) => {
    const s = d.size ?? {};
    const [width, height, depthOrArrayLayers] = Array.isArray(s) ? [s[0], s[1] ?? 1, s[2] ?? 1] : [s.width ?? 1, s.height ?? 1, s.depthOrArrayLayers ?? 1];
    return { label: d.label ?? '', width, height, depthOrArrayLayers, format: d.format, usage: d.usage, dimension: d.dimension ?? '2d', mipLevelCount: d.mipLevelCount ?? 1, sampleCount: d.sampleCount ?? 1, createView: () => ({}), destroy: nop };
  };
  const buffer = (d) => {
    let mem = null; // (only one that is read or written in a map has any)
    const get = (at = 0, n = d.size - at) => (mem ??= new ArrayBuffer(d.size)).slice === undefined ? mem : at === 0 && n === d.size ? mem : mem.slice(at, at + n);
    return { label: d.label ?? '', size: d.size, usage: d.usage, mapState: 'unmapped', mapAsync: soon, getMappedRange: get, unmap: () => (mem = null), destroy: () => (mem = null) };
  };
  const pipeline = () => ({ label: '', getBindGroupLayout: () => ({}) });
  const encoder = () => {
    const e = { label: '', beginRenderPass: () => PASS, beginComputePass: () => PASS, finish: () => ({}) };
    for (const k of ['copyBufferToBuffer', 'copyBufferToTexture', 'copyTextureToBuffer', 'copyTextureToTexture', 'clearBuffer', 'resolveQuerySet', 'writeTimestamp', 'pushDebugGroup', 'popDebugGroup', 'insertDebugMarker']) e[k] = nop;
    return e;
  };
  const ENCODER = encoder();
  class NoDevice extends EventTarget {
    label = '';
    features = FEATURES;
    limits = LIMITS;
    adapterInfo = INFO;
    lost = new Promise(nop);
    onuncapturederror = null;
    queue = { label: '', submit: nop, writeBuffer: nop, writeTexture: nop, copyExternalImageToTexture: nop, onSubmittedWorkDone: soon };
    createBuffer(d) { return buffer(d); }
    createTexture(d) { return texture(d); }
    createSampler() { return {}; }
    createBindGroupLayout() { return {}; }
    createPipelineLayout() { return {}; }
    createBindGroup() { return {}; }
    createShaderModule() { return { getCompilationInfo: async () => ({ messages: [] }) }; }
    createRenderPipeline() { return pipeline(); }
    createComputePipeline() { return pipeline(); }
    async createRenderPipelineAsync() { return pipeline(); }
    async createComputePipelineAsync() { return pipeline(); }
    createCommandEncoder() { return ENCODER; }
    createRenderBundleEncoder() { return PASS; }
    createQuerySet(d) { return { type: d.type, count: d.count, destroy: nop }; }
    importExternalTexture() { return {}; }
    pushErrorScope() {}
    async popErrorScope() { return null; }
    destroy() {}
  }
  const INFO = { vendor: 'none', architecture: 'none', device: '', description: 'nothing is drawn', isFallbackAdapter: false };
  const adapter = { features: FEATURES, limits: LIMITS, info: INFO, isFallbackAdapter: false, requestDevice: async () => new NoDevice(), requestAdapterInfo: async () => INFO };
  define(navigator, 'gpu', { requestAdapter: async () => adapter, getPreferredCanvasFormat: () => 'bgra8unorm', wgslLanguageFeatures: new Set() });
  for (const C of [HTMLCanvasElement, window.OffscreenCanvas]) {
    if (!C) continue;
    const real = C.prototype.getContext;
    C.prototype.getContext = function (kind, ...o) {
      if (kind !== 'webgpu') return real.call(this, kind, ...o);
      return (this.__none ??= { canvas: this, configure: nop, unconfigure: nop, getConfiguration: () => null, getCurrentTexture: () => texture({ size: [this.width, this.height], format: 'bgra8unorm' }) });
    };
  }
  // a screen of another rate than the machine's (run.mjs --fps=120): the frames come by the clock
  const rate = window.__rate;
  if (rate) {
    let n = 0, next = performance.now(), due = new Map(), set = false;
    const tick = () => {
      set = false;
      const now = performance.now();
      if (now < next - 0.5) return arm();
      next = Math.max(next + 1000 / rate, now - 50);
      const all = due;
      due = new Map();
      for (const f of all.values()) try { f(now); } catch (e) { reportError(e); }
      if (due.size) arm();
    };
    const port = new MessageChannel();
    port.port1.onmessage = tick;
    const arm = () => {
      if (set) return;
      set = true;
      const left = next - performance.now();
      if (left > 5) setTimeout(tick, left - 4); else port.port2.postMessage(0);
    };
    window.requestAnimationFrame = (f) => (due.set(++n, f), arm(), n);
    window.cancelAnimationFrame = (i) => void due.delete(i);
  }
  // once it has drawn a while (what is made on the first frame is made), the renderer is left out
  const wait = setInterval(() => {
    const g = window.__bc?.game?.gfx;
    if (!g || window.__bc.game.frames < 40) return;
    clearInterval(wait);
    g.draw = () => {
      g.scene.updateMatrixWorld();
      if (!g.camera.parent) g.camera.updateMatrixWorld();
      g.stat.frames++;
    };
    window.__nodraw = true;
  }, 250);
})();
