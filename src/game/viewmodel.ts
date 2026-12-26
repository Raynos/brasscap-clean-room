// The hands and guns in first person: arms, draw, recoil, reload, sway.
import * as THREE from 'three';
import { disposeTree } from '../render/dispose';
import { MeshBuilder, type Col } from '../chars/build';
import { buildWeapon, type WeaponModel } from '../chars/weapons';
import { makeLit } from '../render/lit';
import { plateHand, plateMoved } from '../chars/crank-hand';
import { buildArm } from './arms';
import type { FolkFile } from '../chars/folk/file';
import type { Humanoid } from '../chars/humanoid';
import type { Finish } from '../chars/iron-finish';
import type { WeaponClass } from './defs';
import { aimAt, DRAW_FIRE, drawPose, drumPhase, feedPhase, reloadLength, type DrumTime, type Reload } from './hands-logic';

// ====================================================================== view model

let handMat: THREE.ShaderMaterial | null = null;
function handMaterial(): THREE.ShaderMaterial {
  if (!handMat) {
    // Lit as the drifter's body is (the same wrap, so a sleeve turned from the sun is filled by sky and
    // ground and stays the coat's dust colour: without it the arms went brick red and the gloves black
    // beside a cream coat), and less glossy than a gun on a hip: a flat of blued steel a hand from the
    // eye took the whole sun and showed as a blank cream box.
    handMat = makeLit({ hand: true, rim: 0.35, wrap: 0.22, gloss: -0.7 });
    handMat.uniforms.uTint!.value.setScalar(1);
  }
  return handMat;
}

interface Pose {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
}
const pose = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Pose => ({ x, y, z, rx, ry, rz });
// Aimed, the gun comes up under the eye and a little to the right, canted in, its muzzle short of the
// crosshair: the sight line and the man at the end of it stay clear. (Held dead centre under the
// crosshair it was seen from straight behind, a hexagon of cylinder on a fist over the target's body.)
const VM: Record<string, { hip: Pose; ads: Pose }> = {
  revolvers: { hip: pose(0.3, -0.21, -0.62, 0.17, 0.3, -0.1), ads: pose(0.1, -0.15, -0.6, 0.03, 0.1, -0.14) },
  lever: { hip: pose(0.16, -0.19, -0.56, 0.02, 0.06, -0.05), ads: pose(0.085, -0.135, -0.5, 0.02, 0.07, -0.1) },
  coachgun: { hip: pose(0.16, -0.2, -0.56, 0.02, 0.07, -0.06), ads: pose(0.085, -0.135, -0.5, 0.02, 0.07, -0.1) },
  buffalo: { hip: pose(0.16, -0.19, -0.56, 0.02, 0.06, -0.05), ads: pose(0.085, -0.135, -0.5, 0.02, 0.07, -0.1) },
  // (lower than the others: its drum stands up where they have only a sight)
  crank: { hip: pose(0.18, -0.25, -0.56, 0.02, 0.06, -0.2), ads: pose(0.11, -0.2, -0.52, 0.02, 0.07, -0.2) },
};
const FACE = new THREE.Matrix4().makeRotationY(Math.PI);

export class Viewmodel {
  readonly root = new THREE.Group();
  private right = new THREE.Group();
  private left = new THREE.Group();
  private gunR: WeaponModel | null = null;
  private gunL: WeaponModel | null = null;
  cls: WeaponClass | null = null;
  /** Seconds into the draw; and 0 put away (rolling, dead) to 1 up. */
  private drawS = 0;
  private up = 0;
  private feedR = new THREE.Group();
  private feedL = new THREE.Group();
  private round: THREE.Mesh[] = [];
  private support: THREE.Mesh | null = null;
  private drum: DrumTime = { hand: 0, lift: 0, twist: 0, held: false, crank: 1, wind: 0 };
  private key: number[] = [];
  private aim: [number, number] = [0, 0];
  private kick = [0, 0];
  private kickV = [0, 0];
  private swayX = 0;
  private swayY = 0;
  private bob = 0;
  private reloadT = -1;
  private plan: Reload | null = null;
  private leverT = -1;
  /** Which revolver fires next. */
  side = 0;
  private grips: ReturnType<typeof buildArm>[] = [];
  private pull = [0, 0];
  private file?: FolkFile;
  private sleeve: Col;
  private skin: Col;

