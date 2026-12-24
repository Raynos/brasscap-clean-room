// One of each thing a player has yet to meet, laid in the scene out of sight, so that its program is made in quiet moments
// (render/firsts.ts `ahead`: one of each kind, shown or not) and not in the frame that first needs it: the hands and the gun
// in them, a foe's thrown stick, Dead Eye's crosses, the stuff the story's scenes are made of. Without it the first gun drawn
// held the picture for a second and a half, and a scene's first cut for two.
//
// Each is made by whatever makes the real one, so that they are of a kind. None is ever shown.
import * as THREE from 'three';
import { flameSheets } from './fires';
import { bus } from '../core/events';
import { firsts } from '../render/firsts';
import { castsDynamic } from '../render/shadows';
import { foeFor, foeReady } from '../chars/folk/foe';
import type { FolkFile } from '../chars/folk/file';
import { foeMaterial, handles, wearMaterial } from '../chars/folk/mats';
import type { Humanoid, HumanLook } from '../chars/humanoid';
import { makeLit, thinLit } from '../render/lit';
import { handsAhead } from '../story/hands-ahead';
import { COACH } from '../story/passengers';
import { group } from '../story/props/passenger';
import { keep, taken } from '../story/props/kept';
import { Lantern } from '../story/props/lamp';
import { iris, LIDS, LodeEye } from '../story/props/lode';
import { maul, shovel } from '../story/sets/bess';
import { boiler, cord } from '../story/sets/cab';
import { silver } from '../story/sets/wakes';
import { cloth, ember, fire, flame, flesh, glass, glaze, hemp, hide, metal, paper } from '../story/props/stuff';
import { bellPool, bellShaft } from '../story/sets/bell';
import { Sparks } from '../story/props/sparks';
import { Sump } from '../story/props/sump';
import { Steam } from '../story/props/steam';
import { eyeCross, handSample } from './combat';
import type { Game } from './game';
import { wild, wildHere } from './mobs/wild';

/** The first after the first picture, and then one at a time, ms. */
const FIRST = 400;
const EVERY = 120;

/** What `forge` and `MeshBuilder` give a shape: points, normals, a colour with its gloss, a place on the picture. */
function shape(skinned = false): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position!.count * 4).fill(0.5), 4));
  const n = g.attributes.position!.count * 4;
  if (skinned) {
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Float32Array.from({ length: n }, (_, i) => (i % 4 ? 0 : 1)), 4));
  }
  return g;
}

const together = (some: Iterable<THREE.Object3D>): THREE.Group => {
  const g = new THREE.Group();
  for (const o of some) g.add(o);
  return g;
};

/** One triangle of a thing. */
function bit(o: THREE.Mesh): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(o.geometry.attributes) as [string, THREE.BufferAttribute][]) g.setAttribute(k, new THREE.BufferAttribute(a.array.slice(0, 3 * a.itemSize), a.itemSize, a.normalized));
  g.setIndex([0, 1, 2]);
  return new THREE.Mesh(g, o.material);
}

/** Small things of one stuff are drawn together, a large one by itself (render/bunch.ts), and those are two programs: a bit of each stuff,
 *  drawn both ways. (What has a place in the order is drawn by itself.) */
export function* bothWays(root: THREE.Object3D): Generator<THREE.Object3D> {
  const done = new Set<string>();
  for (const o of root.getObjectsByProperty('isMesh', true) as THREE.Mesh[]) {
    const m = o.material as THREE.Material & { isMeshStandardNodeMaterial?: boolean };
    if ((o as Partial<THREE.SkinnedMesh>).isSkinnedMesh || (o as Partial<THREE.InstancedMesh>).isInstancedMesh || !m.isMeshStandardNodeMaterial || !o.geometry.attributes.position?.array.length) continue;
    const k = `${m.id} ${Object.keys(o.geometry.attributes).join()}`;
    if (done.has(k)) continue;
    done.add(k);
    yield bit(o);
    yield Object.assign(bit(o), { renderOrder: 1 });
  }
}

