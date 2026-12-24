// @ts-nocheck
// Fixed lamp light, baked. Every lamp that never moves or dies (a porch
// lantern, a mine lamp, a camp fire) is drawn once into a top-down map of
// the zone, as the light a floor under it receives, in four height bands so
// a lamp on the mesa does not light the mine beneath it. A surface then
// takes all the zone's lamps for one texture read, where a real light costs
// a loop per lamp per pixel and only the nearest dozen fit on a phone.
//
// The idea is the sibling rooms' (Mossgate, Nine Dragon and Cratefall each
// arrived at it): docs/look/siblings/README.md, recipe 1. The real lights
// that remain are the ones that move or die: gun flashes, dynamite, fires
// that are lit and put out.
import * as THREE from 'three/webgpu';
import { Fn, float, mix, normalWorld, positionWorld, smoothstep, step, texture } from 'three/tsl';
import { wide } from './wide';

/** Metres a texel: a lamp's pool is 10 to 20 m across, so 2 m keeps its shape without its hard edge. */
const TEXEL = 2;
const ZONE = 500;
const W = ZONE / TEXEL;
/** Where one band ends and the next begins (metres up): floor and low mines | benches and the Hollow | mesa tops | caps. */
export const BANDS = [70, 190, 290];
/** A lamp hangs about this far over the floor it lights, when nothing says where the floor is. */
const HANG = 2.6;

const data = new Uint16Array(W * W * 4 * 4);
const map = new THREE.DataArrayTexture(data, W, W, 4);
map.format = THREE.RGBAFormat;
map.type = THREE.HalfFloatType;
map.minFilter = map.magFilter = THREE.LinearFilter;
map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
map.needsUpdate = true;

/** 1 once a bake is in the map: the tiers that light by pools read it, the others never do. */
export const poolsOn = wide(0);
/** Set once at start: does this tier light its fixed lamps from the map (the phone) or as real lights. */
export const poolTier = { on: false };

export interface FixedLamp {
  pos: THREE.Vector3;
  color: THREE.Color;
  radius: number;
  /** The intensity a real point light for it would be given (candela, as the lamp pool sets it). */
  power: number;
  decay: number;
  /** The floor under it (metres up), or null when unknown. */
  floor: number | null;
}

const bandOf = (y: number) => (y < BANDS[0] ? 0 : y < BANDS[1] ? 1 : y < BANDS[2] ? 2 : 3);

/**
 * Draw the fixed lamps into the map. Cheap (a few hundred lamps, a few dozen texels each): run again
 * whenever the set of fixed lamps changes. Returns how many lamps stand within 5 m of a band edge,
 * where the light of one could be cut off (a figure to watch, not an error).
 */
export function bakePools(lamps: FixedLamp[]): number {
  const acc = new Float32Array(W * W * 4 * 4);
  const weight = new Float32Array(W * W * 4);
  let edge = 0;
  for (const l of lamps) {
    // how far the lamp hangs over its floor: a porch lantern a couple of metres, a cavern's arc lamp fifteen
    const hang = Math.min(Math.max(l.floor === null ? HANG : l.pos.y - l.floor, 1.2), l.radius * 0.8);
    const floor = l.pos.y - hang;
    const b = bandOf(floor);
    if (BANDS.some((e) => Math.abs(floor - e) < 5)) edge++;
    const r = l.radius;
    const x0 = Math.max(0, Math.floor((l.pos.x - r) / TEXEL));
    const x1 = Math.min(W - 1, Math.ceil((l.pos.x + r) / TEXEL));
    const z0 = Math.max(0, Math.floor((l.pos.z - r) / TEXEL));
    const z1 = Math.min(W - 1, Math.ceil((l.pos.z + r) / TEXEL));
    for (let iz = z0; iz <= z1; iz++)
      for (let ix = x0; ix <= x1; ix++) {
        const dx = (ix + 0.5) * TEXEL - l.pos.x;
        const dz = (iz + 0.5) * TEXEL - l.pos.z;
        const d = Math.sqrt(dx * dx + dz * dz + hang * hang);
        if (d >= r) continue;
        // the same falloff and window the real light has, on the floor under the lamp
        const win = 1 - (d / r) ** 4;
        const e = ((l.power * win * win) / Math.pow(Math.max(d, 1), l.decay)) * (hang / d);
        const o = ((b * W + iz) * W + ix) * 4;
        acc[o] += l.color.r * e;
        acc[o + 1] += l.color.g * e;
        acc[o + 2] += l.color.b * e;
        // alpha carries the floor height the light belongs to, weighted by how much of it is here
        acc[o + 3] += floor * e;
        weight[o >> 2] += e;
      }
  }
  for (let i = 0; i < acc.length; i += 4) {
    const w = acc[i] * 0.3 + acc[i + 1] * 0.5 + acc[i + 2] * 0.2;
    const e = weight[i >> 2] > 0 ? acc[i + 3] / weight[i >> 2] : 0;
    // a soft shoulder: three lanterns on one post do not burn the boards white
    const k = w > 0 ? Math.min(1, 6 / (w + 0.2) + 0.25) : 1;
    data[i] = THREE.DataUtils.toHalfFloat(Math.min(60, acc[i] * k));
    data[i + 1] = THREE.DataUtils.toHalfFloat(Math.min(60, acc[i + 1] * k));
    data[i + 2] = THREE.DataUtils.toHalfFloat(Math.min(60, acc[i + 2] * k));
    data[i + 3] = THREE.DataUtils.toHalfFloat(e / 512);
  }
  map.needsUpdate = true;
  poolsOn.value = lamps.length > 0 ? 1 : 0;
  return edge;
}

const band = (y: any) => float(0).add(step(BANDS[0], y)).add(step(BANDS[1], y)).add(step(BANDS[2], y));

/** The light of the fixed lamps on the surface being shaded (irradiance, before the surface's colour). */
export const poolLight = Fn(() => {
  const wp = positionWorld;
  const t = texture(map, wp.xz.div(ZONE)).depth(band(wp.y.add(0.4)));
  // the light belongs to a floor: it fades above the lamp and below the boards it stands on
  const dy = wp.y.sub(t.a.mul(512));
  // (gently, both ways: walls rise through it for a storey or two, and where lamps hang on three
  // storeys of one shanty the height kept is the mean of their floors)
  const near = float(1).div(dy.mul(dy).mul(0.012).add(1));
  // floors take it in full, walls about half, a ceiling a third (the lamp is beside or under them)
  const facing = mix(0.4, 1, smoothstep(-0.7, 0.7, normalWorld.y));
  // (no lamp stands outside the zone, and the map's edge is not to be read out there)
  const uvw = wp.xz.div(ZONE);
  const inside = step(0, uvw.x).mul(step(uvw.x, 1)).mul(step(0, uvw.y)).mul(step(uvw.y, 1));
  return t.rgb.mul(near).mul(facing).mul(poolsOn).mul(inside);
});

