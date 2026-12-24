// Shots in the station yard. The roll clock gives a name 1.7 s, and
// each of the eleven with no answer 2 s. A crew call is never skipped.
import { Quaternion, Vector3, type Object3D } from 'three';
import { B } from './skeleton';
import { clip, ease, path, pose, type Cue, type Frame } from './sceneKeys';
import type { ClipDef, Key } from './humanAnim';
import type { Acting } from './acting';

const rest = (t:number)=>pose(t,[.039,-.041,0],.139,.04,-.048,.51,-.09,.04);
export const COUNT_CLIPS: Record<string,ClipDef>={
  ada_read: {...clip(1.7,[[.09,'name'],[.55,'look'],[.87,'answer'],[1.35,'page']],[
    rest(0),rest(.36),
    pose(.74,[.039,-.029,0],.04,.12,-.035,-.095,.41,-.04),
    pose(1.18,[.041,-.037,0],.04,.12,-.035,-.06,.43,-.027),
    pose(1.39,[.04,-.033,0],.063,.115,-.04,.026,.33,.022),rest(1.7),
  ]),loop:true},
  ada_wait:clip(5.6,[[.01,'13.50'],[1.27,'last_line'],[3.4,'you'],[5.6,'wait']],[
    rest(0),pose(1.27,[.05,-.052,0],.22,-.13,-.03,.62,-.052,-.038),
    pose(2.59,[.053,-.05,0],.197,-.098,-.073,.53,-.048,-.038),
    pose(3.23,[.052,-.045,0],.17,-.075,-.075,-.02,.143,-.082),
    pose(3.8,[.063,-.023,0],.021,.083,-.067,-.08,.21,-.053),
    pose(4.29,[.06,-.035,0],.049,.074,-.063,.037,.22,-.039),
    pose(5.6,[.06,-.031,0],.042,.074,-.063,-.043,.22,-.059),
  ]),
  sam_coin:clip(3.4,[[0,'13.45'],[.65,'coin'],[1,'smile'],[1.68,'pocket'],[1.9,'13.46'],[3.4,'cut']],[
    pose(0,[-.043,-.043,0],.17,-.1,.04,.55,-.29),
    pose(.39,[-.051,-.052,0],.23,-.23,.11,.61,-.34),
    pose(.81,[-.039,-.033,0],.051,-.19,.062,.28,-.49,-.13),
    pose(1.24,[-.04,-.027,0],.026,-.18,.072,.19,-.47,-.144),
    pose(1.67,[.048,-.06,0],.15,-.21,-.06,.104,.03),
    pose(1.95,[.061,-.029,0],.011,.063,-.056,-.17,.21),
    pose(2.33,[.061,-.039,0],.026,.07,-.056,.034,.236),
    pose(2.89,[.064,-.03,0],-.057,.083,-.077,-.114,.224,.049),
    pose(3.4,[.064,-.03,0],-.053,.083,-.077,-.099,.224,.049),
  ]),
};
/** From the spine of the small book to where a fist closes on its edge (story/props/count-things.ts: a leaf is 0.118). */
export const EDGE=.128;
const descent=['careful','helped','look'];
for (const [i,style] of descent.entries()) {
  const wait=i===2?.69:i===0?.31:0;
  const h=i===0?.38:.22;
  COUNT_CLIPS['step_'+style]=clip(3.5,[
    [.25,i===1?'hand':'look'],[1.04,'stair'],[1.95+wait,'ground'],[2.67+wait,'clear'],[3.5,'cut'],
  ],[
    pose(0,[-.026,.39,0],.09,.1,.04,.09,.19),
    pose(.27,[-.026,.39,0],.12,.07,.041,.52,i===1?-.79:.11),
    pose(.52,[.078,.365,.058],h,-.07,-.11,.5,i===1?-.54:-.16),
    pose(1.04,[.046,.213,.217],h+.063,-.19,-.077,.56,-.16),
    pose(1.19,[-.065,.112,.292],h+.016,-.204,.094,.47,-.23),
    pose(1.33+wait,[-.081,.142,.34],h-.09,-.16,.116,i===2?-.18:.39,i===2?-.91:-.27),
    pose(1.95+wait,[-.035,-.035,.553],h,.07,.043,.44,.094),
    pose(2.12+wait,[.065,-.132,.633],h+.051,.19,-.09,.47,.18),
    pose(2.67+wait,[.014,-.032,.759],.109,-.018,.017,.023,.31),
    pose(3.5,[.019,-.044,.768],.082,-.034,-.01,.038,.56),
  ]);
}

