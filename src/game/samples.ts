// One of each thing a player has yet to meet, laid in the scene out of sight, so that its program is made in quiet moments
// (render/firsts.ts `ahead`: one of each kind, shown or not) and not in the frame that first needs it: the hands and the gun
// in them, a foe's thrown stick, Dead Eye's crosses, the stuff the story's scenes are made of. Without it the first gun drawn
// held the picture for a second and a half, and a scene's first cut for two.
//
// Each is made by whatever makes the real one, so that they are of a kind. None is ever shown.
import * as THREE from 'three';
import { buildCreature } from '../chars/creatures';
import { foeFor, foeReady } from '../chars/folk/foe';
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
const FIRST = 1500;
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

/** Its bodies as they are drawn when the lens is at their back. */
function* thin(root: THREE.Object3D): Generator<THREE.Object3D> {
  const done = new Set<THREE.Material>();
  for (const m of root.getObjectsByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh[]) {
    const from = m.material as THREE.ShaderMaterial;
    if (Array.isArray(from) || done.has(from) || !(from as { isNodeMaterial?: boolean }).isNodeMaterial || !from.uniforms?.uOpacity) continue;
    done.add(from);
    const mat = from.clone();
    mat.uniforms = from.uniforms;
    thinLit(mat, true);
    const one = new THREE.SkinnedMesh(m.geometry, mat);
    one.bind(m.skeleton, m.bindMatrix);
    yield one;
  }
}

function* all(g: Game): Generator<THREE.Object3D | null> {
  // ---- what the player draws, throws and is thrown
  yield g.combat.handSample();
  yield eyeCross();
  const bare = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  yield new THREE.Mesh(bare, new THREE.MeshBasicMaterial()); // (a stick of powder, a gob of spit: mobs.ts)
  const s = shape();
  const beast = buildCreature('coyote')!;
  yield beast.root;
  // ---- and whoever stands between him and the lens, thinned (bodies.ts, camera.ts)
  yield* thin(g.player.human.root);
  yield* thin(beast.root);
  // ---- built things that come and go: a rope, a bag, a bell, a cask
  for (const o of [{ rim: 0.5, side: THREE.DoubleSide }, { rim: 0.5 }, {}, { side: THREE.DoubleSide }]) yield new THREE.Mesh(s, makeLit(o));
  yield new THREE.InstancedMesh(s, makeLit({}), 1);
  if (g.cam.plants) yield* g.cam.plants.samples();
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

/** Call once the first picture is out. */
export function laySamples(g: Game): void {
  const lot = new THREE.Group();
  lot.name = 'samples';
  lot.visible = false;
  g.gfx.scene.add(lot);
  const each = all(g);
  const next = () => {
    let end = true;
    let wait = EVERY;
    try {
      const r = each.next();
      if (r.value) lot.add(r.value);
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
