// Counts what each shader hands from the corners of a triangle to its pixels (folk.sh loads this before the page). A card takes
// sixteen; with one more the thing is not drawn at all. Named by what a person is made of, and `rest` for everything else.
{
  window.__passed = {};
  const D = window.GPUDevice && GPUDevice.prototype, make = D && D.createShaderModule;
  if (make) D.createShaderModule = function (d) {
    const outs = d.code.includes('@vertex') ? d.code.split('struct ').filter((s) => /^[^}]*@builtin\(\s*position/.test(s)) : [];
    const who = /\bpart\s*:\s*vec4/.test(d.code) ? 'skin' : /\block\s*:\s*vec4/.test(d.code) ? 'hair' : /\bstuff\s*:\s*vec4/.test(d.code) ? 'cloth' : 'rest';
    for (const s of outs) __passed[who] = Math.max(__passed[who] || 0, s.split('}')[0].split('@location').length - 1);
    return make.call(this, d);
  };
}