  constructor(camera: THREE.Object3D, sleeve: Col, skin: Col, body?: Humanoid) {
    if (body && 'file' in body) this.file = body.file as FolkFile;
    this.sleeve = sleeve;
    this.skin = skin;
    this.root.scale.setScalar(0.22);
    this.root.add(this.right, this.left, this.feedR, this.feedL);
    this.root.visible = false;
    camera.add(this.root);
  }

  private fittings = 0;
  /** What the hands were last made for. */
  private made: WeaponClass | null = null;
  set(cls: WeaponClass | null, fittings = 0, item?: Finish): void {
    if (cls === this.cls && (!cls || (this.fittings === fittings && this.gunR?.item === item?.id))) return;
    this.cls = cls;
    // (put away, they wait out of sight: made again at each draw they cost it a frame or two)
    if (!cls) return;
    if (this.made === cls && this.fittings === fittings && this.gunR?.item === item?.id) {
      this.pull.fill(0);
      return this.draw();
    }
    this.made = cls;
    this.fittings = fittings;
    this.round.length = this.grips.length = 0;
    this.pull.fill(0);
    this.support = null;
    for (const g of [this.right, this.left, this.feedR, this.feedL]) {
      for (const c of [...g.children]) {
        disposeTree(c, []);
      }
    }
    this.gunR = this.gunL = null;
    const mk = (g: THREE.Group, mirror: boolean): WeaponModel => {
      const w = buildWeapon(cls, undefined, fittings, item);
      // weapons point +z; the camera looks down -z
      const turn = new THREE.Group();
      turn.rotation.y = Math.PI;
      turn.add(w.mesh);
      w.mesh.frustumCulled = false;
      w.mesh.material = handMaterial();
      const s = mirror ? 1 : -1;
      const hand = buildArm(this.file, this.sleeve, this.skin, cls, 'grip', s);
      this.grips.push(hand);
      turn.add(hand);
      g.add(turn);
      return w;
    };
    this.gunR = mk(this.right, false);
    if (cls === 'revolvers') this.gunL = mk(this.left, true);
    else {
      // the off hand under the fore-end
      const turn = this.right.children[0]!;
      const arm = buildArm(this.file, this.sleeve, this.skin, cls, cls === 'crank' ? 'crank' : 'support', 1);
      arm.position.copy(this.gunR.support);
      if (cls !== 'crank') arm.position.y -= 0.01;
      // (the fist rolled back round the handle, or its own sleeve hides it from the eye)
      else arm.rotation.x = -0.68;
      turn.add(arm);
      this.support = arm;
    }
    // the hand that feeds it, a round between finger and thumb
    for (const [g, s] of cls === 'revolvers' ? ([[this.feedL, 1], [this.feedR, -1]] as const) : ([[this.feedL, 1]] as const)) {
      const turn = new THREE.Group();
      turn.rotation.y = Math.PI;
      turn.add(buildArm(this.file, this.sleeve, this.skin, cls, 'feed', s));
      g.add(turn);
      // (what it brings to a crank gun is the gun's own drum)
      if (cls === 'crank') continue;
      const m = new MeshBuilder();
      const [r, l] = cls === 'coachgun' ? [0.011, 0.055] : cls === 'buffalo' ? [0.008, 0.07] : [0.0065, 0.036];
      m.rod([0, 0.004, 0.034], [0, 0.004, 0.034 + l * 0.7], r, r, 7, cls === 'coachgun' ? 0x9c2f22 : 0xd9a441, 0.9);
      m.rod([0, 0.004, 0.034 + l * 0.7], [0, 0.004, 0.034 + l], r * 0.85, r * 0.45, 7, cls === 'coachgun' ? 0x9c2f22 : 0x8a8580, 0.6);
      if (this.gunR.mouth) for (const [x, y] of [[0.02, -0.012], [-0.012, -0.018]]) {
        // (a handful)
        m.rod([x!, y!, 0.03], [x!, y!, 0.03 + l], r, r, 7, 0x9c2f22, 0.3);
        m.rod([x!, y!, 0.022], [x!, y!, 0.03], r * 1.1, r * 1.1, 7, 0xd9a441, 0.8);
      }
      const round = new THREE.Mesh(m.geometry(), handMaterial());
      round.frustumCulled = false;
      this.round.push(round);
      turn.add(round);
    }
    this.draw();
  }

