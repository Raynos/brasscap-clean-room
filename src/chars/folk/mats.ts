// @ts-nocheck
// What people are made of, in the game's own light (src/base): one material for skin, eyes and the inside of the
// mouth, one for hair, brows and lashes, and one for everything worn. Written for a phone: no extra pass, no
// screen-space trick, one shine per light.
import * as THREE from 'three/webgpu';
import {
  Fn, If, abs, atan, min, attribute, cameraPosition, cameraWorldMatrix, clamp, cross, dFdx, dFdy, diffuseColor, dot, faceDirection, float, floor, fract, fwidth, length, max, mix, mx_noise_float,
  normalLocal, normalView, normalViewGeometry, normalWorld, normalize, positionGeometry, positionLocal, positionView, positionViewDirection, positionWorld, pow, reflect, screenCoordinate, select, sin, smoothstep, sqrt,
  step, texture, transformNormalToView, uniform, uniformArray, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { air, skyCol } from '../../base/air';
import { skyVis } from '../../base/light';
import { keyFall, keyRim } from '../../base/rim';
import { keyHandles } from '../../render/key';
import { ROW } from '../../render/crowd';
import { fabric } from './grain';

/** A number, colour or picture of whoever is being drawn: `start` is only what the program is written with. */
const own = (node, name) => node.onObjectUpdate((f) => f.object?.material?.uniforms?.[name]?.value);
const ofWhom = (name, start) => own(uniform(start), name);
const pictureOf = (name, start, at) => {
  const t = own(texture(start, at), name);
  t.mergeable = false; // (two of them may be the same picture just now)
  return t;
};
/** One set of handles for everybody, read from the person's own as they are drawn. Written with each person's numbers in it, a
 *  program was one person's: four for each of thirty people, and the first sight of each held the picture for half a second. */
let everyone = null;
const shared = (h) => {
  if (everyone) return everyone;
  everyone = {};
  for (const [k, { value: v }] of Object.entries(h)) if (!v?.isTexture) everyone[k] = ofWhom(k, v?.clone ? v.clone() : v);
  everyone.eyes = [everyone.eye0, everyone.eye1];
  return everyone;
};
/** by what a program must differ in: the first material written that way, whose nodes the rest take */
const written = new Map();
const NODES = ['colorNode', 'roughnessNode', 'metalnessNode', 'specularIntensityNode', 'aoNode', 'normalNode', 'emissiveNode', 'maskNode', 'maskShadowNode', 'opacityNode', 'castShadowPositionNode', 'flesh', 'hairs', 'wear'];
const like = (key, m, h, write) => {
  let first = written.get(key);
  if (!first) written.set(key, (first = write(shared(h))));
  for (const n of NODES) if (first[n] !== undefined) m[n] = first[n];
  m.uniforms = h;
  h.uOpacity.node = everyone.uOpacity;
  return m;
};
/** that edge on this surface, in its own colour; a fold that hardly sees the sky hardly sees the light */
const edgeOn = (h, sky, body) => keyRim(h.uKeyDir, h.uKeyCol, body).mul(smoothstep(0.1, 0.6, sky));

/** what a person's materials ask of the person each frame, and who the person is */
export function handles(info) {
  const is = (value) => ({ value });
  const eye = (i) => is(new THREE.Vector4(...(info.eyes[i] ?? [0, 0, 0]), info.radius ?? 0));
  const colour = (c) => is(new THREE.Vector3(...(c ?? [0, 0, 0])));
  const { brim: b, look = {} } = info;
  return {
    /** the world as the head sees it: metres from the head joint */
    toHead: is(new THREE.Matrix4()),
    /** how far each eye is shut */
    shut: is(new THREE.Vector2()),
    /** heights of the lids over each ball in its middle: left upper, left lower, right upper, right lower */
    lids: is(new THREE.Vector4()),
    /** how far the lips are apart */
    open: is(0),
    /** 1 while the hat sits on the head: its brim shades the face */
    hatOn: is(1),
    /** a blow, as the base's own materials show it */
    uFlash: is(0),
    uFlashCol: is(new THREE.Color(3, 1.9, 1.1)),
    uTint: is(new THREE.Color(1, 1, 1)),
    uOpacity: is(1),
    /** 1: out of the river just now, wet to the shoulders; it drains and dries from the top down */
    uWet: is(0),
    /** the edge the sun or the nearest lamp draws, and how much of it this person has (render/key.ts) */
    ...keyHandles(),
    clay: is(0),
    // who it is: what never changes (file.ts FolkInfo)
    eye0: eye(0),
    eye1: eye(1),
    /** the brim: its height, the middle of it front to back, and its half width and depth; and 1 if there is one */
    brim: is(b ? new THREE.Vector4(b.y, b.z, b.rx, b.rz) : new THREE.Vector4(0, 0, 1, 1)),
    brimmed: is(b ? 1 : 0),
    mouthZ: is(info.mouth?.[2] ?? 0),
    ring: colour(look.ring),
    iris: colour(look.iris),
    hairRoot: colour(look.hairRoot),
    hairTip: colour(look.hairTip),
    grey: colour(look.grey),
    gloss: is(look.gloss ?? 1),
    braid: colour(info.braid),
    print: colour(info.print),
    /** 1: the close-up pictures are all in (Folk.keepNear) */
    focus: is(1),
  };
}

const HEAD_JOINT = new THREE.Vector3(0, 1.61, 0);

/** what a hat's brim, the nose and the head itself keep from this place: a soft answer without a shadow map */
function kept(h, parts) {
  const p = h.toHead.mul(vec4(positionWorld, 1)).xyz.toVar();
  const eyeY = h.eyes[0].y.sub(HEAD_JOINT.y);
  const eyeZ = h.eyes[0].z;
  const globe = (l, c, r, soft) => {
    const q = p.sub(c).div(vec3(...r));
    const k = l.div(vec3(...r));
    const t = dot(q, k).negate().div(max(dot(k, k), 1e-6));
    const near = length(q.add(k.mul(max(t, 0))));
    return smoothstep(1.0 + soft, 1.0 - soft, near).mul(smoothstep(0.0, 0.004, t)).mul(smoothstep(0.98, 1.12, length(q)));
  };
  return (L) => {
    const l = normalize(h.toHead.mul(cameraWorldMatrix.mul(vec4(L, 0))).xyz).toVar();
    const lit = float(1).toVar();
    const hat = h.hatOn.mul(h.brimmed);
    if (parts.brim) {
      const b = h.brim; // (y, z, rx, rz)
      const t = b.x.sub(p.y).div(max(l.y, 0.02));
      const at = p.add(l.mul(t));
      const d = length(vec2(at.x.div(b.z), at.z.sub(b.y).div(b.w)));
      const soft = clamp(t.mul(0.6), 0.03, 0.3);
      lit.mulAssign(float(1).sub(smoothstep(float(1).add(soft), float(1).sub(soft), d).mul(smoothstep(0.02, 0.14, l.y)).mul(step(p.y, b.x)).mul(hat).mul(parts.brim)));
    }
    // (and the low sun that comes in under a brim still leaves the brow in its half shade, down to the upper lids)
    if (parts.brow) lit.mulAssign(float(1).sub(smoothstep(eyeY.add(0.006), eyeY.add(0.046), p.y).mul(smoothstep(-0.02, 0.03, p.z)).mul(hat).mul(parts.brow)));
    if (parts.nose) lit.mulAssign(float(1).sub(globe(l, vec3(0, eyeY.sub(0.03), eyeZ.add(0.017)), [0.0095, 0.021, 0.0165], 0.28).mul(parts.nose)));
    if (parts.head) lit.mulAssign(float(1).sub(globe(l, vec3(0, eyeY.sub(0.022), eyeZ.sub(0.085)), [0.072, 0.108, 0.088], 0.22).mul(parts.head)));
    return lit;
  };
}

// ---------------------------------------------------------------- skin, eyes, mouth
/** how far past the edge of light each colour reaches under the skin */
const REACH = [0.36, 0.16, 0.09];

class FleshLight extends THREE.PhysicalLightingModel {
  constructor(skin, thin, keep) {
    super();
    this.skin = skin;
    this.thin = thin;
    this.keep = keep;
  }
  direct(data, builder) {
    const lightColor = data.lightColor.mul(this.keep(data.lightDirection)).toVar();
    super.direct({ ...data, lightColor }, builder);
    const { lightDirection: L, reflectedLight } = data;
    const fine = dot(normalView, L);
    const broad = dot(normalViewGeometry, L);
    const w = vec3(...REACH).mul(this.skin);
    // red feels the broad shape of the face, blue the pores
    const soft = clamp(mix(vec3(fine), vec3(broad), vec3(0.7, 0.45, 0.25)).add(w), 0, 2).div(w.add(1).mul(w.add(1)));
    reflectedLight.directDiffuse.addAssign(soft.sub(clamp(fine, 0, 1)).mul(this.skin).mul(lightColor).mul(diffuseColor.rgb).div(Math.PI));
    const behind = pow(clamp(dot(normalize(L.add(normalViewGeometry.mul(0.35))).negate(), positionViewDirection), 0, 1), 3).mul(0.7).add(0.12).mul(clamp(broad.negate().add(0.3), 0, 1));
    reflectedLight.directDiffuse.addAssign(data.lightColor.mul(vec3(0.6, 0.13, 0.05)).mul(behind).mul(this.thin).mul(0.5));
  }
}

class FleshMaterial extends THREE.MeshPhysicalNodeMaterial {
  setupLightingModel() {
    return this.flesh;
  }
}

/** picture places are kept as fractions of these (tools/people/person.py) */
const SPAN = { flesh: 2, hair: 8, wear: 64 };

/** an amount from 0 to 1 that is kept on the points. A phone draws four samples a pixel, and reads such a number in the middle
 *  of the pixel: past the rim of a triangle thinner than that, where it runs on far beyond what any corner said (a strap's edge
 *  flashed red, one frame in a hundred). So it is read inside the triangle, and held to what it can be. */
const amount = (x) => clamp(varying(x).setInterpolation('perspective', 'centroid'), 0, 1);
/** how far a surface turns away from the eye; never less than nothing, for a power of that is no number */
const askew = (n, v) => float(1).sub(clamp(dot(n, v), 0, 1));

/** attribute `part`: x which part (0 skin, 1 his left eye, 2 his right eye, 3 teeth, 4 gums, tongue and throat), y open to the sky, z how thin, w spare */
export function fleshMaterial(file, mine) {
  const { info } = file;
  Object.assign(mine, { small: { value: file.color }, smallLines: { value: file.detail }, face: { value: file.color }, lines: { value: file.detail } });
  const m = new FleshMaterial();
  m.metalness = 0;
  m.ior = 1.42;
  return like(`flesh ${!!info.planes}`, m, mine, (h) => writeFlesh(info, h, file));
}
function writeFlesh(info, h, file) {
  const place = uv().mul(SPAN.flesh);
  const m = new FleshMaterial();
  const part = attribute('part', 'vec4');
  const id = varying(part.x.mul(255)).setInterpolation('flat');
  // (what is passed from the points to the pixels is counted: a card takes sixteen, and the light and the air need most of them.
  // So the amounts of a material go together, four to a place. A new one joins them here, and does not get a place of its own)
  const had = amount(part.yzw);
  const sky = had.x;
  const thinV = had.y;
  const shell = had.z; // the painted body of the hair, raised off the skull: no blood under it
  const isEye = step(0.5, id).mul(step(id, 2.5));
  const isMouth = step(2.5, id);
  const isTooth = isMouth.mul(step(id, 3.5));
  const skin = float(1).sub(step(0.5, id));
  const at = varying(positionGeometry);
  // --- skin
  // At rest each channel costs one sample. Only the speaker's first few frames
  // with a new pair need both. Keep the two bindings distinct even when they
  // point at the same small picture during shader compilation.
  const small = pictureOf('small', file.color, place);
  const smallLines = pictureOf('smallLines', file.detail, place);
  const face = pictureOf('face', file.color, place);
  const lines = pictureOf('lines', file.detail, place);
  const sharpen = (first, current) => Fn(() => {
    const value = current.rgb.toVar();
    If(h.focus.lessThan(1), () => {
      value.assign(mix(first.rgb, value, smoothstep(0, 1, h.focus)));
    });
    return value;
  })();
  const map = sharpen(small, face);
  const detail = sharpen(smallLines, lines);
  const pores = fabric(place.mul(vec2(34, 34)), 0);
  const near = smoothstep(1.5, 0.35, length(positionView));
  const mottled = mx_noise_float(at.mul(90)).mul(0.6).add(mx_noise_float(at.mul(260)).mul(0.4));
  // (the evening sun is strongly orange: her brown is held by leaving out some of the red that the sun puts back)
  const held = h.uTint.mul(mix(vec3(0.46, 0.58, 0.8), vec3(0.62, 0.7, 0.75), shell));
  let col = map.rgb.mul(held);
  col = col.mul(mix(vec3(1), vec3(1.05, 0.965, 0.95), smoothstep(-0.3, 0.6, mottled)));
  // (a closed lid is painted from a sliver of skin: it takes the tone round it)
  for (const [i, e] of h.eyes.entries()) {
    const q = at.sub(e.xyz).div(vec3(0.0175, 0.0115, 0.03));
    const on = smoothstep(1, 0.5, length(vec3(q.x, q.y, q.z.sub(0.4).mul(0.6)))).mul(i ? h.shut.y : h.shut.x);
    col = mix(col, small.level(5).rgb.mul(held).mul(vec3(0.92, 0.86, 0.84)), on.mul(0.8).mul(skin));
  }
  col = mix(col, vec3(0.42, 0.4, 0.38), h.clay);
  // --- the inside of the mouth: the deeper the darker
  const deep = smoothstep(-0.026, 0.004, at.z.sub(h.mouthZ));
  const mouthCol = mix(vec3(0.3, 0.075, 0.06), vec3(0.62, 0.54, 0.42), isTooth).mul(deep.mul(0.8).add(0.24)).mul(mix(0.6, 1.15, h.open)).mul(mix(sky.mul(0.4).add(0.8), sky.mul(0.25).add(0.75), isTooth));
  // --- eyes: an iris behind a wet cornea
  const side = step(1.5, id);
  const ball = mix(h.eyes[0], h.eyes[1], side);
  const q = at.sub(ball.xyz);
  const R = h.eyes[0].w;
  const IRIS = 0.0059;
  // where the look goes in below the cornea: the ball's own surface numbers turned into a frame
  const euv = place.sub(0.5).mul(0.04); // metres across the unturned ball
  const px = dFdx(positionView), py = dFdy(positionView), ux = dFdx(euv), uy = dFdy(euv);
  const N0 = normalize(normalViewGeometry);
  const T0 = cross(py, N0).mul(ux.x).add(cross(N0, px).mul(uy.x));
  const B0 = cross(py, N0).mul(ux.y).add(cross(N0, px).mul(uy.y));
  const s0 = max(dot(T0, T0), max(dot(B0, B0), 1e-20)).sqrt();
  const V = positionViewDirection;
  const vt = vec3(dot(T0.div(s0), V), dot(B0.div(s0), V), max(dot(N0, V), 0.25));
  const out = length(euv).div(IRIS);
  const sunk = max(float(1).sub(out.mul(out)), 0).mul(0.0021).add(0.0002);
  const hit = euv.sub(vt.xy.div(vt.z).mul(sunk).mul(0.72));
  const eyeCol = Fn(() => {
    const c = vec3(0).toVar();
    If(isEye.greaterThan(0.5), () => {
      const r = length(hit).div(IRIS);
      const a = atan(hit.y, hit.x);
      const round = vec3(sin(a), sin(a.add(1.5708)), 0);
      const fibre = mx_noise_float(round.mul(8).add(vec3(0, 0, r.mul(1.6)))).mul(0.6).add(mx_noise_float(round.mul(21).add(vec3(0, 0, r.mul(2.8)))).mul(0.55)).mul(0.5).add(0.5);
      const collar = smoothstep(0.64, 0.46, r).mul(smoothstep(0.32, 0.44, r));
      const iris = mix(h.ring, h.iris, clamp(fibre.mul(1.35).mul(smoothstep(1.02, 0.5, r)).add(collar.mul(0.4)), 0, 1))
        .mul(smoothstep(1.0, 0.8, r).mul(0.72).add(0.28))
        .mul(smoothstep(0.33, 0.41, r))
        .mul(smoothstep(0.004, -0.005, hit.y).mul(0.8).add(0.7));
      const across = abs(q.x).div(R);
      const white = mix(vec3(0.46, 0.415, 0.375), vec3(0.4, 0.22, 0.18), smoothstep(0.62, 0.98, across).mul(0.7));
      const lidUp = mix(h.lids.x, h.lids.z, side), lidLow = mix(h.lids.y, h.lids.w, side);
      const bend = q.x.mul(q.x);
      const top = lidUp.sub(bend.mul(26)), low = lidLow.add(bend.mul(17));
      const lid = smoothstep(-0.0004, 0.0052, top.sub(q.y)).mul(0.8).add(0.2).mul(smoothstep(-0.0006, 0.0018, q.y.sub(low)).mul(0.4).add(0.6));
      c.assign(mix(white, iris, smoothstep(1.06, 0.94, out)).mul(lid).mul(smoothstep(1.1, 0.6, across).mul(0.45).add(0.55)));
    });
    return c;
  })();
  const albedo = mix(mix(col, mouthCol, isMouth), eyeCol, isEye);
  m.colorNode = albedo;
  const rough = clamp(detail.b.add(pores.b.sub(0.5).mul(0.22).mul(near)), 0.26, 1);
  m.roughnessNode = mix(mix(rough, float(0.28), isMouth), smoothstep(0.9, 1.15, out).mul(0.1).add(0.09), isEye);
  // the face's own folds, and pores over them
  const slope = detail.rg.sub(0.5).mul(info.planes ? 0 : 1.5).add(pores.rg.sub(0.5).mul(info.planes ? 0 : 0.55).mul(near)).mul(skin);
  m.normalNode = Fn(() => {
    // (measured along the cylinder the picture is wrapped round: one frame for the whole face, no seams)
    const u = place;
    const a = dFdx(u), b = dFdy(u);
    const n = normalize(normalViewGeometry);
    const T = cross(py, n).mul(a.x).add(cross(n, px).mul(b.x));
    const B = cross(py, n).mul(a.y).add(cross(n, px).mul(b.y));
    const s = max(dot(T, T), dot(B, B));
    const k = select(s.greaterThan(0), float(1).div(sqrt(max(s, 1e-24))), float(0));
    return normalize(n.sub(T.mul(slope.x).add(B.mul(slope.y)).mul(k)));
  })();
  const shade = mix(mix(max(sky, 0.1), mix(sky.mul(0.5).add(0.3), sky.mul(0.4).add(0.4), isTooth).mul(h.open), isMouth), float(0.85), isEye);
  m.specularIntensityNode = mix(shade.mul(info.planes ? 0.25 : 0.8), float(1), isEye);
  m.aoNode = mix(pow(shade, 1.1), float(0.8), isEye);
  // the sky in a wet eye: without it an eye is a painted ball
  const Rv = reflect(normalize(positionWorld.sub(cameraPosition)), normalWorld);
  const glass = Fn(() => {
    const c = vec3(0).toVar();
    If(isEye.greaterThan(0.5), () => {
      const f = pow(float(1).sub(clamp(dot(normalView, V), 0, 1)), 5).mul(0.9).add(0.03);
      const up = mix(air.groundCol.mul(0.5), skyCol(vec3(Rv.x, max(Rv.y, 0.02), Rv.z)), smoothstep(-0.08, 0.12, Rv.y));
      const lidUp = mix(h.lids.x, h.lids.z, side);
      c.assign(up.mul(f).mul(skyVis.mul(0.9).add(0.02)).mul(smoothstep(0.0, 0.003, lidUp.sub(q.y))));
    });
    return c;
  })();
  const edge = pow(askew(normalView, V), 2.6);
  const lit = glass.add(edgeOn(h, sky, albedo).mul(float(1).sub(isEye)).mul(float(1).sub(isMouth)).mul(0.8));
  m.emissiveNode = mix(lit, h.uFlashCol.mul(edge.mul(0.9).add(0.015)), h.uFlash);
  m.flesh = new FleshLight(skin.mul(float(1).sub(shell)).mul(info.planes ? 0.55 : 1), thinV.mul(skin), kept(h, { brim: 0.72, brow: 0.62, nose: info.planes ? 0 : 0.7, head: 0.85 }));
  return m;
}

// ---------------------------------------------------------------- hair
class HairLight extends THREE.PhysicalLightingModel {
  constructor(o) {
    super();
    Object.assign(this, o);
  }
  direct(data) {
    const { lightDirection: L, reflectedLight } = data;
    const lightColor = data.lightColor.mul(this.keep(L)).toVar();
    const n = normalView;
    const lit = clamp(dot(n, L).add(0.4).div(1.4), 0, 1);
    const halfway = normalize(L.add(positionViewDirection));
    reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(lit).mul(this.open).div(Math.PI));
    // light runs along a hair: a tight pale streak and a wide one in the hair's own colour
    const streak = (by, tight) => {
      const a = normalize(this.along.add(n.mul(this.shift.add(by))));
      const c = dot(a, halfway);
      return pow(sqrt(max(float(1).sub(c.mul(c)), 0)), tight).mul(smoothstep(-1, 0, c));
    };
    const back = clamp(dot(L.negate(), positionViewDirection), 0, 1);
    const shine = vec3(streak(-0.09, 70)).mul(0.05).mul(this.gloss);
    const tinted = diffuseColor.rgb.mul(4.2).mul(streak(0.1, 18).mul(0.055).mul(this.gloss).add(pow(back, 6).mul(0.5)));
    reflectedLight.directSpecular.addAssign(lightColor.mul(shine.add(tinted)).mul(lit).mul(this.open));
  }
}
class HairMaterial extends THREE.MeshPhysicalNodeMaterial {
  setupLightingModel() {
    return this.hairs;
  }
}

