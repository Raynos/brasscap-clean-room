// @ts-nocheck
// What a frame costs, by pass and by source (?cost). `renderer.info` gives
// totals only; this catches every draw as the backend issues it, with the
// camera it is drawn for (the scene's camera, a sun shadow tier's, or a post
// quad's) and the object, so merged batches count what they draw (their
// draw range, times their instances), not the size of the buffers they share.
//
//   __bc.game.gfx.cost.reset()    start counting
//   __bc.game.gfx.cost.table()    mean per frame since, over the frames that
//                                 redrew the near shadow map (the dearer
//                                 half, as tools/budget.sh reads them)
//
// A source is the nearest `userData.cost` up the object's parents (the
// world's builders set it: 'terrain', 'props', 'kind:<name>'), with the place
// a prop cell stands in and ' far' for a far block drawn whole (blocks.ts);
// else the name or type of what the object hangs from.
import { POIS } from '../world/pois';

const PLACES = POIS.filter((p) => !['shop', 'activity', 'ride', 'travel', 'trailhead', 'vista'].includes(p.kind));

function placeOf(x: number, z: number): string {
  let best = 'open';
  let bd = 90 * 90;
  for (const p of PLACES) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = p.id;
    }
  }
  return best;
}

/** Scatter kinds by family, for the summary. */
export function family(kind: string): string {
  if (/^(grass|bunch|stones?$|pebbles)/.test(kind)) return 'grass';
  if (/^(sage|agave|reeds|tumble|yucca|ocotillo)/.test(kind)) return 'brush';
  if (/^(juniper|cottonwood|mesquite|willow|saguaro|dead|pear)/.test(kind)) return 'trees';
  if (/^(boulder|slab|barrel)/.test(kind)) return 'rocks';
  return kind;
}

export class CostMeter {
  /** pass -> source -> [draws, tris], this frame. */
  private now = new Map<string, Map<string, number[]>>();
  private sum = new Map<string, Map<string, number[]>>();
  private frames = 0;
  private tags = new WeakMap<object, string>();
  private near = false;

  constructor(
    renderer: any,
    private camera: any,
    private shadows: any,
  ) {
    const be = renderer.backend;
    const draw = be.draw.bind(be);
    let cur: any = null;
    be.draw = (ro: any, info: any) => {
      cur = ro;
      return draw(ro, info);
    };
    const info = renderer.info;
    const update = info.update.bind(info);
    info.update = (object: any, count: number, inst: number) => {
      update(object, count, inst);
      if (cur) this.add(cur.camera, object, object.isMesh ? (inst * count) / 3 : 0);
    };
  }

  private passOf(cam: any): string {
    if (cam === this.camera) return 'scene';
    const i = this.shadows.tiers.findIndex((t: any) => t.lw.shadow.camera === cam);
    if (i >= 0) {
      if (this.shadows.tiers[i].def.radius > 0) this.near = true;
      return `sun${i}`;
    }
    if (this.shadows.tiers.some((t: any) => t.live?.lw.shadow.camera === cam)) {
      this.near = true;
      return 'sun moving';
    }
    return 'post';
  }

  tag(o: any): string {
    let t = this.tags.get(o);
    if (t) return t;
    let p = o;
    while (p && !p.userData?.cost) p = p.parent;
    if (p) {
      t = p.userData.cost;
      if (t === 'props') {
        const s = o.geometry?.boundingSphere;
        t += s ? ` ${placeOf(s.center.x, s.center.z)}` : '';
      }
    } else {
      p = o;
      while (p.parent && p.parent.parent && !p.name) p = p.parent;
      t = p.name || `${p.type}:${o.material?.type ?? ''}`;
    }
    if (o.userData?.block) t += ' far';
    this.tags.set(o, t);
    return t;
  }

  private add(cam: any, o: any, tris: number): void {
    const pass = this.passOf(cam);
    let m = this.now.get(pass);
    if (!m) this.now.set(pass, (m = new Map()));
    const k = this.tag(o);
    const v = m.get(k);
    if (v) {
      v[0]++;
      v[1] += tris;
    } else m.set(k, [1, tris]);
  }

  begin(): void {
    this.now.clear();
    this.near = false;
  }

  end(): void {
    if (!this.near) return;
    this.frames++;
    for (const [pass, m] of this.now) {
      let s = this.sum.get(pass);
      if (!s) this.sum.set(pass, (s = new Map()));
      for (const [k, v] of m) {
        const w = s.get(k);
        if (w) {
          w[0] += v[0];
          w[1] += v[1];
        } else s.set(k, [v[0], v[1]]);
      }
    }
  }

  reset(): void {
    this.sum.clear();
    this.frames = 0;
  }

  /** Mean draws and triangles per near-shadow frame: rows of [pass, source, draws, tris]. */
  rows(): [string, string, number, number][] {
    const n = Math.max(1, this.frames);
    const out: [string, string, number, number][] = [];
    for (const [pass, m] of this.sum) for (const [k, v] of m) out.push([pass, k, Math.round(v[0] / n), Math.round(v[1] / n)]);
    return out.sort((a, b) => b[3] - a[3]);
  }

  table(): string {
    const rows = this.rows();
    const tot = new Map<string, number[]>();
    for (const [p, , d, t] of rows) {
      const v = tot.get(p) ?? [0, 0];
      tot.set(p, [v[0] + d, v[1] + t]);
    }
    const lines = [`frames ${this.frames}`];
    for (const [p, v] of tot) lines.push(`${p}\tALL\t${v[0]}\t${v[1]}`);
    for (const r of rows) lines.push(r.join('\t'));
    return lines.join('\n');
  }
}
