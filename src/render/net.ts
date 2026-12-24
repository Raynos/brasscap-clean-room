// One thing that cannot be drawn must not take the picture with it. What throws
// while it is drawn (a first upload, a picture let go too early, a program that
// will not be made) is left out, named once, and tried again after a while;
// everything else is drawn as ever.
//
// It is laid round three's innermost step for one thing, so that three finishes
// what it began round it. Put in last, over render/firsts.ts and still.ts.

/* eslint-disable @typescript-eslint/no-explicit-any */

/** How long a thing is left out, ms: twice as long each time, up to the last. */
export const OUT = { first: 2000, most: 60_000 } as const;

export interface DrawNet {
  /** Throws caught so far. */
  caught: number;
}

export function catchDraws(renderer: any, now: () => number = () => performance.now()): DrawNet {
  const net: DrawNet = { caught: 0 };
  const own = renderer._renderObjectDirect;
  if (typeof own !== 'function') {
    console.warn('render/net.ts: not to be found in three: _renderObjectDirect');
    return net;
  }
  /** What has thrown: until when it is left out, and for how long the next time. */
  const out = new WeakMap<object, { until: number; next: number }>();
  const said = new Set<string>();
  renderer._renderObjectDirect = function (o: any, material: any, scene: any, camera: any, lights: any, group: any, clip: any, pass: any) {
    if (net.caught) {
      const f = out.get(o);
      if (f && f.until > now()) return;
    }
    try {
      own.call(this, o, material, scene, camera, lights, group, clip, pass);
    } catch (e) {
      net.caught++;
      const next = out.get(o)?.next ?? OUT.first;
      out.set(o, { until: now() + next, next: Math.min(OUT.most, next * 2) });
      const w = `${o.name || o.type}: ${e instanceof Error ? e.message : String(e)}`;
      // (words only: the console would keep the thing itself)
      if (said.size < 40 && !said.has(w)) {
        said.add(w);
        console.error(`Left out of the picture, it threw while it was drawn: ${w}\n${e instanceof Error ? e.stack : ''}`);
      }
    }
  };
  return net;
}