/** attribute `lock`: x which column of the picture / 8, y a number of its own, z open to the sky, w how grey; `along`: the way the hair runs */
export function hairMaterial(file, mine, tier) {
  const { info } = file;
  mine.locks = { value: file.locks };
  const m = new HairMaterial({ side: info.planes ? THREE.FrontSide : THREE.DoubleSide, metalness: 0 });
  // (four samples a pixel carry the half tones of a hair's edge)
  if (!info.planes && tier === 'phone') m.alphaToCoverage = true;
  return like(`hair ${!!info.planes} ${tier === 'phone'}`, m, mine, (h) => writeHair(info, h, tier, file));
}
function writeHair(info, h, tier, file) {
  const m = new HairMaterial();
  const lock = attribute('lock', 'vec4');
  const had = amount(lock.yzw); // (together, as the skin's)
  const own = had.x, sky = had.y, grey = had.z;
  const col = varying(lock.x.mul(255)).setInterpolation('flat');
  const s = uv().mul(SPAN.hair);
  const solid = step(7.5, col); // the shell under the locks, and hair cut in planes
  const brow = step(6.5, col).mul(step(col, 7.5));
  const st = vec2(min(col, 7).add(s.x.mul(0.96).add(0.02)).div(8), s.y);
  const lockTex = pictureOf('locks', file.locks, st);
  const along = normalize(transformNormalToView(varying(attribute('along', 'vec3'))));
  const strands = info.planes ? float(0.5) : fabric(vec2(s.x.mul(9), s.y.mul(0.5)), 6).r;
  const bright = mix(lockTex.r, mix(0.25, 0.8, strands), solid);
  const deep = mix(lockTex.g, mix(0.45, 0.8, strands), solid);
  const hairNo = mix(lockTex.b, strands, solid);
  // grey comes lock by lock more than hair by hair: streaks that sweep back from the brow
  const isGrey = smoothstep(float(0.86).sub(grey), float(1.3).sub(grey), hairNo.mul(0.35).add(own.mul(0.65))).mul(0.85);
  const base = mix(h.hairRoot, h.hairTip, smoothstep(0.05, 0.9, s.y).mul(0.6).add(own.mul(0.4)));
  const hue = info.planes ? mix(base, h.grey, grey) : mix(base, h.grey, isGrey);
  m.colorNode = mix(hue.mul(bright.mul(bright).mul(1.2).add(0.18)).mul(deep.mul(0.6).add(0.4)), h.hairRoot.mul(0.9), brow).mul(h.uTint);
  // a hair thinner than a pixel fades from the small copies of the picture: give it back what they lost
  const small = max(fwidth(st.x).mul(1024), fwidth(st.y).mul(1024)).max(1).log2();
  const alpha = mix(clamp(lockTex.a.mul(small.mul(0.55).add(1)), 0, 1), 1, solid);
  if (!info.planes) {
    if (tier === 'phone') {
      m.opacityNode = smoothstep(0.16, max(fwidth(alpha), 0.001).add(0.42), alpha);
      m.maskNode = alpha.greaterThan(0.1);
    } else {
      const noise = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189).add(air.time.mul(7.3)));
      m.maskNode = alpha.greaterThan(noise.mul(0.5).add(0.2));
    }
    m.maskShadowNode = alpha.greaterThan(0.45);
  }
  m.roughnessNode = float(0.62);
  m.specularIntensityNode = float(0.2);
  m.aoNode = sky.mul(deep.mul(0.6).add(0.4));
  const rimmed = pow(askew(normalView, positionViewDirection), 2.6);
  m.emissiveNode = h.uFlashCol.mul(rimmed).mul(h.uFlash).add(edgeOn(h, sky, m.colorNode).mul(0.45));
  m.hairs = new HairLight({
    along, shift: hairNo.sub(0.5).mul(0.34).add(own.sub(0.5).mul(0.22)), open: sky.mul(0.85).add(0.15),
    gloss: info.planes ? float(0.25) : pow(bright, 2).mul(h.gloss.mul(2.2)).add(0.15).mul(float(1).sub(brow.mul(0.7))), keep: kept(h, { brim: 0.92, head: 0.5 }),
  });
  return m;
}

