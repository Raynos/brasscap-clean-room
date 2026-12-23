import type { MeshBuilder } from './build';
import type { TownWork } from './townWork';

// These tasks travel with the speaker. No bar, bench or vice is implied
// at a quest pin. The second object is carried in the left hand.
export const trades = {
  larkin:'write', amos:'pour', sam:'sweep', fitch:'file', odalys:'count',
  mags:'pour', tobias:'rivet', wicks:'write', pruitt:'sweep', kessler:'rope',
  june:'tack', ignacio:'paper', jubal:'rivet', rosa:'rope', sato:'write',
  wen:'file', agnes:'count', pim:'whittle', doc:'pour',
} as const;
export type Trade = typeof trades[keyof typeof trades];
export type HandJob = Exclude<Trade, 'sweep' | 'paper'>;
export const tempo: Record<HandJob, number> = {
  write:.53, count:.83, pour:.28, whittle:.81, rivet:1.31, file:.95, tack:.64, rope:.49,
};

const wood=0x744a32, pine=0xb98d62, brass=0xe3a740, steel=0xa1abb0, dark=0x393237;
const bone=0xedd7a4, blue=0x2e5d70, red=0x993c22;

export function handTools(job: HandJob, tool: MeshBuilder, extra: MeshBuilder) {
  switch(job) {
    case 'write':
      // A pencil, an open pocket ledger, leather corners and a ruled page.
      tool.rod([-.054,.048,0],[.049,-.039,0],.0055,.0055,7,wood);
      tool.rod([.049,-.039,0],[.060,-.049,0],.0055,.001,7,dark);
      extra.box(-.105,0,0,.25,.032,.176,red).box(-.105,.02,0,.236,.014,.162,bone);
      for(let i=-2;i<=2;i++)extra.box(-.105,.028,i*.027,.198,.001,.003,wood);
      extra.box(-.105,.029,0,.006,.002,.162,wood);
      break;
    case 'count':
      // One brass token over a row of coins in an open leather purse.
      tool.cyl(.037,.008,.016,0,.028,.028,12,brass,.7);
      extra.box(-.048,0,0,.151,.069,.115,wood).box(-.048,.016,.061,.153,.102,.011,red);
      for(let i=0;i<3;i++)extra.cyl(-.094+.046*i,.028,.071-.009*i,0,.022,.022,10,brass,.65);
      break;
    case 'pour':
      // Enamel pot rotates around the handle. The spout ends at (.216,.066).
      tool.cyl(.096,-.115,.095,0,.076,.057,12,blue,.34);
      tool.cyl(.096,.095,.111,0,.067,.037,12,bone);
      tool.cyl(.096,.111,.137,0,.017,.017,8,dark);
      tool.rod([.14,-.026,0],[.216,.066,0],.033,.016,9,blue);
      tool.rod([0,-.068,0],[0,.068,0],.013,.013,8,dark);
      for(const s of [-1,1])tool.rod([0,s*.068,0],[.062,s*.068,0],.011,.011,7,steel);
      extra.cyl(-.063,-.052,.048,0,.046,.051,12,bone);
      extra.cyl(-.063,.048,.052,0,.048,.048,12,wood);
      extra.rod([.003,-.033,0],[.003,.033,0],.01,.01,7,blue);
      for(const s of [-1,1])extra.rod([-.021,s*.033,0],[.003,s*.033,0],.008,.008,7,blue);
      break;
    case 'rivet':
      // Tap the bent prongs of a shoe. The last .23 m of the lift
      // belongs to the hammer head, not to the wrist.
      tool.rod([-.065,-.026,0],[.194,.08,0],.018,.015,8,wood);
      tool.box(.19,.064,0,.057,.127,.064,dark,.45).box(.19,.009,0,.064,.02,.069,steel);
      for(const s of [-1,1]){
        extra.rod([0,0,0],[-.06,0,s*.051],.018,.018,8,steel);
        extra.rod([-.06,0,s*.051],[-.18,0,s*.051],.018,.015,8,steel);
      }
      break;
    case 'whittle':
      tool.rod([0,0,-.094],[0,0,.065],.019,.016,8,red);
      tool.box(0,.003,.109,.009,.032,.093,steel,.62);
      extra.rod([.067,0,0],[-.078,0,0],.019,.016,8,wood);
      extra.rod([-.078,0,0],[-.148,.004,0],.016,.009,8,pine);
      break;
    case 'tack':
      // An awl and the folded cheek strap of a bridle. Brass buckle at the free end.
      tool.rod([0,.065,0],[0,-.039,0],.022,.012,8,wood);
      tool.rod([0,-.039,0],[0,-.086,0],.006,.001,6,steel);
      extra.box(-.054,0,0,.245,.018,.059,wood);
      extra.box(.064,-.11,0,.02,.226,.059,wood);
      for(let i=0;i<5;i++)extra.box(-.141+i*.026,.01,0,.007,.002,.008,dark);
      for(const sign of [-1,1]){
        extra.box(-.185,0,sign*.035,.05,.011,.009,brass,.67);
        extra.box(-.185+sign*.025,0,0,.01,.011,.079,brass,.67);
      }
      break;
    case 'rope': {
      // The working loop and its slack end pivot at the same fist as the coil.
      const loop=(m:MeshBuilder,r:number,z:number)=>{
        const point=(i:number):[number, number, number]=>[r*Math.sin(i*Math.PI/10),1.23*r*(Math.cos(i*Math.PI/10)-1),z];
        for(let i=0;i<20;i++)m.rod(point(i),point(i+1),.009,.009,6,pine);
      };
      for(let i=-1;i<=1;i++)loop(extra,.12+.006*i,.019*i);
      loop(tool,.152,0);
      tool.rod([0,0,0],[.19,-.066,.018],.01,.01,6,pine);
      tool.rod([.19,-.066,.018],[.385,0,0],.01,.01,6,pine);
      tool.box(.03,-.005,0,.044,.034,.032,wood);
      break;
    }
    case 'file':
      tool.rod([-.11,0,0],[.055,0,0],.017,.016,8,wood);
      tool.box(.162,0,0,.23,.015,.034,steel,.57);
      for(let i=0;i<11;i++)tool.box(.069+.018*i,.008,0,.005,.002,.032,dark);
      extra.rod([0,0,-.09],[0,0,.052],.022,.021,8,dark);
      extra.box(0,0,.14,.013,.056,.18,steel,.63);
      extra.box(0,0,.055,.03,.091,.015,brass);
      break;
  }
}

