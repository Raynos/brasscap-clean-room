import * as THREE from 'three';
import { MeshBuilder } from '../chars/build';
import { buildHat } from '../chars/hats';
import { B, buildHumanoid, HEAD_SCALE, type HatStyle, type HumanLook, type Humanoid } from '../chars/humanoid';
import { buildWeapon, weaponMaterial } from '../chars/weapons';
import { getDef, getGear } from '../game/data';
import { coatOn, LONG_COAT } from '../game/data/wants';
import type { SaveData } from '../game/defs';
import { fittedGun, fittings } from '../game/extras/fittings';
import type { EquipSlot } from '../game/rules/inventory';
import { gearLook, trialSlots, type GearLook } from './gear-look';

type Dresser = Humanoid & {
  dressPreview?(copy: THREE.Group, pieces: GearLook): void | (() => void);
};
type Resource = { dispose(): void };

/** The existing wardrobe stands in until the detailed body has a dresser.
 * Keep the original drifter's clothes for the starting outfit. */
function wardrobe(base: HumanLook, slots: GearLook): HumanLook {
  const pieces = {
    hat: getGear(slots.hat ?? '')?.look,
    coat: getGear(slots.coat ?? '')?.look,
    boots: getGear(slots.boots ?? '')?.look,
  };
  const look = { ...base };
  if (slots.hat !== 'hat_trail_stetson') {
    look.hat = (pieces.hat?.slice(4) ?? 'none') as HatStyle;
    look.hatCol = slots.hat === 'hat_silverbelly' ? 0xe6d3a4 : look.hat === 'sombrero' ? 0xc6904c
      : look.hat === 'cavalry' ? 0x404962 : look.hat === 'stetson' ? 0x603c21 : 0x332720;
    look.hatBand = slots.hat === 'hat_cattle_baron' ? 0xdba538 : 0x943424;
  }
  if (slots.coat !== 'coat_homespun_vest') {
    look.tin = pieces.coat === 'coat_tinplate' ? 1 : 0;
    look.coat = pieces.coat === 'coat_cavalry' ? 'cavalry' : pieces.coat === 'coat_poncho' ? 'poncho'
      : pieces.coat === 'coat_vest' ? 'vest' : pieces.coat === 'coat_miner' || pieces.coat === 'coat_duster' ? 'duster' : 'none';
    look.coatCol = slots.coat === 'coat_silver_serape' ? 0x667878 : slots.coat === 'coat_canvas_duster' ? 0xca975c
      : slots.coat === 'coat_oilskin' ? 0xa97828 : slots.coat === 'coat_drover' ? 0x734937
      : look.coat === 'cavalry' ? 0x273b64 : look.coat === 'poncho' ? 0x992c26 : look.coat === 'vest' ? 0x692039 : 0x29231e;
    look.coatTrim = 0xdbb461;
    look.tinCol = slots.coat === 'coat_boiler_plate' ? 0x343a3a : 0x838984;
  }
  if (slots.boots !== 'boots_cracked') {
    look.tucked = !!pieces.boots;
    look.spurs = pieces.boots === 'boots_spurs';
    look.boots = look.spurs ? 0x8d4f23 : slots.boots === 'boots_tracker' ? 0x755038 : 0x231b1a;
  }
  return look;
}

// Both bodies share the same rest bones. Only change indices on geometry
// owned by this preview. Never cut into the mesh being drawn in the world.
function keepTriangles(geo: THREE.BufferGeometry, keep: (bone: number) => boolean) {
  const skin = geo.getAttribute('skinIndex'), index = geo.index!;
  const out: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    if (keep(skin.getX(a))) out.push(a, index.getX(i + 1), index.getX(i + 2));
  }
  geo.setIndex(out);
}

