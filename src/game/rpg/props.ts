// Stand-in world objects for the RPG layer until world art replaces them:
//
// - a glowing brass marker post for each quest 'interact' objective id
//   (cut Wen loose, splice the wire ...), shown only while a quest needs it;
// - a hitching post at each fast-travel POI that has none in the world yet;
// - a glowing satchel for each quest world pickup (quests.pickups()).
//
// PLACEHOLDERS lists where each one stands (as POI + offset) so world art can
// take over a spot: build the real thing there and delete the entry.

import * as THREE from 'three';
import { bus } from '../../core/events';
import { MeshBuilder } from '../../chars/build';
import { makeLit } from '../../render/lit';
import { castsDynamic } from '../../render/shadows';
import { hitchingPost, WOOD } from '../../world/props/town';
import { POIS, type Poi } from '../../world/pois';
import { itemName } from '../data';
import { QUESTS } from '../data/quests';
import type { Game } from '../game';
import type { QuestLog } from '../quests/questlog';
import type { Interactions } from './logic';

export interface Placeholder {
  /** Quest interact id, or `travel:<poi>`. */
  id: string;
  kind: 'quest' | 'travel';
  poi: string;
  dx: number;
  dz: number;
  /** Prompt text. */
  label: string;
}

/** Quest interact ids → where their stand-in post goes (POI + offset, metres). */
const QUEST_POSTS: Record<string, { dx: number; dz: number; label: string }> = {
  // at the door of the cage on Ma Hobb's wharf (world/places/houses.ts)
  wen_cage: { dx: 5.2, dz: -2.5, label: 'Cut Wen Li loose' },
  // at the Pump House driver's stand, the bare valve spindle (world/places/mines-north.ts): (304.9, 57.95) off pump_house (300, 60)
  main_pump: { dx: 4.9, dz: -2.05, label: 'Fit the valve wheel' },
  // clear of the points lever's collider at (335, 474): (337.4, 475.2) off underhalt (330, 470)
  deep_line_points: { dx: 7.4, dz: 5.2, label: 'Throw the points' },
  pruitt_cellar: { dx: -4, dz: 3, label: 'Check the root cellar' },
  wire_splice_hill: { dx: 2, dz: -2.5, label: 'Splice the wire' },
  boot_hill_ossuary: { dx: -3, dz: -4, label: 'Lay the lockets to rest' },
  wire_splice_needles: { dx: 3, dz: -3, label: 'Splice the wire' },
  hollis_cellar_door: { dx: 4, dz: -2, label: 'Open the storm cellar' },
  gate_rock_powder: { dx: -4.4, dz: 4.6, label: 'Light the powder store' },
  // in the Singing Cave itself (world/mines.ts singing_cave, floor 13), facing the hole that sings, not by the Sump
  singing_cave: { dx: -55.5, dz: 34.6, label: 'Listen at the cave' },
  payroll_strongbox: { dx: -3, dz: 2, label: 'Open the strongbox' },
  section_crew_tags: { dx: 3, dz: -2, label: 'Search for the tags' },
};

/** Quest interacts the world has real art (and its own prompt) for: no stand-in post. */
const BUILT = new Set(['mission_gate']);

/** Hitching posts stand here relative to their POI (Brasscap uses its own rail on Main Street). */
const TRAVEL_OFFSET = { dx: -3, dz: 3 };
/** ...except where that is a spire's talus: the Needles' post stands out on the level, looking at them. */
const TRAVEL_AT: Record<string, { dx: number; dz: number }> = { needles: { dx: -8, dz: 10 } };
const BRASSCAP_RAIL = { x: 221.7, z: 79 };

/** Every stand-in the RPG layer places, as POI + offset. */
export const PLACEHOLDERS: Placeholder[] = (() => {
  const out: Placeholder[] = [];
  const seen = new Set<string>();
  for (const q of QUESTS) {
    for (const o of q.objectives) {
      if (o.type !== 'interact' || seen.has(o.id) || BUILT.has(o.id)) continue;
      seen.add(o.id);
      const spec = QUEST_POSTS[o.id] ?? { dx: 2, dz: 2, label: o.text };
      out.push({ id: o.id, kind: 'quest', poi: o.where ?? 'brasscap', dx: spec.dx, dz: spec.dz, label: spec.label });
    }
  }
  for (const p of POIS) {
    if (!p.travel || p.id === 'brasscap') continue;
    const at = TRAVEL_AT[p.id] ?? TRAVEL_OFFSET;
    out.push({ id: `travel:${p.id}`, kind: 'travel', poi: p.id, dx: at.dx, dz: at.dz, label: 'Travel' });
  }
  return out;
})();