  /** Radians it is turned aside from the mark, to the left (the row Reap goes down: combat.ts). */
  swing = 0;
  /** Where the works of a gun that turns stand (auto-fire.ts), in rounds. */
  turn(rounds: number): void {
    this.gunR?.action?.turn(rounds);
  }

  /** Back to the holster and out again (one gun put up for another). */
  draw(): void {
    this.drawS = 0;
    this.up = 1;
    this.reloadT = -1;
  }

  /** Seconds into the draw. */
  get drawn(): number {
    return this.drawS;
  }

  /** Is it up far enough to fire? */
  get ready(): boolean {
    return this.drawS >= DRAW_FIRE;
  }

  /** Radians the bore of the gun that fires next is off the mark, `far` metres ahead of the eye (for the tests). */
  offMark(far: number): number {
    const w = this.cls === 'revolvers' && this.side === 1 && this.gunL ? this.gunL : this.gunR;
    if (!w) return 0;
    this.root.updateMatrixWorld(true);
    const cam = this.root.parent!;
    const tip = cam.worldToLocal(w.mesh.localToWorld(w.tip.clone()));
    const back = cam.worldToLocal(w.mesh.localToWorld(w.tip.clone().setZ(0)));
    return tip.clone().sub(back).angleTo(new THREE.Vector3(0, 0, -far).sub(tip));
  }

  fire(strength: number, aimed = false): void {
    // aimed, the left revolver is down out of the frame: the one in view does the shooting, so its flash is seen
    if (aimed) this.side = 0;
    const i = this.cls === 'revolvers' ? this.side : 0;
    this.kickV[i]! += 13 * strength;
    this.pull[i] = 0.17;
    (i ? this.gunL : this.gunR)?.action?.fire();
    if (this.cls === 'revolvers') this.side = 1 - this.side;
    if (this.cls === 'lever') this.leverT = 0;
  }

  reload(plan: Reload): void {
    this.reloadT = 0;
    this.plan = plan;
  }

  cancelReload(): void {
    this.reloadT = -1;
  }

  /** The off hand of a crank gun: round with the crank, or off it to the drum, away with the old one and back with a fresh one (drumPhase). */
  private changeDrum(halfH: number): void {
    const p = this.drum;
    const gun = this.gunR!;
    if (this.support) {
      this.support.position.copy(gun.support);
      const off = 1 - p.crank;
      this.support.position.x += off * 0.2;
      this.support.position.y -= off * 0.5;
      this.support.position.z -= off * 0.2;
    }
    const g = this.feedL;
    g.visible = p.hand > 0.001;
    if (!g.visible) return gun.action!.drum(null);
    // (the hands hang in groups that face the other way: viewmodel `turn`)
    this.right.updateMatrix();
    _by.copy(this.right.matrix).multiply(FACE).multiply(plateHand(p.lift, p.twist, _at)).multiply(FACE);
    _by.decompose(g.position, g.quaternion, _tip);
    // from the belt and back to it, the plate tipping as the arm swings down
    const away = 1 - p.hand;
    g.position.x -= away * 0.16;
    g.position.y += away * (-halfH * 1.05 - 0.16 - g.position.y);
    g.position.z += away * 0.1;
    g.quaternion.multiply(_q.setFromEuler(_tilt.set(-0.5 * away, 0, 0.55 * away)));
    if (!p.held && !p.twist) return gun.action!.drum(null);
    // what moves the hand from its place at the seat moves the drum
    _at.compose(g.position, g.quaternion, _one).premultiply(_by.copy(this.right.matrix).multiply(FACE).invert()).multiply(FACE);
    gun.action!.drum(plateMoved(_at, _by));
  }