/** Its bodies as they are drawn when the lens is at their back. */
function* thin(root: THREE.Object3D): Generator<THREE.Object3D> {
  const done = new Set<THREE.Material>();
  for (const m of root.getObjectsByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh[]) {
    const from = m.material as THREE.ShaderMaterial;
    if (Array.isArray(from) || done.has(from) || !(from as { isNodeMaterial?: boolean }).isNodeMaterial || !from.uniforms?.uOpacity) continue;
    done.add(from);
    const mat = from.clone();
    // (three copies what it knows of: how a people's cloth, skin and hair take the light is their own, chars/folk/mats.ts)
    for (const [k, v] of Object.entries(from)) if ((mat as unknown as Record<string, unknown>)[k] === undefined) (mat as unknown as Record<string, unknown>)[k] = v;
    mat.uniforms = from.uniforms;
    thinLit(mat, true);
    const one = new THREE.SkinnedMesh(m.geometry, mat);
    one.bind(m.skeleton, m.bindMatrix);
    yield one;
  }
}

/** What a body carries that is no body itself, the iron in the holster and on the back, as it is while its owner fades. */
export function fadedThings(root: THREE.Object3D): THREE.Group {
  const out = new THREE.Group();
  const done = new Set<THREE.Material>();
  for (const o of root.getObjectsByProperty('isMesh', true) as THREE.Mesh[]) {
    const from = o.material as THREE.ShaderMaterial;
    if ((o as Partial<THREE.SkinnedMesh>).isSkinnedMesh || Array.isArray(from) || done.has(from) || !(from as { isNodeMaterial?: boolean }).isNodeMaterial || !from.uniforms?.uOpacity) continue;
    done.add(from);
    const mat = from.clone();
    mat.uniforms = from.uniforms;
    thinLit(mat, true);
    out.add(new THREE.Mesh(o.geometry, mat));
  }
  return out;
}

/** The drifter, piece by piece, as he is seen from behind and as he fades when the lens comes close: with the lens at his eyes he is
 *  out of the picture, and calling the mare, which puts it behind him, asked for all of him in one frame. */
function* drifter(human: Humanoid): Generator<THREE.Object3D> {
  const { root } = human;
  const done = new Set<THREE.Material>();
  for (const m of root.getObjectsByProperty('isMesh', true) as THREE.SkinnedMesh[]) {
    const mat = m.material as THREE.Material;
    if (Array.isArray(mat) || done.has(mat)) continue;
    done.add(mat);
    const one = m.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, mat) : new THREE.Mesh(m.geometry, mat);
    if (m.isSkinnedMesh) (one as THREE.SkinnedMesh).bind(m.skeleton, m.bindMatrix);
    yield one;
  }
  yield* thin(root);
  yield* bothWays(root);
  yield* bothWays(fadedThings(root));
}

/** A gunman of the Tin Hand, before their file is in: their cloth, on the drifter's shape (all gangs have one set of programs). */
function* gunman(human: Humanoid): Generator<THREE.Object3D> {
  if (!('file' in human)) return;
  for (const [level, caster] of [['mid.wear', false], ['far.all', true]] as const) {
    const like = human.root.getObjectByName(`${(human.file as FolkFile).info.name}.${level}`) as THREE.SkinnedMesh | undefined;
    if (!like) continue;
    const one = new THREE.SkinnedMesh(like.geometry, foeMaterial({}, caster) as unknown as THREE.Material);
    one.bind(like.skeleton, like.bindMatrix);
    yield one;
  }
}

/** The town's printed cotton and gold braid are programs of their own (chars/folk/mats.ts): on the drifter's shape. */
function* dressed(g: Game): Generator<THREE.Object3D> {
  const { human } = g.player;
  if (!('file' in human)) return;
  const { info } = human.file as FolkFile;
  for (const own of [{ print: [1, 1, 1] }, { braid: [1, 1, 1] }])
    for (const [level, caster] of [['far.all', true], ['mid.wear', false]] as const) {
      const like = human.root.getObjectByName(`${info.name}.${level}`) as THREE.SkinnedMesh | undefined;
      if (!like) continue;
      const them = { ...info, print: undefined, braid: undefined, ...own };
      const one = new THREE.SkinnedMesh(like.geometry, wearMaterial({ info: them }, handles(them), { caster }));
      one.bind(like.skeleton, like.bindMatrix);
      yield one;
    }
}

