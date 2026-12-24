// One of each thing a player has yet to meet, laid in the scene out of sight, so that its program is made in quiet moments
// (render/firsts.ts `ahead`: one of each kind, shown or not) and not in the frame that first needs it: the hands and the gun
// in them, a foe's thrown stick, Dead Eye's crosses, the stuff the story's scenes are made of. Without it the first gun drawn
// held the picture for a second and a half, and a scene's first cut for two.
//
// Each is made by whatever makes the real one, so that they are of a kind. None is ever shown.
import * as THREE from 'three';
import { flameSheets } from './fires';
import { buildCreature } from '../chars/creatures';
import { castsDynamic } from '../render/shadows';
import { foeFor, foeReady } from '../chars/folk/foe';
import type { FolkFile } from '../chars/folk/file';
import { foeMaterial, handles, wearMaterial } from '../chars/folk/mats';
import type { HumanLook } from '../chars/humanoid';
import { makeLit, thinLit } from '../render/lit';
import { handsAhead } from '../story/hands-ahead';
import { COACH } from '../story/passengers';
import { group } from '../story/props/passenger';
import { cloth, ember, fire, flame, flesh, glass, glaze, hemp, hide, metal, paper } from '../story/props/stuff';
import { Pool, shaft } from '../story/props/pool';
import { Sparks } from '../story/props/sparks';
import { Sump } from '../story/props/sump';
import { Steam } from '../story/props/steam';
import { eyeCross } from './combat';
import type { Game } from './game';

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
function* drifter(g: Game): Generator<THREE.Object3D> {
  const { root } = g.player.human;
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
function* gunman(g: Game): Generator<THREE.Object3D> {
  const { human } = g.player;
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

function* all(g: Game): Generator<THREE.Object3D | null> {
  // ---- who and what is met first
  yield* dressed(g);
  yield eyeCross();
  const bare = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  yield new THREE.Mesh(bare, new THREE.MeshBasicMaterial()); // (a stick of powder, a gob of spit: mobs.ts)
  const s = shape();
  // ---- and whoever stands between him and the lens, thinned (bodies.ts, camera.ts)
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
  if (g.cam.plants) yield* g.cam.plants.samples();
  // (the bosses' fires: fires.ts)
  yield flameSheets(1);
  // ---- the scenes' stuff
  for (const m of [flesh(), hide(), cloth(), metal(), glaze(), hemp(), glass(), ember(0xffffff, 1), flame(), fire()]) yield new THREE.Mesh(s, m);
  // (hands: src/story/props/hand.ts; and bodies made in code, chars/humanoid.ts)
  const bone = new THREE.Bone();
  const skin = shape(true);
  for (const m of [makeLit({ wrap: 0.22, rim: 0.55 }), makeLit({ wrap: 0.22, rim: 0.085, smooth: true }), flesh(), hide()]) {
    const hand = new THREE.SkinnedMesh(skin, m);
    hand.add(bone);
    hand.bind(new THREE.Skeleton([bone]));
    yield hand;
  }
  const page = document.createElement('canvas');
  page.width = page.height = 4;
  page.getContext('2d')!.fillRect(0, 0, 4, 4);
  const sheet = new THREE.CanvasTexture(page);
  sheet.colorSpace = THREE.NoColorSpace;
  sheet.anisotropy = 8;
  yield new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), paper(sheet));
  yield new THREE.Mesh(bare, hemp()); // (slow match has no paint of its own)
  yield group([COACH[0]!], [{ at: new THREE.Vector3(), yaw: 0, seat: 0 }]); // (the Underhalt's people)
  // panes, shade on a floor, foam, drops
  const clear = { vertexColors: true, transparent: true, depthWrite: false };
  yield new THREE.Mesh(s, new THREE.MeshBasicMaterial(clear));
  yield new THREE.Mesh(s, new THREE.MeshBasicMaterial({ ...clear, fog: false, side: THREE.DoubleSide }));
  const sheer = new THREE.MeshBasicMaterial({ ...clear, side: THREE.DoubleSide });
  sheer.forceSinglePass = true;
  yield new THREE.Mesh(s, sheer);
  yield new THREE.InstancedMesh(s, new THREE.MeshBasicMaterial(clear), 1);
  yield new THREE.InstancedMesh(bare, new THREE.MeshBasicMaterial({ transparent: true }), 1);
  yield new THREE.InstancedMesh(bare, new THREE.MeshBasicMaterial(), 1);
  yield new THREE.InstancedMesh(s, new THREE.MeshBasicMaterial({ vertexColors: true }), 1); // (tongues of fire: fires.ts)
  const wall = new THREE.Mesh(s);
  yield new Sump(wall).mesh;
  yield wall;
  yield new Sparks().mesh;
  yield new Steam().mesh;
  yield new Pool(1).mesh;
  yield shaft(1, 1, 1, [1, 1, 1]);
  // (the one foe with a hide of his own)
  yield buildCreature('boss_old_thunder')!.root;
  // ---- one of a gang and a townsman, whenever their files are in
  const late = new Set([
    () => (foeReady('tin_gunhand') ? foeFor('tin_gunhand', {} as HumanLook, 1)?.root : undefined),
    () => g.rpg.npcs.list.find((n) => n.human && 'file' in n.human)?.human?.root,
  ]);
  while (late.size) {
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

/**
 * Call before the first picture: what a player may need at once is made with everything else behind the title: the drifter himself, the hands with a gun
 * in them, a man of the Tin Hand, a beast (the mare is of a kind with it). They lie far under the ground, and the first picture alone has them in it.
 */
export function layFirst(g: Game): THREE.Group {
  const lot = new THREE.Group();
  lot.name = 'samples';
  lot.position.y = -400;
  try {
    // (every painted letter in the world is on one page of 33 MB, sent to the chip when the first is seen)
    const signs = g.gfx.scene.getObjectByName('prints') as THREE.Mesh | undefined;
    if (signs) lot.add(Object.assign(bit(signs), { renderOrder: 1 }));
    const hands = g.combat.handSample();
    lot.add(hands, together(bothWays(hands)), together(drifter(g)));
    const men = together(gunman(g));
    lot.add(men, together(thin(men)));
    const beast = buildCreature('coyote')!.root;
    lot.add(beast, together(thin(beast)));
    // (and a body made in code, which is seen from outside only: the same words, but a program to itself)
    const skin = beast.getObjectsByProperty('isSkinnedMesh', true)[0] as THREE.SkinnedMesh;
    const coded = new THREE.SkinnedMesh(skin.geometry, makeLit({ wrap: 0.22, rim: 0.55 }));
    coded.bind(skin.skeleton, skin.bindMatrix);
    lot.add(coded, together(thin(coded)));
  } catch (e) {
    console.warn('samples:', e);
  }
  lot.traverse((o) => {
    o.visible = o.receiveShadow = true;
    o.frustumCulled = false;
    o.castShadow = true;
    o.layers.set(0);
  });
  castsDynamic(lot); // (what casts has a program for that too)
  g.gfx.scene.add(lot);
  return lot;
}

/** Call once the first picture is out: the rest, one at a time. */
export function laySamples(g: Game, lot: THREE.Group): void {
  lot.visible = false;
  const each = all(g);
  const next = () => {
    let end = true;
    let wait = EVERY;
    try {
      const r = each.next();
      if (r.value) lot.add(r.value, ...bothWays(r.value));
      else {
        wait = 1000;
        lot.userData.all = true; // (for docs/v3/checks/arrivals.mjs)
      }
      end = !!r.done;
    } catch (e) {
      console.warn('samples:', e);
    }
    if (!end) setTimeout(next, wait);
  };
  setTimeout(next, FIRST);
  handsAhead(g.state.getFlag('drifter'), (id) => g.story.seen(id));
}
