// @ts-nocheck
// Depth of field, for scenes: what the lens is set on is sharp and what lies
// before and behind it goes soft. One gather in the grade, inside a branch, so
// it costs nothing until a scene asks (gfx.ts `focus`).
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, abs, clamp, cos, dot, float, fract, max, min, mix, screenCoordinate, screenUV, sin, smoothstep, step, uniform, vec2, vec3 } from 'three/tsl';

export const lens = {
  /** Metres to what is sharp; 0: off. */
  at: uniform(0),
  open: uniform(0.5),
  near: uniform(0.1),
  far: uniform(20000),
  aspect: uniform(1),
};

/** Softness of the whole wide-open lens, as a share of the picture's height, for a difference of one dioptre. */
const WIDE = 0.03;
const MOST = 0.02;

/**
 * The picture through the lens. `colour` and `depth` are texture nodes of the
 * scene; `sharp` is what is shown where nothing is soft.
 */
export const throughLens = (sharp: any, colour: any, depth: any, taps = 26) =>
  Fn(() => {
    const out = vec3(sharp).toVar();
    If(lens.at.greaterThan(0.001), () => {
      // metres in front of the lens
      const metres = (uv: any) => {
        const d = depth.sample(uv).r;
        return lens.near.mul(lens.far).div(max(lens.far.sub(d.mul(lens.far.sub(lens.near))), 1e-6));
      };
      const soft = (m: any) => clamp(abs(float(1).div(lens.at).sub(float(1).div(m))).sub(0.03 / 3).max(0).mul(lens.open).mul(WIDE), 0, MOST);
      const here = metres(screenUV).toVar();
      const mine = soft(here).toVar();
      // something nearer and soft spills over what is sharp behind it
      const reach = mine.toVar();
      Loop(6, ({ i }: any) => {
        const a = float(i).mul(1.0472);
        const p = screenUV.add(vec2(cos(a).div(lens.aspect), sin(a)).mul(MOST * 0.55));
        const m = metres(p);
        reach.assign(max(reach, soft(m).mul(step(m, here.mul(0.94))).mul(0.85)));
      });
      If(reach.greaterThan(0.0006), () => {
        const turn = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5453)).mul(6.283);
        const sum = vec3(out).mul(0.35).toVar();
        const w = float(0.35).toVar();
        Loop(taps, ({ i }: any) => {
          const r = float(i).add(0.5).div(taps).sqrt();
          const a = float(i).mul(2.39996).add(turn);
          const p = clamp(screenUV.add(vec2(cos(a).div(lens.aspect), sin(a)).mul(r.mul(reach))), 0.001, 0.999);
          const m = metres(p);
          const c = soft(m);
          // a sharp thing keeps to itself; a soft one is spread as far as it is soft
          const k = mix(smoothstep(0, reach.mul(0.6).add(1e-5), c.sub(r.mul(reach).mul(0.75)).add(0.0008)), float(1), step(here.mul(1.02), m).mul(step(0.0006, mine)));
          const kk = max(k, 0.02);
          // (lights a little stronger: they are what a lens draws as discs)
          const q = min(colour.sample(p).rgb, vec3(12));
          const lum = dot(q, vec3(0.3, 0.5, 0.2));
          const b = kk.mul(smoothstep(0.8, 4, lum).mul(1.4).add(1));
          sum.addAssign(q.mul(b));
          w.addAssign(b);
        });
        out.assign(mix(out, sum.div(w), smoothstep(0.0006, 0.0022, reach)));
      });
    });
    return out;
  })();
