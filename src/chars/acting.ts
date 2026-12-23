// Scene time is in seconds. Each track has an absolute clock, so landing
// on a cut gives the same picture as playing through from the first frame.
import { Object3D, Vector3 } from 'three';
import type { ClipDef, HumanAnim, Key } from './humanAnim';
import type { Humanoid } from './humanoid';
import type { Face } from './folk/face';
import { SEAT_CLIPS, COACH_POSES, type HandSide } from './sitting';
import { B } from './skeleton';
import { Stride } from './stride';

type XYZ = [number,number,number];
type Cue = [number,string];
type Frame = [number,...XYZ];
const X = new Vector3(1,0,0);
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
  hobb_fuse: clip(6, [
    [.51,'rock'],[1.04,'look'],[2.09,'ember'],[2.48,'wharf'],[3.25,'stand'],
    [4.47,'belt'],[4.5,'bars'],[4.78,'9.10'],[6,'cut'],
  ], [
    pose(0,[0,-.393,-.042],-.17,-.18,.052,-.2,-.21,.08),
    pose(.51,[0,-.398,.021],.095,-.21,.019,.08,-.28,.039),
    pose(.98,[0,-.393,-.041],-.18,-.17,.062,.04,-.22),
    pose(1.22,[0,-.395,-.014],-.06,-.18,.042,.41,-.83,.07),
    pose(1.65,[-.018,-.398,.013],.28,-.36,.096,.48,-.62),
    pose(2.09,[-.04,-.4,.042],.44,-.47,.14,.54,-.63),
    pose(2.39,[-.04,-.4,.042],.44,-.47,.14,.54,-.63),
    pose(2.7,[.02,-.391,.063],.29,-.15,.043,-.03,.43),
    pose(3.25,[.074,-.361,.242],.75,.07,-.099,.26,.32),
    pose(3.96,[.047,-.023,.388],-.063,.18,-.01,-.17,.36),
    pose(4.22,[.061,-.057,.371],.04,.19,-.03,.09,.35),
    pose(4.52,[.068,-.03,.38],-.109,.24,-.071,.05,.27,.1),
    pose(5.21,[.069,-.035,.38],-.07,.27,-.061,.14,.285,.087),
    pose(5.55,[.069,-.026,.38],-.12,.24,-.066,-.064,.28,.069),
    pose(6,[.069,-.026,.38],-.12,.24,-.066,-.064,.28,.069),
  ]),
  pim_lantern: clip(10, [
    [.47,'valve'],[3,'seam'],[3.36,'lift'],[6.44,'hold'],[7,'wide'],
    [7.68,'wall'],[8.11,'gasp'],[8.94,'boot'],[9.47,'gravel'],[10,'cut'],
  ], [
    pose(0,[.04,-.05,0],.13,-.18,-.04,.31,-.24),
    pose(2.55,[.058,-.095,0],.29,-.29,-.063,.54,-.36),
    pose(3.02,[.058,-.095,0],.29,-.29,-.063,.04,-.61),
    pose(3.55,[-.045,-.108,0],.36,-.26,.092,.12,-.58),
    pose(4.81,[-.055,-.039,.055],.16,-.09,.117,-.27,-.24),
    pose(6.43,[.031,-.023,.104],.05,.26,-.026,-.37,.17),
    pose(7.37,[.031,-.023,.104],.05,.26,-.026,-.37,.17),
    pose(7.91,[.029,-.023,.104],.02,.22,-.028,-.64,.14),
    pose(8.19,[.025,-.024,.093],-.13,.17,-.13,-.74,.19),
    pose(8.43,[.091,-.13,.01],-.19,.12,-.13,-.59,.14),
    pose(8.94,[-.066,-.146,-.32],-.32,-.14,.18,-.42,.13),
    pose(9.46,[-.05,-.081,-.46],-.19,-.22,.094,-.44,.12),
    pose(9.7,[-.05,-.119,-.432],.04,-.17,.11,-.36,.12),
    pose(10,[-.05,-.105,-.44],-.021,-.19,.1,-.41,.12),
  ]),
  crowe_steam: clip(12,[
    [.62,'pick_1'],[1.45,'pick_2'],[2.36,'pick_3'],[3,'steam'],[3.75,'boot_r'],
    [4.55,'boot_l'],[5.36,'boot_r'],[5.87,'settle'],[6,'visor'],[6.15,'12.30'],
    [9,'winch'],[11,'name'],[12,'cut'],
  ],[
    pose(0,[.01,-.055,0],.17,-.07,.04,.28,-.11),
    pose(2.35,[.01,-.055,0],.17,-.07,.04,.28,-.11),
    pose(2.78,[.012,-.054,0],.16,-.07,.04,.008,.12),
    pose(3.11,[.095,-.103,.028],.24,-.16,-.09,.14,.06),
    pose(3.44,[.074,-.041,.132],.141,-.11,-.063,.21,.035),
    pose(3.75,[-.02,-.088,.278],.18,-.215,.026,.084,0),
    pose(3.86,[-.084,-.124,.34],.225,-.125,.08,.157,-.02),
    pose(4.18,[-.089,-.051,.49],.141,.128,.093,.044,-.064),
    pose(4.55,[.026,-.079,.694],.149,.181,-.03,.082,.06),
    pose(4.68,[.082,-.131,.759],.21,.064,-.077,.13,.043),
    pose(4.98,[.087,-.046,.94],.18,-.052,-.111,.041,.018),
    pose(5.36,[-.042,-.102,1.09],.18,-.2,.02,.12,.075),
    pose(5.49,[-.068,-.137,1.142],.245,-.178,.09,.19,.082),
    pose(5.87,[-.033,-.061,1.212],.093,-.12,.063,.245,.05),
    pose(6.28,[-.04,-.053,1.214],.04,-.17,.049,-.08,.09),
    pose(7.51,[-.04,-.058,1.214],.069,-.17,.049,.052,.09),
    pose(8.78,[-.04,-.053,1.214],.054,-.17,.049,-.028,.09),
    pose(11,[-.04,-.053,1.214],.054,-.17,.049,-.028,.09),
    pose(12,[-.04,-.053,1.214],.068,-.17,.049,.013,.11),
  ]),
  sam_winch: clip(12,[[9,'winch'],[9.44,'chain'],[9.66,'notice'],[10.42,'recognise'],[11,'name'],[12,'cut']],[
    pose(0,[.043,-.103,.013],.36,-.14,-.09,.52,-.21),
    pose(9,[.043,-.103,.013],.36,-.14,-.09,.52,-.21),
    pose(9.44,[-.053,-.126,.027],.51,.12,.07,.48,-.06),
    pose(9.72,[-.051,-.124,.023],.49,.13,.07,.14,-.44),
    pose(10.14,[-.052,-.094,.006],.31,-.07,.03,-.16,-.91,-.08),
    pose(10.42,[-.06,-.06,-.007],.11,-.33,.06,-.026,-.88,-.087),
    pose(10.72,[-.06,-.067,-.007],.149,-.31,.064,.043,-.86,-.063),
    pose(12,[-.06,-.067,-.007],.149,-.31,.064,.043,-.86,-.063),
  ]),
};