const tags:Key[]=[], cues:Cue[]=[];
for(let i=0;i<11;i++){
  const dx=(i-5)*.043, t=2*i;
  cues.push([t,'13.'+(30+i)],[t+1.14,'tag_'+(i+1)]);
  tags.push(
    pose(t,[dx*.39,-.461,.022],.34,-.086,.036,.34,-.14),
    pose(t+.47,[dx*.39,-.501,.032],.59,-.11+dx,.13,.58,dx-.08),
    pose(t+1.14,[dx*.52,-.584,.077],1.18,-.08+dx,.21,.95,dx-.086),
    pose(t+1.41,[dx*.52,-.584,.077],1.18,-.08+dx,.21,.95,dx-.086));
}
tags.push(pose(22,[.062,-.502,.043],.65,.03,.04,1.16,.01,.072));
COUNT_CLIPS.sato_tags=clip(22,[...cues,[21.77,'bow'],[22,'cut']],tags);

export const HATS=['hat_off','hat_off_slow','hat_off_heart','hat_off_side'];
for(const [i,name] of HATS.entries()){
  const delay=[.13,.56,.32,.79][i];
  const dir=i%2?-1:1;
  COUNT_CLIPS[name]=clip(4,[[delay,'look'],[delay+.64,'hat_off'],[delay+1.99,'bow'],[4,'cut']],[
    pose(0,[dir*.034,-.031,0],.03,.08*dir,.04,.028,.23*dir),
    pose(delay,[dir*.034,-.031,0],.03,.08*dir,.04,.028,.23*dir),
    pose(delay+.64,[-.013,-.063,.023],.157,-.088,.086,.36,-.12),
    pose(delay+1.08,[-.014,-.043,0],.092,-.11,.09,.2,-.24),
    pose(delay+1.99,[.03,-.066,.017],.193+i*.04,-.09,.052,.68+i*.089,-.112,.063*dir),
    pose(4,[.032,-.068,.017],.193+i*.04,-.09,.052,.7+i*.089,-.112,.063*dir),
  ]);
}
const coin:Frame[]=[
  [0,-.207,1.053,.26],[.39,-.257,1.215,.363],[.81,-.338,1.441,.32],
  [1.24,-.34,1.441,.321],[1.68,-.185,.944,.165],[2.15,-.303,.971,.111],[3.4,-.29,.958,.09],
];
const takeOff:Frame[]=[
  [0,-.32,.975,.118],[.32,-.35,1.335,.35],[.64,-.181,1.748,.199],
  [1.04,-.204,1.872,.346],[1.42,-.372,1.556,.39],[1.99,-.221,1.182,.304],
];
const tmp = new Vector3();
const parentQ = new Quaternion();

// A hat is part of the actor. Only use the detachable bone when the
// character supplies one. Grip the band in the same moving frame.
export class CountActing {
  private readonly hat?:Object3D;
  private readonly saved?:{pos:Vector3;q:Quaternion};
  private lift=0;

  constructor(private a:Acting) {
    const h=a.h;
    if(HATS.includes(a.name)||a.name==='sato_tags'){
      this.hat=h.rig.bones[h.rig.index.hat]??h.rig.bones[B.head].getObjectByName('hat');
      if(this.hat)this.saved={pos:this.hat.position.clone(),q:this.hat.quaternion.clone()};
    }
  }