/** Who and what is met first. */
function* early(g: Game): Generator<THREE.Object3D | null> {
  yield* dressed(g);
  yield eyeCross();
  yield new THREE.Mesh(bare(), new THREE.MeshBasicMaterial()); // (a stick of powder, a gob of spit: mobs.ts)
  const s = shape();
  // ---- built things that come and go: a rope, a bag, a bell, a cask
  for (const o of [{ rim: 0.5, side: THREE.DoubleSide }, { rim: 0.5 }, {}, { side: THREE.DoubleSide }]) yield new THREE.Mesh(s, makeLit(o));
  yield new THREE.InstancedMesh(s, makeLit({}), 1);
  // (Old Thunder's stones: thunder.ts)
  const stone = shape();
  stone.deleteAttribute('uv');
  stone.setAttribute('grain', new THREE.BufferAttribute(new Int8Array(stone.attributes.position!.count * 4).fill(-127), 4, true));
  const tooth = new THREE.InstancedMesh(stone, makeLit({ rim: 0.25, grain: true }), 1);
  tooth.castShadow = tooth.receiveShadow = true;
  yield tooth;
  yield flameSheets(1); // (the bosses' fires: fires.ts)
  if (g.cam.plants) yield* g.cam.plants.samples();
  // (one of a gang and a townsman, whenever their files are in)
  const late = new Set([
    () => (foeReady('tin_gunhand') ? foeFor('tin_gunhand', {} as HumanLook, 1)?.root : undefined),
    () => g.rpg.npcs.list.find((n) => n.human && 'file' in n.human)?.human?.root,
  ]);
  // (and the beasts, whose code a first ride waits for: the one foe with a hide of his own among them)
  let beasts = false;
  while (late.size || !beasts) {
    if (!beasts && wildHere()) {
      beasts = true;
      yield wild('samples').creature('boss_old_thunder', 1)!.root;
      if (!g.gfx.scene.getObjectByName('sample beast')) yield* beast();
    }
    for (const of of late) {
      const root = of();
      if (!root) continue;
      late.delete(of);
      if (!root.parent) yield root;
      yield* thin(root);
    }
    yield null;
  }
}

/** A beast, and a body made in code, which is seen from outside only: the same words, but a program to itself. Each also as it fades. */
function* beast(): Generator<THREE.Object3D> {
  const { root } = wild('samples').creature('coyote', 1)!;
  root.name = 'sample beast';
  yield root;
  yield together(thin(root));
  const skin = root.getObjectsByProperty('isSkinnedMesh', true)[0] as THREE.SkinnedMesh;
  const coded = new THREE.SkinnedMesh(skin.geometry, makeLit({ wrap: 0.22, rim: 0.55 }));
  coded.bind(skin.skeleton, skin.bindMatrix);
  yield coded;
  yield together(thin(coded));
}

const bare = (): THREE.BufferGeometry => new THREE.BoxGeometry(0.1, 0.1, 0.1);
const of = (m: THREE.Material) => () => [new THREE.Mesh(shape(), m)];
/** A hand (src/story/props/hand.ts), or a body made in code (chars/humanoid.ts). */
const skinned = (m: THREE.Material, smooth = false) => () => {
  const bone = new THREE.Bone();
  const g = shape(true);
  // (as sculpted: with no place on any picture, and a faceted one with no normals)
  g.deleteAttribute('uv');
  if (!smooth) g.deleteAttribute('normal');
  const one = new THREE.SkinnedMesh(g, m);
  one.add(bone);
  one.bind(new THREE.Skeleton([bone]));
  return [one];
};
const CLEAR = { vertexColors: true, transparent: true, depthWrite: false };

