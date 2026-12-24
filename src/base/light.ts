// @ts-nocheck
// The render base's light: the room's painted ambient as a light every lit
// material receives, the sun with shadow maps drawn only as often as they
// change, and the game's lamps and flashes as real point lights.
import * as THREE from 'three/webgpu';
import { Fn, If, abs, attribute, cameraPosition, clamp, cos, dot, float, interleavedGradientNoise, length, max, min, mix, normalize, normalWorld, normalWorldGeometry, positionWorld, pow, property, screenCoordinate, select, shadowPositionWorld, sin, smoothstep, texture, texture3D, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { SUN_DIR } from '../render/atmosphere';
import { indoors, lighting, lights } from '../render/lit';
import { LAYER_SHADOW_FAR, LAYER_SHADOW_MOVE, LAYER_SHADOW_NEAR, pickNear } from '../render/shadows';
import { APRON, ZONE } from '../world/layout';
import { air, cloudShade, fall } from './air';
import { onStreet } from './street';
import { bakePools, poolLight, poolTier } from './pools';
import { stirred } from '../render/bunch';
import { tier } from './tier';
import { wide } from './wide';

// ------------------------------------------------------------ sky visibility
// The baked probe volume (10 m cells): how much sky a point sees, and the
// sunlight that has bounced to it (tools/bake). Terrain loads it into
// `lighting.uProbe`; `syncProbe` carries it over.
const blank = new THREE.Data3DTexture(new Uint8Array([255, 0, 120, 60]), 1, 1, 1);
blank.format = THREE.RGBAFormat;
blank.needsUpdate = true;
const probe = texture3D(blank);
const probeO = wide(new THREE.Vector3());
const probeInv = wide(new THREE.Vector3(1, 1, 1));
/** 0 underground, 1 under open sky, at the fragment being shaded. */
// (The probes cover the zone. Rock that stands past its edge read the edge cell, and where that
// cell lay inside a cliff the rock beyond it was unlit: a black tower in the gap behind the camp.
// Out there it is open country.)
const probeAt = positionWorld.sub(probeO).mul(probeInv);
const probeIn = smoothstep(-0.02, 0.0, min(min(probeAt.x, float(1).sub(probeAt.x)), min(probeAt.z, float(1).sub(probeAt.z))));
const probed = probe.sample(probeAt);
export const skyVis = mix(float(1), probed.r, probeIn);
/**
 * Sunlight that has bounced off the country to this point, as a face here would take it: x turned
 * straight away from the sun (the lit walls across the way), y turned down (the lit ground), z any
 * other way. Everything that moves reads these same probes where it stands, so a rider in a canyon
 * is lit by the wall beside them. Out on the plain there is only the ground.
 */
const bounced = mix(vec3(0.02, 0.2, 0.03), probed.gba.mul(probed.gba), probeIn);
/** Of that, what a face turned `n` takes. */
const bounceTo = (n: any) => {
  const away = max(dot(n.xz, normalize(air.sunDir.xz)).negate(), 0);
  const down = max(n.y.negate(), 0);
  const a = away.mul(away);
  const b = down.mul(down);
  return bounced.x.mul(a).add(bounced.y.mul(b)).add(bounced.z.mul(float(1).sub(a).sub(b)));
};
/** What the light has become when it comes off this rock: the sun's gold, and some of the copper. */
const BOUNCE = wide(new THREE.Color(4.1, 2.0, 1.45));
/**
 * The bright quarter of the evening sky, as a rock face takes it. Most of the great walls look away
 * from the sun and stand in their own shade, but not in the dark: the sky from the sun round to the
 * north of west burns gold, and it comes along those walls, so of a buttress's two faces one is lit
 * by it and the other has only the violet behind. What of it each point can see is baked (`sn.w`).
 */
const WEST_TO = normalize(vec3(-1, 0.2, -0.035));
const WEST = vec3(5.3, 3.1, 1.28);
/** How far a distant slab of rock is lit as one face, 0 to 1. `?slab=0` is every facet by its own turn. */
const SLAB = (() => {
  const v = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('slab');
  return v === null || !Number.isFinite(+v) ? 0.4 : Math.min(1, Math.max(0, +v));
})();
/** What is left of the sky's fill, by colour, on a rock face turned from that quarter. */
const LEE = vec3(0.48, 0.56, 0.78);
/** What fills the lee side of the canyon's lower walls, by colour, of what would fill it higher up. */
const LOW_LEE = vec3(0.22, 0.62, 1.6);
/** The sky's fill, by colour, on Main Street's ground. */
const STREET_SHADE = vec3(0.52, 0.9, 1.34);

/**
 * The light on open country past the reach of shadow maps and lamps (farmat.ts), times its own
 * colour: what MesaAmbient and the sun give a face turned `n` under the whole sky. `nl` is how
 * squarely it faces the sun, `vis` how much of the sun it sees, `ao` how much of the sky.
 */
export const openLight = (n: any, nl: any, vis: any, ao: any) => {
  const up = n.y.mul(0.5).add(0.5);
  const a = mix(air.groundCol, vec3(0.62, 0.41, 0.54), up.mul(up).mul(up.mul(-2).add(3))).toVar();
  const toSun = dot(n, air.sunDir).mul(0.5).add(0.5);
  a.addAssign(vec3(1.0, 0.5, 0.24).mul(air.dust).mul(toSun.mul(toSun).mul(0.65).add(0.35)).mul(2));
  const c = sunColour();
  return a.mul(1.8).add(BOUNCE.mul(mix(float(0.03), float(0.2), max(n.y.negate(), 0)))).mul(ao).add(vec3(c.r, c.g, c.b).mul(GLOW.xyz.mul(GLOW_OPEN).mul(float(1).sub(vis)).add(vis)).mul(nl));
};

/**
 * What a built thing's walls (x) and undersides (y) have of the sky's fill, and its walls of the bounced
 * light (z). The probes are ten metres apart and know nothing of a porch, and a phone draws no occlusion:
 * a wall under a deck had as much of the sky as the street, and the darkest thing on a front was a mid red.
 */
const SHELTER = vec3(0.45, 0.28, 0.55);
/** The sky a building's upright boards give back, before their own four parts in a hundred. */
const BOARD_SKY = vec3(0.12, 0.34, 0.42);

const roomAt = positionWorld.sub(wide(indoors.mid));
/** 0 inside the room the light knows about (render/lit.ts `indoors`), 1 out of it. */
const outOfRoom = (() => {
  const out = abs(roomAt).sub(wide(indoors.half));
  return smoothstep(-0.05, 0, max(max(out.x, out.y), out.z));
})();
/**
 * What of the sky's fill is left inside a building, 1 out of doors. The lamps are not touched by it:
 * they hang inside. The sun has its own (`beam`).
 */
export const roofed = (() => {
  const fill = wide(indoors.fill);
  return mix(mix(fill.y, fill.x, smoothstep(-1, 1.1, dot(roomAt, wide(indoors.front)))), float(1), outOfRoom);
})();
/** `roofed` in the colour that light has indoors. */
const roomFill = mix(vec3(wide(indoors.tint)), vec3(1), outOfRoom).mul(roofed);
/**
 * What the sun through a window is multiplied by (`indoors.beam`), 1 out of doors: more of it on a
 * floor, which so low a sun only grazes and which is where the shape of the window is read. (On the floor
 * and a little over it, for a rug: a lap in the window took seven suns, and a slate skirt was white.)
 */
const onFloor = float(1).sub(smoothstep(0.35, 0.5, roomAt.y.add(wide(indoors.half).y)));
const beam = mix(vec3(wide(indoors.beam)).mul(max(normalWorldGeometry.y, 0).mul(3.6).mul(onFloor).add(1)), vec3(1), outOfRoom);

/** How much sky a point sees, read from the probe on the CPU: 0 underground, 1 in the open. */
export function skyAtPoint(p: THREE.Vector3): number {
  const img: any = (probe.value as any)?.image;
  if (!img?.data || img.width < 2) return 1;
  const { width: nx, height: ny, depth: nz, data } = img;
  const g = (v: number, o: number, inv: number, n: number) => Math.min(n - 1.001, Math.max(0, (v - o) * inv * n - 0.5));
  const x = g(p.x, probeO.value.x, probeInv.value.x, nx);
  const y = g(p.y, probeO.value.y, probeInv.value.y, ny);
  const z = g(p.z, probeO.value.z, probeInv.value.z, nz);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const at = (i: number, j: number, k: number) => data[((k * ny + j) * nx + i) * 4] / 255;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const fx = x - x0;
  const fy = y - y0;
  const row = (j: number, k: number) => lerp(at(x0, j, k), at(x0 + 1, j, k), fx);
  return lerp(lerp(row(y0, z0), row(y0 + 1, z0), fy), lerp(row(y0, z0 + 1), row(y0 + 1, z0 + 1), fy), z - z0);
}

export function syncProbe(): void {
  const t = lighting.uProbe.value;
  if (t && probe.value !== t) probe.value = t;
  probeO.value.copy(lighting.uProbeO.value);
  probeInv.value.copy(lighting.uProbeInv.value);
  mouths.value.copy(lighting.uMouths.value);
}

/** The two mouths of the train's bore, from `lighting.uMouths`. */
const mouths = wide(new THREE.Vector4(1e6, 1e6, 1e6, 1e6));
/** Metres across the map to the nearer mouth. */
export const fromMouth = (wp: any) => min(length(wp.xz.sub(mouths.xy)), length(wp.xz.sub(mouths.zw)));
/**
 * How far this rock is the train's bore, 0 to 1: tunnel rock (`mat` is layout.ts `MAT`) down at the
 * rails. It comes on over the first metres in: cut off where tunnel rock meets the cliff's, triangle
 * by triangle, it was a row of blue teeth round the inside of the arch. And the mines' own rock in the deep
 * workings, up to the gap over the Pump House where no chamber is: painted violet all of them, and brown
 * above it, so the rock says how far down a cage has come.
 */
export const boreAt = (mat: any, wp: any) => {
  const din = fromMouth(wp);
  const of = (m: number) => float(1).sub(smoothstep(0.2, 0.6, abs(mat.sub(m))));
  const under = (a: number, b: number) => float(1).sub(smoothstep(a, b, wp.y));
  return max(of(2).mul(smoothstep(7, 24, din)).mul(under(55, 70)), of(3).mul(under(97, 113)));
};

// ------------------------------------------------------------ what the bake says of the rock
/**
 * What the bake knows of the rock, handed to each pixel whole and once. `att`: how open it stands, the light that
 * bounced here, what it is made of, its block's tone. `sn`: the way its slab lies, and what that sees of the west.
 * Take them from here, and make no `varying()` of a part of them: a card hands on sixteen values from the corners to a
 * pixel, each `varying()` is one of them however small, and at seventeen the desktop drew no ground at all.
 * tools/world/look.mjs counts them, and fails past fifteen.
 */
export const rockAtt = varying(attribute('att', 'vec4'));
export const rockSn = varying(attribute('sn', 'vec4'));

// ------------------------------------------------------------ ambient
/** The room's painted ambient: violet sky above, warm rock bounce below and from the sunlit walls. */
export class MesaAmbient extends THREE.Light {
  constructor() {
    super();
    this.type = 'MesaAmbient';
  }
}
/**
 * From where a low wall of the canyon that looks east has the light of the lit cliff across the way, and that light: on
 * a block that faces it square, and on the rest. (Near white: the rock is so red of itself that a warm light on it goes
 * to crimson, and the paintings have orange and rose there.)
 */
const ACROSS = vec3(0.9, 0.12, 0.42);
const BACK = vec3(3.3, 2.3, 1.35);
const BACK_ROSE = vec3(1.7, 1.25, 1.15);
/** The bay the station at Brasscap Halt stands in (x, z), and the way its south wall is lit from. */
const HALT_YARD = vec2(256, 186);
const OFF_YARD = vec3(0.42, -0.1, 0.9);

class MesaAmbientNode extends THREE.AnalyticLightNode {
  setup(builder: any) {
    const n = normalWorld;
    const up = n.y.mul(0.5).add(0.5);
    // the sky that fills a shadow is the lavender one overhead, not a blue one: shade on red earth
    // is red-brown in every target, and under a blue fill it went purple and a third too dark
    const a = mix(air.groundCol, vec3(0.62, 0.41, 0.54), up.mul(up).mul(up.mul(-2).add(3))).toVar();
    // anywhere that sees a sliver of sky sees more of it than ten metres' worth of probe can say
    const open = smoothstep(0, 0.1, skyVis);
    const skyEff = skyVis.add(open.mul(0.5).mul(float(1).sub(skyVis)));
    // Then the sunlight that bounced here, baked: light off the lit wall across the way fills a
    // shaded one, warm at the foot of a sunlit cliff and nothing round a corner from it. (It was a
    // guess before, warm everywhere the sky was half hidden, thirty times over in the deepest places:
    // every shaded wall glowed the same orange as the lit ones, and no mesa had a dark side.)
    // The rock has it to the vertex, by the way the wall lies as a whole; each facet takes more or
    // less of it by its own turn.
    const ground = !!builder.material?.userData?.ground;
    const bounce = (() => {
      if (!ground) return bounceTo(n);
      const shine = rockAtt.y;
      const lie = normalize(rockSn.xyz);
      return shine.mul(shine).mul(pow(clamp(bounceTo(n).div(max(bounceTo(lie), 0.004)), 0.3, 1.8), 1.5)).mul(0.6);
    })();
    const key = float(0).toVar();
    const share = float(1).toVar();
    const shareB = float(1).toVar();
    const lee = vec3(1).toVar();
    if (builder.material?.userData?.built) {
      const top = smoothstep(0.3, 0.9, n.y); // (a floor, a roof and a step have it all)
      share.assign(mix(float(1), mix(mix(SHELTER.y, SHELTER.x, smoothstep(-0.9, -0.1, n.y)), float(1), top), outOfRoom));
      shareB.assign(mix(float(1), mix(SHELTER.z, float(1), top), outOfRoom));
      // and a painted board gives a little of the sky back whatever its paint: red paint in the shade
      // is a deep plum, not a pure red with no green or blue in it
      builder.context.radiance.addAssign(BOARD_SKY.mul(skyEff).mul(float(1).sub(top)).mul(outOfRoom));
    }
    if (ground) {
      const shine0 = rockAtt.y;
      // Close to, every facet takes it by its own turn; from afar the slab takes it as one face. (By
      // the facet's turn at any distance, a wall of two-metre facets was bright upright stripes.)
      const lie = normalize(rockSn.xyz);
      const afar = smoothstep(45, 170, length(positionWorld.sub(cameraPosition))).mul(SLAB);
      const to = dot(normalize(mix(n, lie, afar)), WEST_TO).toVar();
      const west = rockSn.w; // what it sees of it, by how its slab faces
      const own = clamp(max(dot(n, WEST_TO), 0).div(max(dot(lie, WEST_TO), 0.12)), 0, 2);
      const steep = float(1).sub(smoothstep(0.5, 0.85, n.y));
      builder.context.irradiance.addAssign(WEST.mul(west).mul(mix(own, float(1), afar)).mul(steep).mul(float(1).sub(air.dust.mul(0.8))).mul(Math.PI));
      // the canyon's own fill, below, comes by the same way: hard, too, or its walls were all one red
      key.assign(smoothstep(-0.15, 0.8, to));
      const away = steep.mul(fall(-0.35, 0.25, to));
      a.mulAssign(mix(vec3(1), LEE, away));
      // low in the canyon little red gets round to that side: under the orange rim the face is a cool plum
      // (it begins on faces that still half look that way: only past the corner, the buttress had a brick-red side)
      lee.assign(mix(vec3(1), LOW_LEE, steep.mul(fall(-0.2, 0.45, to)).mul(fall(80, 150, positionWorld.y))));
      a.mulAssign(lee);
      // But a wall down there that looks east has the cliff across the way before it, burning in the last sun, and
      // takes it back: orange on the blocks that face it square, rose on the rest, and plum left in the clefts. (The bake
      // knows of it, and says so little that a wall behind a station was near black.)
      // It goes block by block, as each lies and as it is toned (both baked), or a tall face was one smooth sheet of red.
      const block = rockAtt.w.sub(0.5);
      // (behind Brasscap Halt it comes off the sunlit yard and the sand as well, so the wall that looks south over them has it too)
      const face = normalize(mix(n, lie, afar.mul(0.6)));
      const yard = fall(40, 60, length(positionWorld.xz.sub(HALT_YARD)));
      const square = max(dot(face, ACROSS), dot(face, OFF_YARD).mul(yard)).add(block.mul(0.3)).toVar();
      const back = steep.mul(fall(80, 150, positionWorld.y)).mul(smoothstep(0, 0.12, skyVis)).mul(smoothstep(0.02, 0.13, shine0).mul(0.35).add(0.65));
      const given = mix(BACK_ROSE.mul(smoothstep(0.44, 0.72, square)), BACK, smoothstep(0.72, 0.98, square)).mul(block.mul(1.1).add(1));
      builder.context.irradiance.addAssign(given.mul(back).mul(float(1).sub(air.dust.mul(0.8))).mul(Math.PI));
      // and the lee side is not lit evenly either: the sky is paler to the north than over the land
      // the sun has left, so there too one face of a buttress stands off from the next
      a.mulAssign(dot(normalize(mix(n, lie, afar)), vec3(-0.2, 0.25, -0.95)).mul(steep).mul(0.6).add(1));
    }
    // the street's shade is a dusty plum, for its bands of sun to lie warm across
    if (ground) a.mulAssign(mix(vec3(1), STREET_SHADE, onStreet(positionWorld).mul(smoothstep(0.7, 0.95, normalWorldGeometry.y))));
    // Down in a canyon little sky shows and less lit rock, but the canyon runs straight at the low sun:
    // the whole end of it is burning haze. So what fills it comes up its length from the sun's side,
    // peach, a soft key and not a glow from everywhere: each buttress has a lighter flank and a darker.
    // The flank that looks away from it has only the violet top of the sky.
    const along = dot(n, normalize(vec3(air.sunDir.x, 0.35, air.sunDir.z))).mul(0.5).add(0.5);
    const shut = float(1).sub(skyVis);
    const deep = mix(vec3(0.34, 0.2, 0.36), vec3(1.5, 0.76, 0.52), along.mul(along)).toVar();
    if (ground) deep.assign(mix(vec3(0.24, 0.17, 0.38), vec3(2.4, 1.36, 0.74), key));
    deep.mulAssign(open.mul(shut).mul(shut).mul(5.5).mul(lee));
    // In a dust storm the air itself is lit: the low sun is scattered through the dust, so a rock in
    // a cliff's shade still has a glowing side, toward the sun, and a duller one. Without it the
    // Needle in a storm was one flat mauve, where its painting burns orange in the veil.
    const toSun = dot(n, air.sunDir).mul(0.5).add(0.5);
    a.addAssign(vec3(1.0, 0.5, 0.24).mul(air.dust).mul(toSun.mul(toSun).mul(0.65).add(0.35)).mul(2));
    // underground there is no sky at all: what fills the dark there is lamp light gone round many
    // corners, a dim warm dusk that keeps the rock readable between the lamps
    // (violet, not warm: a lamp's pool then stands warm against the shade, where one warm tone
    // everywhere made a mine a single orange)
    // (and it has a direction, or a cave's wall and roof are one flat plum with no rock in it: more
    // from below, where the lamps stand and the lit floor is, and more from one side than the other,
    // so each block of the wall has a lighter face and a darker)
    const caveSide = dot(n, vec3(0.62, -0.45, 0.64)).mul(0.5).add(0.5);
    const cave = mix(vec3(0.05, 0.03, 0.13), vec3(0.12, 0.095, 0.21), caveSide.mul(caveSide)).mul(float(1).sub(open)).toVar();
    if (ground) {
      // The train's bore has a colder dusk again, and a harder one: a wall that goes by in blue planes,
      // for lit timbers and lit faces to stand on.
      // Underhalt's shared faces interpolate from tunnel (2) to mine (3).
      // Both are cold. Don't lose the fill halfway, or widen the range
      // elsewhere (a riverbank can interpolate from 0 to 5).
      const mat = rockAtt.z.mul(255);
      const cut = abs(positionWorld.x.sub(323)).lessThan(34).and(positionWorld.z.greaterThan(465));
      const bore = boreAt(select(cut.and(mat.greaterThan(2)).and(mat.lessThan(3)), 3, mat), positionWorld);
      cave.addAssign(mix(vec3(0.045, 0.06, 0.14), vec3(0.24, 0.31, 0.6), caveSide.mul(caveSide)).mul(bore).mul(float(1).sub(open)));
      // (the tunnels each side of Underhalt have only their lanterns: more of it there, or their rock is black)
      // (and from where Underhalt's own lamps leave off, on both rocks there: `cut`)
      const aside = abs(positionWorld.x.sub(323));
      const shared = smoothstep(460, 470, positionWorld.z).mul(fall(34, 37, aside));
      const tube = bore.mul(max(fall(2.4, 2.6, mat), shared)).mul(smoothstep(12, 30, aside));
      cave.addAssign(mix(vec3(0.07, 0.075, 0.15), vec3(0.42, 0.44, 0.78), caveSide).mul(tube).mul(float(1).sub(open)));
      // A narrow working between two lamps has a floor of plum light, a lighter and a darker side to each block, so its
      // walls and its next bend can be read and a timber stands on something. (More than half of a phone's glass was black
      // there.) What the bake shades in a corner is given back, for in a tunnel that is all of it. Not Underhalt's hall,
      // not the bore, not the Mother Lode; and nothing that sees any sky.
      const hall = length(positionWorld.sub(vec3(322, 28, 454)).div(vec3(32, 13, 25)));
      const narrow = smoothstep(2.6, 2.85, mat).mul(fall(3.1, 3.35, mat)).mul(smoothstep(1.08, 1.25, hall));
      cave.addAssign(mix(vec3(0.8, 0.44, 0.52), vec3(1.25, 0.72, 0.8), caveSide).mul(rockAtt.w.mul(0.7).add(0.65)).div(max(rockAtt.x, 0.16)).mul(narrow).mul(float(1).sub(open)));
    }
    builder.context.irradiance.addAssign(a.mul(skyEff).mul(share).add(vec3(0.01, 0.009, 0.016)).add(cave).mul(Math.PI * 1.8).mul(roomFill));
    builder.context.irradiance.addAssign(deep.mul(Math.PI).mul(roomFill));
    builder.context.irradiance.addAssign(BOUNCE.mul(bounce).mul(lee).mul(shareB).mul(float(1).sub(air.dust.mul(0.7))).mul(Math.PI).mul(roomFill));
    // the fixed lamps, from their baked map (only on a tier that lights by pools: see pools.ts)
    if (poolTier.on) builder.context.irradiance.addAssign(poolLight());
  }
}
MesaAmbient.registerNode(MesaAmbientNode);

// ------------------------------------------------------------ sun shadows
export interface ShadowTier {
  /** Half-width of the map on the ground, metres; 0 fits the whole zone and is drawn once. */
  radius: number;
  size: number;
  /** Redraw every this many frames (and whenever the focus has left the middle of the map). */
  every: number;
  bias: number;
  normalBias: number;
  /**
   * A near map that holds only the casters within this many metres of the focus toward the sun
   * (and receivers up to `behind` metres past it). Whatever stands further toward the sun shadows
   * from the zone map, read where the receiver's ray to the sun crosses the near map's front face,
   * so it still darkens what it always did. Unset: the map runs 380 m toward the sun.
   */
  reach?: number;
  behind?: number;
  /** 0: no kept map (`?onemap`): still casters and moving ones are all drawn again at `every`. */
  moving?: number;
}

/**
 * What still casters cost is paid once, and a little at a time. Their map is drawn when the focus has
 * walked on, at most so much of it a frame, into a map nobody reads yet; when it is whole it takes the
 * old one's place. The map the picture reads is a copy of it with what moves drawn over. (The 100 m map
 * was drawn afresh every fifth frame: 215 draws and 670,000 triangles more in that frame than in the
 * four round it. And what moved near by had a map of its own, five more reads for every pixel.)
 */
const PART = { draws: 40, tris: 160000 };
/** How far the focus walks before a kept map follows it, of its half-width. */
const WALKED = 0.22;

/**
 * A 16-bit depth map: half the memory of the default. Over the deepest box here (1,500 m) a step is
 * 2 cm, against a bias of 90 cm; over a near box (100 m) it is 2 mm.
 */
function short(made: any): any {
  made.depthTexture.type = THREE.UnsignedShortType;
  return made;
}
class ShortShadow extends THREE.ShadowNode {
  setupRenderTarget(sh: any, builder: any) {
    return short(super.setupRenderTarget(sh, builder));
  }
}

const trisOf = (o: any, g: any, group: any): number => (Math.min(group?.count ?? Infinity, g.drawRange.count, g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);

/**
 * A shadow node whose still casters stand in a kept map (see PART). `begin` places the kept map for a
 * new middle; each `updateShadow` after it draws one part; with the last, the light takes the new place.
 * With `live` set, the map that is read is then made again: the kept one copied, what moves drawn on it.
 */
class KeptShadow extends THREE.ShadowNode {
  /** The kept map, and the one being drawn. */
  kept: any = null;
  private next: any = null;
  /** Where the map being drawn stands, till it is whole. */
  private pose: any = null;
  private rest: Set<any> | null = null;
  private fresh = false;
  private whole = false;
  private left = { draws: 0, tris: 0 };
  /** Draw the map that is read, this time. */
  live = false;
  /** Where the map is read for a place, if not there (see SharedMapShadow). */
  slide: ((p: any) => any) | null = null;
  /** Sees what stands still, as the shadow's own camera sees what moves. */
  readonly cam = new THREE.OrthographicCamera();

  constructor(light: any, sh: any, layer: number, private pool: { rt: any } | null = null, private transient = false) {
    super(light, sh);
    this.cam.layers.set(layer);
  }
  setupRenderTarget(sh: any, builder: any) {
    if (!this.pool) return short(super.setupRenderTarget(sh, builder));
    return (this.pool.rt ??= short(super.setupRenderTarget(sh, builder)));
  }
  setupShadowPosition(builder: any) {
    if (!this.slide) return super.setupShadowPosition(builder);
    const { context, material } = builder;
    shadowPositionWorld.assign(this.slide(material.receivedShadowPositionNode || context.shadowPositionWorld || positionWorld));
  }
  get busy(): boolean {
    return this.pose !== null;
  }
  /** Draw the still casters for this place; `whole`: all of them in one go. */
  begin(pose: any, whole: boolean): void {
    this.pose = pose;
    this.rest = null;
    this.whole = whole;
    const { cam } = this;
    const { r, depth } = pose;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 1;
    cam.far = depth;
    cam.position.copy(pose.position);
    cam.lookAt(pose.target);
    cam.updateMatrixWorld(true);
  }
  private target(): any {
    const { x, y } = this.shadow.mapSize;
    const rt = new THREE.RenderTarget(x, y, { count: 0 });
    const d = (rt.depthTexture = new THREE.DepthTexture(x, y, THREE.UnsignedShortType));
    d.name = 'Shadow / Kept';
    d.compareFunction = this.shadowMap.depthTexture.compareFunction;
    d.minFilter = this.shadowMap.depthTexture.minFilter;
    d.magFilter = this.shadowMap.depthTexture.magFilter;
    return rt;
  }
  updateShadow(frame: any) {
    if (this.pose) this.drawPart(frame);
    if (!this.live) return;
    this.live = false;
    super.updateShadow(frame);
  }
  private drawPart(frame: any): void {
    const { renderer, scene } = frame;
    const { cam, shadow, shadowMap } = this;
    cam.coordinateSystem = shadow.camera.coordinateSystem;
    cam._reversedDepth = shadow.camera._reversedDepth;
    cam.updateProjectionMatrix();
    const first = !this.rest;
    if (cam.layers.isEnabled(LAYER_SHADOW_NEAR)) pickNear(cam);
    const into = (this.next ??= this.target());
    this.left.draws = this.whole ? Infinity : PART.draws;
    this.left.tris = this.whole ? Infinity : PART.tris;
    const later = new Set<any>();
    // the later parts draw what the first one found and had no room for, whatever the cull has made of it since
    const todo = this.rest;
    const was: any[] = [];
    const kids = scene.children;
    if (todo) {
      const near = [];
      for (const o of todo) {
        if (!o.parent) continue;
        was.push([o, o.visible, o.layers.mask]);
        o.visible = true;
        o.layers.mask |= cam.layers.mask;
        near.push(o);
      }
      scene.children = near;
    }
    this.drawing = { cam, clear: first, todo, later };
    const camera = shadow.camera;
    this.shadowMap = into;
    shadow.camera = cam;
    try {
      super.updateShadow(frame);
    } finally {
      this.shadowMap = shadowMap;
      shadow.camera = camera;
      this.drawing = null;
      if (todo) {
        scene.children = kids;
        for (const [o, visible, mask] of was) {
          o.visible = visible;
          o.layers.mask = mask;
        }
      }
    }
    if (later.size) {
      this.rest = later;
      return;
    }
    // whole: the light stands where the new map was drawn from
    const { position, target, r, depth } = this.pose;
    this.next = this.kept;
    this.kept = into;
    this.pose = this.rest = null;
    const c = shadow.camera;
    c.left = -r;
    c.right = r;
    c.top = r;
    c.bottom = -r;
    c.near = 1;
    c.far = depth;
    c.updateProjectionMatrix();
    this.light.position.copy(position);
    this.light.target.position.copy(target);
    this.light.updateMatrixWorld(true);
    this.light.target.updateMatrixWorld(true);
    this.live = true;
  }
  private drawing: any = null;
  getShadowRenderObjectFunction(renderer: any, sh: any) {
    const draw = super.getShadowRenderObjectFunction(renderer, sh);
    const d = this.drawing;
    if (!d) return draw;
    const { left } = this;
    return (o: any, scene: any, cam: any, g: any, m: any, group: any, ...more: any[]) => {
      // (a stand-in for many: render/bunch.ts)
      const { members } = o;
      if (!o.castShadow || (d.todo && !members && !d.todo.has(o))) return;
      const n = members ? o.runs.reduce((s: number, v: number, i: number, r: number[]) => s + (i % 5 === 1 ? (v * r[i + 3]!) / 3 : 0), 0) : trisOf(o, g, group);
      if (d.later.has(o) || left.draws < 1 || (left.tris < n && left.tris < PART.tris)) {
        if (members) for (const m of members) d.later.add(m);
        else d.later.add(o);
        return;
      }
      left.draws--;
      left.tris -= n;
      draw(o, scene, cam, g, m, group, ...more);
    };
  }
  renderShadow(frame: any) {
    const { renderer, scene } = frame;
    const { shadow, shadowMap, drawing } = this;
    const name = scene.name;
    if (drawing) {
      renderer.autoClearDepth = drawing.clear;
      scene.name = 'Shadow Map / still';
      renderer.render(scene, shadow.camera);
      scene.name = name;
      return;
    }
    shadow.updateMatrices(this.light);
    scene.name = 'Shadow Map / moving';
    if (!this.fresh) {
      // (a map never drawn has to be made before anything can be copied to it)
      const kids = scene.children;
      scene.children = [];
      renderer.render(scene, shadow.camera);
      scene.children = kids;
      this.fresh = true;
    }
    renderer.copyTextureToTexture(this.kept.depthTexture, shadowMap.depthTexture);
    if (!this.transient) {
      renderer.autoClearDepth = false;
      renderer.render(scene, shadow.camera);
    }
    scene.name = name;
    if (this.transient) {
      // (nothing moves in the zone's map: its kept one is needed only while it is drawn, 32 MB on a desktop)
      this.kept.dispose();
      this.kept = null;
      this.next?.dispose();
      this.next = null;
    }
  }
  dispose() {
    this.kept?.dispose();
    this.next?.dispose();
    this.kept = this.next = null;
    super.dispose();
  }
}

class TierLight extends THREE.Object3D {
  target = new THREE.Object3D();
  shadow: any;
  castShadow = true;
}

/**
 * A shadow node on a map that another node draws: the zone map's own node draws it (`slide` unset);
 * a twin (`slide` set) reads it at the receiver moved toward the sun by `slide`, and never draws.
 */
class SharedMapShadow extends THREE.ShadowNode {
  constructor(
    light: any,
    sh: any,
    private pool: { rt: any },
    private slide: ((p: any) => any) | null,
  ) {
    super(light, sh);
  }
  setupRenderTarget(sh: any, builder: any) {
    return (this.pool.rt ??= short(super.setupRenderTarget(sh, builder)));
  }
  setupShadowPosition({ context, material }: any) {
    const p = material.receivedShadowPositionNode || context.shadowPositionWorld || positionWorld;
    shadowPositionWorld.assign(this.slide ? this.slide(p) : p);
  }
  updateBefore(frame: any) {
    if (!this.slide) super.updateBefore(frame);
  }
}

/** The way to the sun, as a node. */
const SUN = vec3(SUN_DIR.x, SUN_DIR.y, SUN_DIR.z);
const _o = new THREE.Matrix4();
const _oi = new THREE.Matrix4();
/** The evening glow in a far cliff's shadow, of the sun's own colour, and how much of it is left in the open. */
const GLOW = vec4(0.6, 0.7, 1.1, 0);
const GLOW_OPEN = 0.45;
/** What a wall deep in the canyon keeps of the sun, by colour, where it does not look west. */
const ASLANT = vec3(0.22, 0.6, 1.5);
/** Frames a kept map may stand before it is drawn again though the hero has not moved on: a door, a thing taken. */
const STILL_FOR = 600;
/** `n` points of a Vogel disk. */
const disk = (n: number) => Array.from({ length: n }, (_, i) => [Math.cos(i * 2.399963229728653) * Math.sqrt((i + 0.5) / n), Math.sin(i * 2.399963229728653) * Math.sqrt((i + 0.5) / n)]);
/** How many frames the map of what moves may wait on a phone while nothing in it moves: something may have come into it. */
const REST = 10;
const _c = new THREE.Vector3();
const _z = new THREE.Vector3();

/**
 * The sun's shadow from maps of different reach, nearest first. Each is a box
 * round the focus, so turning the camera never invalidates one. What stands
 * still is drawn into a kept map when the hero has walked on, and what moves
 * over a copy of it: every frame or two near the hero, a few times a second in
 * the wider map (KeptShadow). The map of the whole zone is drawn once, because
 * the sun never moves, and again as the world grows.
 * A map and its matrix are left as drawn, so a stale map still agrees with
 * itself.
 */
export class SunShadowNode extends THREE.ShadowBaseNode {
  readonly tiers: { def: ShadowTier; lw: TierLight; node: any; mat: any; at: THREE.Vector3; drawn: boolean; beyond?: any; kept: any; since: number; last: number }[] = [];
  /** The point the near maps centre on (the drifter). */
  readonly focus = new THREE.Vector3(ZONE / 2, ZONE / 2, ZONE / 2);
  /** Set when the static world has changed (it is built once, so: once). */
  farDirty = true;
  /** Redraw the kept maps with the moving things: the dearest frame, which is the one the budget tools hold to its ceiling. */
  eager = false;
  private frame = -1;
  private tick = 0;

  constructor(light: THREE.DirectionalLight, defs: ShadowTier[]) {
    super(light);
    _o.lookAt(SUN_DIR, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    _oi.copy(_o).invert();
    for (const def of defs) {
      const lw = new TierLight();
      const sh = light.shadow.clone();
      sh.mapSize.set(def.size, def.size);
      sh.bias = def.reach ? (def.bias * 559) / (def.reach + (def.behind ?? 60)) : def.bias;
      sh.normalBias = def.normalBias;
      sh.autoUpdate = false;
      sh.needsUpdate = false;
      sh.filterNode = this.filter(tier.fewReads ? (def.radius ? 3 : 2) : 5);
      lw.shadow = sh;
      const kept = !def.radius || def.moving !== 0;
      sh.camera.layers.set(def.radius ? LAYER_SHADOW_MOVE : LAYER_SHADOW_FAR);
      if (!kept) sh.camera.layers.enable(LAYER_SHADOW_NEAR);
      const node = !kept ? new ShortShadow(lw, sh) : def.radius ? new KeptShadow(lw, sh, LAYER_SHADOW_NEAR) : new KeptShadow(lw, sh, LAYER_SHADOW_FAR, this.zoneMap, true);
      this.tiers.push({ def, lw, node, mat: wide(sh.matrix), at: new THREE.Vector3(1e9, 0, 0), drawn: false, kept, since: 0, last: 0 });
    }
    // a near map with a reach reads the zone map for what stands beyond it (see ShadowTier.reach)
    const zone = this.tiers[this.tiers.length - 1]!;
    for (const t of this.tiers) {
      if (!t.def.reach || !t.def.radius) continue;
      const span = t.def.reach + (t.def.behind ?? 60);
      // the receiver slid toward the sun onto the map's front face, 2 m short of it (an overlap, not a gap)
      const past = (p: any) => SUN.mul(clamp(t.mat.mul(vec4(p, 1)).z, 0, 1).mul(span).sub(2).max(0));
      // (few reads: the zone map is read once, here or there)
      if (tier.fewReads && this.tiers.length === 2) {
        this.few = true;
        zone.node.slide = (p: any) => p.add(select(this.nearer.greaterThan(0.5), past(p), vec3(0)));
      } else t.beyond = new SharedMapShadow(zone.lw, zone.lw.shadow, this.zoneMap, (p: any) => p.add(past(p)));
    }
  }
  /** The zone map, drawn by its own node and read by the twins. */
  private zoneMap: { rt: any } = { rt: null };
  /** How the filter's five taps are turned at this pixel, as (cos, sin): worked out once for all the maps. */
  private spin = property('vec2', 'sunSpin');
  /** Two maps, and each dot of the picture read by one rule of two: near him the near map and the zone's past it, elsewhere the zone's. */
  private few = false;
  /** 1 where the first of those rules holds. */
  private nearer = property('float', 'sunNearer');
  /** three's own soft filter (ShadowFilterNode.js PCFShadowFilter: taps on a turned Vogel disk), with its turn handed in. */
  private filter = (taps: number) => ({ depthTexture, shadowCoord, shadow }: any) => {
    const texel = float(1).div(shadow.mapSize.x);
    let sum: any = null;
    for (const [x, y] of disk(taps)) {
      const at = vec2(this.spin.x.mul(x).sub(this.spin.y.mul(y)), this.spin.y.mul(x).add(this.spin.x.mul(y)));
      const tap = texture(depthTexture, shadowCoord.xy.add(at.mul(texel))).compare(shadowCoord.z);
      sum = sum ? sum.add(tap) : tap;
    }
    return sum.mul(1 / taps);
  };

  build(builder: any) {
    builder.addSequentialNode(this); // so `updateBefore` here runs before the maps are drawn
    return super.build(builder);
  }

  setup() {
    return Fn((builder: any) => {
      this.setupShadowPosition(builder);
      const P = vec3(shadowPositionWorld).toVar('sunAt');
      // how far inside a map the point is: 1 in the middle, 0 at its edge (and, for a map with a
      // reach, 0 in front of its front face or past its back)
      const inside = (m: any, deep = false, from = 0.84) => {
        const c = m.mul(vec4(P, 1)).xyz;
        const e = abs(c.xy.sub(0.5)).mul(2);
        const k = float(1).sub(smoothstep(from, from * 0.1 + 0.898, max(e.x, e.y)));
        return deep ? k.mul(smoothstep(0, 0.03, c.z)).mul(smoothstep(1, 0.95, c.z)) : k;
      };
      const n = this.tiers.length;
      const lit = vec4(1).toVar('sunShadow');
      // what the casters close by leave lit, whatever a cliff a furlong off does (maps with a reach only)
      const local = vec4(1).toVar('sunLocal');
      const phi = interleavedGradientNoise(screenCoordinate.xy).mul(Math.PI * 2);
      this.spin.assign(vec2(cos(phi), sin(phi)));
      // (Every pixel reads every map. Branches round the reads, so that a map was read only where it told,
      // gained nothing: at the ranch, full size, 9.33 ms of chip time a frame with them and 9.19 without.)
      const k = this.tiers.map((t, i) => (i === n - 1 ? inside(t.mat, false, 0.975) : inside(t.mat, !!t.beyond || this.few)).toVar());
      const read = (i: number) => {
        const t = this.tiers[i]!;
        if (i === n - 1) {
          // beyond the widest map there is nothing to say: lit. (Read past its edge, the map smeared its
          // last texels into stripes across the far desert. It is good to its last few metres: let go of
          // sooner, a mesa's shadow stopped dead at the edge of the zone, short of the one baked for the
          // plain beyond.)
          lit.assign(mix(vec4(1), vec4(t.node), k[i]));
          return;
        }
        read(i + 1);
        const near = vec4(t.node).toVar();
        if (!t.beyond) {
          lit.assign(mix(lit, near, k[i]));
          return;
        }
        lit.assign(mix(lit, near.mul(vec4(t.beyond)), k[i]));
        local.assign(mix(local, near, k[i]));
      };
      if (this.few) {
        // (where the near map ends the two rules are mixed dot by dot, by chance, so that no dot takes both)
        const [t, zone] = this.tiers;
        this.nearer.assign(select(k[0].greaterThan(interleavedGradientNoise(screenCoordinate.xy.add(37)).mul(0.98).add(0.01)), float(1), float(0)));
        const near = mix(vec4(1), vec4(t.node), this.nearer).toVar();
        lit.assign(mix(vec4(1), vec4(zone.node), k[1]).mul(near));
        local.assign(near);
      } else read(0);
      // The evening glow. A place in a mesa's shadow is not lit evenly: the bright sky round the low
      // sun still shines on it from the sun's side, a broad soft key in rose. So where a far cliff
      // hides the sun a part of its light still comes, from the same quarter, and what stands close
      // by still shadows it: half the country lies in cliff shadow at this hour, and a post or a
      // rider there wants a lit side and a shadow. Two thirds of the sun, no more. (It was three times
      // the sun, to stand in for the light bounced off the rock: a wall in shade burned brighter
      // than one in the sun.)
      // (out on the open mesa less of it: there a butte's shadow lies dark and violet across the ground)
      const glow = GLOW.mul(mix(float(1), float(GLOW_OPEN), smoothstep(0.5, 0.85, skyVis)));
      lit.addAssign(float(1).sub(lit).mul(local).mul(glow));
      // Low in the canyon a wall that does not look west keeps little of the sun's red: it was that, and not the sky's
      // fill, which held the shaded flank of a red butte at brick. (By the west and not by the sun, which stands a little
      // south of it: a flank that faces south is struck squarely, and is painted plum. Not the floor.)
      if (builder.material?.userData?.ground) {
        const aslant = fall(0.15, 0.65, dot(normalWorld, WEST_TO)).mul(fall(0.35, 0.7, normalWorld.y)).mul(fall(80, 150, positionWorld.y));
        lit.mulAssign(vec4(mix(vec3(1), ASLANT, aslant), 1));
      }
      // no sun underground, whatever the maps think
      return lit.mul(smoothstep(0, 0.03, skyVis)).mul(cloudShade(positionWorld)).mul(vec4(beam, 1));
    })();
  }

  /** Draw a tier's map (its kept one, with `still`) for the middle it has now or is given. */
  private place(t: any, still: boolean, centre: THREE.Vector3, r: number, depth: number, whole = true): void {
    if (still) {
      // a map with a reach starts `reach` metres toward the sun from the focus
      const reach = t.def.reach;
      const ahead = reach ? reach + 1 : depth * 0.68;
      if (reach) depth = reach + 1 + (t.def.behind ?? 60);
      // snap the centre to whole texels in light space so the map does not swim
      const texel = (2 * r) / t.def.size;
      _c.copy(centre).applyMatrix4(_oi);
      _c.x = Math.round(_c.x / texel) * texel;
      _c.y = Math.round(_c.y / texel) * texel;
      _c.applyMatrix4(_o);
      const pose = { r, depth, target: _c.clone(), position: SUN_DIR.clone().multiplyScalar(ahead).add(_c) };
      t.at.copy(centre);
      t.since = this.tick;
      if (t.kept) t.node.begin(pose, whole);
      else {
        const cam = t.lw.shadow.camera;
        cam.left = -r;
        cam.right = r;
        cam.top = r;
        cam.bottom = -r;
        cam.near = 1;
        cam.far = depth;
        cam.updateProjectionMatrix();
        t.lw.position.copy(pose.position);
        t.lw.target.position.copy(pose.target);
        t.lw.updateMatrixWorld(true);
        t.lw.target.updateMatrixWorld(true);
        cam.position.copy(pose.position);
        cam.lookAt(pose.target);
        cam.updateMatrixWorld(true);
        pickNear(cam);
      }
      t.drawn = true;
    } else t.node.live = true;
    t.lw.shadow.needsUpdate = true;
  }

  updateBefore(frame: any) {
    // (compiling ahead of the first picture visits this, and draws nothing)
    if (frame.frameId === this.frame || frame.renderer._precompilationState !== null) return;
    this.frame = frame.frameId;
    this.tick++;
    const parent = this.light.parent;
    let busy = false; // (one kept map is drawn at a time)
    for (const t of this.tiers) if (t.kept && t.node.busy) busy = true;
    this.tiers.forEach((t, i) => {
      if (t.lw.parent === null && parent) parent.add(t.lw, t.lw.target);
      if (t.kept && t.node.busy) t.lw.shadow.needsUpdate = true;
      if (t.def.radius === 0) {
        if (!this.farDirty && t.drawn) return;
        if (t.drawn && busy) return;
        // the whole zone, apron and all
        const half = ZONE / 2;
        const r = Math.hypot(half + APRON, half + APRON) * 1.02;
        this.place(t, true, _z.set(half, half, half), r, 1500, !t.drawn);
        this.farDirty = false;
        busy = true;
        for (const o of this.tiers) if (o !== t) o.since = -1e9; // (what stands near was not there before either)
        return;
      }
      const due = (this.tick + i * 3) % t.def.every === 0;
      const off = t.at.distanceTo(this.focus) / t.def.radius;
      if (!t.kept) {
        if (off > WALKED || due || !t.drawn) this.place(t, true, this.focus, t.def.radius, 560);
        return;
      }
      // (set down somewhere else, he cannot wait for it)
      const now = !t.drawn || off > 0.7 || (due && this.eager);
      if (now || (!busy && (off > (t.def.radius > 50 ? WALKED / 2 : WALKED) || this.tick - t.since > STILL_FOR))) {
        this.place(t, true, this.focus, t.def.radius, 560, now);
        busy = true;
      }
      if (!due || (tier.castsRest && this.tick - t.last < REST && !stirred())) return;
      t.last = this.tick;
      this.place(t, false, this.focus, t.def.radius, 560);
    });
  }

  dispose() {
    for (const t of this.tiers) {
      t.lw.parent?.remove(t.lw, t.lw.target);
      t.lw.shadow.dispose();
      t.node.dispose();
      t.beyond?.dispose();
    }
    super.dispose();
  }
}

/**
 * The sun's colour on surfaces: the room's deep gold, pulled part of the way
 * to white so that paint, cloth and leaves keep their own hue in it (lit by
 * the pure gold, every surface in the zone lands on the same orange).
 */
function sunColour(): THREE.Color {
  const c = new THREE.Color(5.4, 3.0, 1.25);
  const grey = c.r * 0.3 + c.g * 0.5 + c.b * 0.2;
  return c.lerp(new THREE.Color(grey, grey, grey), 0.35);
}

/** The sun and its shadow. */
export function makeSun(defs: ShadowTier[]): { sun: THREE.DirectionalLight; shadows: SunShadowNode } {
  const sun = new THREE.DirectionalLight(sunColour(), Math.PI);
  sun.position.copy(SUN_DIR).multiplyScalar(600).add(new THREE.Vector3(ZONE / 2, ZONE / 2, ZONE / 2));
  sun.target.position.set(ZONE / 2, ZONE / 2, ZONE / 2);
  sun.castShadow = true;
  const shadows = new SunShadowNode(sun, defs);
  sun.shadow.shadowNode = shadows;
  return { sun, shadows };
}

// ------------------------------------------------------------ lamps
/**
 * The game's point lights (`lights` in render/lit.ts: street lamps, fires,
 * muzzle flashes) as real lights. A fixed pool, so the count the renderer
 * sees never changes; each frame the ones that matter most to the camera
 * take the slots.
 */
/** Real lights fall off faster than the old painted pools did; this much more keeps a lamp's reach. */
/**
 * Which lamps go in the baked pool map: the ones that never move or die and are small enough to be a
 * pool on a floor. A cavern's arc lamp, which lights the walls and roof forty metres off, stays real.
 */
export const pooled = (l: any) => l.ttl === Infinity && l.radius < 24 && !l.moves;
const LAMP_GAIN = 2.4;
/** Softer than the true inverse square: a lamp does not burn out the post it hangs on, and reaches
 *  further. The intensity is matched to the true law at half the lamp's radius. */
const LAMP_DECAY = 1.6;

export class Lamps {
  private pool: THREE.PointLight[] = [];
  private scored: { l: any; s: number }[] = [];
  /** Slots in use last frame. */
  live = 0;

  /** The fill on a face in a talk's close-up (see `portrait`). Always in the scene, dark when unused. */
  private face = new THREE.PointLight(0xffe2c4, 0, 7, LAMP_DECAY);
  private faceOn = 0;
  private faceNeed = 1;

  constructor(scene: THREE.Scene, n: number) {
    for (let i = 0; i < n; i++) {
      const p = new THREE.PointLight(0xffffff, 0, 1, LAMP_DECAY);
      p.position.set(0, -9999, 0);
      scene.add(p);
      this.pool.push(p);
    }
    this.face.position.set(0, -9999, 0);
    scene.add(this.face);
  }

  /**
   * A talk's close-up looks into a face that the low sun is usually behind. Hold a reflector to it:
   * a soft warm light a little to the camera's side and above, as a photographer would. `head` is
   * the speaker's head, or null when no talk is up; it eases in and out.
   */
  portrait(head: THREE.Vector3 | null, camera: THREE.Camera, dt: number): void {
    this.faceOn += ((head ? 1 : 0) - this.faceOn) * Math.min(1, dt * 4);
    if (this.faceOn < 0.01) {
      if (this.face.intensity !== 0) {
        this.face.intensity = 0;
        this.face.position.set(0, -9999, 0);
      }
      return;
    }
    if (head) {
      _c.copy(camera.position).sub(head);
      const far = Math.max(_c.length(), 0.01);
      _c.multiplyScalar(Math.min(1.7, far * 0.7) / far);
      // to the camera's right and a little under the eye line, where it reaches in under a hat brim
      _z.set(_c.z, 0, -_c.x).normalize().multiplyScalar(0.8);
      this.face.position.copy(head).add(_c).add(_z);
      this.face.position.y -= 0.2;
      // A face the sun is already on needs a third of it: with the camera between the sun and the
      // speaker, under open sky, the whole fill on top of the sun took a face and a shirt to white.
      const sunOnIt = THREE.MathUtils.smoothstep(_c.normalize().dot(SUN_DIR), 0.1, 0.6) * skyAtPoint(head);
      this.faceNeed = 1 - 0.67 * sunOnIt;
    }
    this.face.intensity = 16 * this.faceOn * this.faceNeed;
  }

  /** Where the floor under a point is (the game's physics answers); unset, a lamp is taken to hang 2.6 m up. */
  private floorOf: ((p: THREE.Vector3) => number | null) | null = null;
  set floorUnder(f: (p: THREE.Vector3) => number | null) {
    this.floorOf = f;
    this.baked = -1; // lamps baked before the floor was known are baked again
  }
  private baked = -1;
  private turned = 0;
  /** Bake the fixed lamps into the pool map, again whenever their number changes (a place lighting up as it is built). */
  private bake(): void {
    let n = 0;
    for (const l of lights.lights) if (pooled(l)) n++;
    if (n === this.baked && lights.turned === this.turned) return;
    this.baked = n;
    this.turned = lights.turned;
    const fixed = [];
    for (const l of lights.lights) {
      if (!pooled(l)) continue;
      const power = 0.44 * (l.radius / 3) ** 2 * Math.PI * 2.2 * l.intensity * (1 - (l.flicker ?? 0) * 0.5) * LAMP_GAIN * Math.pow(Math.max(l.radius, 2) / 2, LAMP_DECAY - 2);
      fixed.push({ pos: l.pos, color: l.color, radius: l.radius, power, decay: LAMP_DECAY, floor: this.floorOf ? this.floorOf(l.pos) : null });
    }
    this.edge = bakePools(fixed);
  }
  /** Fixed lamps standing within 5 m of a band edge of the pool map (see pools.ts). */
  edge = 0;

  update(dt: number, cam: THREE.Vector3, time: number): void {
    lights.update(dt, cam, time); // ages the short-lived ones
    const sc = this.scored;
    sc.length = 0;
    if (poolTier.on) this.bake();
    for (const l of lights.lights) {
      // a small lamp that never moves or dies is in the baked map on a tier that lights by pools
      if (poolTier.on && pooled(l)) continue;
      // one that is out takes nobody's place (a phone has twelve)
      if (l.intensity <= 0) continue;
      const d = l.pos.distanceTo(cam);
      if (d > 150 + l.radius) continue;
      sc.push({ l, s: d - l.radius * 1.5 - l.priority * 40, d });
    }
    sc.sort((a, b) => a.s - b.s);
    const n = Math.min(this.pool.length, sc.length);
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (i >= n) {
        if (p.intensity !== 0) {
          p.intensity = 0;
          p.position.set(0, -9999, 0);
        }
        continue;
      }
      const l = sc[i].l;
      // a far lamp comes up over 50 m instead of at a line: at the line its pool stood on a cliff 160 m
      // off as a pale disc, with the lantern and its stair too far to be drawn
      let k = l.intensity * (1 - THREE.MathUtils.smoothstep(sc[i].d - l.radius, 100, 150));
      if (l.ttl !== Infinity) k *= Math.pow(Math.max(l.ttl / l.life, 0), 1.6);
      if (l.flicker > 0) {
        const ph = l.pos.x * 3.1 + l.pos.z * 1.7;
        k *= 1 - l.flicker * (0.5 + 0.3 * Math.sin(time * 11 + ph) + 0.2 * Math.sin(time * 23.7 + ph * 2.3));
      }
      p.position.copy(l.pos);
      p.color.copy(l.color);
      p.distance = l.radius;
      // as bright a third of the way out as the old painted falloff was
      p.intensity = 0.44 * (l.radius / 3) ** 2 * Math.PI * 2.2 * k * LAMP_GAIN * Math.pow(Math.max(l.radius, 2) / 2, LAMP_DECAY - 2);
    }
    this.live = n;
  }
}
