// Scene time is in seconds. Each track has an absolute clock, so landing
// on a cut gives the same picture as playing through from the first frame.
import { Object3D, Vector3 } from 'three';
import type { ClipDef, HumanAnim, Key } from './humanAnim';
import type { Humanoid } from './humanoid';
import type { Face } from './folk/face';
import type { HandSide } from './sitting';
import { Stride } from './stride';

type XYZ = [number,number,number];
type Cue = [number,string];
type Frame = [number,...XYZ];
const up = new Vector3(0,1,0);
const axis = new Vector3();

function clip(dur: number, cues: Cue[], keys: Key[]): ClipDef {
  return { dur, hold:true, fadeIn:0, fadeOut:0,
    events:cues.map(([t,name]) => ({t:t/dur,name})),
    keys:keys.map(k => ({...k,t:k.t/dur})) };
}

// The turn starts at the eyes. Body and head angles below are absolute
// intentions, so the face can stay on a mark while the shoulders turn.
function pose(t:number, hips:XYZ, bend:number, turn:number, roll:number,
  pitch:number, look:number, tilt=0, arms?:Key['r']): Key {
  return { t, hips, r:{
    hips:[0,0,0], spine:[bend*.62,turn*.39,roll*.65], chest:[bend*.38,turn*.61,roll*.35],
    neck:[(pitch-bend)*.35,(look-turn)*.34,0], head:[(pitch-bend)*.65,(look-turn)*.66,tilt-roll],
    ...arms,
  }};
}

export const ACTING_CLIPS: Record<string,ClipDef> = {
  deacon_count: clip(6, [
    [.38,'take_weight'],[1.59,'knot'],[2.5,'face'],[2.64,'5.20'],
    [3.37,'sixty'],[3.72,'notice'],[4.29,'stop'],[4.5,'reverse'],[6,'cut'],
  ], [
    pose(0,[-.055,-.017,0],-.04,-.18,.04,-.16,-.19),
    pose(.38,[-.032,-.035,.019],.09,-.11,-.02,.04,-.13),
    pose(.74,[.012,-.015,.032],.04,-.06,-.05,.24,-.14),
    pose(1.59,[.062,-.148,-.045],-.17,.08,-.085,.36,-.06,-.078),
    pose(1.86,[.055,-.135,-.042],-.13,.06,-.061,.33,-.06,-.055),
    pose(2.5,[.036,-.066,-.024],-.048,.02,-.03,.14,-.12),
    pose(2.94,[.029,-.059,-.019],-.03,.01,-.028,.24,-.14),
    pose(3.22,[.02,-.052,-.01],-.02,.014,-.016,.13,-.13),
    pose(3.56,[.015,-.08,-.02],-.068,.021,-.025,.27,-.07),
    pose(3.75,[.013,-.079,-.02],-.062,.026,-.025,.22,.24),
    pose(4.09,[.002,-.073,-.02],-.054,.13,-.029,.086,.96,-.09),
    pose(4.42,[-.024,-.054,-.009],-.025,.31,.003,.163,1.03,-.055),
    pose(6,[-.024,-.054,-.009],-.025,.31,.003,.163,1.03,-.055),
  ]),
  bess_firebox: clip(5, [
    [.28,'brace'],[.83,'steel'],[1.02,'sparks'],[1.42,'leave_shovel'],
    [1.93,'take_maul'],[2,'knees'],[2.31,'rise'],[3.34,'shoulder'],
    [3.68,'look'],[3.91,'grin'],[4,'8.10'],[5,'cut'],
  ], [
    pose(0,[.05,-.17,-.083],.47,-.31,-.12,.31,-.22),
    pose(.28,[.082,-.29,-.12],.6,-.44,-.2,.24,-.04),
    pose(.83,[-.026,-.255,.08],.81,.29,.09,.42,.11),
    pose(1.11,[-.06,-.35,.056],.64,.34,.12,.32,-.05),
    pose(1.42,[-.045,-.36,.04],.6,.21,.1,.41,-.61),
    pose(1.93,[-.099,-.388,-.029],.65,-.38,.23,.54,-.84,-.08),
    pose(2.17,[-.085,-.407,-.045],.7,-.32,.19,.22,-.34,-.09),
    pose(2.31,[-.069,-.38,.046],.58,-.27,.18,.02,-.3),
    pose(2.94,[.047,-.061,.04],.12,.09,-.05,-.12,-.36),
    pose(3.34,[.064,-.018,.014],-.124,.22,-.076,-.19,-.33,-.08),
    pose(3.52,[.058,-.045,.009],-.031,.16,-.047,-.12,-.3),
    pose(3.83,[.055,-.029,.004],-.067,.14,-.05,.06,.26,-.094),
    pose(4.13,[.051,-.022,0],-.077,.062,-.046,-.146,.31,.045),
    pose(4.47,[.051,-.031,0],-.053,.06,-.046,.015,.3,.06),
    pose(4.76,[.051,-.023,0],-.072,.06,-.046,-.077,.31,.07),
    pose(5,[.051,-.023,0],-.072,.06,-.046,-.077,.31,.07),
  ]),
};