  update(t:number) {
    const a=this.a, h=a.h, n=a.name;
    const r=a.node('right'), l=a.node('left');
    if(n.startsWith('step_')){
      const wait=n==='step_look'?.69:n==='step_careful'?.31:0;
      const footR=a.feet[1],footL=a.feet[0];
      const first=ease(t,.51,1.04),second=ease(t,1.33+wait,1.95+wait),last=ease(t,2.12+wait,2.67+wait);
      footR.z=.357*first+.47*last;
      footR.y=.42-.21*(first+last)+.051*Math.sin((first+last)*Math.PI)+.115*Math.sin(last*Math.PI);
      footL.z=.69*second;
      footL.y=.42*(1-second)+.094*Math.sin(second*Math.PI);
      const off=h.rig.off;
      const help=n==='step_helped'?ease(t,.23,.78)*(1-ease(t,1.99,2.56)):0;
      r.position.set(off[0]-.366-.12*help,1.081+off[1]+.235*help,off[2]+.23+.127*help);
      l.position.set(off[0]+.373+.116*Math.sin(second*Math.PI),1.118+off[1],off[2]+.216);
      if(n==='step_helped'){
        // The helper takes the outside of the descending passenger's fist.
        a.node('help',r).position.set(-.041,-.017,.015);
      }
      a.hand('R',r);a.hand('L',l);
      h.sockets.handR.userData.gripCurl=.29+.44*help;
      h.sockets.handL.userData.gripCurl=.2;
      a.eyes(-.32*ease(t,.06,.3),-.24+.31*ease(t,1.65,2.13));
    } else if(n==='ada_read'||n==='ada_wait'){
      const last=n==='ada_wait',book=a.node('book');
      const raise=last?ease(t,2.59,3.39):ease(t,.32,.74)*(1-ease(t,1.19,1.61));
      const breath=last?Math.sin(Math.max(0,t-5.6)*1.92):0;
      // (she looks up from it and it sinks a little; it never comes in against her, where half of it stood in her vest)
      book.position.set(.011,1.266-(last?.061:.03)*raise+.009*breath,.368-(last?.042:0)*raise);
      book.rotation.x=.58-.16*raise;
      const point=last?ease(t,.51,1.27):0;
      // a fist on each edge of it: the leaves end EDGE from the spine (they hung 6 cm clear of it, and the book in the air)
      r.position.set(-EDGE+(.054+EDGE)*point,-.046-.053*point,-.012-.036*point).applyQuaternion(book.quaternion).add(book.position);
      l.position.set(EDGE,-.037,-.012).applyQuaternion(book.quaternion).add(book.position);
      r.rotation.x=l.rotation.x=book.rotation.x;
      a.hand('R',r);a.hand('L',l);
      h.sockets.handR.userData.gripCurl=.58-.3*point;
      h.sockets.handL.userData.gripCurl=.62;
      a.eyes(-.12+.18*raise,-.29+.34*raise);
      if(last) {
        const line=a.node('last_line',book);
        line.position.set(.065,-.101,-.044);
        h.rig.rot[B.chest*3]+=.021*breath;
        h.rig.rot[B.head*3]-=.028*breath;
        h.rig.rot[B.head*3+1]+=.041*Math.sin(Math.max(0,t-5.6)*.91);
        a.mood.browUp=.39*raise;
      }
    } else if(n==='sam_coin'){
      const piece=a.node('coin');
      path(r.position,t,coin);
      piece.position.copy(r.position);
      piece.position.y+=.058;
      piece.visible=t<1.68;
      a.hand('R',r);
      h.sockets.handR.userData.gripCurl=.7-.4*ease(t,1.67,1.95);
      a.eyes(-.33+.42*ease(t,1.29,1.58),-.27+.41*ease(t,1.46,1.76));
      a.mood.smileR=.74*ease(t,.81,1.14)*(1-.61*ease(t,1.49,1.9));
      a.mood.squint=.36*ease(t,.85,1.14);
    } else if(n==='sato_tags'){
      this.tags(t);
    } else if(this.hat){
      const i=HATS.indexOf(n);
      const u=t-[.13,.56,.32,.79][i];
      path(r.position,u,takeOff);
      const rest=ease(u,1.32,1.99);
      r.position.x+=[0,.094,.155,-.13][i]*rest;
      r.position.y+=[0,-.09,.129,-.177][i]*rest;
      // (an arm's bend further out while it passes the chin of somebody who bows)
      r.position.z+=.07*Math.sin(Math.PI*ease(u,1.15,2.1));
      a.hand('R',r);
      h.sockets.handR.userData.gripCurl=.21+.44*ease(u,.41,.64);
      const band=a.node('hat');
      // (the crown away from him, and turned so before it comes down past his face: tipped the other
      // way the brim went through his nose and the crown into his chest)
      const turn=ease(u,.83,1.3);
      band.position.copy(r.position).add(tmp.set(.153,.034*(1-turn),-.084+.034*turn));
      band.rotation.x=1.32*turn;
      band.rotation.z=.23*rest;
      this.lift=ease(u,.64,.83);
    }
  }