const lastBlows=[.62,1.45,2.36];
for(const [i,hit] of lastBlows.entries()) {
  // All three start with the mine clock. The first stops while the other
  // two have one and two strokes still to do.
  const keys:Key[]=[];
  for(let n=i;n>=0;n--) {
    const s=hit-n*.86;
    keys.push(
      pose(s-.53,[.045,-.059,-.03],-.13,-.35,-.071,.16,-.09),
      pose(s-.37,[.051,-.031,.01],-.19,-.31,-.058,.29,-.087),
      pose(s,[-.032,-.27,.12],.85,.2,.16,.54,-.12),
      pose(s+.095,[-.051,-.28,.113],.76,.14,.184,.61,-.09));
  }
  keys.push(
    pose(hit+.29,[-.049,-.203,.095],.57,.14,.13,.14,-.63),
    pose(hit+.59,[-.038,-.144,.055],.29,-.121,.08,-.13,-.98),
    pose(3.1,[-.038,-.144,.055],.29,-.121,.08,-.13,-.98));
  ACTING_CLIPS['miner_stop_'+(i+1)]=clip(3.1,[[hit,'iron'],[hit+.23,'notice'],[3,'steam']],keys);
}

// Run alongside the car clock. The chain at rest is fixed relative to the
// bench. Ruth brings her short length of slack up over Hanna's shoulder.
export const COACH_ACTING = COACH_POSES.map(p=>'coach_'+p.slice(4));
const notices = [1.33,.29,2.06,1.82,1.08,.77,1.62,4.26,1.04];
for (const [i,seat] of COACH_POSES.entries()) {
  const ref=SEAT_CLIPS[seat].keys[0].r!;
  const at=notices[i], direction=i<5?1:-1;
  const change=(t:number,lift:number,turn:number,lean:number):Key=>{
    const r={...ref};
    const add=(name:keyof typeof B,x:number,y:number,z:number)=>{
      const v=ref[name]!;
      r[name]=[v[0]+x,v[1]+y,v[2]+z];
    };
    add('head',-.38*lift,direction*.41*turn,-.09*turn);
    add('neck',-.15*lift,direction*.19*turn,0);
    add('chest',-.14*lean,direction*.11*turn,.12*lean);
    add('spine',-.12*lean,direction*.1*turn,.17*lean);
    return {t,r};
  };
  const sleep=i===7, shield=i===8, w=sleep?.11:i===1?.55:i===4?.45:1;
  const l=shield?-1.12:sleep?.13:i===3?1.13:.41;
  const look=i===1?1.3:i===5?1.34:i===8?-.89:sleep?.12:.76;
  ACTING_CLIPS[COACH_ACTING[i]]=clip(6,[
    [at,sleep?'stir':i===1?'first_look':'notice'],[at+.44,'chain'],
    [at+.95,shield?'shield':'hold'],[6,'cut'],
  ],[
    change(0,0,0,0),change(at,.02,0,0),change(at+.36,w,look*.85,0),
    change(at+.91,w*.91,look,l),change(at+1.42,w*.82,look*.88,l*.94),
    change(6,w*.84,look*.88,l*.96),
  ]);
}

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