const ease = (t:number,a:number,b:number) => {
  const u = Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
};
function path(out: Vector3, t: number, marks: Frame[]) {
  let i=1;
  while (i<marks.length-1 && t>marks[i][0]) i++;
  const a=marks[i-1], b=marks[i], k=ease(t,a[0],b[0]);
  return out.set(a[1]+k*(b[1]-a[1]),a[2]+k*(b[2]-a[2]),a[3]+k*(b[3]-a[3]));
}

const shovel: Frame[] = [
  [0,-.31,1.06,.24],[.28,-.368,.95,.12],[.83,-.136,.92,.423],
  [1.11,-.154,.82,.42],[1.42,-.171,.80,.394],
];
const maul: Frame[] = [
  [1.93,-.385,.664,.276],[2.31,-.371,.734,.307],[2.73,-.544,1.126,.279],
  [3.17,-.464,1.592,.192],[3.34,-.306,1.528,.233],[3.53,-.311,1.493,.24],
  [3.76,-.311,1.52,.239],
];
const maulAxis: Frame[] = [
  [1.93,-.24,-1,.24],[2.38,-.56,-.86,.2],[2.72,-.88,.49,-.22],
  [2.92,-.51,.8,-.34],[3.13,-.02,.56,-.91],[3.34,.51,.042,-.85],[3.57,.49,.088,-.87],
];
const knot: Frame[] = [
  [0,0,1.563,.355],[.38,0,1.593,.355],[.74,0,1.524,.355],[1.59,0,1.136,.355],
  [1.86,0,1.164,.355],[2.5,0,1.327,.355],[3.22,0,1.365,.355],
  [3.56,0,1.276,.355],[3.75,0,1.281,.355],
];

// Empty frames are local to the actor. Scenes can attach the corresponding
// prop with its shaft along +Y. No prop geometry lives in the animation.
export class Acting {
  // Marks are independent of the locomotion history, including after a seek.
  readonly feet = new Stride().feet;
  readonly root = new Object3D();
  readonly marks: Record<string,Object3D> = {};
  private readonly face?: Face;
  private readonly mood: Record<string,number> = {};
  private prior?: { mood: Record<string,number>; yaw:number; pitch:number };
  private readonly hands: Partial<Record<HandSide,Object3D>> = {};

  constructor(readonly name: string, private h: Humanoid, private anim: HumanAnim) {
    this.root.name = name;
    h.root.add(this.root);
    if ('face' in h) {
      const f = this.face = h.face as Face;
      this.prior = { mood:f.mood, yaw:f.lookYaw, pitch:f.lookPitch };
      f.mood = this.mood;
    }
    this.update(0);
  }

  private node(name:string, parent=this.root) {
    if (this.marks[name]) return this.marks[name];
    const node = this.marks[name] = new Object3D();
    node.name = name;
    parent.add(node);
    return node;
  }

