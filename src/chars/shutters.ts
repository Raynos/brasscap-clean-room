// At Fitch's the counter reaches most of the way across the room. Leave
// the hammer on the bench, round the free end and work the two leaves from
// inside. The same path runs backwards if another shot interrupts the return.
import { Euler, type Object3D, Quaternion, Vector3 } from 'three';
import type { Hinges } from '../world/hinges';
import type { WorkSpot } from './townWork';
import type { HumanAnim } from './humanAnim';
import type { StreetAlarm } from './shelter';
import type { Humanoid } from './humanoid';
import { B } from './skeleton';
import { solveLimb } from './rig';
import { ease } from './loading';

export const SHUTTERS = 'guns-shutters';
type Stand = NonNullable<ReturnType<Hinges['stand']>>;
const wrist = new Vector3(), pole = new Vector3(), offset = new Vector3();
const angle = new Euler(), hand = new Quaternion(), facing = new Quaternion();
const delay = .5;
const start = .54, finish = 1.13;
const end = finish+delay+.48;
const normal = new Vector3(), inHand = new Vector3();
const inverse = new Quaternion();
const palms = new WeakMap<Humanoid,Vector3[][]>();

// Once per worker. The fingers of his left hand are looser than the right.
// Keep the contact points in wrist space so both fists can roll on the wood.
function palmPoints(h: Humanoid) {
  let points = palms.get(h);
  if (points) return points;
  const {position,skinIndex} = h.mesh.geometry.attributes;
  points = [[],[]];
  for (let i=0; i<position.count; i++) {
    const j = skinIndex.getX(i);
    if (j !== B.handR && j !== B.handL) continue;
    points[j === B.handR ? 0 : 1].push(new Vector3().fromBufferAttribute(position,i)
      .applyMatrix4(h.rig.skeleton.boneInverses[j]));
  }
  palms.set(h,points);
  return points;
}

export class ShutterRun {
  private readonly path: Vector3[];
  private readonly lengths: number[] = [0];
  private readonly length: number;
  private distance = 0;
  private phase = 0;
  private readonly shut = [0,0];
  private readonly reach = [0,0];
  private peek = 0;
  private elapsed = 0;
  private readonly hammer: Object3D;

  constructor(private hinges: Hinges, private stand: Stand, private home: WorkSpot,
    private root: Object3D, private anim: HumanAnim) {
    const c = Math.cos(stand.facing), s = Math.sin(stand.facing);
    const at = (x:number,z:number) => new Vector3(stand.x+c*x+s*z, stand.y, stand.z-s*x+c*z);
    this.path = [new Vector3().copy(home.position),at(.31,-4.78),at(.31,-2.93),at(0,0)];
    for (let i=1; i<this.path.length; i++)
      this.lengths.push(this.lengths[i-1]+this.path[i].distanceTo(this.path[i-1]));
    this.length = this.lengths[3];
    this.hammer = anim.leaveHammer();
    anim.shelter = undefined;
  }

  private walk(dt:number, out:boolean) {
    const p = this.root.position;
    const remaining = out ? this.length-this.distance : this.distance;
    const step = Math.min(remaining, dt*Math.min(out ? 3.55 : 1.77, .44+remaining*5));
    this.distance = step === remaining ? (out ? this.length : 0) : this.distance+(out ? step : -step);
    let i = 1;
    while (this.distance > this.lengths[i]) i++;
    const a = this.path[i-1], b = this.path[i];
    p.lerpVectors(a,b,(this.distance-this.lengths[i-1])/(this.lengths[i]-this.lengths[i-1]));
    const heading = Math.atan2(b.x-a.x,b.z-a.z)+(out ? 0 : Math.PI);
    const target = step === remaining ? (out ? this.stand.facing : this.home.facing) : heading;
    const turn = target-this.root.rotation.y;
    const yaw = Math.atan2(Math.sin(turn),Math.cos(turn));
    this.root.rotation.y += Math.min(7*dt,Math.max(-7*dt,yaw));
    this.anim.speed = dt ? step/dt : 0;
    this.anim.moveAngle = step ? Math.atan2(Math.sin(heading-this.root.rotation.y),Math.cos(heading-this.root.rotation.y)) : 0;
    return step === remaining && Math.abs(yaw) <= 7*dt;
  }