const poiById = new Map(POIS.map((p) => [p.id, p]));
const SHOW_RANGE = 120;

interface Prop {
  id: string;
  group: THREE.Group;
  pos: THREE.Vector3;
  baseY: number;
  settled: boolean;
  tries: number;
  /** Shown at all (quest posts and pickups come and go). */
  live: boolean;
  glow: boolean;
  /** Its pillar of light, drawn down as the lens comes near. */
  beam?: THREE.Mesh;
}

function beamMaterial(color: THREE.ColorRepresentation): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(color) }, uT: { value: 0 } },
    vertexShader: `varying float vY; void main(){ vY = position.y / 4.0 + 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp float; varying float vY; uniform vec3 uCol; uniform float uT;
      void main(){ float a = pow(1.0 - vY, 1.8) * (0.5 + 0.2 * sin(uT * 2.6 + vY * 8.0)); gl_FragColor = vec4(uCol * a * 1.8, 0.0); }`,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthWrite: false,
    side: THREE.DoubleSide,
    transparent: true,
  });
}

export class RpgProps {
  /** World positions of every placed stand-in (after settling), for world art to take over. */
  readonly placed = new Map<string, THREE.Vector3>();
  private readonly props: Prop[] = [];
  private readonly pickups = new Map<string, Prop>();
  private readonly needed = new Set<string>();
  private readonly wood = makeLit({ rim: 0.3 });
  private readonly brass = makeLit({ rim: 0.6, emissive: 0xffb040, emissiveStrength: 0.9 });
  private readonly beamGeo = new THREE.CylinderGeometry(0.04, 0.16, 4, 8, 1, true);
  private readonly beamMat = beamMaterial(0xf4b93e);
  private readonly postGeo: THREE.BufferGeometry;
  private readonly capGeo: THREE.BufferGeometry;
  private readonly hitchGeo: THREE.BufferGeometry;
  private readonly bagGeo: THREE.BufferGeometry;
  private t = 0;
  private frame = 0;

  constructor(
    private readonly game: Game,
    private readonly interact: Interactions,
    private readonly quests: QuestLog,
    private readonly openMap: (poiId: string) => void,
  ) {
    // a marker post: a weathered stake with a brass cap and plate
    let m = new MeshBuilder();
    m.cyl(0, 0, 1.25, 0, 0.09, 0.07, 6, WOOD.grey, 0);
    m.box(0, 0.95, 0.08, 0.26, 0.2, 0.03, WOOD.dark, 0);
    this.postGeo = m.geometry();
    m = new MeshBuilder();
    m.cyl(0, 1.25, 1.33, 0, 0.12, 0.12, 8, 0xd6a94e, 0.8);
    m.blob(0, 1.42, 0, 0.11, 0.11, 0.11, 8, 4, 0xf0c060, 0.9);
    m.box(0, 0.95, 0.1, 0.18, 0.12, 0.02, 0xd6a94e, 0.8);
    this.capGeo = m.geometry();
    m = new MeshBuilder();
    hitchingPost(m, 0, 0, 0, 2.6);
    m.box(0, 0.98, 0.08, 0.22, 0.22, 0.03, 0xd6a94e, 0.8);
    this.hitchGeo = m.geometry();
    m = new MeshBuilder();
    m.box(0, 0.16, 0, 0.5, 0.3, 0.34, 0x5a3a22, 0);
    m.box(0, 0.33, 0, 0.52, 0.06, 0.36, 0x3a2414, 0);
    m.box(-0.2, 0.16, 0, 0.04, 0.32, 0.36, 0xc9973a, 0.9);
    m.box(0.2, 0.16, 0, 0.04, 0.32, 0.36, 0xc9973a, 0.9);
    m.box(0, 0.18, 0.18, 0.08, 0.1, 0.02, 0xf0c060, 0.9);
    this.bagGeo = m.geometry();

    for (const ph of PLACEHOLDERS) {
      const p = poiById.get(ph.poi);
      if (!p) continue;
      if (ph.kind === 'quest') this.addQuestPost(ph, p);
      else this.addHitch(ph, p);
    }
    // Brasscap's hitching rail is already on Main Street
    const b = poiById.get('brasscap');
    if (b) {
      const pos = new THREE.Vector3(BRASSCAP_RAIL.x, game.terrain.heightAt(BRASSCAP_RAIL.x, BRASSCAP_RAIL.z), BRASSCAP_RAIL.z);
      this.placed.set('travel:brasscap', pos);
      this.addTravelInteract('brasscap', pos);
    }
  }