  /** Ejection point at arm's length, in the same space as muzzle(). */
  breech(camera: THREE.Camera, out: THREE.Vector3, left: boolean): THREE.Vector3 {
    const gun = left && this.gunL ? this.gunL : this.gunR;
    if (!gun) return out.copy(camera.position);
    if (this.cls === 'crank') out.set(-0.045, 0.012, 0.16);
    else out.set(left ? 0.023 : -0.023, 0.031, this.cls === 'revolvers' ? 0 : this.cls === 'coachgun' ? 0.14 : 0.09);
    gun.mesh.localToWorld(out);
    return out.sub(camera.position).multiplyScalar(1 / this.root.scale.x).add(camera.position);
  }

  /** Where the shot leaves, un-scaled out into the world so effects sit at arm's length. */
  muzzle(camera: THREE.Camera, out: THREE.Vector3): THREE.Vector3 {
    const firedLeft = this.cls === 'revolvers' && this.side === 0; // side already flipped by fire()
    const w = firedLeft && this.gunL ? this.gunL : this.gunR;
    if (!w) return out.copy(camera.position);
    out.copy(w.tip).applyMatrix4(w.mesh.matrixWorld);
    return out.sub(camera.position).multiplyScalar(1 / this.root.scale.x).add(camera.position);
  }