/** What the story's scenes are made of. None of it is met in open play. */
const STUFF = {
  flesh: () => of(flesh())(),
  hide: () => of(hide())(),
  cloth: () => of(cloth())(),
  metal: () => of(metal())(),
  glaze: () => of(glaze())(),
  hemp: () => of(hemp())(),
  glass: () => of(glass())(),
  ember: () => of(ember(0xffffff, 1))(),
  flame: () => of(flame())(),
  fire: () => of(fire())(),
  hand: () => skinned(flesh(), true)(),
  glove: () => skinned(hide(), true)(),
  body: () => skinned(makeLit({ wrap: 0.22, rim: 0.55 }))(),
  skin: () => skinned(makeLit({ wrap: 0.22, rim: 0.085, smooth: true }), true)(),
  paper: () => {
    const page = document.createElement('canvas');
    page.width = page.height = 4;
    page.getContext('2d')!.fillRect(0, 0, 4, 4);
    const sheet = new THREE.CanvasTexture(page);
    sheet.colorSpace = THREE.NoColorSpace;
    sheet.anisotropy = 8;
    return [new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), paper(sheet))];
  },
  /** (slow match has no paint of its own) */
  match: () => [new THREE.Mesh(bare(), hemp())],
  /** the Underhalt's people */
  passenger: () => [group([COACH[0]!], [{ at: new THREE.Vector3(), yaw: 0, seat: 0 }])],
  /** the red throat of a firebox */
  throat: () => [new THREE.Mesh(bare(), new THREE.MeshBasicMaterial({ side: THREE.BackSide }))],
  pane: () => of(new THREE.MeshBasicMaterial(CLEAR))(),
  /** the shade on a coach's floor */
  shade: () => of(new THREE.MeshBasicMaterial({ ...CLEAR, fog: false, side: THREE.DoubleSide }))(),
  surge: () => of(Object.assign(new THREE.MeshBasicMaterial({ ...CLEAR, side: THREE.DoubleSide }), { forceSinglePass: true }))(),
  foam: () => [new THREE.InstancedMesh(shape(), new THREE.MeshBasicMaterial(CLEAR), 1)],
  windows: () => [new THREE.InstancedMesh(bare(), new THREE.MeshBasicMaterial({ transparent: true }), 1)],
  drops: () => [new THREE.InstancedMesh(bare(), new THREE.MeshBasicMaterial(), 1)],
  sump: () => {
    const wall = new THREE.Mesh(shape());
    return [new Sump(wall).mesh, wall];
  },
  sparks: () => keep('sparks', () => new Sparks()),
  steam: () => keep('steam', () => new Steam()),
  pool: () => keep('pool', bellPool),
  shaft: () => keep('shaft', bellShaft),
  // ---- and what takes long to shape, the very piece that the scene puts up (story/props/kept.ts)
  lantern: () => [new Lantern().root],
  iris: () => keep('iris', iris),
  lid0: () => keep('lid0', LIDS[0]),
  lid1: () => keep('lid1', LIDS[1]),
  eye: () => keep('eye', () => new LodeEye()),
  silver: () => keep('silver', silver),
  boiler: () => keep('boiler', boiler),
  cord: () => keep('cord', cord),
  shovel: () => keep('shovel', shovel),
  maul: () => keep('maul', maul),
} satisfies Record<string, () => THREE.Object3D[]>;
type Stuff = keyof typeof STUFF;

const CAST: Stuff[] = ['body', 'skin'];
const HANDS: Stuff[] = ['hand', 'glove', 'cloth'];
const CAB: Stuff[] = ['boiler', 'cord', 'metal', 'glaze', 'fire', 'throat', 'hemp', ...HANDS];
const LAMP: Stuff[] = ['lantern', 'metal', 'glass', 'flame'];

