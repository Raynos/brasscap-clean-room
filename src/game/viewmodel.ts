// The hands and guns in first person: arms, draw, recoil, reload, sway.
import * as THREE from 'three';
import { disposeTree } from '../render/dispose';
import { MeshBuilder, mixCol, type Col } from '../chars/build';
import { buildWeapon, type WeaponModel } from '../chars/weapons';
import { makeLit } from '../render/lit';
import type { WeaponClass } from './defs';
import { aimAt, DRAW_FIRE, drawPose, feedPhase, reloadLength, type Reload } from './hands-logic';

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

/** A gloved fist round the grip, the glove's short gauntlet, the coat's turned cuff, and its sleeve running down out of frame. */
function buildArm(sleeve: Col, skin: Col, toX: number, toY: number, toZ: number, rake = 0): THREE.Mesh {
  const m = new MeshBuilder();
  // the fist lies along the grip it holds: a revolver's is raked back (chars/weapons.ts), and a fist
  // set upright left the grip standing out behind it
  m.push();
  if (rake) m.translate(0, -0.012, -0.012).rotate(rake, 0, 0);
  m.blob(0, -0.05, -0.004, 0.03, 0.05, 0.04, 7, 4, skin, 0);
  m.box(0, -0.028, 0.03, 0.044, 0.026, 0.03, skin, 0);
  m.blob(-Math.sign(toX) * 0.026, -0.03, 0.006, 0.014, 0.03, 0.02, 5, 3, skin, 0);
  const w0 = m.xf(0, -0.07, -0.012);
  m.pop();
  // (the sleeve starts a hand's breadth under the fist: with a long glove and the sleeve out of frame
  // the arm was all glove, and the hero's cream coat was nowhere in his own hands)
  const wx = w0.x + toX * 0.07;
  const wy = w0.y - 0.008 + toY * 0.045;
  const wz = w0.z - 0.004 + toZ * 0.07;
  m.rod([w0.x, w0.y, w0.z], [wx, wy, wz], 0.03, 0.035, 7, skin, 0);
  // The coat's cloth, paled toward the cream it shows in the sun on his back: a hand from the eye and
  // turned from the light, the coat's own dust colour came out brick orange.
  const cloth = mixCol(sleeve, 0xe6d8bc, 0.32);
  m.rod([wx, wy, wz], [wx + toX * 0.035, wy + toY * 0.035, wz + toZ * 0.035], 0.045, 0.047, 8, cloth, 0);
  m.rod([wx + toX * 0.03, wy + toY * 0.03, wz + toZ * 0.03], [toX, toY, toZ], 0.043, 0.058, 8, cloth, 0);
  const mesh = new THREE.Mesh(m.geometry(), handMaterial());
  mesh.frustumCulled = false;
  return mesh;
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
};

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
  private sleeve: Col;
  private skin: Col;

  constructor(camera: THREE.Camera, sleeve: Col, skin: Col) {
    this.sleeve = sleeve;
    this.skin = skin;
    this.root.scale.setScalar(0.22);
    this.root.add(this.right, this.left, this.feedR, this.feedL);
    this.root.visible = false;
    camera.add(this.root);
  }

  private fittings = 0;
  set(cls: WeaponClass | null, fittings = 0): void {
    if (cls === this.cls && this.fittings === fittings) return;
    this.fittings = fittings;
    this.cls = cls;
    this.round.length = 0;
    this.support = null;
    for (const g of [this.right, this.left, this.feedR, this.feedL]) {
      for (const c of [...g.children]) {
        disposeTree(c, []);
      }
    }
    this.gunR = this.gunL = null;
    if (!cls) return;
    const mk = (g: THREE.Group, mirror: boolean): WeaponModel => {
      const w = buildWeapon(cls, undefined, fittings);
      // weapons point +z; the camera looks down -z
      const turn = new THREE.Group();
      turn.rotation.y = Math.PI;
      turn.add(w.mesh);
      w.mesh.frustumCulled = false;
      w.mesh.material = handMaterial();
      const s = mirror ? 1 : -1;
      turn.add(buildArm(this.sleeve, this.skin, s * (cls === 'revolvers' ? 0.02 : 0.13), -0.4, -0.34, cls === 'revolvers' ? 0.42 : 0));
      g.add(turn);
      return w;
    };
    this.gunR = mk(this.right, false);
    if (cls === 'revolvers') this.gunL = mk(this.left, true);
    else {
      // the off hand under the fore-end
      const turn = this.right.children[0]!;
      const arm = buildArm(this.sleeve, this.skin, 0.44, -0.62, -0.2);
      arm.position.copy(this.gunR.support);
      arm.position.y -= 0.01;
      turn.add(arm);
      this.support = arm;
    }
    // the hand that feeds it, a round between finger and thumb
    for (const [g, s] of cls === 'revolvers' ? ([[this.feedL, 1], [this.feedR, -1]] as const) : ([[this.feedL, 1]] as const)) {
      const turn = new THREE.Group();
      turn.rotation.y = Math.PI;
      turn.add(buildArm(this.sleeve, this.skin, s * 0.16, -0.34, -0.22));
      const m = new MeshBuilder();
      const [r, l] = cls === 'coachgun' ? [0.011, 0.055] : cls === 'buffalo' ? [0.008, 0.07] : [0.0065, 0.036];
      m.rod([0, 0.004, 0.034], [0, 0.004, 0.034 + l * 0.7], r, r, 7, cls === 'coachgun' ? 0x9c2f22 : 0xd9a441, 0.9);
      m.rod([0, 0.004, 0.034 + l * 0.7], [0, 0.004, 0.034 + l], r * 0.85, r * 0.45, 7, cls === 'coachgun' ? 0x9c2f22 : 0x8a8580, 0.6);
      const round = new THREE.Mesh(m.geometry(), handMaterial());
      round.frustumCulled = false;
      this.round.push(round);
      turn.add(round);
      g.add(turn);
    }
    this.draw();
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
        if (this.cls === 'revolvers' && (this.reloadT - p.open) / p.each >= Math.ceil(p.rounds / p.at / 2)) filling = -1;
      }
    }
    // pushed home, the gun gives to it
    const push = feed >= 0 ? Math.max(0, 1 - Math.abs(feed - 0.67) / 0.12) : 0;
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
    const hipY = -Math.min(-def.hip.y, halfH * 0.44);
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
        x0 + d[0]! * side + bx * side + this.swayX * 0.5 + mine * ((pair ? 0.05 * side : 0.02) - x0) * 0.8,
        y0 + d[1]! + by + breathe - down * 0.4 + this.swayY * 0.5 + mine * (pair ? 0.05 : 0.02) - wait * 0.45 - push * mine * 0.012,
        z0 + d[2]! + kick * 0.05 + lever * 0.03 + mine * 0.08,
      );
      g.rotation.set(
        rx + d[3]! + kick * 0.26 - down * 0.9 + this.swayY - lever * 0.22 + mine * (pair ? 0.75 : 0.3) - wait * 0.7 - push * mine * 0.05,
        ry + this.swayX + mine * (pair ? 0.35 * side : 0.42),
        roll + d[4]! * side + lever * 0.25 + mine * (pair ? 0.4 * side : 0.5),
      );
    };
    place(this.right, 1, this.kick[0]!, false);
    if (this.gunL) place(this.left, -1, this.kick[1]!, true);

    // ---- the feeding hand: from the belt, up to the gate, in, and away for the next
    // (a long gun comes over the shoulder in one hand, and the other meets it as it levels)
    if (this.support) this.support.visible = rl < 0.35 && this.drawS > 0.32;
    const from = pair && filling < 0 ? this.right : this.left;
    const g = pair && filling < 0 ? this.feedR : this.feedL;
    this.feedR.visible = this.feedL.visible = false;
    if (rl > 0.35 && (feed >= 0 || !pair)) {
      g.visible = true;
      const s = pair && filling < 0 ? 1 : -1;
      const u = feed < 0 ? 0 : feed;
      const ease = (t: number) => t * t * (3 - 2 * t);
      const near = u < 0.55 ? ease(u / 0.55) : u < 0.75 ? 1 : 1 - ease((u - 0.75) / 0.25) * 0.8;
      // the gate, in the hands' space
      (from === this.left ? this.right : this.left).updateMatrix();
      _gate.set(0, pair ? 0.03 : 0.022, pair ? -0.045 : 0.03);
      _gate.set(-_gate.x, _gate.y, -_gate.z).applyMatrix4((from === this.left ? this.right : this.left).matrix);
      g.position.set(s * 0.15, -halfH * 0.9 - 0.05, -0.34).lerp(_gate, near);
      g.rotation.set(0.25, -0.5 * s, 0.2 * s);
      const held = this.round[g === this.feedL ? 0 : 1];
      if (held) held.visible = u < 0.68;
    }
  }
}

const _gate = new THREE.Vector3();