  private groundAt(p: Poi, dx: number, dz: number): number {
    return p.y ?? this.game.terrain.heightAt(p.x + dx, p.z + dz);
  }

  private makeProp(id: string, x: number, y: number, z: number, live: boolean, glow: boolean): Prop {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.visible = false;
    this.game.gfx.scene.add(group);
    const prop: Prop = { id, group, pos: group.position, baseY: y, settled: false, tries: 0, live, glow };
    this.props.push(prop);
    return prop;
  }

  private addQuestPost(ph: Placeholder, p: Poi): void {
    const x = p.x + ph.dx;
    const z = p.z + ph.dz;
    const prop = this.makeProp(ph.id, x, this.groundAt(p, ph.dx, ph.dz), z, false, true);
    prop.beam = this.beam();
    prop.group.add(this.solid(this.postGeo, this.wood), this.solid(this.capGeo, this.brass), prop.beam);
    prop.group.rotation.y = Math.atan2(p.x - x, p.z - z);
    this.placed.set(ph.id, prop.pos);
    this.interact.add({
      id: ph.id,
      pos: prop.pos,
      radius: 2.6,
      label: ph.label,
      icon: 'interact',
      kind: 'quest',
      priority: 0.5,
      enabled: () => this.needed.has(ph.id),
      use: () => {
        bus.emit('interact', { id: ph.id, kind: 'quest' });
        bus.emit('sfx', { name: 'door', pos: { x: prop.pos.x, y: prop.pos.y, z: prop.pos.z } });
        this.game.vfx.glitter(prop.pos, 14);
      },
    });
  }

  private addHitch(ph: Placeholder, p: Poi): void {
    const x = p.x + ph.dx;
    const z = p.z + ph.dz;
    const prop = this.makeProp(ph.id, x, this.groundAt(p, ph.dx, ph.dz), z, true, false);
    prop.group.add(this.solid(this.hitchGeo, this.wood));
    prop.group.rotation.y = Math.atan2(p.x - x, p.z - z) + Math.PI / 2;
    this.placed.set(ph.id, prop.pos);
    this.addTravelInteract(p.id, prop.pos);
  }

  private addTravelInteract(poiId: string, pos: THREE.Vector3): void {
    this.interact.add({
      id: `travel:${poiId}`,
      pos,
      radius: 3.2,
      label: 'Travel',
      icon: 'horseshoe',
      kind: 'travel',
      use: () => this.openMap(poiId),
    });
  }

  /** A mesh that casts a (near) shadow; beams do not. */
  private solid(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    castsDynamic(m);
    return m;
  }

  private beam(): THREE.Mesh {
    const b = new THREE.Mesh(this.beamGeo, this.beamMat);
    b.position.y = 2.6;
    return b;
  }

  /** Where the player stands after riding to a hitching post. */
  travelSpot(poiId: string): { x: number; y: number; z: number; yaw: number; post: { x: number; z: number } } | null {
    const p = poiById.get(poiId);
    if (!p) return null;
    const post = this.placed.get(`travel:${poiId}`);
    const px = post?.x ?? p.x;
    const pz = post?.z ?? p.z;
    // beside the post, on the side toward the place itself
    const dx = p.x - px;
    const dz = p.z - pz;
    const d = Math.hypot(dx, dz) || 1;
    let x = px + (dx / d) * 2.2;
    let z = pz + (dz / d) * 2.2;
    if (p.y === undefined) {
      // under open sky the place may be a spire and that side of the post its
      // talus: stand on whichever side of the post is the level ground
      const t = this.game.terrain;
      const toward = t.heightAt(x, z);
      let low = toward;
      let lx = x;
      let lz = z;
      for (let k = 1; k < 8; k++) {
        const a = Math.atan2(dx, dz) + (k * Math.PI) / 4;
        const cx = px + Math.sin(a) * 2.2;
        const cz = pz + Math.cos(a) * 2.2;
        const h = t.heightAt(cx, cz);
        if (h < low) {
          low = h;
          lx = cx;
          lz = cz;
        }
      }
      if (toward - low > 0.6) {
        x = lx;
        z = lz;
      }
    }
    const y = p.y ?? this.game.terrain.heightAt(x, z);
    return { x, y, z, yaw: Math.atan2(p.x - x, p.z - z), post: { x: px, z: pz } };
  }

