// three.js throws a little away for every thing it draws, in every pass, every
// frame: a list and a string of colour formats, a sort's differences, a list
// of what changed emptied and grown again, a key worked out afresh for lamps
// that have not changed. At some 600 draws a frame that was 230 KB
// (tools/ground/garbage.mjs). Each piece here does what three's own does and
// throws nothing away.
//
// These reach into three's inside, so they hold for the one release they were
// read against: on any other, nothing is changed and three runs as it comes.
import * as THREE from 'three';
import { spread } from './firsts';

/** The release this was read against. */
export const LEAN_FOR = '188';

interface Item {
  groupOrder: number;
  renderOrder: number;
  z: number;
  id: number;
}
/** three's order for solid things (nearest first), as -1, 0, 1: a difference of two depths is a number made to be thrown away. */
export const nearFirst = (a: Item, b: Item): number =>
  a.groupOrder !== b.groupOrder ? (a.groupOrder < b.groupOrder ? -1 : 1) : a.renderOrder !== b.renderOrder ? (a.renderOrder < b.renderOrder ? -1 : 1) : a.z !== b.z ? (a.z < b.z ? -1 : 1) : a.id - b.id;
/** And for see-through ones (furthest first). */
export const farFirst = (a: Item, b: Item): number =>
  a.groupOrder !== b.groupOrder ? (a.groupOrder < b.groupOrder ? -1 : 1) : a.renderOrder !== b.renderOrder ? (a.renderOrder < b.renderOrder ? -1 : 1) : a.z !== b.z ? (a.z > b.z ? -1 : 1) : a.id - b.id;

/** Empty a short list and keep its room (`length = 0` gives the room back, and the next push asks for it again). */
export function empty(list: unknown[]): void {
  while (list.length) list.pop();
}

/* eslint-disable @typescript-eslint/no-explicit-any */

const told = new WeakSet<object>();
/**
 * A change to a list that three could not send (a stretch of it that begins past its end, say). Left to throw, it
 * throws at every draw from then on and the picture stands still for good. So the list is named, once, and sent
 * whole; one the page has let go of (letgo.ts) has nothing to send, and what the card has of it stays.
 */
function whole(renderer: any, a: any, e: unknown): void {
  const { backend } = renderer;
  renderer.unsent.times++;
  if (!told.has(a)) {
    told.add(a);
    const parts = (a.updateRanges ?? []).slice(0, 4).map((r: any) => `${r.start}+${r.count}`).join(', ');
    console.error(`render/lean.ts: a change could not be sent to the card, of ${a.name || 'a list with no name'} (${a.array.constructor.name}, ${a.array.length} long, ${a.count} of ${a.itemSize ?? a.stride}; changed: ${parts || 'all'})`, e);
  }
  a.clearUpdateRanges?.();
  if (!a.array.length) return;
  try {
    backend.updateAttribute(a);
  } catch {
    a.clearUpdateRanges?.(); // (nor whole: what the card has of it stays)
  }
}

const PARTS = ['sort', 'formats', 'attributes', 'ranges', 'lamps'];

/** Call once the renderer is up. Returns what was made lean, and warns of any part it did not find. */
export function lean(renderer: any): string[] {
  const did = ['sort'];
  renderer.setOpaqueSort(nearFirst);
  renderer.setTransparentSort(farFirst);
  if (THREE.REVISION !== LEAN_FOR) {
    console.info(`three r${THREE.REVISION}: render/lean.ts was read against r${LEAN_FOR} and is mostly off`);
    return did;
  }

  // the colour formats of what is drawn into: the same list, and the same words for it, until the pictures change
  const utils = renderer.backend.utils;
  if (utils?.getCurrentColorFormats) {
    did.push('formats');
    const own = utils.getCurrentColorFormats;
    const kept = new WeakMap<object, { of: unknown[]; list: string[] }>();
    utils.getCurrentColorFormats = function (ctx: any) {
      const of: unknown[] | null = ctx.textures;
      if (!of) return own.call(this, ctx);
      const k = kept.get(ctx);
      if (k && k.of.length === of.length) {
        let same = true;
        for (let i = 0; i < of.length; i++) if (k.of[i] !== of[i]) same = false;
        if (same) return k.list;
      }
      const list: string[] = own.call(this, ctx);
      const said = Array.prototype.join.call(list);
      Object.defineProperty(list, 'join', { value: () => said });
      kept.set(ctx, { of: [...of], list });
      return list;
    };
  }

  // an attribute already on the card and unchanged: three's own keeps a scope for a listener it adds only the first time
  const attributes = renderer._attributes;
  if (attributes?.update && attributes.get) {
    did.push('attributes');
    const own = attributes.update;
    /** How often a list could not be sent, for whoever watches over the picture. */
    renderer.unsent = { times: 0 };
    attributes.update = function (a: any, type: number) {
      const data = this.get(a);
      if (data.version === undefined) return own.call(this, a, type);
      if (data.version < a.version || a.usage === THREE.DynamicDrawUsage) {
        try {
          this.backend.updateAttribute(a);
        } catch (e) {
          whole(renderer, a, e);
        }
        data.version = a.version;
      }
    };
  }

  // a group of uniforms' list of what changed: kept with its room
  const nodes = renderer._nodes;
  if (nodes?.updateGroup) {
    did.push('ranges');
    const own = nodes.updateGroup;
    nodes.updateGroup = function (b: any) {
      if (b.isUniformBuffer) {
        for (let p = Object.getPrototypeOf(b); p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
          if (Object.hasOwn(p, 'addUpdateRange') && Object.hasOwn(p, 'clearUpdateRanges')) {
            p.clearUpdateRanges = function () {
              empty(this._updateRanges);
            };
            // (the class is mended: no more looking)
            delete nodes.updateGroup;
          }
        }
      }
      return own.call(this, b);
    };
  }

  // the lamps' key, asked for afresh in every pass: worked out again only when a lamp has changed
  // (three does not hand out the class, so it is had from one of its own)
  const L = Object.getPrototypeOf(renderer.lighting?.createNode?.([]) ?? {});
  if (L.customCacheKey && L.getCacheKey) {
    did.push('lamps');
    const own = L.getCacheKey;
    L.getCacheKey = function (force?: boolean, ignores?: unknown) {
      const now = this.customCacheKey();
      if (this._leanKey === now && this._leanVersion === this.version && this._cacheKey !== null) return this._cacheKey;
      this._leanKey = now;
      this._leanVersion = this.version;
      return own.call(this, force, ignores);
    };
  }
  if (typeof location === 'undefined' || new URLSearchParams(location.search).get('firsts') !== '0') spread(renderer);
  const missing = PARTS.filter((n) => !did.includes(n));
  if (missing.length) console.warn('render/lean.ts: not to be found in three:', missing.join(', '));
  return did;
}