function standIn(model: Humanoid, copy: THREE.Group, slots: GearLook, owned: Resource[]) {
  const hat = slots.hat !== 'hat_trail_stetson';
  const clothes = slots.coat !== 'coat_homespun_vest' || slots.boots !== 'boots_cracked';
  if (!hat && !clothes) return;
  const look = wardrobe(model.look, slots);
  const skins = copy.children.filter((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh && o.visible);
  const wear = skins.find(o => o.name.endsWith('.wear'));
  const skin = wear ?? skins[0];
  if (!skin) return;
  function add(geometry: THREE.BufferGeometry, material: THREE.Material) {
    owned.push(geometry);
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.bind(skin.skeleton, skin.bindMatrix);
    mesh.frustumCulled = false;
    copy.add(mesh);
  }

  if (wear) {
    // The detailed face, hair and hands are separate pieces. Keep them
    // throughout, including while changing from one hat to another.
    if (hat && clothes) wear.visible = false;
    else {
      wear.geometry = wear.geometry.clone();
      owned.push(wear.geometry);
      keepTriangles(wear.geometry, bone => (bone === B.head) !== hat);
    }
    if (hat && look.hat !== 'none') {
      const m = new MeshBuilder();
      m.push().translate(0, 1.6, 0).scale(HEAD_SCALE).translate(0, -1.6, 0);
      buildHat(m, look);
      m.pop();
      add(m.geometry({ skinned: true }), weaponMaterial());
    }
    if (!clothes) return;
    look.hat = 'none';
  } else skin.visible = false;

  const kit = buildHumanoid(look);
  kit.rig.skeleton.dispose();
  const geo = kit.mesh.geometry;
  if (wear) keepTriangles(geo, bone => bone !== B.head && bone !== B.handL && bone !== B.handR);
  owned.push(kit.material);
  add(geo, kit.material);
}

function pendant(id: string, chest: THREE.Bone, owned: Resource[]) {
  const m = new MeshBuilder();
  const brass = id.endsWith('watch_fob') ? 0xcac3ab : 0xf7b940;
  for (const side of [-1, 1]) {
    m.push().rotate(0, 0, side * .49);
    m.cyl(0, 0, .21, 0, .004, .004, 5, 0x56331c);
    m.pop();
  }
  if (id.endsWith('nail') || id.endsWith('spike')) {
    m.cyl(0, -.1, 0, 0, .002, .012, 5, brass, .8);
    m.box(0, 0, 0, .035, .012, .02, brass, .8);
  } else if (id.endsWith('tooth') || id.endsWith('feather')) {
    m.cyl(0, -.105, -.01, 0, .001, .025, 6, id.endsWith('tooth') ? 0xffedc6 : 0xf4c41e);
    m.cyl(0, -.015, 0, 0, .025, .019, 7, brass, .8);
  } else if (id.endsWith('rattle')) {
    for (let i = 0; i < 6; ++i) m.cyl(0, -.015 * (i + 1), -.015 * i, 0, .018 - i * .002, .021 - i * .002, 8, brass, .5);
  } else {
    m.push().translate(0, -.036, 0).rotate(Math.PI / 2, 0, 0);
    m.cyl(0, -.007, .007, 0, .037, .035, 12, brass, .85);
    m.cyl(0, .007, .01, 0, .026, .023, 10, id.endsWith('heart') ? 0xa72e29 : 0xb17830, .6);
    m.pop();
  }
  const mesh = new THREE.Mesh(m.geometry(), weaponMaterial());
  mesh.position.set(0, .041, .202);
  owned.push(mesh.geometry);
  chest.add(mesh);
}

/** Dress only the copy. The returned release owns just the extra pieces,
 * never the shared weapon material, world geometry or the rider's skins. */
export function dressPortrait(model: Dresser, copy: THREE.Group, bones: Record<string, THREE.Bone>,
  save: Pick<SaveData, 'equipped' | 'flags'>, slot?: EquipSlot, id?: string) {
  const owned: Resource[] = [];
  const slots = slot && id ? trialSlots(save.equipped, slot, id) : save.equipped;
  const pieces = gearLook(slots);
  // (the coat made to measure goes over any other, but not over one that is being tried on)
  if (slot !== 'coat' && coatOn(save.flags)) pieces.coat = LONG_COAT;
  const d = id && slot && slots[slot] === id ? getDef(id) : undefined;
  if (d?.type === 'weapon') {
    // A paused draw can leave a second weapon in either fist or on the back.
    copy.traverse(o => { if (o instanceof THREE.Mesh && o.material === weaponMaterial()) o.visible = false; });
  }
  if (model.dressPreview) {
    const release = model.dressPreview(copy, pieces);
    if (release) owned.push({ dispose: release });
  } else {
    standIn(model, copy, pieces, owned);
  }
  if (pieces.charm) pendant(pieces.charm, bones.chest, owned);

  if (d?.type === 'weapon') {
    const pair = d.cls === 'revolvers';
    const mask = fittings(fittedGun(d, save));
    for (const side of pair ? ['R', 'L'] : ['R']) {
      // (a hopper, and the colours of a drum, are the gun's own and not its kind's)
      const { mesh } = buildWeapon(d.cls, undefined, mask, d.auto ? d : undefined);
      owned.push(mesh.geometry);
      const sign = side === 'R' ? -1 : 1;
      bones['arm' + side].rotation.z = sign * .31;
      bones['fore' + side].rotation.x = d.slot === 'ranged' ? -.68 : -.31;
      mesh.position.set(-sign * .012, -.085, .03);
      mesh.rotation.x = Math.PI / 2;
      bones['hand' + side].add(mesh);
      if (pair) bones['gun' + side].scale.setScalar(.0001);
    }
  }
  return () => { for (const resource of owned) resource.dispose(); };
}
