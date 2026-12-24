// Stand-in world objects for the RPG layer until world art replaces them:
//
// - a post with a lit lantern on it for each quest 'interact' objective id
//   (cut Wen loose, splice the wire ...), shown only while a quest needs it;
// - a hitching rail with a brass horseshoe hung on it at each fast-travel POI
//   that has none in the world yet;
// - a glowing satchel for each quest world pickup (quests.pickups()).
//
// PLACEHOLDERS lists where each one stands (as POI + offset) so world art can
// take over a spot: build the real thing there and delete the entry.

import * as THREE from 'three';
import { bus } from '../../core/events';
import { MeshBuilder } from '../../chars/build';
import { makeLit } from '../../render/lit';
import { castsDynamic } from '../../render/shadows';
import { MARK_LIGHT, markLantern, markPost, travelRail } from '../../world/props/marks';
import { whenPacks } from '../../world/props/packs';
import { hitchingPost, WOOD } from '../../world/props/town';
import { POIS, type Poi } from '../../world/pois';
import { itemName } from '../data';
import { fullWord } from '../data/counter';
import { QUESTS } from '../data/quests';
import type { Game } from '../game';
import type { QuestLog } from '../quests/questlog';
import type { Interactions } from './logic';
import { BRASSCAP_RAIL, pickupAt, pickupTurn, POST_OFFSET, QUEST_POSTS, TRAVEL_AT, TRAVEL_OFFSET, travelSpotAt, type TravelSpot } from './posts';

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

/** Quest interacts the world has real art (and its own prompt) for: no stand-in post. */
const BUILT = new Set(['mission_gate']);

// (where the hitching posts stand, and where a ride to one sets the drifter down: posts.ts)