const cigar: Frame[] = [
  [0,-.125,1.228,.112],[.51,-.128,1.176,.292],[.98,-.12,1.21,.117],
  [1.3,-.19,1.14,.26],[2.09,-.365,.835,.466],
];
const lamp:Frame[] = [
  [0,-.265,.965,.25],[2.55,-.35,.874,.298],[3.36,-.371,.87,.3],
  [4.81,-.339,1.366,.496],[6.44,-.082,1.746,.586],[8.12,-.082,1.746,.586],
  [8.43,-.246,1.52,.405],[8.94,-.472,1.085,-.04],[9.56,-.415,1.133,-.17],
  [10,-.421,1.066,-.143],
];
const beltR:Frame[] = [
  [2.39,-.365,.835,.466],[2.78,-.39,.789,.359],[3.25,-.275,.815,.522],
  [3.72,-.329,1.03,.591],[4.19,-.281,.967,.586],[4.47,-.104,1.024,.551],
];
const beltL:Frame[] = [
  [0,.283,.788,.132],[.51,.28,.77,.254],[.98,.283,.788,.132],
  [2.12,.194,.784,.373],[2.78,.214,.746,.475],[3.25,.275,.74,.632],
  [3.88,.364,.963,.549],[4.19,.244,1.015,.499],
];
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

  private readonly passenger:number;
  constructor(readonly name: string, private h: Humanoid, private anim: HumanAnim) {
    this.passenger=COACH_ACTING.indexOf(name);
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

  get chair() { return COACH_POSES[this.passenger]; }
  private cuffL = new Vector3();
  private cuffR = new Vector3();

  private coach(t:number) {
    const seat=this.anim.seat;
    const i=this.passenger, scale=this.h.root.scale.y;
    const y=(seat?.y??.46)/scale,z=(seat?.z??0)/scale;
    const cover=i===8?ease(t,1.4,2.1):0;
    const nod=ease(t,notices[i]-.17,notices[i]+.08);
    const chain=this.node('chain');
    chain.position.set(.318*cover,y+.264/scale+.327*cover,z+.337/scale-.036*cover);
    chain.rotation.z=-.71*cover;
    const l=this.node('cuffL',chain),r=this.node('cuffR',chain);
    l.position.x=.047; r.position.x=-.047;
    l.getWorldPosition(this.cuffL);r.getWorldPosition(this.cuffR);
    this.anim.hold('L',this.cuffL,'wrist');
    this.anim.hold('R',this.cuffR,'wrist');
    this.h.sockets.handR.userData.gripCurl=.56;
    this.h.sockets.handL.userData.gripCurl=.52;
    if(i===7) {
      this.mood.blinkL=this.mood.blinkR=1-.11*nod;
      this.mood.lidsDown=1;
      this.mood.jaw=.13;
    } else {
      this.eyes((i<5?.33:-.33)*(nod-ease(t,notices[i]+.31,notices[i]+.68)),.19*nod);
      this.mood.wide=(i===1?.78:.39)*nod;
      this.mood.browUp=(i===8?.87:.43)*nod;
    }
  }

  update(t:number) {
    if (this.chair) return this.coach(t);
    switch (this.name) {
      case 'hobb_fuse': {
        const rocker=this.node('rocker');
        rocker.position.y=.46;
        rocker.rotation.x=-.105+.206*ease(t,0,.51)-.206*ease(t,.51,.98)+.22*ease(t,.98,2.09)-.115*ease(t,3.3,3.93);
        this.feet[0].z=.42;
        this.feet[1].z=.32;
        const smoke=this.node('cigar'), fuse=this.node('fuse');
        path(smoke.position,t,cigar);
        smoke.rotation.x=1.43+.56*ease(t,1.15,2.09);
        fuse.position.set(-.365,.835,.466).addScaledVector(axis.set(0,1,0).applyAxisAngle(X,1.99),.097);
        const right=this.node('right'), left=this.node('left');
        right.position.copy(smoke.position).lerp(path(axis,t,beltR),ease(t,2.39,2.78));
        right.rotation.x=smoke.rotation.x*(1-ease(t,2.39,2.78));
        smoke.visible=t<2.5;
        path(left.position,t,beltL);
        this.hand('R',right);
        this.hand('L',left);
        this.h.sockets.handR.userData.gripCurl=.79-.48*ease(t,2.39,2.78);
        this.h.sockets.handL.userData.gripCurl=.28;
        this.eyes(-.28*ease(t,.88,1.1)+.61*ease(t,2.27,2.55)-.29*ease(t,2.72,3),.22*(1-ease(t,2.3,2.49)));
        this.mood.smileL=.61*ease(t,4.22,4.62);
        this.mood.browOutL=.5*ease(t,4.5,4.74);
        break;
      }
      case 'pim_lantern': {
        const lantern=this.node('lantern');
        path(lantern.position,t,lamp);
        this.hand('R',lantern);
        lantern.rotation.z=Math.PI/2;
        const left=this.node('left');
        const step=ease(t,8.4,8.94), catchUp=ease(t,8.97,9.47);
        this.feet[1].z=-.058-.514*step;
        this.feet[1].y=.117*Math.sin(Math.PI*step);
        this.feet[0].z=.145-.433*catchUp;
        this.feet[0].y=.081*Math.sin(Math.PI*catchUp);
        const startle=ease(t,7.86,8.42), brace=ease(t,8.53,9.13);
        left.position.set(.326+.175*startle,.98+.41*startle-.23*brace,.227+.13*startle-.573*step);
        this.hand('L',left);
        this.h.sockets.handL.userData.gripCurl=.32-.29*startle;
        this.eyes(-.21+.36*ease(t,3,4.53),-.19+.52*ease(t,2.46,2.91));
        this.mood.wide=.89*ease(t,7.61,7.82);
        this.mood.jaw=.27*ease(t,8.03,8.16);
        this.mood.browUp=.66*ease(t,7.54,7.92);
        break;
      }
      case 'crowe_steam': {
        const left=this.feet[0], right=this.feet[1];
        const a=ease(t,3.09,3.75), b=ease(t,3.87,4.55), c=ease(t,4.71,5.36), d=ease(t,5.51,5.87);
        right.z=-.11+.61*a+.84*c;
        left.z=.1+.81*b+.235*d;
        left.y=.104*Math.sin(b*Math.PI)+.05*Math.sin(d*Math.PI);
        right.y=.095*Math.sin(a*Math.PI)+.09*Math.sin(c*Math.PI);
        left.x=.171;
        right.x=-.164;
        const maul=this.node('maul'),gun=this.node('gun');
        const boiler=this.node('boiler',this.h.rig.bones[B.chest]);
        boiler.position.set(0,.036,.182);
        const off=this.h.rig.off;
        const swing=.12*Math.sin((t-3.42)*3.89)*ease(t,3,3.42)*(1-ease(t,5.39,6.04));
        maul.position.set(off[0]-.386,1.005+off[1],off[2]+.088+swing);
        gun.position.set(off[0]+.363,1.016+off[1],off[2]+.129-swing);
        maul.rotation.x=-.14-swing;
        gun.rotation.x=-.245+swing*.7;
        this.hand('R',maul);
        this.hand('L',gun);
        this.mood.browDownL=.81;
        this.mood.browDownR=.74;
        this.mood.squint=.44*ease(t,5.83,6.29);
        this.eyes(.13-.15*ease(t,2.47,2.93),.32*(ease(t,5.45,5.74)-ease(t,6,6.3)));
        break;
      }
      case 'miner_stop_1': case 'miner_stop_2': case 'miner_stop_3': {
        const hit=lastBlows[Number(this.name.at(-1))-1];
        const u=Math.max(0,hit-t), tick=u%.86, k=ease(tick,0,.37)*(1-ease(tick,.53,.86));
        const stop=ease(t,hit+.13,hit+.59);
        const pick=this.node('pick'),forward=this.node('shaft',pick);
        pick.position.set(-.158-.111*k,.799+.761*k+.197*stop,.372-.199*k);
        pick.rotation.x=2.256-2.32*k-.46*stop;
        pick.rotation.z=-.59;
        forward.position.y=.283;
        this.hand('R',pick);
        this.hand('L',forward);
        this.eyes(-.38*(ease(t,hit,hit+.13)-ease(t,hit+.29,hit+.47)),.16*stop);
        break;
      }
      case 'sam_winch': {
        const winch=this.node('winch');
        winch.position.set(0,1.071,.434);
        winch.rotation.x=-.37+.57*ease(t,8.91,9.49);
        const right=this.node('right',winch),left=this.node('left',winch);
        right.position.set(-.163,.113,.018);
        left.position.set(.165,.113,.018);
        right.rotation.z=left.rotation.z=Math.PI*.5;
        this.hand('R',right);
        this.hand('L',left);
        this.eyes(-.41*(ease(t,9.31,9.57)-ease(t,9.78,10.23)),.184*ease(t,9.33,9.6));
        this.mood.wide=.62*(ease(t,9.37,9.63)-.68*ease(t,10.17,10.5));
        this.mood.smileR=.42*ease(t,10.31,10.8);
        break;
      }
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
    if (this.chair) {
      this.anim.hold('L',null);
      this.anim.hold('R',null);
      delete this.h.sockets.handL.userData.gripCurl;
      delete this.h.sockets.handR.userData.gripCurl;
    }
    this.hand('L',null);
    this.hand('R',null);
    if (this.face && this.prior && this.face.mood===this.mood) {
      this.face.mood=this.prior.mood;
      this.face.lookYaw=this.prior.yaw;
      this.face.lookPitch=this.prior.pitch;
    }
    this.marks.boiler?.removeFromParent();
    this.root.removeFromParent();
  }
}