// ---------------------------------------------------------------- cloth, felt, leather, brass
class WearLight extends THREE.PhysicalLightingModel {
  constructor(keep, fuzz) {
    super();
    this.keep = keep;
    this.fuzz = fuzz;
  }
  direct(data, builder) {
    const lightColor = data.lightColor.mul(this.keep(data.lightDirection)).toVar();
    super.direct({ ...data, lightColor }, builder);
    // the nap of felt and wool catches light at its edge
    const n = dot(normalView, data.lightDirection);
    const rim = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), 3);
    data.reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(clamp(n.add(0.35), 0, 1).mul(rim).mul(this.fuzz).mul(0.22)));
  }
}
class WearMaterial extends THREE.MeshPhysicalNodeMaterial {
  setupLightingModel() {
    return this.wear;
  }
}

/** attribute `color`: the cloth's colour, alpha open to the sky; `stuff`: x which weave (see grain.ts), y roughness, z metal, w how worn; uv in metres of cloth */
export function wearMaterial(file, mine, opts = {}) {
  const { info } = file;
  const m = new WearMaterial({ side: opts.side ?? THREE.DoubleSide });
  // (painted scrollwork and flat planes are sums the crowd's program has not got)
  if (opts.caster && !info.planes && !info.braid && !info.print) m.crowd = PLAIN;
  return like(`wear ${!!info.planes} ${!!info.braid} ${!!info.print} ${!!opts.caster}`, m, mine, (h) => writeWear(info, h, opts));
}
function writeWear(info, h, opts) {
  const place = uv().mul(SPAN.wear);
  const m = new WearMaterial({ side: opts.side ?? THREE.DoubleSide });
  const c = attribute('color', 'vec4');
  const stuff = attribute('stuff', 'vec4');
  // (a gang's points say which dye they are in, beside their weave: tools/people/gang.py)
  const tag = stuff.x.mul(255), slot = floor(tag.add(0.5).div(8));
  const dye = opts.dyes?.reduce((d, u, i) => select(abs(slot.sub(i + 1)).lessThan(0.5), u, d), vec3(1));
  const col = amount(dye ? c.rgb.mul(dye) : c.rgb), had = amount(vec4(stuff.yzw, c.a)), sky = had.w; // (together, as the skin's)
  const weave = varying(dye ? tag.sub(slot.mul(8)) : tag).setInterpolation('flat');
  const near = info.planes ? float(0.25) : smoothstep(9, 1.2, length(positionView));
  // (only somebody with painted scrollwork has the sums for it in their program)
  const sprigged = info.print ? step(9.5, weave) : null;
  const bolt = sprigged ? mix(weave, float(1), sprigged) : weave;
  const g = fabric(place, info.braid ? min(bolt, 7) : bolt);
  const gilt = info.braid ? g.a.mul(step(7.5, weave)).mul(step(weave, 8.5)) : null;
  const metal = gilt ? max(had.y, gilt.mul(0.55)) : had.y;
  const rough = gilt ? mix(had.x, float(0.42), gilt) : had.x;
  const worn = had.z;
  const at = varying(positionGeometry);
  const blot = mx_noise_float(at.mul(9)).mul(0.6).add(mx_noise_float(at.mul(31)).mul(0.4));
  let lin = col.mul(col).mul(col.mul(0.305).add(0.683)).add(col.mul(0.0125)); // (the file's colours are sRGB)
  // gold laid on as paint, or the same lines woven into silk, tone on tone
  if (gilt) lin = mix(lin.mul(mix(vec3(1), vec3(0.62, 0.55, 0.42), g.a.mul(step(8.5, weave)))), h.braid, gilt);
  if (sprigged) lin = mix(lin, h.print, g.a.mul(sprigged).mul(0.8));
  // sun and dust: paler where it rubs, darker in the weave
  let cc = lin.mul(g.b.sub(0.5).mul(0.55).mul(near).add(1)).mul(blot.mul(0.13).add(1));
  cc = mix(cc, cc.mul(0.55).add(vec3(0.16, 0.075, 0.04).mul(0.55)), clamp(worn.add(blot.mul(0.3).mul(worn)), 0, 0.8));
  // water in the cloth: darker, and it shines a little, in patches (all over and as smooth as a hide's, wet wool was a rubber suit)
  const line = h.uWet.mul(1.95).sub(0.3);
  const wet = smoothstep(line.sub(0.22), line.add(0.12), at.y.add(blot.mul(0.07))).oneMinus().mul(smoothstep(0, 0.06, h.uWet)).mul(metal.oneMinus()).toVar();
  cc = cc.mul(wet.mul(-0.52).add(1));
  // (the evening sun is fierce: cloth is dyed darker than the painting so that it lands on the painting)
  // (a lining is darker than the cloth it lines)
  m.colorNode = cc.mul(h.uTint).mul(keyFall(h.uKeyDir, h.uKeyCol)).mul(mix(faceDirection.mul(0.14).add(0.46), float(1), metal));
  m.roughnessNode = mix(clamp(rough.add(g.b.sub(0.5).mul(-0.25)), 0.12, 1), smoothstep(0.55, 0.85, rough).mul(blot.mul(-0.12).add(0.3)).add(0.32), wet.mul(0.85));
  m.metalnessNode = metal;
  m.specularIntensityNode = mix(sky.mul(wet.mul(0.25).add(0.5)), float(1), metal);
  m.aoNode = sky;
  const slope = g.rg.sub(0.5).mul(1.1).mul(near).mul(info.planes ? 0 : 1);
  m.normalNode = Fn(() => {
    const u = place;
    const px = dFdx(positionView), py = dFdy(positionView), a = dFdx(u), b = dFdy(u);
    const n = info.planes ? normalize(cross(px, py)) : normalize(normalViewGeometry).mul(faceDirection);
    const T = cross(py, n).mul(a.x).add(cross(n, px).mul(b.x));
    const B = cross(py, n).mul(a.y).add(cross(n, px).mul(b.y));
    const s = max(dot(T, T), dot(B, B));
    const k = select(s.greaterThan(0), float(1).div(sqrt(max(s, 1e-24))), float(0));
    return normalize(n.sub(T.mul(slope.x).add(B.mul(slope.y)).mul(k)));
  })();
  const edge = pow(askew(normalView, positionViewDirection), 2.6);
  // brass and buckles need something to mirror
  const Rv = reflect(normalize(positionWorld.sub(cameraPosition)), normalWorld);
  const mirror = mix(air.groundCol, skyCol(vec3(Rv.x, max(Rv.y, 0.02), Rv.z)), smoothstep(-0.2, 0.2, Rv.y)).mul(cc).mul(metal).mul(skyVis.mul(0.8).add(0.12)).mul(sky);
  m.emissiveNode = mix(mirror.add(edgeOn(h, sky, cc.mul(h.uTint).mul(0.6))), h.uFlashCol.mul(edge.mul(0.9).add(0.015)), h.uFlash);
  m.wear = new WearLight(opts.dyes || opts.bare ? () => float(1) : kept(h, { brim: 0.85, head: 0.8 }), smoothstep(0.75, 1, rough));
  // (a shadow is cast by a plainer body than the one it falls on: drawn in by a centimetre, it leaves no blotches there)
  // (and by three where the hair is: the plain body's is a thicker cap, and put her own silver locks in the dark)
  if (opts.caster) {
    const g = positionGeometry;
    const hair = step(1.5, g.y).mul(step(g.y, 1.735)).mul(step(length(g.xz), 0.15));
    m.castShadowPositionNode = positionLocal.sub(normalLocal.mul(hair.mul(0.022).add(0.01)));
  }
  return m;
}