  update(dt: number, o: { on: boolean; /** Drawn at all? (Over the shoulder the body's own are; the draw is timed all the same.) */ seen?: boolean; ads: number; speed: number; lookX: number; lookY: number; sprint: boolean; air: boolean; tanY?: number; aspect?: number; far?: number }): void {
    this.up += ((o.on ? 1 : 0) - this.up) * Math.min(1, dt * (o.on ? 12 : 14));
    if (o.on) this.drawS += dt;
    this.root.visible = this.up > 0.02 && !!this.cls && o.seen !== false;
    if (!this.root.visible || !this.cls) return;
    const def = VM[this.cls] ?? VM.revolvers!;
    // springs
    for (let i = 0; i < 2; i++) {
      this.pull[i] = Math.max(0, this.pull[i] - dt);
      this.grips[i]?.trigger(THREE.MathUtils.smoothstep(this.pull[i], 0, 0.11));
      this.kickV[i] = this.kickV[i]! + (-this.kick[i]! * 210 - this.kickV[i]! * 17) * dt;
      this.kick[i] = this.kick[i]! + this.kickV[i]! * dt;
    }
    this.swayX += (THREE.MathUtils.clamp(-o.lookX * 2.2, -0.06, 0.06) - this.swayX) * Math.min(1, dt * 9);
    this.swayY += (THREE.MathUtils.clamp(o.lookY * 2.2, -0.05, 0.05) - this.swayY) * Math.min(1, dt * 9);
    this.bob += dt * (2 + o.speed * 1.9);
    const mv = Math.min(1, o.speed / 5) * (o.air ? 0.2 : 1) * (1 - o.ads * 0.85);
    const bx = Math.cos(this.bob) * 0.012 * mv;
    const by = Math.abs(Math.sin(this.bob)) * 0.014 * mv;
    const breathe = Math.sin(this.bob * 0.4) * 0.0025;
    const down = 1 - this.up;
    const crank = this.cls === 'crank';
    Object.assign(this.drum, { hand: 0, lift: 0, twist: 0, held: false, crank: 1, wind: 0 });
    // reload: the gun comes in where the eye can see the work, the other hand brings the rounds up
    // from the belt one at a time and pushes each home, and it goes back out on the mark
    let rl = 0;
    let feed = -1;
    // (a pair: the right one is filled first and then the left)
    let filling = 1;
    if (this.reloadT >= 0 && this.plan) {
      this.reloadT += dt;
      const p = this.plan;
      const len = reloadLength(p);
      if (this.reloadT >= len) this.reloadT = -1;
      else {
        const a = Math.min(1, this.reloadT / p.open) * Math.min(1, (len - this.reloadT) / p.close);
        rl = a * a * (3 - 2 * a);
        feed = feedPhase(p, this.reloadT);
        if (crank) drumPhase(p, this.reloadT, this.drum);
        if (this.cls === 'revolvers' && (this.reloadT - p.open) / p.each >= Math.ceil(p.rounds / p.at / 2)) filling = -1;
      }
    }
    this.gunR?.action?.advance(dt, rl, o.ads);
    this.gunL?.action?.advance(dt, rl, o.ads);
    // pushed home, the gun gives to it
    let push = feed >= 0 ? Math.max(0, 1 - Math.abs(feed - 0.67) / 0.12) : 0;
    // (a drum is a weight: the gun dips under it, and jumps a little as the old one comes free)
    if (crank) push = push * 2.2 - (feed >= 0 ? Math.max(0, 1 - Math.abs(feed - 0.2) / 0.06) * 0.9 : 0);
    let lever = 0;
    if (this.leverT >= 0) {
      this.leverT += dt;
      const u = this.leverT / 0.42;
      if (u >= 1) this.leverT = -1;
      else if (u > 0.25) lever = Math.sin(((u - 0.25) / 0.75) * Math.PI);
    }
    const k = o.ads * o.ads * (3 - 2 * o.ads);
    // keep the guns inside the frame whatever its shape (a tall phone is narrow)
    const tanY = o.tanY ?? 0.6;
    const halfW = tanY * (o.aspect ?? 1) * -def.hip.z;
    const halfH = tanY * -def.hip.z;
    const hipX = Math.min(def.hip.x, halfW * 0.62);
    // (on a wide screen a crank gun sits lower: at the top of its turn the fist stood beside the mark, over
    // whoever was there. Upright it has the room, and lower would put its drum behind the thumb's buttons)
    const hipY = -Math.min(-def.hip.y, halfH * (this.cls === 'crank' && (o.aspect ?? 1) > 1 ? 0.54 : 0.44));
    const pair = this.cls === 'revolvers';
    const rise = this.gunR!.tip.y;
    const far = (o.far ?? 30) / this.root.scale.x;
    const place = (g: THREE.Group, side: number, kick: number, isLeft: boolean) => {
      const hx = hipX * side;
      // at rest: up under the eye, and its bore on the mark (at the hip it used to point 20 degrees wide of it)
      const x0 = THREE.MathUtils.lerp(hx, isLeft ? -0.24 : def.ads.x, k);
      const y0 = THREE.MathUtils.lerp(hipY, isLeft ? -0.36 - halfH * 0.5 : def.ads.y, k);
      const z0 = THREE.MathUtils.lerp(def.hip.z, isLeft ? -0.3 : def.ads.z, k);
      const roll = THREE.MathUtils.lerp(def.hip.rz * side, isLeft ? 0 : def.ads.rz, k);
      const [rx, ry] = aimAt(x0, y0, z0, rise, far, this.aim);
      // the draw, against that; the off-hand gun three frames behind
      const d = drawPose(this.cls!, this.drawS - (isLeft ? 0.05 : 0), this.key);
      // the reload: this one is worked on, or it waits its turn low and out of the way
      const mine = !pair || filling === side ? rl : 0;
      const wait = pair && filling !== side ? rl : 0;
      g.position.set(
        x0 + d[0]! * side + bx * side + this.swayX * 0.5 + mine * ((pair ? 0.05 * side : crank ? 0.06 : 0.02) - x0) * 0.8,
        y0 + d[1]! + by + breathe - down * 0.4 + this.swayY * 0.5 + mine * (pair ? 0.05 : crank ? -0.06 : 0.02) - wait * 0.45 - push * mine * 0.012,
        z0 + d[2]! + kick * 0.05 + lever * 0.03 + mine * 0.08,
      );
      g.rotation.set(
        rx + d[3]! + kick * 0.26 - down * 0.9 + this.swayY - lever * 0.22 + mine * (pair ? 0.75 : crank ? 0.2 : 0.3) - wait * 0.7 - push * mine * 0.05,
        ry + this.swayX + this.swing + mine * (pair ? 0.35 * side : crank ? 0.2 : 0.42),
        roll + d[4]! * side + lever * 0.25 + mine * (pair ? 0.4 * side : crank ? 0.16 : 0.5),
      );
    };
    place(this.right, 1, this.kick[0]!, false);
    if (this.gunL) place(this.left, -1, this.kick[1]!, true);

    // ---- the feeding hand: from the belt, up to the gate, in, and away for the next
    // (a long gun comes over the shoulder in one hand, and the other meets it as it levels)
    if (this.support) this.support.visible = (crank ? this.drum.crank > 0.02 : rl < 0.35) && this.drawS > 0.32;
    const from = pair && filling < 0 ? this.right : this.left;
    const g = pair && filling < 0 ? this.feedR : this.feedL;
    this.feedR.visible = this.feedL.visible = false;
    this.right.visible = true;
    this.left.visible = k < 0.99 || rl > 0;
    if (crank) this.changeDrum(halfH);
    else if (rl > 0.35 && (feed >= 0 || !pair)) {
      g.visible = true;
      if (pair) from.visible = false;
      const s = pair && filling < 0 ? 1 : -1;
      const u = feed < 0 ? 0 : feed;
      const ease = (t: number) => t * t * (3 - 2 * t);
      const near = u < 0.52 ? ease(u / 0.52) : u < 0.72 ? 1 : 1 - ease((u - 0.72) / 0.28);
      // Bring the cartridge up beside the receiver, then seat its nose
      // before releasing it. Anchor the case, not the wrist, to the gate.
      const insert = ease(THREE.MathUtils.clamp((u - 0.52) / 0.15, 0, 1));
      const gun = from === this.left ? this.right : this.left;
      gun.updateMatrix();
      const gap = (1 - insert) * 0.06;
      _gate.set(s * ((pair ? 0.016 : 0.026) + gap), pair ? 0.031 : 0.023, (pair ? 0.02 : -0.024) + gap);
      const mouth = this.gunR!.mouth;
      if (mouth) _gate.set(-mouth.x - gap * 0.5, mouth.y + gap * 0.7, -mouth.z + gap * 0.3);
      else if (this.cls === 'coachgun') {
        const port = this.plan && Math.floor((this.reloadT - this.plan.open) / this.plan.each) % 2 === 1 ? 1 : -1;
        // Follow the breech as the barrel pair tips away from the locks.
        _gate.set(port * 0.014 + s * gap * 0.1, 0.025, -0.139 + gap * 0.35);
      }
      _gate.applyMatrix4(gun.matrix);
      _gate.y += gap * 0.8;
      g.rotation.set(0.24, 0.66 * s, 0.18 * s);
      // (into a hopper they are tipped from the side, not pushed home)
      if (mouth) g.rotateX(-0.8 * insert);
      else {
        g.quaternion.slerp(gun.quaternion, insert);
        if (this.cls === 'coachgun') g.rotateX(-0.55 * insert * rl);
      }
      const roundLength = this.cls === 'coachgun' ? 0.055 : this.cls === 'buffalo' ? 0.07 : 0.036;
      _tip.set(0, 0.004, -0.034 - roundLength * (1 - insert)).applyQuaternion(g.quaternion);
      g.position.set(s * 0.15, -halfH * 0.9 - 0.05, -0.34).lerp(_gate.sub(_tip), near);
      const held = this.round[g === this.feedL ? 0 : 1];
      if (held) held.visible = u < 0.68;
    }
  }
}

const _gate = new THREE.Vector3(), _tip = new THREE.Vector3();
const _at = new THREE.Matrix4(), _by = new THREE.Matrix4(), _q = new THREE.Quaternion(), _one = new THREE.Vector3(1, 1, 1), _tilt = new THREE.Euler();