const smooth=(v:number)=>v<=0?0:v>=1?1:v*v*(3-2*v);

// Both tool origins are grip centres. The opposing tool sets the point of
// contact, so a change of tempo or a pause cannot put daylight between them.
export function handStroke(job: HandJob, w: TownWork, u: number, wave: number, beat: number, rest: number) {
  const { left, right, tool, extra }=w;
  const y=1.145+.016*wave-.066*rest;
  switch(job) {
    case 'write': {
      left.set(.137,y,.441);
      const line=smooth(u/.74), lift=smooth((u-.74)/.1)*(1-smooth((u-.84)/.16));
      const x=-.194+.17*(line-smooth((u-.8)/.2));
      right.set(x-.06,.077+.083*lift+.003*Math.sin(50*u),.02*Math.sin(36*u)).add(left);
      break;
    }
    case 'count':
      left.set(.118,y-.05,.406);
      right.copy(left);
      right.x-=.13+.167*beat;
      right.y+=.068+.24*beat;
      right.z+=.052*wave;
      tool.rotation.x=.91*beat;
      break;
    case 'pour': {
      left.set(.152,y-.07,.427);
      const tilt=smooth((u-.09)/.33)*(1-smooth((u-.61)/.35));
      tool.rotation.z=-1.24*tilt;
      right.set(.216,.066,0).applyQuaternion(tool.quaternion).negate().add(left);
      right.x-=.063+.063*(1-tilt);
      right.y+=.16+.046*tilt;
      break;
    }
    case 'rivet': {
      left.set(.119,y-.056,.464);
      const up=smooth(u/.59)*(1-smooth((u-.59)/.21));
      tool.rotation.z=1.04*up;
      right.set(.19,-.001,0).applyQuaternion(tool.quaternion).negate().add(left);
      right.x-=.145;
      right.y+=.017+.317*up;
      right.z+=.051;
      break;
    }
    case 'whittle':
      left.set(.093,y,.451);
      right.copy(left);
      right.x-=.062+.077*beat;
      right.y+=.023+.051*Math.max(0,-wave);
      right.z-=.109;
      break;
    case 'tack':
      left.set(.096,y-.03,.405);
      right.copy(left);
      right.x-=.089+.052*wave;
      right.y+=.096+.147*(1-smooth(beat*1.7));
      break;
    case 'rope':
      left.set(.198,y+.026*beat,.434);
      tool.rotation.set(0,.21*wave,.37-.98*beat);
      right.set(-.385,0,0).applyQuaternion(tool.quaternion).add(left);
      break;
    case 'file':
      left.set(.054,y-.009,.312);
      right.copy(left);
      right.x-=.172+.102*wave;
      right.y+=.036+.042*Math.max(0,2*beat-1);
      right.z+=.132;
      break;
  }
  tool.position.copy(right);
  extra.position.copy(left);
}