  update(dt:number, alarm?: StreetAlarm) {
    const a = this.anim;
    this.elapsed += dt;
    a.shelter = undefined;
    if (!this.phase && !this.walk(dt,!!alarm)) {
      if (alarm) a.shelter = alarm;
    } else if (!this.phase && !alarm) {
      this.hammer.matrixWorldAutoUpdate = true;
      a.shutters = undefined;
      a.speed = a.moveAngle = 0;
      a.workAt(this.home);
    } else {
      a.speed = a.moveAngle = 0;
      // On the return, open just the second leaf a crack and look out.
      const slow = alarm ? 0 : ease((this.phase-1.32)/.095)*ease((1.51-this.phase)/.075);
      this.peek += (slow-this.peek)*(1-Math.exp(-dt*10));
      this.phase = Math.min(end,Math.max(0,this.phase+dt*(alarm ? 1 : -.9+.77*slow)));
      for (let i=0; i<2; i++) {
        const p = this.phase-i*delay;
        this.shut[i] = ease((p-start)/(finish-start));
        this.reach[i] = ease((p-start+.32)/.32)*ease((finish+.28-p)/.28);
      }
      this.hinges.close(SHUTTERS,this.shut[0],this.shut[1]);
    }
    if (this.root.visible) a.update(dt);
  }

  // Bend below the lifted sash to reach out. Pull the head back inside
  // before the leaves meet, then sink out of sight underneath the sill.
  pose(h: Humanoid) {
    if (!this.phase) return;
    const {rot:r,off} = h.rig;
    const w = ease(this.phase/.36), back = ease((this.shut[1]-.76)/.24);
    const duck = ease((this.phase-finish-delay)/.47);
    // Move the belt under the reaching shoulder. The eyes cross to the
    // second handle just before the weight does.
    const lean = (2*ease((this.phase-.79)/.31)-1)*(1-ease((this.phase-1.31)/.29));
    const gaze = (2*ease((this.phase-.65)/.26)-1)*(1-ease((this.phase-1.29)/.29));
    const bend = .83-.33*back+.55*duck;
    const look = Math.sin(this.elapsed*3.3);
    const set = (i:number,x:number,y=0,z=0) => {
      r[i*3] += (x-r[i*3])*w;
      r[i*3+1] += (y-r[i*3+1])*w;
      r[i*3+2] += (z-r[i*3+2])*w;
    };
    off[0] += (.082*lean-off[0])*w;
    off[1] += (-.188-.45*duck+.012*look-off[1])*w;
    off[2] += (.216-.16*back-.12*duck-off[2])*w;
    set(B.hips,.29*bend,.05*lean,-.077*lean);
    set(B.spine,.47*bend,.05*lean,-.105*lean);
    set(B.chest,.24*bend,.08*lean,-.084*lean);
    set(B.neck,-.3*bend,.08*look+.15*gaze);
    set(B.head,-.58*bend-.12*this.peek,.22*look+.41*this.peek+.37*gaze,.12*lean);
    for (const side of [-1,1]) {
      const arm = side>0 ? B.armL : B.armR;
      set(arm,-.22+.39*duck,0,side*.32);
      set(arm+1,-1.29-.52*duck);
    }
  }

  hands(h: Humanoid) {
    if (!this.reach[0] && !this.reach[1]) return;
    const b = h.rig.bones;
    b[B.chest].updateWorldMatrix(true,false);
    h.root.getWorldQuaternion(facing);
    const handles = this.hinges.hands(SHUTTERS);
    const palms = palmPoints(h);
    // The free edges start 2.79 m apart. Catch each slat just outboard
    // of its pin, then slide to the free edge over the last part of the arc.
    for (let i=0; i<2; i++) {
      if (!this.reach[i]) continue;
      const catchUp = ease((this.shut[i]-.62)/.38);
      const side = i ? 1 : -1;
      const leaf = this.stand.facing-side*Math.PI*this.shut[i];
      const arm = i ? B.armL : B.armR;
      const socket = i ? h.sockets.handL : h.sockets.handR;
      const along = -side*.596*(1-catchUp);
      const p = handles[i];
      if (!p) continue;
      p.x += along*Math.cos(leaf);
      p.z -= along*Math.sin(leaf);
      p.y -= .30;
      hand.setFromEuler(angle.set(-1.32,side*(1.17-1.51*catchUp),0,'YXZ')).premultiply(facing);
      wrist.copy(p).sub(offset.copy(socket.position).applyQuaternion(hand));
      // The mark is in the middle of a 50 mm leaf. Rest the nearest
      // knuckle on its inside face as the palm rolls over the edge.
      normal.set(Math.sin(leaf),0,Math.cos(leaf));
      inHand.copy(normal).applyQuaternion(inverse.copy(hand).invert());
      let nearest = Infinity;
      for (const v of palms[i]) nearest = Math.min(nearest,v.dot(inHand));
      if (Number.isFinite(nearest)) wrist.addScaledVector(normal,.025-nearest+offset.dot(normal));
      pole.set(side*.16,-.65,1);
      solveLimb(b[B.chest],b[arm],b[arm+1],b[arm+2],wrist,pole,hand,this.reach[i]);
    }
  }
}