/** Each scene: its quest, the steps it can begin in, and what its set (src/story/sets) is made of. */
export const NEEDS: Readonly<Record<string, readonly [quest: string, from: number, to: number, of: readonly Stuff[]]>> = {
  hand: ['mq01', 0, 0, [...CAB, ...CAST, 'steam']],
  river: ['mq01', 0, 1, [...CAB, ...CAST, ...LAMP, 'steam', 'shade']],
  lift: ['mq01', 2, 2, [...CAST, 'steam']],
  hat: ['mq01', 5, 5, CAST],
  rim: ['mq02', 5, 5, ['cloth', 'glaze', 'metal', 'paper']],
  dollar: ['mq04', 1, 1, [...CAST, 'cloth', 'glaze', 'metal', 'paper', 'pane', 'steam']],
  deacon: ['mq05', 4, 5, ['hide', 'glove']],
  ledger: ['mq05', 7, 7, [...HANDS, 'hide', 'metal', 'paper', 'pool', 'shaft']],
  daylight: ['mq06', 1, 1, CAST],
  bess: ['mq08', 3, 3, [...CAB, 'shovel', 'maul', 'ember', 'sparks']],
  cord: ['mq08', 6, 6, [...CAB, 'steam', 'shade']],
  hobb: ['mq09', 3, 3, ['ember', 'sparks', 'steam', 'glaze', 'hemp', 'match', 'hide', 'metal']],
  knock: ['mq10', 1, 2, HANDS],
  scales: ['mq11', 5, 5, [...LAMP, 'sump', 'drops']],
  crowe: ['mq12', 7, 7, ['flesh', 'glass', 'metal', 'pane', 'steam']],
  wakes: ['mq12', 10, 10, ['iris', 'lid0', 'lid1', 'eye', 'silver', ...LAMP, ...HANDS, 'glaze', 'body']],
  aboard: ['mq13', 2, 2, [...LAMP, 'passenger']],
  rises: ['mq13', 4, 4, ['surge', 'foam', 'windows']],
  falls: ['mq13', 5, 5, ['surge', 'foam', 'windows']],
  count: ['mq13', 5, 5, [...HANDS, 'passenger', ...CAST, 'hide', 'glaze', 'metal', 'paper', 'steam', 'shade']],
};

/** Told of sooner than two steps before, by so many: from Crowe dead to the scene that follows is half a minute, and `wakes` takes a phone longer. */
const SOONER: Readonly<Record<string, number>> = { wakes: 5 };

/** The scenes to be ready for, with this quest at this step (-1: not under way): what begins in it, or in the next two. */
export function scenesDue(step: (quest: string) => number, seen: (id: string) => boolean): string[] {
  return Object.keys(NEEDS).filter((id) => {
    const [quest, from, to] = NEEDS[id]!;
    const at = step(quest);
    return at >= 0 && at >= from - (SOONER[id] ?? 2) && at <= to && !seen(id);
  });
}

/**
 * Call before the first picture: what a player may need at once is made with everything else behind the title: the drifter himself, the hands with a gun
 * in them, a man of the Tin Hand, a beast (the mare is of a kind with it). They lie far under the ground, and the first picture alone has them in it.
 */
export function layFirst(g: Game): THREE.Group {
  // (a first ride has had the drifter and the men laid out already, while the rest was on its way: game.ts)
  const lot = g.bodies ?? layBodies(g.player.human);
  try {
    // (every painted letter in the world is on one page of 33 MB, sent to the chip when the first is seen)
    const signs = g.gfx.scene.getObjectByName('prints') as THREE.Mesh | undefined;
    if (signs) lot.add(Object.assign(bit(signs), { renderOrder: 1 }));
    // (on a first ride they come after it, with the country)
    if (wildHere()) lot.add(...beast());
  } catch (e) {
    console.warn('samples:', e);
  }
  unseen(lot);
  g.gfx.scene.add(lot);
  return lot;
}

/** The part of it that needs nothing but the drifter's own body. */
export function layBodies(human: Humanoid): THREE.Group {
  const lot = new THREE.Group();
  lot.name = 'samples';
  lot.position.y = -400;
  try {
    const hands = handSample(human);
    lot.add(hands, together(bothWays(hands)), together(drifter(human)));
    const men = together(gunman(human));
    lot.add(men, together(thin(men)));
  } catch (e) {
    console.warn('samples:', e);
  }
  unseen(lot);
  return lot;
}

/** Drawn as what they stand for is, whatever they are cut from. */
function unseen(lot: THREE.Group): void {
  lot.traverse((o) => {
    o.visible = o.receiveShadow = true;
    o.frustumCulled = false;
    o.castShadow = true;
    o.layers.set(0);
  });
  castsDynamic(lot); // (what casts has a program for that too)
}