  private tags(t:number) {
    const a=this.a;
    const i=Math.min(10,Math.floor(t/2)), u=t-2*i;
    const x=(i-5)*.043-.116;
    // The rail is fixed. Once laid, each tag is independent of both
    // hands and of subsequent reaches, even if playback jumps ahead.
    const right=a.marks.right,left=a.marks.left;
    const place=ease(u,.25,1.14)*(1-ease(u,1.41,1.97));
    const end=ease(t,21.41,22);
    right.position.set(-.117,.587,.388).lerp(tmp.set(x,.258,.57),place);
    right.position.y+=.065*Math.sin(Math.PI*place);
    right.rotation.x=-.52;
    left.position.set(.176,.584-.06*place,.368);
    const cap=a.node('hat');
    cap.position.copy(left.position).add(tmp.set(-.107,-.023,.015));
    cap.rotation.x=-.55;
    this.lift=1;
    for(let j=0;j<11;j++) {
      const tag=a.node('tag_'+(j+1));
      tag.visible=j<=i;
      if(j===i&&u<1.14) tag.position.copy(right.position).add(tmp.set(0,-.056,.012));
      else tag.position.set((j-5)*.043-.116,.202,.582);
    }
    a.feet[0].z=.337;
    a.feet[1].z=-.529;
    a.feet[1].pitch=1.27;
    a.hand('R',right);a.hand('L',left);
    a.h.sockets.handR.userData.gripCurl=.58-.38*ease(u,1.08,1.31)+.36*ease(u,1.7,1.95)-.33*end;
    a.eyes(x*.59,-.21-.13*end);
    a.mood.lidsDown=.83*end;
  }

  // Rig.apply has now put the band back on the head. Carry it from the
  // band frame into head space after the body moves, before the draw.
  dress() {
    const hat=this.hat;
    if(!hat||!this.saved)return;
    const mark=this.a.marks.hat, parent=hat.parent!;
    hat.position.copy(this.saved.pos);
    hat.quaternion.copy(this.saved.q);
    if(!this.lift)return;
    hat.position.lerp(parent.worldToLocal(mark.getWorldPosition(tmp)),this.lift);
    const q=mark.getWorldQuaternion(parentQ);
    parent.getWorldQuaternion(inv).invert();
    hat.quaternion.slerp(q.premultiply(inv),this.lift);
  }
  end() {
    if(!this.hat||!this.saved)return;
    this.hat.position.copy(this.saved.pos);
    this.hat.quaternion.copy(this.saved.q);
  }
}
const inv=new Quaternion();