// ---------------------------------------------------------------- the gangs
/** what a gang's points may be dyed with, in the order of tools/people/gang.py SLOTS */
export const DYES = ['shirt', 'trousers', 'coat', 'hat', 'accent', 'tin', 'skin'];
/** how much lighter than its dye a place may be (gang.py ROOM) */
const DYE_ROOM = 1.6;
/** a dye as it goes to the card (kept as the picture's own numbers, as the points are: a product of two such is the product of the lights) */
export const dyeOn = (hex = '808080') => [16, 8, 0].map((s) => Math.min(1, (((parseInt(hex, 16) >> s) & 255) / 255) * DYE_ROOM ** (1 / 2.4)));
const foeNodes = {};

/** One foe's material. All foes have one set of nodes between them, so the card has one program for every gang and a newcomer
 *  costs nothing to write; the colours, the blow and the edge are each foe's own. `caster`: the plain body that casts the shadow */
export function foeMaterial(dyes, caster = false) {
  const m = new WearMaterial({ side: THREE.DoubleSide });
  const h = {
    uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(3, 1.9, 1.1) }, uTint: { value: new THREE.Color(1, 1, 1) }, uOpacity: { value: 1 }, uWet: { value: 0 },
    ...keyHandles(),
  };
  for (const d of DYES) h[`dye_${d}`] = { value: new THREE.Vector3(...dyeOn(dyes[d])) };
  let first = foeNodes[caster];
  if (!first) {
    const u = {};
    for (const [k, v] of Object.entries(h)) u[k] = ofWhom(k, v.value?.clone ? v.value.clone() : v.value);
    first = foeNodes[caster] = writeWear({}, u, { caster, dyes: DYES.map((d) => u[`dye_${d}`]) });
    first.uniforms = null;
    first.faint = u.uOpacity;
  }
  for (const n of ['colorNode', 'roughnessNode', 'metalnessNode', 'specularIntensityNode', 'aoNode', 'normalNode', 'emissiveNode', 'castShadowPositionNode', 'wear']) m[n] = first[n];
  h.uOpacity.node = first.faint;
  m.uniforms = h;
  if (caster) m.crowd = DYED;
  return m;
}
const DYED = { dyes: DYES }, PLAIN = { dyes: [] };

/** The one material of all who are drawn together far off (render/crowd.ts). `rows`: ROW fours for each place, `each`: bones a
 *  body has. The sums are everybody's own; only where a person's numbers come from is different, and no hat's shade is reckoned. */
export function crowdMaterial(rows, each) {
  const all = uniformArray(rows, 'vec4');
  const place = varying(float(attribute('skinIndex', 'uvec4').x).div(each).floor()).setInterpolation('flat').add(0.5).toInt().mul(ROW);
  const a = all.element(place), b = all.element(place.add(1)), c = all.element(place.add(2));
  const m = writeWear({}, { uTint: a.xyz, uFlash: a.w, uFlashCol: vec3(3, 1.9, 1.1), uWet: b.w, uKeyDir: b.xyz, uKeyCol: c.xyz }, { bare: true });
  m.name = 'crowd';
  return m;
}