  private hand(side:HandSide, target:Object3D | null, roll=0) {
    if ((this.hands[side] ?? null) === target) return;
    this.hands[side] = target ?? undefined;
    this.anim.grip(side,target,roll);
  }

  private eyes(yaw:number,pitch:number) {
    if (this.face) {
      this.face.lookYaw = yaw;
      this.face.lookPitch = pitch;
    }
  }

  update(t:number) {
    switch (this.name) {
      case 'deacon_count': {
        this.feet[0].z = .117;
        this.feet[1].z = -.083;
        const rope = this.node('rope');
        path(rope.position,t,knot);
        const upper = this.node('upper',rope), lower = this.node('lower',rope);
        upper.position.y = .107;
        lower.position.y = -.107;
        this.hand('L',upper,-.86);
        this.hand('R',lower);
        // The upper hand has to bear the weight, including through the count.
        this.h.sockets.handL.userData.gripCurl=1;
        this.h.sockets.handR.userData.gripCurl=.8;
        this.eyes(.36*(ease(t,3.46,3.66)-ease(t,3.8,4.2)),-.16+.19*ease(t,3.51,3.77));
        this.mood.squint=.51*ease(t,3.74,4.18);
        this.mood.press=.36*ease(t,3.58,3.92);
        break;
      }
      case 'bess_firebox': {
        // One knee folds below the body. The forward boot takes the
        // load before the rear heel comes down under the shoulder.
        const rise=ease(t,2.21,2.87), knee=ease(t,.64,1.94)*(1-rise);
        this.feet[0].x=.169;
        this.feet[0].z=.15;
        this.feet[1].x=-.185;
        this.feet[1].z=-.15-.44*knee;
        this.feet[1].pitch=1.17*knee;
        const spade=this.node('shovel'), mallet=this.node('maul');
        path(spade.position,t,shovel);
        spade.quaternion.setFromUnitVectors(up,axis.set(.69,-.18+.45*ease(t,.69,1.12),.76).normalize());
        path(mallet.position,t,maul);
        mallet.quaternion.setFromUnitVectors(up,path(axis,t,maulAxis).normalize());
        const front=this.node('shaft',spade);
        front.position.y=.317;
        // Leave the shovel in the furnace. The right hand reaches down to
        // the maul while the left braces on the thigh, then falls free.
        const right=this.node('right'), left=this.node('left');
        const take=ease(t,1.42,1.93), drop=ease(t,1.33,1.86);
        right.position.copy(spade.position).lerp(mallet.position,take);
        right.quaternion.copy(spade.quaternion).slerp(mallet.quaternion,take);
        left.position.copy(front.position).applyQuaternion(spade.quaternion).add(spade.position);
        left.position.lerp(axis.set(.242,.69,.299),drop);
        const relax=ease(t,2.35,2.95);
        left.position.lerp(axis.set(.355,.928,.102),relax);
        left.quaternion.copy(spade.quaternion).slerp(this.root.quaternion,drop);
        this.hand('R',right);
        this.hand('L',left);
        this.h.sockets.handR.userData.gripCurl=.6-.48*Math.sin(Math.PI*take);
        this.h.sockets.handL.userData.gripCurl=.6-.47*drop+.17*relax;
        this.eyes(.43*(ease(t,3.35,3.58)-ease(t,3.68,3.92)),-.17+.22*ease(t,3.36,3.61));
        const grin=ease(t,3.79,4.08);
        this.mood.smileL=.89*grin;
        this.mood.smileR=.67*grin;
        this.mood.squint=.48*grin;
        this.mood.browOutR=.55*grin;
        break;
      }
    }
  }

  end() {
    this.hand('L',null);
    this.hand('R',null);
    if (this.face && this.prior && this.face.mood===this.mood) {
      this.face.mood=this.prior.mood;
      this.face.lookYaw=this.prior.yaw;
      this.face.lookPitch=this.prior.pitch;
    }
    this.root.removeFromParent();
  }
}