/** Every stand-in the RPG layer places, as POI + offset. */
export const PLACEHOLDERS: Placeholder[] = (() => {
  const out: Placeholder[] = [];
  const seen = new Set<string>();
  for (const q of QUESTS) {
    for (const o of q.objectives) {
      if (o.type !== 'interact' || seen.has(o.id) || BUILT.has(o.id)) continue;
      seen.add(o.id);
      const spec = QUEST_POSTS[o.id] ?? { ...POST_OFFSET, label: o.text };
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

/** A mark's shape at each level; null when the packs did not come. */
function levels(at: (lod: number) => THREE.BufferGeometry | null): THREE.BufferGeometry[] | null {
  const l = [0, 1, 2].map(at);
  return l.every((g) => g) ? (l as THREE.BufferGeometry[]) : null;
}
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
  /** Its meshes that have a shape for near, middling and far. */
  forms: { mesh: THREE.Mesh; at: THREE.BufferGeometry[] }[];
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
  /** The lantern's own light breathes, so a marked spot catches the eye from across a yard. */
  private readonly lamp = makeLit({ rim: 0.1 });
  private post: THREE.BufferGeometry[] | null = null;
  private lantern: THREE.BufferGeometry[] | null = null;
  private hitch: THREE.BufferGeometry[] | null = null;
  /** What each stand-in is made of is chosen once the packs have come. */
  private readonly unmade: (() => void)[] = [];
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
    whenPacks(() => {
      this.post = levels(markPost);
      this.lantern = levels(markLantern);
      this.hitch = levels(travelRail);
      for (const make of this.unmade.splice(0)) make();
    });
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
    const prop: Prop = { id, group, pos: group.position, baseY: y, settled: false, tries: 0, live, glow, forms: [] };
    this.props.push(prop);
    return prop;
  }

  private addQuestPost(ph: Placeholder, p: Poi): void {
    const x = p.x + ph.dx;
    const z = p.z + ph.dz;
    const prop = this.makeProp(ph.id, x, this.groundAt(p, ph.dx, ph.dz), z, false, true);
    prop.beam = this.beam();
    this.unmade.push(() => {
      if (this.post && this.lantern) this.form(prop, this.post, this.wood).form(prop, this.lantern, this.lamp);
      else prop.group.add(this.solid(this.postGeo, this.wood), this.solid(this.capGeo, this.brass));
    });
    prop.group.add(prop.beam);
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
    this.unmade.push(() => {
      if (this.hitch) this.form(prop, this.hitch, this.wood);
      else prop.group.add(this.solid(this.hitchGeo, this.wood));
    });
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

  /** Give a prop a mesh with a shape for each distance. */
  private form(prop: Prop, at: THREE.BufferGeometry[], mat: THREE.Material): this {
    const mesh = this.solid(at[2]!, mat);
    prop.group.add(mesh);
    prop.forms.push({ mesh, at });
    return this;
  }

  private beam(): THREE.Mesh {
    const b = new THREE.Mesh(this.beamGeo, this.beamMat);
    b.position.y = 2.6;
    return b;
  }

  /** Where the player stands after riding to a hitching post. */
  travelSpot(poiId: string): TravelSpot | null {
    const post = this.placed.get(`travel:${poiId}`);
    const t = this.game.terrain;
    return travelSpotAt(poiId, (x, z) => t.heightAt(x, z), post ? { x: post.x, z: post.z } : null);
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
        const at = pickupAt(pk.item, p);
        prop = this.makeProp(key, at.x, this.groundAt(p, at.x - p.x, at.z - p.z), at.z, true, true);
        prop.beam = this.beam();
        // The foreman's own saddle carries the deed. Only its beacon is ours.
        if (pk.item !== 'lazy_k_deed') prop.group.add(this.solid(this.bagGeo, this.brass));
        prop.group.add(prop.beam);
        prop.group.rotation.y = pickupTurn(pk.item);
        this.pickups.set(key, prop);
        const item = pk.item;
        const pr = prop;
        this.interact.add({
          id: key,
          pos: prop.pos,
          radius: 2.4,
          label: item === 'lazy_k_deed' ? 'Take the deed from the saddlebag' : `Pick up ${itemName(item)}`,
          icon: 'interact',
          kind: 'pickup',
          priority: item === 'lazy_k_deed' ? 2 : 0.4,
          enabled: () => pr.live && (item !== 'lazy_k_deed' || (!this.game.horse?.mounted && !this.game.story?.chase.takePaper)),
          use: () => {
            const story = this.game.story;
            if (item === 'lazy_k_deed' && story?.chase.body && !story.seen('deed')) {
              story.chase.takePaper = () => this.take(key, item);
            } else this.take(key, item);
          },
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
      bus.emit('toast', { text: fullWord(this.game.state), kind: 'warn' });
      return;
    }
    bus.emit('toast', { text: `${itemName(item)}${pk.count - rest > 1 ? ` ×${pk.count - rest}` : ''}`, kind: 'loot', color: '#f4b93e' });
    bus.emit('interact', { id: key, kind: 'pickup' });
    bus.emit('sfx', { name: 'pickup' });
    const prop = this.pickups.get(key);
    if (prop && item !== 'lazy_k_deed') this.game.vfx.glitter(prop.pos, 16);
    this.refresh();
  }

  update(dt: number): void {
    this.t += dt;
    this.frame++;
    this.beamMat.uniforms.uT!.value = this.t;
    const k = 0.7 + 0.5 * Math.sin(this.t * 3.2);
    (this.brass.uniforms.uEmissive!.value as THREE.Color).setRGB(1 * k, 0.69 * k, 0.25 * k);
    (this.lamp.uniforms.uTint!.value as THREE.Color).setScalar(0.72 + 0.4 * k);
    const pl = this.game.player.pos;
    const eye = this.game.gfx.camera.position;
    const deed = this.pickups.get('pickup:mq03:lazy_k_deed');
    if (deed?.live) {
      if (deed.beam) deed.beam.visible = !this.game.story?.chase.takePaper;
      const bag = this.quests.markWorld.running?.('foreman:caught');
      if (bag) {
        deed.pos.copy(bag);
        deed.settled = true;
      }
    }
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i]!;
      const dx = pl.x - p.pos.x;
      const dz = pl.z - p.pos.z;
      const near = p.live && dx * dx + dz * dz < SHOW_RANGE * SHOW_RANGE && Math.abs(pl.y - p.pos.y) < 40;
      if (near !== p.group.visible) p.group.visible = near;
      if (near && p.forms.length) {
        const d = eye.distanceTo(p.pos);
        for (const f of p.forms) f.mesh.geometry = f.at[d < 9 ? 0 : d < 32 ? 1 : 2]!;
      }
      if (near && p.beam) {
        // The pillar is a mark to find the thing by from across a yard. Stood beside it, four metres
        // of light lay across the drifter and, on a phone, his controls: it draws down to a short
        // flame over the post as the lens comes within a few strides.
        const d = Math.hypot(eye.x - p.pos.x, eye.z - p.pos.z);
        const u = Math.min(1, Math.max(0, (d - 4) / 12));
        const k = 0.3 + 0.7 * u * u * (3 - 2 * u);
        p.beam.scale.y = k;
        // (out of the lantern's glass, where there is a lantern)
        p.beam.position.y = (p.forms.length ? MARK_LIGHT : 0.6) + 2 * k;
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