  /** Quest state changed: which posts are needed, which pickups lie in the world. */
  refresh(): void {
    this.needed.clear();
    for (const q of this.quests.list('active')) {
      const o = this.quests.def(q.id)?.objectives[q.current];
      if (o?.type === 'interact') this.needed.add(o.id);
    }
    for (const prop of this.props) if (this.placed.has(prop.id) && !prop.id.startsWith('travel:')) prop.live = this.needed.has(prop.id);

    const want = new Set<string>();
    for (const pk of this.quests.pickups()) {
      if (pk.count <= 0) continue;
      const key = `pickup:${pk.questId}:${pk.item}`;
      want.add(key);
      let prop = this.pickups.get(key);
      if (!prop) {
        const p = poiById.get(pk.poi);
        if (!p) continue;
        // a little off the POI so it does not sit inside whatever marks the place
        let h = 0;
        for (let i = 0; i < pk.item.length; i++) h = (h * 31 + pk.item.charCodeAt(i)) | 0;
        const a = ((h >>> 0) % 360) * (Math.PI / 180);
        const dx = Math.cos(a) * 4;
        const dz = Math.sin(a) * 4;
        prop = this.makeProp(key, p.x + dx, this.groundAt(p, dx, dz), p.z + dz, true, true);
        prop.beam = this.beam();
        prop.group.add(this.solid(this.bagGeo, this.brass), prop.beam);
        prop.group.rotation.y = a;
        this.pickups.set(key, prop);
        const item = pk.item;
        const pr = prop;
        this.interact.add({
          id: key,
          pos: prop.pos,
          radius: 2.4,
          label: `Pick up ${itemName(item)}`,
          icon: 'interact',
          kind: 'pickup',
          priority: 0.4,
          enabled: () => pr.live,
          use: () => this.take(key, item),
        });
      }
      prop.live = true;
    }
    for (const [key, prop] of this.pickups) if (!want.has(key)) prop.live = false;
  }

  private take(key: string, item: string): void {
    const pk = this.quests.pickups().find((x) => `pickup:${x.questId}:${x.item}` === key);
    if (!pk) return;
    const rest = this.game.state.giveItem(item, pk.count);
    if (rest >= pk.count) {
      bus.emit('toast', { text: 'Saddlebags full', kind: 'warn' });
      return;
    }
    bus.emit('toast', { text: `${itemName(item)}${pk.count - rest > 1 ? ` ×${pk.count - rest}` : ''}`, kind: 'loot', color: '#f4b93e' });
    bus.emit('interact', { id: key, kind: 'pickup' });
    bus.emit('sfx', { name: 'pickup' });
    const prop = this.pickups.get(key);
    if (prop) this.game.vfx.glitter(prop.pos, 16);
    this.refresh();
  }

  update(dt: number): void {
    this.t += dt;
    this.frame++;
    this.beamMat.uniforms.uT!.value = this.t;
    const k = 0.7 + 0.5 * Math.sin(this.t * 3.2);
    (this.brass.uniforms.uEmissive!.value as THREE.Color).setRGB(1 * k, 0.69 * k, 0.25 * k);
    const pl = this.game.player.pos;
    const eye = this.game.gfx.camera.position;
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i]!;
      const dx = pl.x - p.pos.x;
      const dz = pl.z - p.pos.z;
      const near = p.live && dx * dx + dz * dz < SHOW_RANGE * SHOW_RANGE && Math.abs(pl.y - p.pos.y) < 40;
      if (near !== p.group.visible) p.group.visible = near;
      if (near && p.beam) {
        // The pillar is a mark to find the thing by from across a yard. Stood beside it, four metres
        // of light lay across the drifter and, on a phone, his controls: it draws down to a short
        // flame over the post as the lens comes within a few strides.
        const d = Math.hypot(eye.x - p.pos.x, eye.z - p.pos.z);
        const u = Math.min(1, Math.max(0, (d - 4) / 12));
        const k = 0.3 + 0.7 * u * u * (3 - 2 * u);
        p.beam.scale.y = k;
        p.beam.position.y = 0.6 + 2 * k;
      }
      if (!near || p.settled || (this.frame + i) % 8 !== 0) continue;
      p.tries++;
      const gy = this.game.physics.groundY(p.pos.x, p.baseY + 3, p.pos.z, 10);
      if (gy > -Infinity) {
        p.pos.y = gy;
        p.settled = true;
      } else if (p.tries > 60) p.settled = true;
    }
  }
}