/** What the scenes need, as the story asks for it. */
export interface Samples {
  /** All that a scene is made of can be drawn without holding a frame. */
  ready(id: string): boolean;
  /** Behind black: make what is missing, for about `ms`. True once nothing is. */
  hasten(id: string, ms: number): boolean;
  /** Behind black: all that a scene has put up, in every one of its places, made ready to be drawn, for about `ms`. True once it is. */
  show(some: readonly THREE.Object3D[], ms: number): boolean;
}

/**
 * Call once the first picture is out: the rest, one at a time. What a scene is made of is laid when the step before it begins, or a
 * save is loaded there; it is made in moments that can spare it (render/firsts.ts, `later`), and what is still missing when the
 * scene is asked for is made behind black (src/story/story.ts `play`). Nobody pays in the first quest for the eleventh.
 */
export function laySamples(g: Game, lot: THREE.Group): Samples {
  lot.visible = false;
  const each = early(g);
  let met = false;
  const laid = new Map<Stuff, THREE.Object3D[]>();
  const due: Stuff[] = [];
  const put = (some: THREE.Object3D[], later = false): THREE.Object3D[] => {
    const all = some.flatMap((o) => [o, ...bothWays(o)]);
    if (later) for (const o of all) o.userData.later = true;
    lot.add(...all);
    return all;
  };
  const lay = (k: Stuff): THREE.Object3D[] => {
    let all = laid.get(k);
    if (all) return all;
    laid.set(k, (all = []));
    try {
      // (each mesh of it, whatever it hangs on: a scene is ready when all of them are)
      for (const o of put(STUFF[k](), true)) all.push(...(o.getObjectsByProperty('isMesh', true) as THREE.Mesh[]).filter((m) => (m.material as THREE.Material).visible));
    } catch (e) {
      console.warn('samples:', e);
    }
    return all;
  };
  // (for docs/v3/checks/arrivals.mjs: all is in but those whose files are still to come)
  const tell = () => (lot.userData.all = met && !due.length);
  let timer = 0;
  const next = () => {
    timer = 0;
    let wait = EVERY;
    const k = due.shift();
    if (k) lay(k);
    else {
      let end = true;
      try {
        const r = each.next();
        end = !!r.done;
        if (r.value) put([r.value]);
        else {
          met = true;
          wait = 1000;
        }
      } catch (e) {
        console.warn('samples:', e);
        met = true;
      }
      if (end) wait = 0;
    }
    tell();
    if (wait) timer = window.setTimeout(next, wait);
  };
  const ask = () => {
    for (const id of scenesDue((q) => g.story.step(q), (id) => g.story.seen(id)))
      for (const k of NEEDS[id]![3]) {
        if (taken(k)) laid.delete(k);
        if (!laid.has(k) && !due.includes(k)) due.push(k);
      }
    tell();
    if (!due.length) return;
    clearTimeout(timer);
    timer = window.setTimeout(next, EVERY);
  };
  bus.on('quest:accepted', ask);
  bus.on('quest:objective', ask);
  ask();
  clearTimeout(timer);
  timer = window.setTimeout(next, FIRST);
  handsAhead(g.state.getFlag('drifter'), (id) => g.story.seen(id));

  const of = (id: string) => NEEDS[id]?.[3] ?? [];
  // (what a scene has taken up meanwhile is drawn when it is made)
  const lies = (o: THREE.Object3D | null): boolean => {
    for (; o; o = o.parent) if (o === lot) return true;
    return false;
  };
  const ready = (id: string): boolean => {
    const f = firsts();
    return !f || of(id).every((k) => laid.get(k)?.every((o) => !lies(o) || f.ready(o)));
  };
  return {
    ready,
    show: (some, ms) => firsts()?.prime(some, ms) ?? true,
    hasten(id, ms) {
      const f = firsts();
      if (!f) return true;
      f.first(of(id).flatMap(lay));
      const t0 = performance.now();
      while (!ready(id) && f.ahead(ms) > 0 && performance.now() - t0 < ms);
      return ready(id);
    },
  };
}
